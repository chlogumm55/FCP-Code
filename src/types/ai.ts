
export type DisruptionType =
  | "referee_callout"
  | "court_delay"
  | "coach_request"
  | "unknown";

export type ConfidenceLevel =
  | "high"
  | "medium"
  | "low";

// ==========================================
// AVAILABILITY TRACKING
// ==========================================

export interface AvailabilityRecord {
  refereeId: string;
  refereeName: string;
  gameId: number;
  reportedAt: string;
  sourceMessage: string;
}

// ==========================================
// REFEREE AND GAME DATA
// ==========================================

export interface Referee {
  id: string;
  name: string;
  certificationLevel: number | null;
  availableGameIds: number[];
  assignedGameIds: number[];
  active: boolean;

  availabilityRecords?: AvailabilityRecord[];
}

export interface GameInfo {
  id: number;
  date: string;
  time: string;
  court: number;
  teams: string;
  division: string;
  minimumCertificationLevel: number;
  assignedRefereeId: string | null;

  // Scheduled game duration in minutes.

  durationMinutes?: number;
}

// ==========================================
// COACH REQUEST TYPES
// ==========================================

export type CoachRequestType =
  | "certification_preference"
  | "specific_referee"
  | "experience_preference"
  | "referee_change"
  | "court_change"
  | "time_change"
  | "rule_exception"
  | "other"
  | "unknown";

// ==========================================
// COACH REQUEST FAIRNESS CONCERNS
// ==========================================

export type CoachFairnessConcern =
  | "personal_preference"
  | "favoritism"
  | "discrimination"
  | "certification_exception"
  | "unverified_experience"
  | "unsupported_criteria"
  | "ambiguous_request";

// ==========================================
// STRUCTURED COACH REQUEST
// ==========================================

export interface CoachRequestDetails {
  requestType: CoachRequestType;

  requestedRefereeName: string | null;

  requestedCertificationLevel: number | null;

  requestedCourt: number | null;

  requestedTime: string | null;

  statedReason: string | null;

  fairnessConcerns: CoachFairnessConcern[];

  // Supporting excerpts from the original
  // message that require validation.

  supportingText: string[];

  // Coach preferences are not mandatory
  // league requirements.

  isPreference: boolean;

  requiresHumanReview: true;
}

// ==========================================
// PARSED AI UPDATE
// ==========================================

export interface ParsedUpdate {
  type: DisruptionType;
  refereeNames: string[];
  gameId: number | null;
  court: number | null;

  // Extracted court delay duration.
  // Null means the duration is unknown.

  delayMinutes?: number | null;

  // Structured coach request information.
  // Null for unrelated disruption types.

  coachRequest?: CoachRequestDetails | null;

  summary: string;
  missingInformation: string[];
  originalMessage: string;
}

// ==========================================
// REFEREE ELIGIBILITY CHECKS
// ==========================================

export interface RefereeEligibility {
  refereeId: string;
  refereeName: string;
  eligible: boolean;
  reasons: string[];
}

// ==========================================
// COACH REQUEST CHECK TYPES
// ==========================================

export type CoachRequestCheckType =
  | "game_verification"
  | "referee_verification"
  | "minimum_certification"
  | "requested_certification"
  | "availability"
  | "assignment_conflict"
  | "previous_callout"
  | "active_status"
  | "existing_assignment"
  | "fairness"
  | "favoritism"
  | "discrimination"
  | "experience_verification"
  | "league_policy"
  | "missing_information"
  | "unsupported_request"
  | "other";

// ==========================================
// COACH REQUEST VALIDATION CHECKS
// ==========================================

export interface CoachRequestCheck {
  type: CoachRequestCheckType;

  status:
    | "passed"
    | "warning"
    | "blocking";

  description: string;

  refereeId: string | null;
}

// ==========================================
// COACH REQUEST RECOMMENDATION
// ==========================================

export interface CoachRequestRecommendation {
  gameId: number | null;

