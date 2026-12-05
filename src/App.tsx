import { useRef, useState } from "react";

import {
  AlertTriangle,
  CheckCircle2,
  RotateCcw,
  XCircle
} from "lucide-react";

import AIMessageInput from "./components/AIMessageInput";
import GameStatusChart from "./components/GameStatusChart";
import { AI_PROVIDER } from "./services/aiService";

import {
  sampleGames,
  sampleReferees
} from "./data/leagueData";

import type {
  AIRecommendation,
  AvailabilityRecord,
  GameInfo,
  Referee
} from "./types/ai";

// ==========================================
// TYPES
// ==========================================

type View = 1 | 2 | 3;
type ReviewOutcome = "pending" | "approved" | "declined" | "undone" | "halted" | "outdated";
type NoticeKind = "success" | "warning" | "error" | "info";

type Game = {
  id: number;
  date: string;
  time: string;
  court: number;
  teams: string;

  status:
    | "Pending Ref"
    | "Ref Confirmed"
    | "Ref Proposed";

  referee?: string;
};

type HistoryEntry = {
  games: Game[];
  referees: Referee[];
};

// ==========================================
// INITIAL GAME DATA
// ==========================================

const initialGames: Game[] = [
  {
    id: 701,
    date: "Oct 28, 2025",
    time: "4 PM",
    court: 3,
    teams: "Team A vs Team B",
    status: "Pending Ref"
  },
  {
    id: 702,
    date: "Oct 28, 2025",
    time: "4 PM",
    court: 1,
    teams: "Team C vs Team D",
    status: "Ref Confirmed"
  },
  {
    id: 703,
    date: "Oct 28, 2025",
    time: "6 PM",
    court: 5,
    teams: "Team B vs Team D",
    status: "Pending Ref"
  },
  {
    id: 704,
    date: "Oct 28, 2025",
    time: "6 PM",
    court: 3,
    teams: "Team A vs Team C",
    status: "Ref Confirmed"
  }
];

// ==========================================
// HELPER FUNCTIONS
// ==========================================

