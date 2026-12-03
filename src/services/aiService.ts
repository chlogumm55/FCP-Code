
import type {
  AIAnalysisRequest,
  AIAnalysisResponse
} from "../types/ai";

const API_URL = "http://localhost:3001";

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

  if (!response.ok) {
    const error = await response.json().catch(
      () => ({ error: "Unable to analyze update." })
    );

    throw new Error(
      error.error || "AI analysis failed."
    );
  }

  return response.json();
}