  request: CoachRequestDetails;

  // Mandatory league requirement.

  minimumCertificationLevel: number | null;

  // Optional qualification requested
  // by the coach.

  requestedCertificationLevel: number | null;

  proposedReferee: Referee | null;

  eligibilityChecks: RefereeEligibility[];

  requestChecks: CoachRequestCheck[];

  fairnessConcerns: CoachFairnessConcern[];

  explanation: string;

  evidence: string[];

  warnings: string[];

  confidence: ConfidenceLevel;

  status: "proposed" | "halted";

  requiresApproval: true;

  requiresHumanReview: true;

  stopReason: string | null;

  draftMessage: string | null;
}

// ==========================================
// COURT SCHEDULE CHANGE
// ==========================================

export interface CourtScheduleChange {
  gameId: number;
  teams: string;
  division: string;

  originalDate: string;
  proposedDate: string;

  originalCourt: number;
  proposedCourt: number;

  originalTime: string;
  proposedTime: string;

  originalEndTime: string;
  proposedEndTime: string;

  durationMinutes: number;
  delayMinutes: number;

  assignedRefereeId: string | null;
  assignedRefereeName: string | null;

  reasons: string[];
  warnings: string[];
}

// ==========================================
// COURT AND SCHEDULING CONFLICT TYPES
// ==========================================

export type CourtConflictType =
  | "court_overlap"
  | "referee_overlap"
  | "team_overlap"
  | "court_unavailable"
  | "referee_unavailable"
  | "referee_unverified"
  | "missing_game_duration"
  | "invalid_game_time"
  | "unknown_game"
  | "unknown_court"
  | "ambiguous_delay"
  | "missing_availability"
  | "other";

// ==========================================
// COURT CONFLICT CHECKS
// ==========================================

export interface CourtConflictCheck {
  type: CourtConflictType;

  gameId: number;

  conflictingGameId: number | null;

  court: number | null;

  refereeId: string | null;

  severity: "warning" | "blocking";

  description: string;
}

// ==========================================
// COURT DELAY RECOMMENDATION
// ==========================================

export interface CourtDelayRecommendation {
  court: number;

  delayMinutes: number;

  affectedGameIds: number[];

  scheduleChanges: CourtScheduleChange[];

  conflictChecks: CourtConflictCheck[];

  affectedRefereeIds: string[];

  explanation: string;

  evidence: string[];

  warnings: string[];

  confidence: ConfidenceLevel;

  status: "proposed" | "halted";

  requiresApproval: true;

  stopReason: string | null;

  draftMessage: string | null;
}

// ==========================================
// AI RECOMMENDATION
// ==========================================

export interface AIRecommendation {
  id: string;
  gameId: number | null;
  disruption: ParsedUpdate;

  // Referee replacement recommendation.

  proposedReferee: Referee | null;

  // Court delay recommendation.
  // Null when the disruption does not
  // involve a proposed court adjustment.

  proposedCourtDelay?:
    | CourtDelayRecommendation
    | null;

  // Coach request recommendation.
  // Null when the disruption does not
  // involve a coach request.

  proposedCoachRequest?:
    | CoachRequestRecommendation
    | null;

  explanation: string;
  evidence: string[];
  warnings: string[];

  eligibilityChecks: RefereeEligibility[];

  confidence: ConfidenceLevel;

  status: "proposed" | "halted";

  requiresApproval: true;

  stopReason: string | null;

  draftMessage: string | null;

  // Availability tracking fields.

  availabilityUpdates: AvailabilityRecord[];

  previouslyUnavailableReferees: string[];

  allUnavailableReferees: string[];
}

// ==========================================
// API REQUEST AND RESPONSE
// ==========================================

export interface AIAnalysisRequest {
  message: string;
  games: GameInfo[];
  referees: Referee[];
}

export interface AIAnalysisResponse {
  recommendation: AIRecommendation;
}