function normalizeName(name: string) {
  return name
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function createInitialReferees(): Referee[] {
  return sampleReferees.map(referee => ({
    ...referee,

    availableGameIds: [
      ...referee.availableGameIds
    ],

    assignedGameIds: [
      ...referee.assignedGameIds
    ],

    availabilityRecords: []
  }));
}

// ==========================================
// MAIN APPLICATION
// ==========================================

export default function App() {
  // ========================================
  // APPLICATION STATE
  // ========================================

  const [view, setView] =
    useState<View>(1);

  const [games, setGames] =
    useState<Game[]>(initialGames);

  const [referees, setReferees] =
    useState<Referee[]>(
      createInitialReferees
    );

  const [recentChange, setRecentChange] = useState<{ gameIds: number[]; label: string } | null>(null);

  const [message, setMessageText] = useState("");
  const [noticeKind, setNoticeKind] = useState<NoticeKind>("info");
  const [reviewOutcome, setReviewOutcome] = useState<ReviewOutcome>("pending");

  function setMessage(text: string, kind: NoticeKind = "info") {
    setMessageText(text);
    setNoticeKind(kind);
  }

  function clearProposals() {
    setGames(previous => previous.map(game =>
      game.status === "Ref Proposed"
        ? { ...game, status: "Pending Ref" }
        : game
    ));
  }

  const [courtVerified, setCourtVerified] = useState(false);
  const [coverageReviewed, setCoverageReviewed] = useState(false);
  const [delayReason, setDelayReason] = useState("");
  const courtSnapshot = useRef("");
  const [coachOriginalReviewed, setCoachOriginalReviewed] = useState(false);
  const [coachEligibilityReviewed, setCoachEligibilityReviewed] = useState(false);
  const [coachFairnessReviewed, setCoachFairnessReviewed] = useState(false);
  const [coachReason, setCoachReason] = useState("");
  function resetCoachReview() {
    setCoachOriginalReviewed(false);
    setCoachEligibilityReviewed(false);
    setCoachFairnessReviewed(false);
    setCoachReason("");
  }

  const [halted, setHalted] =
    useState(false);

  const [manual, setManual] =
    useState(false);

  const [analyzing, setAnalyzing] =
    useState(false);

  const [selectedRef, setSelectedRef] =
    useState("");

  const [manualGameId, setManualGameId] =
    useState<number | null>(null);

  const [restoreRef, setRestoreRef] =
    useState("");

  const [restoreVerified, setRestoreVerified] =
    useState(false);

  const [restoreReason, setRestoreReason] =
    useState("");

  const [overrideReason, setOverrideReason] =
    useState("");

  const [history, setHistory] =
    useState<HistoryEntry[]>([]);

  const [events, setEvents] =
    useState<string[]>([
      "System initialized.",
      "Weekend schedule loaded."
    ]);

  const [aiRecommendation, setAIRecommendation] =
    useState<AIRecommendation | null>(null);

  const [
    recommendationHandled,
    setRecommendationHandled
  ] = useState(false);

  const [stopReason, setStopReason] =
    useState("");

  // Keep track of paused and outdated requests.

  const aiPausedRef = useRef(false);

  const analysisGenerationRef = useRef(0);

  const analysisActiveRef = useRef(false);

  // ========================================
  // EVENT LOG
  // ========================================

  function log(text: string) {
    const timestamp =
      new Date().toLocaleTimeString();

    setEvents(previous => [
      `${timestamp} — ${text}`,
      ...previous
    ].slice(0, 30));
  }

  // ========================================
  // CURRENT GAME RECORDS
  // ========================================

  const currentGameRecords: GameInfo[] =
    sampleGames.map(record => {
      const currentGame = games.find(
        game => game.id === record.id
      );

      const assignedReferee = referees.find(
        referee =>
          currentGame?.referee &&
          normalizeName(referee.name) ===
            normalizeName(currentGame.referee)
      );

      return {
        ...record,

        court:
          currentGame?.court ??
          record.court,

        date: currentGame?.date ?? record.date,
        time:
          currentGame?.time ??
          record.time,

        assignedRefereeId:
          assignedReferee?.id ??
          record.assignedRefereeId
      };
    });

  // ========================================
  // AVAILABILITY HISTORY
  // ========================================

  const availabilityRecords =
    referees.flatMap(
      referee =>
        referee.availabilityRecords ?? []
    );

  // ========================================
  // RECORD NEW REFEREE CALL-OUTS
  // ========================================

  function applyAvailabilityUpdates(
    updates: AvailabilityRecord[]
  ) {
    if (updates.length === 0) {
      return;
    }

    setReferees(previous =>
      previous.map(referee => {
        const matchingUpdates =
          updates.filter(
            update =>
              update.refereeId === referee.id
          );

        if (matchingUpdates.length === 0) {
          return referee;
        }

        const records = [
          ...(referee.availabilityRecords ?? [])
        ];

        for (const update of matchingUpdates) {
          const alreadyRecorded =
            records.some(
              record =>
                record.gameId === update.gameId
            );

          if (!alreadyRecorded) {
            records.push(update);
          }
        }

        return {
          ...referee,

          availableGameIds:
            referee.availableGameIds.filter(
              gameId =>
                !matchingUpdates.some(
                  update =>
                    update.gameId === gameId
                )
            ),

          availabilityRecords: records
        };
      })
    );

    for (const update of updates) {
      log(
        `${update.refereeName} reported unavailable for Game ${update.gameId}.`
      );
    }
  }

  // ========================================
  // CHECK REFEREE ELIGIBILITY
  // ========================================

  function getAssignmentProblems(
    refereeName: string,
    gameId: number
  ): string[] {
    const problems: string[] = [];

    const referee = referees.find(
      item =>
        normalizeName(item.name) ===
        normalizeName(refereeName)
    );

    const game = currentGameRecords.find(
      item => item.id === gameId
    );

    if (!referee || !game) {
      return [
        "Referee or game records cannot be verified."
      ];
    }

    // Check all recorded call-outs.

    if (
      (referee.availabilityRecords ?? []).some(
        record => record.gameId === gameId
      )
    ) {
      problems.push(
        "Referee was previously reported unavailable."
      );
    }

    // Check the current AI interpretation.

    if (
      aiRecommendation?.gameId === gameId &&
      aiRecommendation.disruption.type ===
        "referee_callout" &&
      aiRecommendation.disruption.refereeNames.some(
        name =>
          normalizeName(name) ===
          normalizeName(refereeName)
      )
    ) {
      problems.push(
        "Referee was reported unavailable in the current update."
      );
    }

    // Unresolved or incomplete interpretation.

    if (
      aiRecommendation?.status === "halted" &&
      aiRecommendation.disruption.type ===
        "referee_callout" &&
      (
        aiRecommendation.gameId === null ||
        aiRecommendation.gameId === gameId
      ) &&
      normalizeName(
        aiRecommendation.disruption.originalMessage
      ).includes(normalizeName(refereeName))
    ) {
      problems.push(
        "Referee availability requires clarification."
      );
    }

    if (!referee.active) {
      problems.push(
        "Referee is inactive."
      );
    }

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
        "Certification is below the minimum requirement."
      );
    }

    if (
      !referee.availableGameIds.includes(gameId)
    ) {
      problems.push(
        "Availability cannot be verified."
      );
    }

    if (
      referee.assignedGameIds.some(
        id => id !== gameId
      )
    ) {
      problems.push(
        "Existing assignments require review."
      );
    }

    const conflictingAssignment =
      games.some(
        item =>
          item.id !== gameId &&
          item.status === "Ref Confirmed" &&
          item.referee &&
          normalizeName(item.referee) ===
            normalizeName(refereeName)
      );

    if (conflictingAssignment) {
      problems.push(
        "Referee has another recorded assignment."
      );
    }

    return [...new Set(problems)];
  }

  // ========================================
  // UPDATE OFFICIAL PROTOTYPE ASSIGNMENT
  // ========================================

  function changeAssignment(
    gameId: number,
    refereeName: string
  ) {
    setRecentChange({ gameIds: [gameId], label: "Assignment updated" });
    setHistory(previous => [
      ...previous,
      {
        games,
        referees
      }
    ]);

    setGames(previous =>
      previous.map(game =>
        game.id === gameId
          ? {
              ...game,

              status: "Ref Confirmed",

              referee: refereeName
            }
          : game
      )
    );

    setReferees(previous =>
      previous.map(referee => {
        const assignedGameIds =
          referee.assignedGameIds.filter(
            id => id !== gameId
          );

        if (
          normalizeName(referee.name) ===
          normalizeName(refereeName)
        ) {
          assignedGameIds.push(gameId);
        }

        return {
          ...referee,
          assignedGameIds
        };
      })
    );
  }

  // ========================================
  // START NEW AI ANALYSIS
  // ========================================

  function startAnalysis(
    generation: number
  ) {
    if (
      aiPausedRef.current ||
      generation !==
        analysisGenerationRef.current
    ) {
      return;
    }

    resetCoachReview();
    setCourtVerified(false);
    setCoverageReviewed(false);
    setDelayReason("");
    courtSnapshot.current = JSON.stringify({ games: currentGameRecords, referees });
    analysisActiveRef.current = true;

    setAnalyzing(true);

    // Invalidate the previous recommendation.

    setRecommendationHandled(true);
    setReviewOutcome("outdated");
    clearProposals();

    setMessage(
      "Analyzing new update. Previous recommendations are no longer active."
    );

    log(
      "New scheduling update submitted for analysis."
    );
  }

  // ========================================
  // HANDLE AI RECOMMENDATION
  // ========================================

  function handleRecommendation(
    recommendation: AIRecommendation,
    generation: number
  ) {
    // Ignore responses from outdated requests.

    if (
      aiPausedRef.current ||
      generation !==
        analysisGenerationRef.current
    ) {
      return;
    }

    analysisActiveRef.current = false;

    setAnalyzing(false);

    resetCoachReview();
    // Save verified-identity call-out reports,
    // including reports that produce no solution.

    if (recommendation.disruption.type === "referee_callout") {
      applyAvailabilityUpdates(recommendation.availabilityUpdates);
    }

    setAIRecommendation(recommendation);

    setRecommendationHandled(false);
    setReviewOutcome(recommendation.status === "halted" ? "halted" : "pending");
    setGames(previous => previous.map(game => {
      if (game.status === "Ref Confirmed") return game;
      return { ...game, status: recommendation.status === "proposed" && (recommendation.disruption.type === "referee_callout" || recommendation.disruption.type === "coach_request") && game.id === recommendation.gameId ? "Ref Proposed" : "Pending Ref" };
    }));

    if (recommendation.status === "halted") {
      aiPausedRef.current = true;

      analysisGenerationRef.current += 1;

      setHalted(true);

      setManual(false);

      setView(3);

      const reason =
        recommendation.stopReason ??
        "Human review required.";

      setStopReason(reason);

      setMessage(reason, "error");

      log(
        `AI halted: ${reason}`
      );

      return;
    }

    setHalted(false);

    setManual(false);

    setStopReason("");

    setView(1);

    setMessage(
      "AI recommendation ready for Marcus to review."
    );

    if (recommendation.disruption.type === "court_delay") {
      log(`AI proposed a court delay for Game ${recommendation.gameId}.`);
      return;
    }
    if (recommendation.disruption.type === "coach_request") {
      log(`AI proposed a coach request for Game ${recommendation.gameId}.`);
      return;
    }
    log(
      `AI proposed ${
        recommendation.proposedReferee?.name ??
        "a replacement"
      } for Game ${recommendation.gameId}.`
    );
  }

  // ========================================
  // HANDLE ANALYSIS ERROR
  // ========================================

  function handleAnalysisError(
    error: string,
    generation: number
  ) {
    if (
      generation !==
        analysisGenerationRef.current ||
      aiPausedRef.current
    ) {
      return;
    }

    analysisActiveRef.current = false;

    aiPausedRef.current = true;

    analysisGenerationRef.current += 1;

    setAnalyzing(false);

    setHalted(true);

    setManual(false);

    setRecommendationHandled(true);
    setReviewOutcome("halted");
    clearProposals();

    setStopReason(
      "The latest scheduling update could not be analyzed."
    );

    setMessage(error, "error");

    setView(3);

    log(
      `AI analysis failed: ${error}`
    );
  }

  // ========================================
  // APPROVE AI RECOMMENDATION
  // ========================================

  function approve() {
    if (
      halted ||
      manual ||
      analyzing ||
      aiPausedRef.current ||
      analysisActiveRef.current
    ) {
      setMessage("Approval blocked. AI is paused or processing a new update.", "warning");

      return;
    }

    if (
      !aiRecommendation ||
      aiRecommendation.status !== "proposed" ||
      recommendationHandled
    ) {
      setMessage("There is no active recommendation to approve.", "warning");

      return;
    }

    if (aiRecommendation.disruption.type === "court_delay") {
      const delay = aiRecommendation.proposedCourtDelay;
      if (!delay || delay.status !== "proposed" || delay.requiresApproval !== true ||
          delay.conflictChecks.some(check => check.severity === "blocking") ||
          !courtVerified || !coverageReviewed || !delayReason.trim() ||
          courtSnapshot.current !== JSON.stringify({ games: currentGameRecords, referees }) ||
          delay.scheduleChanges.length !== 1) {
        setMessage("Delay approval blocked. Verify records and warnings or run a new analysis.", "warning");
        return;
      }
      const change = delay.scheduleChanges[0];
      const current = games.find(game => game.id === change.gameId);
      if (!current || current.status === "Ref Confirmed" || current.referee ||
          current.time !== change.originalTime || current.date !== change.originalDate ||
          current.court !== change.originalCourt) {
        setMessage("Delay approval blocked: game records or referee coverage require review.", "warning");
        return;
      }
      setRecentChange({ gameIds: [change.gameId], label: "Schedule updated" });
      setHistory(previous => [...previous, { games, referees }]);
      setGames(previous => previous.map(game => game.id === change.gameId
        ? { ...game, time: change.proposedTime, date: change.proposedDate, court: change.proposedCourt, status: "Pending Ref" }
        : game));
      // Availability for the old time does not transfer to the new time.
      setReferees(previous => previous.map(referee => ({ ...referee,
        availableGameIds: referee.availableGameIds.filter(id => id !== change.gameId)
      })));
      setRecommendationHandled(true);
      setReviewOutcome("approved");
      setMessage(`Game ${change.gameId} delayed to ${change.proposedTime}. Referee coverage remains pending.`, "success");
      log(`Marcus approved delay for Game ${change.gameId}: ${change.originalTime} to ${change.proposedTime}. Verification: ${delayReason}`);
      setView(1);
      return;
    }

    if (aiRecommendation.disruption.type === "coach_request" && !coachApprovalReady()) {
      setMessage("Coach request approval blocked. Complete verification and review current records.", "warning");
      return;
    }

    const gameId =
      aiRecommendation.gameId;

    const referee =
      aiRecommendation.proposedReferee;

    if (gameId === null || !referee) {
      setMessage("Approval blocked: missing game or referee information.", "warning");

      return;
    }

    const game = games.find(
      item => item.id === gameId
    );

    if (!game) {
      setMessage("Approval blocked: game not found.", "warning");

      return;
    }

    if (game.status === "Ref Confirmed") {
      setMessage("This game already has a confirmed assignment. Review it manually.", "warning");

      return;
    }

    // Recheck the latest local records.

    const problems =
      getAssignmentProblems(
        referee.name,
        gameId
      );

    if (problems.length > 0) {
      aiPausedRef.current = true;

      analysisGenerationRef.current += 1;

      setHalted(true);

      setRecommendationHandled(true);
      setReviewOutcome("halted");
      clearProposals();

      setView(3);

      setStopReason(
        problems.join(" ")
      );

      setMessage("Approval blocked: " +
        problems.join(" "), "warning");

      log(
        "Approval blocked by updated eligibility checks."
      );

      return;
    }

    changeAssignment(
      gameId,
      referee.name
    );

    setRecommendationHandled(true);
    setReviewOutcome("approved");

    setMessage(
      `Success: ${referee.name} was assigned to Game ${gameId}.`, "success"
    );

    log(
      aiRecommendation.disruption.type === "coach_request"
        ? `Marcus approved coach request for Game ${gameId}: ${referee.name}. Verification: ${coachReason.trim()}`
        : `Marcus approved ${referee.name} for Game ${gameId}.`
    );

    setView(1);
  }

  // ========================================
  // DECLINE RECOMMENDATION
  // ========================================

  function decline() {
    if (
      !aiRecommendation ||
      recommendationHandled ||
      halted ||
      manual ||
      analyzing ||
      analysisActiveRef.current
    ) {
      return;
    }

    setRecommendationHandled(true);
    setReviewOutcome("declined");
    clearProposals();

    setMessage(
      aiRecommendation.disruption.type === "court_delay"
        ? "Court delay recommendation declined. No schedule changes were made."
        : aiRecommendation.disruption.type === "coach_request" ? "Coach request declined. No schedule changes were made." : "AI recommendation declined. Availability reports have been retained.", "warning"
    );

    log(
      aiRecommendation.disruption.type === "court_delay"
        ? `Marcus declined the court delay for Game ${aiRecommendation.gameId}.`
        : aiRecommendation.disruption.type === "coach_request" ? `Marcus declined the coach request for Game ${aiRecommendation.gameId}.` : `Marcus declined the recommendation for Game ${aiRecommendation.gameId}.`
    );

    setView(1);
  }

  // ========================================
  // SIMULATE ERROR
  // ========================================

  function simulateError() {
    aiPausedRef.current = true;

    analysisGenerationRef.current += 1;

    analysisActiveRef.current = false;

    setAnalyzing(false);

    setHalted(true);

    setManual(false);

    setRecommendationHandled(true);
    setReviewOutcome("halted");
    clearProposals();

    setView(3);

    setStopReason(
      "Simulated error: certification cannot be verified."
    );

    setMessage(
      "Simulated certification error. AI halted.", "error"
    );

    log(
      "Simulated certification error. AI halted."
    );
  }

  // ========================================
  // TAKE MANUAL CONTROL
  // ========================================

  function takeManual() {
    aiPausedRef.current = true;

    analysisGenerationRef.current += 1;

    analysisActiveRef.current = false;

    setAnalyzing(false);

    setHalted(true);

    setManual(true);

    setRecommendationHandled(true);
    setReviewOutcome("halted");
    clearProposals();

    setSelectedRef("");

    setRestoreRef("");

    setRestoreVerified(false);

    setRestoreReason("");

    setOverrideReason("");

    setManualGameId(
      aiRecommendation?.gameId ?? null
    );

    setView(3);

    setMessage(
      "Manual mode active. AI recommendations are paused.", "warning"
    );

    log(
      "Marcus took manual control."
    );
  }

  // ========================================
  // RESTORE REFEREE AVAILABILITY
  // ========================================

  function restoreAvailability() {
    if (
      !manual ||
      !restoreRef ||
      manualGameId === null ||
      !restoreVerified ||
      !restoreReason.trim()
    ) {
      setMessage("Select a referee and game, verify availability, and enter a reason.", "warning");

      return;
    }

    const referee = referees.find(
      item => item.id === restoreRef
    );

    if (!referee) {
      setMessage("Referee record could not be found.", "warning");

      return;
    }

    const existingRecord =
      (referee.availabilityRecords ?? []).some(
        record =>
          record.gameId === manualGameId
      );

    if (!existingRecord) {
      setMessage("No recorded call-out exists for this referee and game.", "warning");

      return;
    }

    const gameId = manualGameId;

    setReferees(previous =>
      previous.map(item =>
        item.id === referee.id
          ? {
              ...item,

              availableGameIds: [
                ...new Set([
                  ...item.availableGameIds,
                  gameId
                ])
              ],

              availabilityRecords:
                (item.availabilityRecords ?? [])
                  .filter(
                    record =>
                      record.gameId !== gameId
                  )
            }
          : item
      )
    );

    // Clear the outdated recommendation.
    // Other availability records remain intact.

    setAIRecommendation(null);

    setRecommendationHandled(true);

    setSelectedRef("");

    setRestoreRef("");

    setRestoreVerified(false);

    setRestoreReason("");

    setMessage(
      `${referee.name}'s availability was manually restored for Game ${gameId}. Certification and conflict checks still apply.`, "success"
    );

    log(
      `Marcus restored availability for ${referee.name}, Game ${gameId}. Reason: ${restoreReason}`
    );
  }

  // ========================================
  // CONFIRM MANUAL ASSIGNMENT
  // ========================================

  function confirmManual() {
    if (!manual) {
      return;
    }

    if (
      manualGameId === null ||
      !selectedRef ||
      !overrideReason.trim()
    ) {
      setMessage("Select a game and referee and provide an override reason.", "warning");

      return;
    }

    if (
      !games.some(
        game => game.id === manualGameId
      )
    ) {
      setMessage("Assignment blocked: game not found.", "warning");

      return;
    }

    const problems =
      getAssignmentProblems(
        selectedRef,
        manualGameId
      );

    if (problems.length > 0) {
      setMessage("Assignment blocked: " +
        problems.join(" "), "warning");

      log(
        `Manual assignment blocked for ${selectedRef}.`
      );

      return;
    }

    changeAssignment(
      manualGameId,
      selectedRef
    );

    setRecommendationHandled(true);

    setMessage(
      `Manual assignment completed: ${selectedRef} assigned to Game ${manualGameId}. AI remains paused.`, "success"
    );

    log(
      `Marcus manually assigned ${selectedRef} to Game ${manualGameId}. Reason: ${overrideReason}`
    );

    setSelectedRef("");

    setOverrideReason("");
  }

  // ========================================
  // RESUME AI
  // ========================================

  function resumeAI() {
    analysisGenerationRef.current += 1;

    aiPausedRef.current = false;

    analysisActiveRef.current = false;

    setAnalyzing(false);

    setHalted(false);

    setManual(false);

    setAIRecommendation(null);

    setRecommendationHandled(false);
    setReviewOutcome("pending");
    clearProposals();

    setStopReason("");

    setSelectedRef("");

    setManualGameId(null);

    setRestoreRef("");

    setRestoreVerified(false);

    setRestoreReason("");

    setOverrideReason("");

    setView(1);

    // Availability records are intentionally
    // NOT reset here.

    setMessage(
      "AI resumed. Previous availability reports have been retained.", "success"
    );

    log(
      "Marcus resumed AI processing."
    );
  }

  // ========================================
  // UNDO ASSIGNMENT
  // ========================================

  function undo() {
    if (analyzing || analysisActiveRef.current) {
      setMessage("Wait until the current analysis finishes before undoing an assignment.", "warning");

      return;
    }

    const previous =
      history[history.length - 1];

    if (!previous) {
      setMessage("No previous assignment change to undo.", "warning");

      return;
    }

    // Do not restore a previous assignment
    // if its referee is no longer eligible.

    for (const game of previous.games) {
      if (
        game.status !== "Ref Confirmed" ||
        !game.referee
      ) {
        continue;
      }

      const currentGame = games.find(
        item => item.id === game.id
      );

      if (
        currentGame?.referee === game.referee &&
        currentGame.status === game.status
      ) {
        continue;
      }

      const problems =
        getAssignmentProblems(
          game.referee,
          game.id
        );

      if (problems.length > 0) {
        setMessage("Undo blocked: the previous assignment is no longer eligible.", "warning");

        return;
      }
    }

    const timingChanged = previous.games.some(old => games.some(current => current.id === old.id && (current.time !== old.time || current.date !== old.date || current.court !== old.court)));
    if (timingChanged && games.some(current => current.status === "Ref Confirmed" && previous.games.some(old => old.id === current.id && old.time !== current.time))) {
      setMessage("Undo blocked: review referee coverage before reverting the time.", "warning");
      return;
    }
    analysisGenerationRef.current += 1;

    const changedGameIds = previous.games.filter(old => games.some(current =>
      current.id === old.id && (current.referee !== old.referee || current.time !== old.time ||
        current.date !== old.date || current.court !== old.court ||
        (current.status === "Ref Confirmed") !== (old.status === "Ref Confirmed"))
    )).map(game => game.id);
    setRecentChange(changedGameIds.length ? { gameIds: changedGameIds, label: "Change undone" } : null);
    setGames(previous.games.map(game => game.status === "Ref Proposed" ? { ...game, status: "Pending Ref" } : game));
    setReviewOutcome("undone");

    // Restore assignment records only.
    // Never erase newer availability reports.

    setReferees(current =>
      current.map(referee => {
        const oldRecord =
          previous.referees.find(
            item => item.id === referee.id
          );

        return {
          ...referee,

          assignedGameIds:
            oldRecord
              ? [...oldRecord.assignedGameIds]
              : referee.assignedGameIds
        };
      })
    );

    setHistory(previousHistory =>
      previousHistory.slice(0, -1)
    );

    setRecommendationHandled(true);

    setMessage(
      timingChanged ? "Last court delay undone. Availability must be verified again." : "Last assignment undone. Availability reports have been retained.", "warning"
    );

    log(
      timingChanged ? "Marcus undid the last court delay." : "Marcus undid the last assignment."
    );
  }

  // ========================================
  // CHART DATA
  // ========================================

  const confirmed = games.filter(
    game =>
      game.status === "Ref Confirmed"
  ).length;

  const pending = games.filter(
    game =>
      game.status === "Pending Ref"
  ).length;

  const proposed = games.filter(
    game =>
      game.status === "Ref Proposed"
  ).length;

  const isCoachRequest = aiRecommendation?.disruption.type === "coach_request";
  const coachRequest = aiRecommendation?.proposedCoachRequest;
  function coachApprovalReady(): boolean {
    const c = aiRecommendation?.proposedCoachRequest;
    const candidate = aiRecommendation?.proposedReferee;
    if (!c || !candidate || c.status !== "proposed" || c.requiresApproval !== true ||
        c.requiresHumanReview !== true || c.stopReason || c.gameId === null ||
        c.gameId !== aiRecommendation?.gameId || c.proposedReferee?.id !== candidate.id ||
        c.requestChecks.some(check => check.status === "blocking") ||
        c.fairnessConcerns.some(concern => concern !== "personal_preference") ||
        !coachOriginalReviewed || !coachEligibilityReviewed || !coachFairnessReviewed || !coachReason.trim() ||
        courtSnapshot.current !== JSON.stringify({ games: currentGameRecords, referees })) return false;
    const live = referees.find(ref => ref.id === candidate.id);
    const game = games.find(g => g.id === c.gameId);
    return !!live && !!game && game.status !== "Ref Confirmed" && !game.referee &&
      getAssignmentProblems(live.name, c.gameId).length === 0 &&
      (c.requestedCertificationLevel === null || (live.certificationLevel !== null && live.certificationLevel >= c.requestedCertificationLevel));
  }
  const isCourtDelay = aiRecommendation?.disruption.type === "court_delay";
  const courtDelay = aiRecommendation?.proposedCourtDelay;
  const reviewLabel = halted ? "Assignment halted" : analyzing ? "Analysis in progress" : ({
    pending: isCourtDelay ? "Proposed court delay" : isCoachRequest ? "Proposed coach request" : "Proposed match", approved: isCourtDelay ? "Court delay approved" : isCoachRequest ? "Coach request approved" : "Recommendation approved", declined: isCourtDelay ? "Court delay declined" : isCoachRequest ? "Coach request declined" : "Recommendation declined", undone: isCourtDelay ? "Schedule change undone" : "Assignment undone", halted: "Assignment halted", outdated: "Recommendation outdated"
  }[reviewOutcome]);

  const canApprove =
    aiRecommendation?.status === "proposed" &&
    !recommendationHandled &&
    !halted &&
    !manual &&
    !analyzing &&
    (isCourtDelay ? !!courtDelay && courtDelay.status === "proposed" &&
      !courtDelay.conflictChecks.some(check => check.severity === "blocking") &&
      courtVerified && coverageReviewed && !!delayReason.trim() &&
      courtSnapshot.current === JSON.stringify({ games: currentGameRecords, referees })
      : isCoachRequest ? coachApprovalReady() : games.some(game => game.id === aiRecommendation.gameId && game.status !== "Ref Confirmed"));

  const canDecline =
    aiRecommendation?.status === "proposed" &&
    !recommendationHandled &&
    !halted &&
    !manual &&
    !analyzing;

  const unavailableReferees =
    aiRecommendation?.allUnavailableReferees ??
    [];

  const currentGeneration =
    analysisGenerationRef.current;

  const restorableReferees =
    referees.filter(
      referee =>
        (referee.availabilityRecords ?? []).some(
          record =>
            record.gameId === manualGameId
        )
    );

  // ========================================
  // ELIGIBILITY CHECK DISPLAY
  // ========================================

  function renderSchedulingTransparency() {
    return (
      <details className="source-snippet-box" key={aiRecommendation?.id ?? "no-analysis"}>
        <summary style={{ cursor: "pointer", fontWeight: 600 }}>What did the AI check?</summary>
        <p className="muted-copy">The language model interprets the message; the scheduling engine evaluates recorded rules. Checks depend on the request and may stop early when information is missing.</p>
        {aiRecommendation ? <>
          <strong>REPORTED CHECKS AND EVIDENCE</strong>
          {recommendationHandled && <p className="muted-copy">Historical analysis — not a new verification.</p>}
          {aiRecommendation.evidence.length ? <ul>{aiRecommendation.evidence.map((item, i) => <li key={i}>{item}</li>)}</ul> : <p>No verified evidence returned.</p>}
          {aiRecommendation.warnings.length > 0 && <><strong>WARNINGS</strong><ul>{aiRecommendation.warnings.map((item, i) => <li key={i}>{item}</li>)}</ul></>}
          {aiRecommendation.stopReason && <p><strong>Stop reason:</strong> {aiRecommendation.stopReason}</p>}
          <button type="button" className="text-btn" onClick={() => setView(2)}>View full explanation</button>
        </> : <p>Submit an update to see the evidence for that request.</p>}
        <p><strong>NOT AUTOMATICALLY VERIFIED</strong></p>
        <ul>
          <li>Travel time between locations and required rest periods.</li>
          <li>Real-time referee availability and court access.</li>
          <li>Experience history and unrecorded league policies.</li>
        </ul>
        <p className="muted-copy">Human review is required before schedule changes. Confidence is not a guarantee of accuracy.</p>
      </details>
    );
  }

  function renderCourtDelay(showVerification = false) {
    if (!isCourtDelay) return null;
    if (!courtDelay) return <p className="muted-copy">No verified court adjustment is available.</p>;
    return <div className="source-snippet-box">
      <strong>COURT {courtDelay.court} — {courtDelay.delayMinutes} MINUTE DELAY</strong>
      {courtDelay.scheduleChanges.map(change => <div key={change.gameId}>
        <p><strong>Game {change.gameId} — {change.teams}</strong></p>
        <p>Original: {change.originalTime} – {change.originalEndTime}</p>
        <p>Proposed: {change.proposedTime} – {change.proposedEndTime}</p>
        <p>Duration: {change.durationMinutes} minutes</p>
      </div>)}
      {recommendationHandled && <p className="muted-copy">Historical proposal — no longer active. Times and checks below describe the original recommendation.</p>}
      <strong>SCHEDULING CHECKS</strong>
      {courtDelay.evidence.map((item, i) => <p key={i}>{item}</p>)}
      {courtDelay.conflictChecks.map((check, i) => <p key={i} style={{color: check.severity === "blocking" ? "#c53030" : "#975a16"}}>{check.severity === "blocking" ? "Blocking: " : "Warning: "}{check.description}</p>)}
      {courtDelay.warnings.map((warning, i) => <p key={i} style={{color: "#975a16"}}>{warning}</p>)}
      {showVerification && !recommendationHandled && !halted && !manual && !analyzing && courtDelay.status === "proposed" && <div className="manual-controls">
        <strong>HUMAN VERIFICATION REQUIRED</strong>
        <label><input type="checkbox" checked={courtVerified} onChange={e => setCourtVerified(e.target.checked)} /> I verified court access at the proposed time.</label>
        <label><input type="checkbox" checked={coverageReviewed} onChange={e => setCoverageReviewed(e.target.checked)} /> I reviewed referee coverage and understand it remains pending.</label>
        <label htmlFor="delay-verification-details">Verification details</label>
        <textarea id="delay-verification-details" value={delayReason} onChange={e => setDelayReason(e.target.value)} rows={3} style={{ width: "100%", font: "inherit", fontWeight: 400 }} placeholder="Describe how court access and referee coverage were reviewed." />
      </div>}
    </div>;
  }

  function renderCoachRequest(showVerification = false) {
    if (!isCoachRequest) return null;
    if (!coachRequest) return <p className="muted-copy">Coach request details require manual review.</p>;
    const c = coachRequest;
    return <div className="source-snippet-box">
      <strong>COACH REQUEST REVIEW</strong>
      <p>Request: {c.request.requestType.replace(/_/g, " ")}</p>
      <p>Original message: {aiRecommendation?.disruption.originalMessage}</p>
      <p>League minimum: {c.minimumCertificationLevel === null ? "Unverified" : `Level ${c.minimumCertificationLevel}`}</p>
      <p>Coach certification preference: {c.requestedCertificationLevel === null ? "Not specified" : `Level ${c.requestedCertificationLevel}`}</p>
      <p>Requested referee: {c.request.requestedRefereeName ?? "Not specified"}</p>
      <p>Recommended referee: {c.proposedReferee?.name ?? "None"}</p>
      <p>Certification: {c.proposedReferee?.certificationLevel ?? "Unverified"}</p>
      <p className="muted-copy">Coach preferences are advisory, not league requirements.</p>
      <strong>ELIGIBILITY AND FAIRNESS CHECKS</strong>
      {c.requestChecks.map((check, i) => <p key={i} style={{color: check.status === "blocking" ? "#c53030" : check.status === "warning" ? "#975a16" : "inherit"}}>{check.status}: {check.description}</p>)}
      {c.fairnessConcerns.map(concern => <p key={concern} style={{color: "#975a16"}}>Fairness concern: {concern.replace(/_/g, " ")}</p>)}
      {showVerification && !recommendationHandled && !halted && !manual && !analyzing && c.status === "proposed" && <div className="manual-controls">
        <strong>HUMAN VERIFICATION REQUIRED</strong>
        <label><input type="checkbox" checked={coachOriginalReviewed} onChange={e => setCoachOriginalReviewed(e.target.checked)} /> I reviewed the original coach request.</label>
        <label><input type="checkbox" checked={coachEligibilityReviewed} onChange={e => setCoachEligibilityReviewed(e.target.checked)} /> I verified qualifications and availability.</label>
        <label><input type="checkbox" checked={coachFairnessReviewed} onChange={e => setCoachFairnessReviewed(e.target.checked)} /> I reviewed fairness and favoritism.</label>
        <label htmlFor="coach-verification-details">Verification details</label>
        <textarea id="coach-verification-details" value={coachReason} onChange={e => setCoachReason(e.target.value)} rows={3} style={{width: "100%", font: "inherit"}} placeholder="Explain why this request is appropriate and fair." />
      </div>}
    </div>;
  }

  function renderEligibilityChecks() {
    if (
      !aiRecommendation ||
      aiRecommendation.eligibilityChecks.length === 0
    ) {
      return null;
    }

    return (
      <div className="source-snippet-box">

        <strong>
          {isCoachRequest ? "LEAGUE ELIGIBILITY AND PREFERENCE MATCH" : "REFEREE ELIGIBILITY CHECKS"}
        </strong>

        {aiRecommendation.eligibilityChecks.map(
          check => (

            <div
              key={check.refereeId}

              style={{
                marginTop: "12px",
                paddingBottom: "10px",
                borderBottom:
                  "1px solid #e2e8f0"
              }}
            >

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",

                  color: check.eligible
                    ? "#38a169"
                    : "#c53030"
                }}
              >

                {check.eligible ? (
                  <CheckCircle2 size={16} />
                ) : (
                  <XCircle size={16} />
                )}

                <strong>
                  {check.refereeName}
                </strong>

                <span>

                  {check.eligible
                    ? "— Eligible"
                    : isCoachRequest ? "— Not selected (see reasons)" : "— Excluded"}

                </span>

              </div>

              {check.reasons.map(
                (reason, index) => (

                  <p
                    key={index}

                    style={{
                      fontSize: "0.8rem",
                      margin: "5px 0 0 24px"
                    }}
                  >

                    {reason}

                  </p>

                )
              )}

            </div>

          )
        )}

      </div>
    );
  }

  // ========================================
  // AVAILABILITY SUMMARY DISPLAY
  // ========================================

  function renderAvailabilitySummary() {
    if (!aiRecommendation) {
      return null;
    }

    return (
      <>

        {aiRecommendation
          .previouslyUnavailableReferees
          .length > 0 && (

          <p>

            <strong>
              Previously Unavailable:
            </strong>{" "}

            {aiRecommendation
              .previouslyUnavailableReferees
              .join(", ")}

          </p>

        )}

        {aiRecommendation
          .disruption.refereeNames.length > 0 && (

          <p>

            <strong>
              Reported in Current Message:
            </strong>{" "}

            {aiRecommendation
              .disruption.refereeNames
              .join(", ")}

          </p>

        )}

        {unavailableReferees.length > 0 && (

          <p>

            <strong>
              All Recorded Unavailable Referees:
            </strong>{" "}

            {unavailableReferees.join(", ")}

          </p>

        )}

      </>
    );
  }

  // ========================================
  // APPLICATION INTERFACE
  // ========================================

  return (
    <>

      {/* HEADER NAVIGATION */}

      <header className="top-nav">

        <div className="brand">

          <h1>
            BJBL LEAGUE COORDINATOR DASHBOARD
          </h1>

          <span className="subtitle">

            BJBL Weekend Operations Assistant
            | Powered by {AI_PROVIDER}

          </span>

        </div>

        <nav
          className="view-switcher"
          aria-label="Dashboard views"
        >

          <button
            className={`nav-btn ${
              view === 1 ? "active" : ""
            }`}

            onClick={() => setView(1)}
          >

            1. Normal Case (Pg 1)

          </button>

          <button
            className={`nav-btn ${
              view === 2 ? "active" : ""
            }`}

            onClick={() => setView(2)}
          >

            2. Explanation (Pg 2)

          </button>

          <button
            className={`nav-btn ${
              view === 3 ? "active" : ""
            }`}

            onClick={() => setView(3)}
          >

            3. Stop Condition (Pg 3)

          </button>

          <button
            className="nav-btn error-trigger"
            onClick={simulateError}
          >

            Simulate Error

          </button>

          <button
            className="nav-btn error-trigger"
            onClick={takeManual}
          >

            Stop AI

          </button>

        </nav>

      </header>

      {/* STOP CONDITION BANNER */}

      {halted && (

        <div className="stop-banner">

          <div className="banner-content">

            <strong>

              <AlertTriangle size={18} />

              {manual
                ? "MANUAL CONTROL ACTIVE — AI PAUSED"
                : "STOP CONDITION — ASSIGNMENT HALTED"}

            </strong>

            {!manual && (

              <button onClick={takeManual}>

                TAKE MANUAL CONTROL

              </button>

            )}

          </div>

        </div>

      )}

      {/* NOTIFICATION MESSAGE */}

      {message && (

        <div
          className={`flash-alert flash-${noticeKind}`}
          role={noticeKind === "error" ? "alert" : "status"}
        >

          {message}

        </div>

      )}

      {/* MAIN DASHBOARD */}

      <main className="main-container">

        {/* LEFT COLUMN */}

        <section className="left-column">

          {/* SCHEDULE GRID */}

          <div className="panel">

            <div className="panel-heading">

              <h2>SCHEDULE GRID</h2>

              <button
                className="text-btn"

                disabled={analyzing}

                onClick={undo}
              >

                <RotateCcw size={14} />

                Undo

              </button>

            </div>

            <h3>

              UPCOMING GAMES — WEEK 7
              (Oct 28-30)

            </h3>

            <div className="table-responsive">

              <table className="schedule-table">

                <thead>

                  <tr>

                    <th>GAME ID</th>
                    <th>DATE</th>
                    <th>TIME</th>
                    <th>COURT</th>
                    <th>TEAMS</th>
                    <th>GAME STATUS</th>
                    <th>ACTION</th>

                  </tr>

                </thead>

                <tbody>

                  {games.map(game => (

                    <tr
                      key={game.id}

                      className={
                        game.id ===
                          aiRecommendation?.gameId ||
                        game.id === 703
                          ? "highlight-row"
                          : ""
                      }
                    >

                      <td>{game.id}</td>
                      <td>{game.date}</td>

                      <td>{game.time}</td>

                      <td>{game.court}</td>

                      <td>{game.teams}</td>

                      <td>

                        <span
                          className={`status-badge ${
                            game.status === "Pending Ref"
                              ? "pending"
                              : game.status === "Ref Confirmed"
                              ? "confirmed"
                              : "proposed"
                          }`}
                        >

                          {game.status}

                        </span>

                        {recentChange?.gameIds.includes(game.id) && (
                          <div style={{ marginTop: "6px", padding: "5px 8px", borderLeft: "3px solid #276749", background: "#e6f4ea", color: "#22543d", fontSize: "0.75rem", fontWeight: 600 }}>
                            {recentChange.label} — latest change
                          </div>
                        )}

                        {game.referee && (

                          <div
                            style={{
                              fontSize: "0.75rem",
                              marginTop: "5px"
                            }}
                          >

                            {game.referee}

                          </div>

                        )}

                        {game.referee &&
                          availabilityRecords.some(
                            record =>
                              record.gameId === game.id &&
                              normalizeName(
                                record.refereeName
                              ) ===
                              normalizeName(
                                game.referee!
                              )
                          ) && (

                            <div
                              style={{
                                color: "#c53030",
                                fontSize: "0.75rem"
                              }}
                            >

                              Assigned referee reported
                              unavailable — review required.

                            </div>

                          )}

                      </td>

                      <td>

                        {game.id === aiRecommendation?.gameId && !recommendationHandled && !isCourtDelay && !isCoachRequest ? (

                          <div className="inline-actions">

                            <button
                              className="action-btn approve"

                              disabled={
                                !canApprove ||
                                aiRecommendation?.gameId !==
                                  game.id
                              }

                              onClick={approve}
                            >

                              APPROVE

                            </button>

                            <button
                              className="action-btn"

                              onClick={() =>
                                setView(2)
                              }
                            >

                              Details

                            </button>

                          </div>

                        ) : (

                          <button
                            className="action-btn"

                            onClick={() =>
                              setMessage(
                                `${game.teams}: contact and management features are not connected yet.`
                              )
                            }
                          >

                            {game.status === "Pending Ref"
                              ? "Manage"
                              : "Contact"}

                          </button>

                        )}

                      </td>

                    </tr>

                  ))}

                </tbody>

              </table>

            </div>

          </div>

          {/* GAME STATUS AND EVENT LOG */}

          <div className="overview-grid">

            <GameStatusChart
              confirmed={confirmed}
              pending={pending}
              proposed={proposed}
              recordedCallouts={availabilityRecords.length}
            />

            {/* EVENT LOG */}

            <div className="panel">

              <h2>EVENT LOG</h2>

              <div
                style={{
                  maxHeight: "280px",
                  overflowY: "auto"
                }}
              >

                <table className="schedule-table event-table">

                  <thead>

                    <tr>
                      <th>Time / Event</th>
                    </tr>

                  </thead>

                  <tbody>

                    {events.map((event, index) => (

                      <tr key={index}>

                        <td>{event}</td>

                      </tr>

                    ))}

                  </tbody>

                </table>

              </div>

            </div>

          </div>

          {/* REFEREE AVAILABILITY LOG */}

          <div className="panel">

            <h2>
              REFEREE AVAILABILITY LOG
            </h2>

            <p className="muted-copy">

              Current session records.
              Call-outs remain active until
              Marcus verifies and restores
              availability.

            </p>

            {availabilityRecords.length === 0 ? (

              <p className="muted-copy">

                No referee call-outs recorded.

              </p>

            ) : (

              <div className="table-responsive">

                <table className="schedule-table">

                  <thead>

                    <tr>

                      <th>REFEREE</th>

                      <th>GAME</th>

                      <th>REPORTED AT</th>

                      <th>AVAILABILITY</th>

                    </tr>

                  </thead>

                  <tbody>

                    {availabilityRecords.map(
                      record => (

                        <tr
                          key={`${record.refereeId}-${record.gameId}`}
                        >

                          <td>

                            {record.refereeName}

                          </td>

                          <td>

                            {record.gameId}

                          </td>

                          <td>

                            {new Date(
                              record.reportedAt
                            ).toLocaleTimeString()}

                          </td>

                          <td>

                            <span className="status-badge pending">

                              Unavailable

                            </span>

                          </td>

                        </tr>

                      )
                    )}

                  </tbody>

                </table>

              </div>

            )}

          </div>

          {/* AI MESSAGE INPUT */}

          {!halted && !manual && (

            <AIMessageInput

              key={currentGeneration}

              games={currentGameRecords}

              referees={referees}

              disabled={halted || manual}

              onAnalysisStart={() =>
                startAnalysis(
                  currentGeneration
                )
              }

              onRecommendation={recommendation =>
                handleRecommendation(
                  recommendation,
                  currentGeneration
                )
              }

              onAnalysisError={error =>
                handleAnalysisError(
                  error,
                  currentGeneration
                )
              }

            />

          )}

          {/* AI ANALYSIS RESULT */}

          {aiRecommendation && (

            <div className="panel">

              <h2>AI ANALYSIS RESULT</h2>

              <p>

                <strong>Issue:</strong>{" "}

                {aiRecommendation.disruption.summary}

              </p>

              <p>

                <strong>Game ID:</strong>{" "}

                {aiRecommendation.gameId ??
                  "Unverified"}

              </p>

              {renderAvailabilitySummary()}
              {renderCourtDelay()}
               {renderCoachRequest()}

              {!isCourtDelay && !isCoachRequest && <p>

                <strong>
                  Recommended Referee:
                </strong>{" "}

                {aiRecommendation.proposedReferee?.name ??
                  "No verified replacement"}

              </p>}

              <p>

                <strong>Confidence:</strong>{" "}

                {aiRecommendation.confidence}

              </p>

              <p>

                <strong>Status:</strong>{" "}

                {reviewLabel}

              </p>

              <p>

                {aiRecommendation.explanation}

              </p>

              {aiRecommendation.evidence.filter(item => !isCourtDelay || !courtDelay || !courtDelay.evidence.includes(item)).map(
                (item, index) => (

                  <p key={index}>

                    ✓ {item}

                  </p>

                )
              )}

              {aiRecommendation.warnings.filter(item => !isCourtDelay || !courtDelay || (!courtDelay.warnings.includes(item) && !courtDelay.conflictChecks.some(check => check.description === item))).map(
                (warning, index) => (

                  <p
                    key={index}

                    style={{
                      color: "#c05621"
                    }}
                  >

                    Warning: {warning}

                  </p>

                )
              )}

              {renderEligibilityChecks()}

              {aiRecommendation.stopReason && (

                <p
                  role="alert"

                  style={{
                    color: "#c53030"
                  }}
                >

                  <strong>

                    STOP CONDITION:

                  </strong>{" "}

                  {aiRecommendation.stopReason}

                </p>

              )}

              <p className="muted-copy">

                {recommendationHandled
                  ? "This recommendation is no longer active."
                  : "This is a recommendation only. No automatic schedule change has been made."}

              </p>

            </div>

          )}

        </section>

        {/* RIGHT COLUMN */}

        <aside className="right-column">

          {view === 2 ? (

            /* PAGE 2 — EXPLANATION */

            <div className="panel">

              <h2>
                AI MATCHING EXPLANATION
              </h2>

              {aiRecommendation ? (

                <>

                  <div className="confidence-banner-box">

                    <strong>

                      CONFIDENCE:{" "}

                      {aiRecommendation.confidence.toUpperCase()}

                    </strong>

                    <br />

                    <small>

                      {isCourtDelay ? "Based on recorded scheduling checks, not a measured probability or confirmation of real-world court access or referee coverage. Review the original message before deciding." : "Based on recorded eligibility checks, not a measured probability or a guarantee that the message was interpreted correctly. Review the original message before deciding."}

                    </small>

                  </div>

                  {(!isCourtDelay || !courtDelay || aiRecommendation.evidence.some(item => !courtDelay.evidence.includes(item))) && <div className="criteria">

                    <strong>

                      {isCourtDelay ? "COURT SCHEDULING CRITERIA" : "REFEREE MATCHING CRITERIA"}

                    </strong>

                    {aiRecommendation.evidence.length === 0 && (
                      <p className="muted-copy">No verified recommendation is available. Review the explanation and any eligibility checks below.</p>
                    )}
                    {aiRecommendation.evidence.filter(item => !isCourtDelay || !courtDelay || !courtDelay.evidence.includes(item)).map(
                      (item, index) => (

                        <p key={index}>

                          ✓ {item}

                        </p>

                      )
                    )}

                  </div>}

                  <div className="source-snippet-box">

                    <strong>

                      AI EXPLANATION:

                    </strong>

                    <p>

                      {aiRecommendation.explanation}

                    </p>

                  </div>

                  <div className="source-snippet-box">

                    <strong>

                      ORIGINAL MESSAGE:

                    </strong>

                    <p>

                      {aiRecommendation
                        .disruption.originalMessage}

                    </p>

                  </div>

                  <div className="source-snippet-box">

                    <strong>

                      AVAILABILITY HISTORY

                    </strong>

                    {renderAvailabilitySummary()}

                  </div>

                  {renderCourtDelay(true)}
                   {renderCoachRequest(true)}
                  {renderEligibilityChecks()}

                  {aiRecommendation.stopReason && (

                    <p
                      style={{
                        color: "#c53030"
                      }}
                    >

                      {aiRecommendation.stopReason}

                    </p>

                  )}

                  <div className="card-actions">

                    <button
                      className="btn-approve"

                      disabled={!canApprove}

                      onClick={approve}
                    >

                      {isCourtDelay ? "APPROVE DELAY" : isCoachRequest ? "APPROVE REQUEST" : "APPROVE GAME"}

                    </button>

                    <button
                      className="btn-decline"

                      disabled={!canDecline}

                      onClick={decline}
                    >

                      {isCourtDelay ? "DECLINE DELAY" : "DECLINE GAME"}

                    </button>

                  </div>

                </>

              ) : (

                <p className="muted-copy">

                  Analyze a scheduling update first
                  to view the AI's explanation.

                </p>

              )}

              <button
                className="back-link"

                onClick={() => setView(1)}
              >

                ← Back to Dashboard

              </button>

            </div>

          ) : view === 3 ? (

            /* PAGE 3 — STOP CONDITION */

            <div className="panel">

              <h2>UNDO / OVERRIDE</h2>

              <div className="confidence-banner-box">

                <strong>

                  {manual
                    ? "MANUAL MODE ACTIVE"
                    : halted
                    ? "ASSIGNMENT HALTED"
                    : "STOP CONDITION DEMO"}

                </strong>

                <br />

                <small>

                  {stopReason ||
                    "Certification or availability may require verification."}

                </small>

              </div>

              <p className="muted-copy">

                The AI cannot automatically approve
                or broadcast schedule changes.
                Marcus must review the issue.

              </p>

              {renderSchedulingTransparency()}

              {availabilityRecords.length > 0 && (

                <div className="source-snippet-box">

                  <strong>

                    RECORDED UNAVAILABLE REFEREES

                  </strong>

                  {availabilityRecords.map(record => (

                    <p
                      key={`${record.refereeId}-${record.gameId}`}

                      style={{
                        color: "#c53030"
                      }}
                    >

                      ✕ {record.refereeName}
                      {" — Game "}
                      {record.gameId}

                    </p>

                  ))}

                </div>

              )}

              {!manual && (

                <button
                  className="btn-decline wide"

                  onClick={takeManual}
                >

                  TAKE MANUAL CONTROL

                </button>

              )}

              {manual && (

                <div className="manual-controls">

                  <label htmlFor="manual-game">

                    SELECT GAME

                  </label>

                  <select
                    id="manual-game"

                    value={manualGameId ?? ""}

                    onChange={event => {
                      setManualGameId(
                        event.target.value
                          ? Number(event.target.value)
                          : null
                      );

                      setSelectedRef("");

                      setRestoreRef("");

                      setRestoreVerified(false);

                      setRestoreReason("");
                    }}
                  >

                    <option value="">

                      Select a game

                    </option>

                    {currentGameRecords.map(game => (

                      <option
                        key={game.id}
                        value={game.id}
                      >

                        Game {game.id} — {game.teams}

                      </option>

                    ))}

                  </select>

                  <label
                    htmlFor="ref-pool"

                    style={{
                      marginTop: "15px"
                    }}
                  >

                    REFEREE POOL

                  </label>

                  <select
                    id="ref-pool"

                    value={selectedRef}

                    disabled={manualGameId === null}

                    onChange={event =>
                      setSelectedRef(
                        event.target.value
                      )
                    }
                  >

                    <option value="">

                      Select a referee

                    </option>

                    {referees.map(referee => {
                      const problems =
                        manualGameId === null
                          ? ["Select a game first."]
                          : getAssignmentProblems(
                              referee.name,
                              manualGameId
                            );

                      return (
                        <option
                          key={referee.id}

                          value={referee.name}

                          disabled={problems.length > 0}
                        >

                          {referee.name}

                          {problems.length > 0
                            ? " — Not eligible"
                            : " — Eligible"}

                        </option>
                      );
                    })}

                  </select>

                  <label
                    htmlFor="override-reason"

                    style={{
                      marginTop: "15px"
                    }}
                  >

                    REASON FOR MANUAL ASSIGNMENT

                  </label>

                  <textarea
                    id="override-reason"

                    value={overrideReason}

                    onChange={event =>
                      setOverrideReason(
                        event.target.value
                      )
                    }

                    placeholder="Explain why you selected this referee."

                    rows={3}

                    style={{
                      width: "100%",
                      padding: "9px",
                      border: "1px solid #e2e8f0",
                      borderRadius: "5px",
                      font: "inherit"
                    }}
                  />

                  {manualGameId !== null &&
                    !referees.some(
                      referee =>
                        getAssignmentProblems(
                          referee.name,
                          manualGameId
                        ).length === 0
                    ) && (

                      <p
                        role="alert"

                        style={{
                          color: "#c53030"
                        }}
                      >

                        No eligible referees remain.
                        Verify updated league records
                        before making an assignment.

                      </p>

                    )}

                  <button
                    className="btn-approve wide"

                    disabled={
                      !selectedRef ||
                      manualGameId === null ||
                      !overrideReason.trim()
                    }

                    onClick={confirmManual}
                  >

                    CONFIRM MANUAL ASSIGNMENT

                  </button>

                  {/* RESTORE AVAILABILITY */}

                  {restorableReferees.length > 0 && (

                    <div
                      className="source-snippet-box"

                      style={{
                        marginTop: "20px"
                      }}
                    >

                      <strong>

                        RESTORE REFEREE AVAILABILITY

                      </strong>

                      <p className="muted-copy">

                        Only restore availability
                        after directly confirming
                        that the referee can attend
                        the selected game.

                      </p>

                      <select
                        aria-label="Referee to restore"

                        value={restoreRef}

                        onChange={event => {
                          setRestoreRef(
                            event.target.value
                          );

                          setRestoreVerified(false);
                        }}
                      >

                        <option value="">

                          Select unavailable referee

                        </option>

                        {restorableReferees.map(
                          referee => (

                            <option
                              key={referee.id}

                              value={referee.id}
                            >

                              {referee.name}

                            </option>

                          )
                        )}

                      </select>

                      <label
                        htmlFor="restore-reason"

                        style={{
                          marginTop: "12px"
                        }}
                      >

                        VERIFICATION DETAILS

                      </label>

                      <textarea
                        id="restore-reason"

                        value={restoreReason}

                        onChange={event =>
                          setRestoreReason(
                            event.target.value
                          )
                        }

                        placeholder="Example: Referee confirmed availability by phone."

                        rows={3}

                        style={{
                          width: "100%",
                          padding: "9px",
                          border: "1px solid #e2e8f0",
                          borderRadius: "5px",
                          font: "inherit"
                        }}
                      />

                      <label
                        style={{
                          display: "flex",
                          alignItems: "flex-start",
                          gap: "8px",
                          marginTop: "12px"
                        }}
                      >

                        <input
                          type="checkbox"

                          checked={restoreVerified}

                          onChange={event =>
                            setRestoreVerified(
                              event.target.checked
                            )
                          }
                        />

                        I have directly verified
                        this referee's availability.

                      </label>

                      <button
                        className="btn-approve wide"

                        disabled={
                          !restoreRef ||
                          !restoreVerified ||
                          !restoreReason.trim()
                        }

                        onClick={restoreAvailability}
                      >

                        RESTORE AVAILABILITY

                      </button>

                    </div>

                  )}

                  <button
                    className="btn-decline wide"

                    onClick={resumeAI}
                  >

                    RESUME AI

                  </button>

                </div>

              )}

              <button
                className="back-link"

                onClick={() => setView(1)}
              >

                ← Back to Dashboard

              </button>

            </div>

          ) : (

            /* PAGE 1 — NORMAL CASE */

            <div className="panel">

              <h2>AI REF ASSISTANT</h2>

              <p className="muted-copy">

                The REF Assistant helps youth sports
                league coordinators schedule matches,
                analyze incoming updates, and recommend
                referee assignments.

              </p>

              {renderSchedulingTransparency()}

              <div className="proposed-card">

                {analyzing ? (

                  <>

                    <div className="small-heading">

                      ANALYZING NEW UPDATE

                    </div>

                    <p>

                      Checking current and previous
                      referee availability records.

                    </p>

                    <p className="muted-copy">

                      Previous recommendations
                      cannot be approved.

                    </p>

                  </>

                ) : aiRecommendation ? (

                  <>

                    <div className="small-heading">

                      {reviewLabel.toUpperCase()}

                      {" — GAME ID "}

                      {aiRecommendation.gameId ??
                        "Unknown"}

                    </div>

                    {renderCourtDelay(true)}
                   {renderCoachRequest(true)}
                    {!isCourtDelay && !isCoachRequest && <>
                    <p>

                      <strong>Referee:</strong>{" "}

                      {aiRecommendation.proposedReferee?.name ??
                        "No verified replacement"}

                    </p>

                    <p>

                      <strong>

                        Certification:

                      </strong>{" "}

                      {aiRecommendation.proposedReferee
                        ?.certificationLevel != null
                        ? `Level ${
                            aiRecommendation.proposedReferee
                              .certificationLevel
                          }`
                        : "Unverified"}

                    </p>

                    </>}
                    {renderAvailabilitySummary()}

                    <div className="confidence-display">

                      <span>

                        Confidence:

                      </span>

                      <strong
                        style={{
                          color:
                            aiRecommendation.confidence === "high"
                              ? "#38a169"
                              : aiRecommendation.confidence === "medium"
                              ? "#dd6b20"
                              : "#e53e3e"
                        }}
                      >

                        {aiRecommendation.confidence.toUpperCase()}

                      </strong>

                    </div>

                    <p className="muted-copy">{isCourtDelay ? "Confidence reflects recorded scheduling checks, not confirmation of real-world court access or referee coverage." : "Confidence reflects recorded eligibility, not a guarantee of correct interpretation or current real-world availability."}</p>
                    <p className="why">

                      <strong>

                        {aiRecommendation.status === "halted"
                          ? "WHY DID THE AI STOP?"
                          : isCourtDelay ? "WHY THIS DELAY?" : isCoachRequest ? "WHY THIS REQUEST?" : "WHY THIS REFEREE?"}

                      </strong>

                      <br />

                      {aiRecommendation.explanation}

                    </p>

                    {aiRecommendation.stopReason && (

                      <p
                        style={{
                          color: "#c53030"
                        }}
                      >

                        {aiRecommendation.stopReason}

                      </p>

                    )}

                    {recommendationHandled && (

                      <p className="muted-copy">

                        {reviewLabel}. This recommendation is no longer active.

                      </p>

                    )}

                    <div className="card-actions">

                      <button
                        className="btn-approve"

                        disabled={!canApprove}

                        onClick={approve}
                      >

                        <CheckCircle2 size={15} />

                        {isCourtDelay ? "APPROVE DELAY" : isCoachRequest ? "APPROVE REQUEST" : "APPROVE"}

                      </button>

                      <button
                        className="btn-decline"

                        disabled={!canDecline}

                        onClick={decline}
                      >

                        DECLINE

                      </button>

                    </div>

                    <button
                      className="back-link"

                      onClick={() => setView(2)}
                    >

                      View Explanation →

                    </button>

                    {aiRecommendation.draftMessage &&
                      !recommendationHandled &&
                      !halted && (

                        <div className="source-snippet-box">

                          <strong>

                            DRAFT MESSAGE

                          </strong>

                          <p>

                            {aiRecommendation.draftMessage}

                          </p>

                          <small>

                            Preview only.
                            No message has been sent.

                          </small>

                        </div>

                      )}

                  </>

                ) : (

                  <>

                    <div className="small-heading">

                      {halted
                        ? "AI PROCESSING PAUSED"
                        : "WAITING FOR SCHEDULING UPDATE"}

                    </div>

                    <p>

                      {halted
                        ? "Resume AI processing from the manual control screen."
                        : "Enter a referee call-out, court delay, or coach request in the AI Message Analysis panel."}

                    </p>

                    <p className="muted-copy">

                      {AI_PROVIDER} will analyze the update
                      using the current session's
                      referee availability records.

                    </p>

                  </>

                )}

              </div>

            </div>

          )}

        </aside>

      </main>

    </>
  );
}
