
import type {
  AIAnalysisRequest,
  AIAnalysisResponse
} from "../types/ai";

// ==========================================
// ENVIRONMENT DETECTION
// ==========================================

const isLocalDevelopment =
  window.location.hostname === "localhost" ||
  window.location.hostname === "127.0.0.1";

// ==========================================
// API CONFIGURATION
// ==========================================

const API_URL = isLocalDevelopment
  ? "http://localhost:3001"
  : "";

// ==========================================
// AI PROVIDER IDENTIFICATION
// ==========================================

export const AI_PROVIDER = isLocalDevelopment
  ? "Ollama"
  : "Cloudflare Workers AI";

// ==========================================
// ANALYZE SCHEDULING UPDATE
// ==========================================

export async function analyzeSchedulingUpdate(
  request: AIAnalysisRequest
): Promise<AIAnalysisResponse> {

  const response = await fetch(
    `${API_URL}/api/ai/analyze`,
    {
      method: "POST",

      headers: {
        "Content-Type": "application/json"
      },

      body: JSON.stringify(request)
    }
  );

  // ========================================
  // HANDLE API ERRORS
  // ========================================

  if (!response.ok) {

    const error = await response.json().catch(
      () => ({
        error: "Unable to analyze update."
      })
    );

    throw new Error(
      error.error || "AI analysis failed."
    );
  }

  // ========================================
  // VERIFY RESPONSE CONTENT TYPE
  // ========================================

  const contentType =
    response.headers.get("Content-Type") ?? "";

  if (!contentType.includes("application/json")) {
    throw new Error(
      "The AI backend returned an unexpected response. " +
      "No schedule changes were made."
    );
  }

  // ========================================
  // RETURN AI RECOMMENDATION
  // ========================================

  return response.json();
}
