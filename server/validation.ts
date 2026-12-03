
import type {
  AIAnalysisRequest,
  GameInfo,
  Referee
} from "../src/types/ai";

// ==========================================
// GAME RECORD VALIDATION
// ==========================================

function isValidGame(
  value: unknown
): value is GameInfo {
  if (
    typeof value !== "object" ||
    value === null
  ) {
    return false;
  }

  const game = value as GameInfo;

  return (
    Number.isInteger(game.id) &&
    game.id > 0 &&

    typeof game.date === "string" &&
    game.date.trim().length > 0 &&

    typeof game.time === "string" &&
    game.time.trim().length > 0 &&

    Number.isInteger(game.court) &&
    game.court > 0 &&

    typeof game.teams === "string" &&
    game.teams.trim().length > 0 &&

    typeof game.division === "string" &&

    Number.isInteger(
      game.minimumCertificationLevel
    ) &&

    game.minimumCertificationLevel >= 0 &&

    (
      game.assignedRefereeId === null ||
      typeof game.assignedRefereeId === "string"
    ) &&

    (
      game.durationMinutes === undefined ||
      (
        Number.isInteger(game.durationMinutes) &&
        game.durationMinutes > 0 &&
        game.durationMinutes <= 1440
      )
    )
  );
}

// ==========================================
// REFEREE RECORD VALIDATION
// ==========================================

function isValidReferee(
  value: unknown
): value is Referee {
  if (
    typeof value !== "object" ||
    value === null
  ) {
    return false;
  }

  const referee = value as Referee;

  return (
    typeof referee.id === "string" &&
    referee.id.trim().length > 0 &&

    typeof referee.name === "string" &&
    referee.name.trim().length > 0 &&

    (
      referee.certificationLevel === null ||
      (
        Number.isInteger(
          referee.certificationLevel
        ) &&
        referee.certificationLevel >= 0
      )
    ) &&

    Array.isArray(referee.availableGameIds) &&

    referee.availableGameIds.every(
      id => Number.isInteger(id) && id > 0
    ) &&

    Array.isArray(referee.assignedGameIds) &&

    referee.assignedGameIds.every(
      id => Number.isInteger(id) && id > 0
    ) &&

    typeof referee.active === "boolean" &&

    (
      referee.availabilityRecords === undefined ||
      (
        Array.isArray(
          referee.availabilityRecords
        ) &&

        referee.availabilityRecords.every(
          record =>
            typeof record === "object" &&
            record !== null &&

            record.refereeId === referee.id &&

            typeof record.refereeName === "string" &&

            Number.isInteger(record.gameId) &&
            record.gameId > 0 &&

            typeof record.reportedAt === "string" &&

            typeof record.sourceMessage === "string"
        )
      )
    )
  );
}

// ==========================================
// SHARED API REQUEST VALIDATION
// ==========================================

export function isValidAnalysisRequest(
  value: unknown
): value is AIAnalysisRequest {
  if (
    typeof value !== "object" ||
    value === null
  ) {
    return false;
  }

  const body = value as AIAnalysisRequest;

  if (
    typeof body.message !== "string" ||
    !body.message.trim() ||
    body.message.length > 2000 ||

    !Array.isArray(body.games) ||
    body.games.length === 0 ||

    !Array.isArray(body.referees)
  ) {
    return false;
  }

  if (
    !body.games.every(isValidGame) ||
    !body.referees.every(isValidReferee)
  ) {
    return false;
  }

  // Prevent duplicate game records.

  const gameIds = body.games.map(
    game => game.id
  );

  if (
    new Set(gameIds).size !== gameIds.length
  ) {
    return false;
  }

  // Prevent duplicate referee records.

  const refereeIds = body.referees.map(
    referee => referee.id
  );

  if (
    new Set(refereeIds).size !==
    refereeIds.length
  ) {
    return false;
  }

  return true;
}
