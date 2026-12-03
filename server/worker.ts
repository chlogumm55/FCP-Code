
import { parseHostedMessage } from "./ai";
import { createRecommendation } from "./scheduling";
import { isValidAnalysisRequest } from "./validation";

// ==========================================
// CLOUDFLARE ENVIRONMENT
// ==========================================

interface Env {
  AI: {
    run(
      model: string,
      input: Record<string, unknown>
    ): Promise<unknown>;
  };

  ASSETS: {
    fetch(request: Request): Promise<Response>;
  };
}

// ==========================================
// AI CONFIGURATION
// ==========================================

const AI_MODEL =
  "@cf/meta/llama-3.1-8b-instruct-fast";

const MAX_REQUEST_BYTES = 100 * 1024;

// ==========================================
// JSON RESPONSE HELPER
// ==========================================

function jsonResponse(
  data: unknown,
  status = 200
): Response {
  return new Response(
    JSON.stringify(data),
    {
      status,

      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff"
      }
    }
  );
}

// ==========================================
// REQUEST BODY SIZE VALIDATION
// ==========================================

async function readRequestBody(
  request: Request
): Promise<unknown> {

  const contentLength =
    request.headers.get("Content-Length");

  if (
    contentLength !== null &&
    Number(contentLength) > MAX_REQUEST_BYTES
  ) {
    throw new RangeError("Request is too large.");
  }

  if (!request.body) {
    throw new SyntaxError("Request body is missing.");
  }

  const reader = request.body.getReader();

  const decoder = new TextDecoder();

  let totalBytes = 0;
  let text = "";

  try {
    while (true) {
      const { done, value } =
        await reader.read();

      if (done) {
        break;
      }

      totalBytes += value.byteLength;

      if (totalBytes > MAX_REQUEST_BYTES) {
        await reader.cancel();

        throw new RangeError(
          "Request is too large."
        );
      }

      text += decoder.decode(value, {
        stream: true
      });
    }

    text += decoder.decode();

    return JSON.parse(text);

  } finally {
    reader.releaseLock();
  }
}

// ==========================================
// CLOUDFLARE WORKER
// ==========================================

export default {
  async fetch(
    request: Request,
    env: Env
  ): Promise<Response> {

    const url = new URL(request.url);

    // ======================================
    // HEALTH CHECK
    // ======================================

    if (url.pathname === "/api/health") {

      if (request.method !== "GET") {
        return jsonResponse(
          { error: "Method not allowed." },
          405
        );
      }

      return jsonResponse({
        status: "ok",

        service:
          "BJBL Weekend Operations Assistant",

        environment: "cloudflare",

        aiProvider: "Workers AI",

        model: AI_MODEL,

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
    }

    // ======================================
    // AI ANALYSIS ENDPOINT
    // ======================================

    if (url.pathname === "/api/ai/analyze") {

      if (request.method !== "POST") {
        return jsonResponse(
          { error: "Method not allowed." },
          405
        );
      }

      // ====================================
      // CHECK CONTENT TYPE
      // ====================================

      const contentType =
        request.headers.get("Content-Type") ?? "";

      if (
        contentType
          .split(";")[0]
          .trim()
          .toLowerCase() !== "application/json"
      ) {
        return jsonResponse(
          {
            error:
              "Content-Type must be application/json."
          },
          415
        );
      }

      // ====================================
      // CHECK BROWSER REQUEST ORIGIN
      // ====================================

      const origin =
        request.headers.get("Origin");

      if (
        origin !== null &&
        origin !== url.origin
      ) {
        return jsonResponse(
          {
            error:
              "Cross-origin requests are not permitted."
          },
          403
        );
      }

      // ====================================
      // READ AND VALIDATE REQUEST
      // ====================================

      let body: unknown;

      try {
        body = await readRequestBody(request);

      } catch (error) {

        if (error instanceof RangeError) {
          return jsonResponse(
            { error: "Request is too large." },
            413
          );
        }

        return jsonResponse(
          { error: "Invalid JSON request." },
          400
        );
      }

      if (!isValidAnalysisRequest(body)) {
        return jsonResponse(
          {
            error:
              "Invalid scheduling request. " +
              "Check the message, game records, " +
              "and referee records."
          },
          400
        );
      }

      // ====================================
      // CHECK RECORD LIMITS
      // ====================================

      if (
        body.games.length > 100 ||
        body.referees.length > 100
      ) {
        return jsonResponse(
          {
            error:
              "The request exceeds the prototype's " +
              "supported record limits."
          },
          400
        );
      }

      try {

        // ==================================
        // STEP 1: ANALYZE WITH WORKERS AI
        // ==================================

        const parsed =
          await parseHostedMessage(
            body.message.trim(),

            input =>
              env.AI.run(
                AI_MODEL,
                input
              )
          );

        // ==================================
        // STEP 2: APPLY SCHEDULING RULES
        // ==================================

        const recommendation =
          createRecommendation(
            parsed,
            body.games,
            body.referees
          );

        // ==================================
        // STEP 3: RETURN ADVISORY RESULT
        // ==================================

        // The AI cannot approve assignments,
        // modify official schedules, or send
        // external notifications.

        return jsonResponse({
          recommendation
        });

      } catch (error) {

        console.error(
          "Hosted AI analysis failed:",
          error instanceof Error
            ? error.name
            : "Unknown error"
        );

        return jsonResponse(
          {
            error:
              "Unable to analyze the request. " +
              "Human review is required. " +
              "No schedule changes were made."
          },
          500
        );
      }
    }

    // ======================================
    // UNKNOWN API ROUTES
    // ======================================

    if (url.pathname.startsWith("/api/")) {
      return jsonResponse(
        { error: "API endpoint not found." },
        404
      );
    }

    // ======================================
    // SERVE REACT FRONTEND
    // ======================================

    return env.ASSETS.fetch(request);
  }
};
