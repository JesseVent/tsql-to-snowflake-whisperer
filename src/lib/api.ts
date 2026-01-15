import { TranslationRequest, TranslationResponse } from "@/types/sql";
import { mockTranslate } from "./mockTranslator";

const API_BASE_URL = import.meta.env.VITE_API_URL || "";

export async function translateSQL(request: TranslationRequest): Promise<TranslationResponse> {
  // If no API URL configured, use mock translator
  if (!API_BASE_URL) {
    // Simulate network delay
    await new Promise(resolve => setTimeout(resolve, 300));
    return mockTranslate(request.sql, request.options);
  }

  try {
    const response = await fetch(`${API_BASE_URL}/translate`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(request),
    });

    if (!response.ok) {
      throw new Error(`API error: ${response.status}`);
    }

    return await response.json();
  } catch (error) {
    console.error("Translation API error:", error);
    // Fallback to mock translator
    return mockTranslate(request.sql, request.options);
  }
}

export async function checkHealth(): Promise<boolean> {
  if (!API_BASE_URL) return false;
  
  try {
    const response = await fetch(`${API_BASE_URL}/health`);
    return response.ok;
  } catch {
    return false;
  }
}
