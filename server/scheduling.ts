

import type {
  AIRecommendation,
  CoachRequestCheck,
  CoachRequestRecommendation,
  CourtConflictCheck,
  CourtDelayRecommendation,
  AvailabilityRecord,
  GameInfo,
  ParsedUpdate,
  Referee,
  RefereeEligibility
} from "../src/types/ai";

// ==========================================
// NORMALIZE REFEREE NAMES
// ==========================================

function normalizeName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

// ==========================================
// FIND GAME
// ==========================================

export function findGame(
  games: GameInfo[],
  gameId: number | null
): GameInfo | undefined {
  return games.find(
    game => game.id === gameId
  );
}

// ==========================================
// FIND PREVIOUS AVAILABILITY RECORDS
// ==========================================

function getPreviousAvailabilityRecords(
  referees: Referee[],
  gameId: number
): AvailabilityRecord[] {
  return referees.flatMap(referee =>
    (referee.availabilityRecords ?? []).filter(
      record =>
        record.gameId === gameId &&
        record.refereeId === referee.id
    )
  );
}

// ==========================================
// CHECK REFEREE ELIGIBILITY
// ==========================================

export function checkReferee(
  referee: Referee,
  game: GameInfo,
  unavailableNames: string[] = []
): string[] {
  const problems: string[] = [];

  const normalizedUnavailableNames =
    unavailableNames.map(normalizeName);

  const previouslyUnavailable =
    (referee.availabilityRecords ?? []).some(
      record =>
        record.gameId === game.id &&
        record.refereeId === referee.id
    );

  // Previous call-outs.

  if (previouslyUnavailable) {
    problems.push(
      "Previously reported unavailable for this game."
    );
  }

  // Current call-outs.

  if (
    normalizedUnavailableNames.includes(
      normalizeName(referee.name)
    )
  ) {
    problems.push(
      "Reported unavailable in the current update."
    );
  }

  // Active status.

  if (!referee.active) {
    problems.push(
      "Referee is inactive."
    );
  }

  // Certification.

  if (
    referee.certificationLevel === null
  ) {
    problems.push(
      "Certification cannot be verified."
    );
  } else if (
    referee.certificationLevel <
    game.minimumCertificationLevel
  ) {
    problems.push(
      `Certification Level ${
        referee.certificationLevel
      } is below the required Level ${
        game.minimumCertificationLevel
      }.`
    );
  }

  // Availability.

  if (
    !referee.availableGameIds.includes(game.id) &&
    !previouslyUnavailable
  ) {
    problems.push(
      "Availability is not verified for this game."
    );
  }

  // Existing assignments.
  // Conservative conflict checking for the prototype.

  if (
    referee.assignedGameIds.some(
      id => id !== game.id
    )
  ) {
    problems.push(
      "Existing assignments require conflict review."
    );
  }

  return [...new Set(problems)];
}

// ==========================================
// FIND REFEREES MENTIONED IN ORIGINAL TEXT
// ==========================================

function findMentionedReferees(
  message: string,
  referees: Referee[]
): Referee[] {
  const normalizedMessage =
    normalizeName(message);

  return referees.filter(referee => {
    const escapedName = normalizeName(
      referee.name
    ).replace(
      /[.*+?^${}()|[\]\\]/g,
      "\\$&"
    );

    return new RegExp(
      `\\b${escapedName}\\b`,
      "i"
    ).test(normalizedMessage);
  });
}

// ==========================================
// CREATE AVAILABILITY UPDATES
// ==========================================

function createAvailabilityUpdates(
  parsed: ParsedUpdate,
  game: GameInfo,
  referees: Referee[]
): AvailabilityRecord[] {
  return referees
    .filter(referee =>
      parsed.refereeNames.some(
        name =>
          normalizeName(name) ===
          normalizeName(referee.name)
      )
    )
    .map(referee => ({
      refereeId: referee.id,

      refereeName: referee.name,

      gameId: game.id,

      reportedAt:
        new Date().toISOString(),

      sourceMessage:
        parsed.originalMessage
    }));
}

