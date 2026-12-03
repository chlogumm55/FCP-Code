
import "dotenv/config";
import express from "express";
import cors from "cors";

import { parseMessage } from "./ai";
import { createRecommendation } from "./scheduling";

import type {
  AIAnalysisRequest,
  GameInfo,
  Referee
} from "../src/types/ai";

// ==========================================
// SERVER CONFIGURATION
// ==========================================

const app = express();

const PORT = 3001;

app.use(cors({
  origin: "http://localhost:5173"
}));

app.use(express.json({ limit: "100kb" }));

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
// API REQUEST VALIDATION
// ==========================================

function isValidAnalysisRequest(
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

// ==========================================
// SERVER HEALTH CHECK
// ==========================================

app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",

    service:
      "BJBL Weekend Operations Assistant",

    autonomy:
      "Human Judgment & Control",

    supportedDisruptions: [
      "referee_callout",
      "court_delay",
      "coach_request",
      "unknown"
    ],

    automaticScheduleChanges: false,

    automaticBroadcasts: false
  });
});

// ==========================================
// AI ANALYSIS ENDPOINT
// ==========================================

app.post(
  "/api/ai/analyze",
  async (req, res) => {
    try {
      const body: unknown = req.body;

      // Validate the incoming request.

      if (!isValidAnalysisRequest(body)) {
        res.status(400).json({
          error:
            "Invalid scheduling request. " +
            "Check the message, game records, " +
            "and referee records."
        });

        return;
      }

      // ====================================
      // STEP 1: ANALYZE MESSAGE WITH OLLAMA
      // ====================================

      const parsed = await parseMessage(
        body.message.trim()
      );

      // ====================================
      // STEP 2: GENERATE RECOMMENDATION
      // ====================================

      const recommendation =
        createRecommendation(
          parsed,
          body.games,
          body.referees
        );

      // ====================================
      // STEP 3: RETURN ADVISORY RESULT
      // ====================================

      // The server only returns recommendations.
      // It does not approve assignments,
      // modify official schedules, or send
      // notification messages.

      res.json({
        recommendation
      });

    } catch (error) {
      console.error(
        "AI analysis failed:",
        error
      );

      res.status(500).json({
        error:
          "Unable to analyze the request. " +
          "Human review is required. " +
          "No schedule changes were made."
      });
    }
  }
);

// ==========================================
// START SERVER
// ==========================================

app.listen(PORT, "127.0.0.1", () => {
  console.log(
    `BJBL AI server running at http://localhost:${PORT}`
  );

  console.log(
    "Autonomy stance: Human Judgment & Control"
  );

  console.log(
    "Referee call-out and court delay analysis enabled."
  );

  console.log(
    "All consequential schedule changes require human approval."
  );
});
