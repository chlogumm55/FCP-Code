
import "dotenv/config";
import express from "express";
import cors from "cors";

import { parseMessage } from "./ai";
import { createRecommendation } from "./scheduling";
import { isValidAnalysisRequest } from "./validation";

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
// SERVER HEALTH CHECK
// ==========================================

app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",

    service:
      "BJBL Weekend Operations Assistant",

    environment: "local",

    aiProvider: "Ollama",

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

      // ====================================
      // VALIDATE INCOMING REQUEST
      // ====================================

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
        error instanceof Error
          ? error.name
          : "Unknown error"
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
    "AI provider: Ollama"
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