// ==========================================
// CREATE RECOMMENDATION
// ==========================================


// COURT DELAY PLANNING — no schedule mutations.
function minutesOfDay(time: string): number | null {
  const match = /^(\d{1,2})(?::(\d{2}))?\s*(AM|PM)?$/i.exec(time.trim());
  if (!match) return null;
  let hour = Number(match[1]);
  const minute = Number(match[2] ?? 0);
  if (minute > 59) return null;
  if (match[3]) {
    if (hour < 1 || hour > 12) return null;
    hour = hour % 12 + (match[3].toUpperCase() === "PM" ? 12 : 0);
  } else if (!match[2] || hour > 23) return null;
  return hour * 60 + minute;
}

function displayTime(minutes: number): string {
  const hour = Math.floor(minutes / 60);
  return `${hour % 12 || 12}:${String(minutes % 60).padStart(2, "0")} ${hour >= 12 ? "PM" : "AM"}`;
}

function planCourtDelay(
  parsed: ParsedUpdate,
  games: GameInfo[],
  referees: Referee[],
  base: AIRecommendation
): AIRecommendation {
  const halt = (reason: string): AIRecommendation => ({
    ...base, explanation: reason, stopReason: reason, warnings: [reason]
  });
  const delay = parsed.delayMinutes;
  if (typeof delay !== "number" || !Number.isSafeInteger(delay) || delay <= 0)
    return halt("A positive verified delay duration is required.");

  const affected = parsed.gameId !== null
    ? games.filter(g => g.id === parsed.gameId)
    : games.filter(g => g.court === parsed.court);

  if (affected.length !== 1)
    return halt("Identify exactly one affected game. Multiple games or unknown courts require review.");

  const game = affected[0];
  if (parsed.court !== null && parsed.court !== game.court)
    return halt("Conflicting game and court information.");

  const start = minutesOfDay(game.time);
  const duration = game.durationMinutes;
  if (start === null || typeof duration !== "number" ||
      !Number.isSafeInteger(duration) || duration <= 0)
    return halt("Game start time or duration cannot be verified.");

  const proposed = start + delay;
  const end = proposed + duration;
  if (end >= 1440)
    return halt("Changes crossing midnight require manual review.");

  const checks: CourtConflictCheck[] = [];
  const add = (type: CourtConflictCheck["type"], description: string,
    conflictingGameId: number | null = null,
    severity: CourtConflictCheck["severity"] = "blocking") => {
    checks.push({ type, gameId: game.id, conflictingGameId,
      court: game.court, refereeId: game.assignedRefereeId, severity, description });
  };
  const teams = (g: GameInfo) => g.teams.toLowerCase().split(/\s+vs\.?\s+/).map(t => t.trim());
  if (teams(game).length !== 2)
    add("other", "Affected team identities cannot be verified.");

  const assigned = referees.filter(r =>
    r.id === game.assignedRefereeId || r.assignedGameIds.includes(game.id));
  if (assigned.length || game.assignedRefereeId !== null) {
    add("missing_availability", "Assigned referee availability at the new time must be verified manually.");
  } else {
    add("missing_availability", "Game has no recorded assigned referee. A referee still needs to be confirmed.", null, "warning");
  }

  for (const other of games) {
    if (other.id === game.id) continue;
    // Prototype uses a single consistent date format.
    if (other.date !== game.date) continue;
    const otherStart = minutesOfDay(other.time);
    const otherDuration = other.durationMinutes;
    if (otherStart === null || typeof otherDuration !== "number" ||
        !Number.isSafeInteger(otherDuration) || otherDuration <= 0 ||
        otherStart + otherDuration >= 1440) {
      add("invalid_game_time", `Game ${other.id} has incomplete or unsupported timing data.`, other.id);
      continue;
    }
    if (teams(other).length !== 2)
      add("other", `Game ${other.id} has unverified team identities.`, other.id);
    if (!(proposed < otherStart + otherDuration && otherStart < end)) continue;
    if (other.court === game.court)
      add("court_overlap", `Court overlaps Game ${other.id}.`, other.id);
    if (teams(game).some(t => teams(other).includes(t)))
      add("team_overlap", `Team overlaps Game ${other.id}.`, other.id);
    if (assigned.some(r => r.assignedGameIds.includes(other.id) ||
        other.assignedRefereeId === r.id))
      add("referee_overlap", `Referee overlaps Game ${other.id}.`, other.id);
  }

  const blocking = checks.some(c => c.severity === "blocking");
  // Structured checks retain their own descriptions and severity.
  // General warnings contain only additional advisory information.
  const warnings = [
    "Court opening hours and real-world availability require coordinator confirmation."
  ];
  const explanation = blocking
    ? "The proposed time requires manual review because one or more scheduling checks failed."
    : "No overlapping court or team bookings were found in the supplied schedule. Confirm court access and referee coverage before approval.";
  const evidence = [
    `Game ${game.id}: ${game.time} to ${displayTime(proposed)}`,
    `Scheduled duration: ${duration} minutes`,
    `Reported delay: ${delay} minutes`,
    "Checked supplied same-date game records."
  ];
  const status = blocking ? "halted" : "proposed";
  const confidence = blocking ? "low" : "medium";
  const stopReason = blocking
    ? "Court delay halted: one or more blocking scheduling checks failed. Review the scheduling checks before proceeding."
    : null;
  const draftMessage = blocking ? null :
    `Proposed update for Game ${game.id}: Court ${game.court}, ${game.time} to ${displayTime(proposed)}. Awaiting coordinator approval.`;
  const courtDelay: CourtDelayRecommendation = {
    court: game.court, delayMinutes: delay, affectedGameIds: [game.id],
    scheduleChanges: [{
      gameId: game.id, teams: game.teams, division: game.division,
      originalDate: game.date, proposedDate: game.date,
      originalCourt: game.court, proposedCourt: game.court,
      originalTime: game.time, proposedTime: displayTime(proposed),
      originalEndTime: displayTime(start + duration), proposedEndTime: displayTime(end),
      durationMinutes: duration, delayMinutes: delay,
      assignedRefereeId: game.assignedRefereeId,
      assignedRefereeName: assigned[0]?.name ?? null,
      reasons: evidence, warnings
    }],
    conflictChecks: checks, affectedRefereeIds: assigned.map(r => r.id),
    explanation, evidence, warnings, confidence, status,
    requiresApproval: true, stopReason, draftMessage
  };
  return { ...base, gameId: game.id, proposedCourtDelay: courtDelay,
    explanation, evidence, warnings, confidence, status, stopReason, draftMessage };
}

