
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