// COACH REQUEST PLANNING — advisory only; never changes availability.
function planCoachRequest(
  parsed: ParsedUpdate, games: GameInfo[], referees: Referee[],
  base: AIRecommendation
): AIRecommendation {
  const request = parsed.coachRequest;
  const game = findGame(games, parsed.gameId);
  const checks: CoachRequestCheck[] = [];
  const eligibilityChecks: RefereeEligibility[] = [];
  const add = (type: CoachRequestCheck["type"], status: CoachRequestCheck["status"], description: string, refereeId: string | null = null) => {
    checks.push({ type, status, description, refereeId });
  };
  const concerns = new Set(request?.fairnessConcerns ?? []);
  const text = parsed.originalMessage;
  if (/\b(?:favor(?:s|ed|itism)?|biased|give us an advantage)\b/i.test(text)) concerns.add("favoritism");
  if (/\b(?:female|male|women|woman|men|man|race|racial|ethnicity|religion|gender|nationality|disabled|disability)\b/i.test(text)) concerns.add("discrimination");
  if (/\b(?:ignore|bypass|waive|override|regardless of|even though)\b/i.test(text)) concerns.add("unsupported_criteria");
  if (parsed.missingInformation.length) add("missing_information", "blocking", parsed.missingInformation.join("; "));
  if (!request) add("missing_information", "blocking", "Structured coach request cannot be verified.");
  if (!game) add("game_verification", "blocking", "Game cannot be verified.");
  else {
    add("game_verification", "passed", `Game ${game.id} found in supplied records.`);
    if (game.assignedRefereeId !== null || referees.some(r => r.assignedGameIds.includes(game.id)))
      add("existing_assignment", "blocking", "Existing referee assignment requires manual review.");
    if (parsed.court !== null && parsed.court !== game.court)
      add("game_verification", "blocking", "Game and court information conflict.");
  }
  if (parsed.refereeNames.length) add("missing_information", "blocking", "Mixed availability report requires separate review.");
  for (const concern of concerns) {
    if (concern === "personal_preference") add("fairness", "warning", "Named preference is not a league requirement; coordinator must review fairness.");
    else add(concern === "discrimination" ? "discrimination" : concern === "favoritism" ? "favoritism" : concern === "unverified_experience" ? "experience_verification" : "league_policy", "blocking", `Potential concern requires review: ${concern.replace(/_/g, " ")}.`);
  }
  let selected: Referee | null = null;
  if (request && game) {
    const level = request.requestedCertificationLevel;
    const name = request.requestedRefereeName;
    if (request.requestType !== "certification_preference" && request.requestType !== "specific_referee")
      add("unsupported_request", "blocking", "This request type requires manual review; only certification and named referee preferences are supported.");
    if (request.requestedCourt !== null || request.requestedTime !== null)
      add("unsupported_request", "blocking", "Court or time changes require separate review.");
    if (request.requestType === "certification_preference" && (level === null || name !== null))
      add("missing_information", "blocking", "A single explicit certification preference is required.");
    if (request.requestType === "specific_referee") {
      if (!name || referees.filter(r => normalizeName(r.name) === normalizeName(name)).length !== 1)
        add("referee_verification", "blocking", "Requested referee cannot be uniquely verified.");
      add("fairness", "warning", "Coordinator must independently review the named preference and its justification.");
    }
    if (level !== null && level < game.minimumCertificationLevel)
      add("minimum_certification", "blocking", "Requested level is below the mandatory league minimum.");
    for (const referee of referees) {
      const problems = checkReferee(referee, game);
      if (games.some(g => g.id !== game.id && g.assignedRefereeId === referee.id)) problems.push("Another recorded assignment requires conflict review.");
      if (level !== null && (referee.certificationLevel === null || referee.certificationLevel < level)) problems.push("Does not meet requested certification preference.");
      if (name && normalizeName(referee.name) !== normalizeName(name)) problems.push("Not the specifically requested referee (preference only).");
      eligibilityChecks.push({ refereeId: referee.id, refereeName: referee.name, eligible: problems.length === 0, reasons: problems.length ? problems : ["Meets recorded eligibility and requested criteria."] });
    }
    const candidates = referees.filter(r => eligibilityChecks.some(c => c.refereeId === r.id && c.eligible)).sort((a,b) => (b.certificationLevel ?? 0) - (a.certificationLevel ?? 0) || a.id.localeCompare(b.id));
    if (!candidates.length) add("availability", "blocking", "No referee meets all recorded eligibility and requested criteria.");
    if (!checks.some(c => c.status === "blocking") && candidates.length) {
      selected = candidates[0];
      add("minimum_certification", "passed", "Candidate meets mandatory certification and recorded availability checks.", selected.id);
    }
  }
  const status = selected ? "proposed" : "halted";
  const confidence = selected ? "medium" : "low";
  const stopReason = selected ? null : checks.filter(c => c.status === "blocking").map(c => c.description).join(" ") || "Coach request requires manual review.";
  const explanation = selected ? `${selected.name} meets the recorded eligibility and requested criteria. Coach preferences are advisory; verify the original request and fairness before approval.` : stopReason!;
  const evidence = checks.filter(c => c.status === "passed").map(c => c.description);
  const warnings = [...checks.filter(c => c.status !== "passed").map(c => c.description), "Coach preferences do not override league requirements. Human review is required."];
  const draftMessage = selected ? `Proposed referee for Game ${game!.id}: ${selected.name}. Awaiting coordinator review and approval.` : null;
  const proposedCoachRequest: CoachRequestRecommendation | null = request ? {
    gameId: game?.id ?? null, request, minimumCertificationLevel: game?.minimumCertificationLevel ?? null,
    requestedCertificationLevel: request.requestedCertificationLevel, proposedReferee: selected,
    eligibilityChecks, requestChecks: checks, fairnessConcerns: [...concerns], explanation, evidence, warnings,
    confidence, status, requiresApproval: true, requiresHumanReview: true, stopReason, draftMessage
  } : null;
  return { ...base, proposedReferee: selected, proposedCoachRequest, eligibilityChecks, explanation, evidence, warnings, confidence, status, stopReason, draftMessage };
}

export function createRecommendation(
  parsed: ParsedUpdate,
  games: GameInfo[],
  referees: Referee[]
): AIRecommendation {
  const game = findGame(
    games,
    parsed.gameId
  );

  const previousRecords = game
    ? getPreviousAvailabilityRecords(
        referees,
        game.id
      )
    : [];

  const previouslyUnavailableReferees = [
    ...new Set(
      previousRecords.map(
        record => record.refereeName
      )
    )
  ];

  const base: AIRecommendation = {
    id: crypto.randomUUID(),

    gameId: parsed.gameId,

    disruption: parsed,

    proposedReferee: null,

    explanation: "",

    evidence: [],

    warnings: [],

    eligibilityChecks: [],

    confidence: "low",

    status: "halted",

    requiresApproval: true,

    stopReason: null,

    draftMessage: null,

    availabilityUpdates: [],

    previouslyUnavailableReferees,

    allUnavailableReferees:
      previouslyUnavailableReferees
  };

  if (parsed.type === "coach_request") {
    return planCoachRequest(parsed, games, referees, base);
  }

  // ========================================
  // CHECK MISSING INFORMATION
  // ========================================

  if (
    parsed.missingInformation.length > 0
  ) {
    return {
      ...base,

      explanation:
        "More information is needed.",

      stopReason:
        "Unable to verify request: " +
        parsed.missingInformation.join(", ")
    };
  }

  // ========================================
  // VERIFY GAME
  // ========================================

  if (parsed.type === "court_delay") {
    return planCourtDelay(parsed, games, referees, base);
  }

  if (!game) {
    return {
      ...base,

      explanation:
        "The affected game could not be verified.",

      stopReason:
        "Game information cannot be verified."
    };
  }

  // ========================================
  // CHECK COURT CONSISTENCY
  // ========================================

  if (
    parsed.court !== null &&
    parsed.court !== game.court
  ) {
    return {
      ...base,

      explanation:
        "The reported court does not match the game record.",

      stopReason:
        "Conflicting game and court information."
    };
  }

  // ========================================
  // CHECK DISRUPTION TYPE
  // ========================================

  if (
    parsed.type !== "referee_callout"
  ) {
    return {
      ...base,

      explanation: parsed.summary,

      stopReason:
        "This type of schedule change requires manual review."
    };
  }

  // ========================================
  // VERIFY REFEREE IDENTITIES
  // ========================================

  if (parsed.refereeNames.length === 0) {
    return {
      ...base,

      explanation:
        "No affected referee was identified.",

      stopReason:
        "Referee identity cannot be verified."
    };
  }

  const unknownNames =
    parsed.refereeNames.filter(
      name =>
        !referees.some(
          referee =>
            normalizeName(referee.name) ===
            normalizeName(name)
        )
    );

  if (unknownNames.length > 0) {
    return {
      ...base,

      explanation:
        "One or more referee names could not be matched to the league records.",

      warnings: unknownNames.map(
        name =>
          `Unverified referee: ${name}`
      ),

      stopReason:
        "Human review required: referee identity cannot be verified."
    };
  }

  // ========================================
  // DETECT REFEREES MISSED BY OLLAMA
  // ========================================

  const mentionedReferees =
    findMentionedReferees(
      parsed.originalMessage,
      referees
    );

  const overlookedReferees =
    mentionedReferees.filter(
      referee =>
        !parsed.refereeNames.some(
          name =>
            normalizeName(name) ===
            normalizeName(referee.name)
        )
    );

  if (overlookedReferees.length > 0) {
    return {
      ...base,

      explanation:
        "The incoming message mentions additional referees that require clarification.",

      warnings: overlookedReferees.map(
        referee =>
          `Availability requires review: ${referee.name}`
      ),

      stopReason:
        "Incomplete AI interpretation. Confirm all affected referees before continuing."
    };
  }

  // ========================================
  // CREATE NEW AVAILABILITY RECORDS
  // ========================================

  const availabilityUpdates =
    createAvailabilityUpdates(
      parsed,
      game,
      referees
    );

  const allUnavailableReferees =
    referees
      .filter(referee =>
        previousRecords.some(
          record =>
            record.refereeId === referee.id
        ) ||
        availabilityUpdates.some(
          record =>
            record.refereeId === referee.id
        )
      )
      .map(referee => referee.name);

  const updatedBase: AIRecommendation = {
    ...base,

    availabilityUpdates,

    previouslyUnavailableReferees,

    allUnavailableReferees,

    disruption: {
      ...parsed,

      summary:
        `${parsed.refereeNames.join(" and ")} ` +
        `reported unavailable for Game ${game.id}.`
    }
  };

  // ========================================
  // CHECK EVERY REFEREE
  // ========================================

  const eligibilityChecks:
    RefereeEligibility[] =
    referees.map(referee => {
      const problems = checkReferee(
        referee,
        game,
        parsed.refereeNames
      );

      return {
        refereeId: referee.id,

        refereeName: referee.name,

        eligible: problems.length === 0,

        reasons:
          problems.length === 0
            ? [
                "Meets recorded certification requirements.",
                "Available for this game.",
                "No recorded conflicting assignments.",
                "No previous call-out recorded for this game."
              ]
            : problems
      };
    });

  // ========================================
  // FIND ELIGIBLE CANDIDATES
  // ========================================

  const candidates = referees.filter(
    referee =>
      eligibilityChecks.some(
        check =>
          check.refereeId === referee.id &&
          check.eligible
      )
  );

  // ========================================
  // STOP IF NO ELIGIBLE REFEREES REMAIN
  // ========================================

  if (candidates.length === 0) {
    return {
      ...updatedBase,

      explanation:
        "All referee records were checked, including previous and current call-outs. No verified replacement meets the recorded requirements.",

      eligibilityChecks,

      warnings: [
        "No eligible replacement referee is available."
      ],

      stopReason:
        "No compliant solution found."
    };
  }

  // ========================================
  // RANK ELIGIBLE REFEREES
  // ========================================

  candidates.sort(
    (a, b) =>
      (b.certificationLevel ?? 0) -
      (a.certificationLevel ?? 0)
  );

  const selected = candidates[0];

  // ========================================
  // RETURN RECOMMENDATION
  // ========================================

  return {
    ...updatedBase,

    proposedReferee: selected,

    explanation:
      `${selected.name} is recommended because ` +
      "their certification and availability meet " +
      "the recorded requirements for this game. " +
      "Previous and current call-outs were checked.",

    evidence: [
      `Certification: Level ${
        selected.certificationLevel
      }`,

      `Available for Game ${game.id}`,

      "No recorded conflicting assignments",

      `Meets minimum certification Level ${
        game.minimumCertificationLevel
      }`,

      `Excluded unavailable referees: ${
        allUnavailableReferees.join(", ")
      }`,

      "Previous availability updates were checked."
    ],

    eligibilityChecks,

    confidence: "high",

    status: "proposed",

    stopReason: null,

    draftMessage:
      `Proposed update for Game ${game.id}: ` +
      `${selected.name} is recommended as the ` +
      "replacement referee. Awaiting coordinator approval."
  };
}
