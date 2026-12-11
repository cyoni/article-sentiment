import type { ClassifierRequest, OllamaResponse } from "../lib/types.ts";
import { setTimeout as delay } from "node:timers/promises";
import { getOllamaConfig } from "../config.ts";
import { errorMessage, isRetryableRequestError } from "../lib/errors.ts";

const requestTimeoutMs = 90_000;
const retryDelayMs = 1_000;

function retryableError(message: string, responseText?: string) {
  return Object.assign(new Error(message), { retryable: true, responseText });
}

export function createOllamaClient({ url, model } = getOllamaConfig()) {
  async function classifyOnce<T>({ prompt, systemPrompt, schema, validate, operation }: ClassifierRequest<T>) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), requestTimeoutMs);
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model,
          think: false,
          stream: false,
          format: schema,
          options: { temperature: 0 },
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: prompt },
          ],
        }),
        signal: controller.signal,
      });
      if (!response.ok) {
        const body = await response.text();
        throw Object.assign(new Error(`Ollama HTTP ${response.status}: ${body}`), {
          retryable: response.status === 429 || response.status >= 500,
        });
      }

      let payload: OllamaResponse | null;
      try {
        payload = await response.json();
      } catch {
        throw retryableError("Ollama returned invalid response JSON");
      }
      const responseText = payload?.message?.content;
      if (typeof responseText !== "string" || !responseText.trim()) {
        throw retryableError("Ollama returned an empty response");
      }

      let parsed: unknown;
      try {
        parsed = JSON.parse(responseText);
      } catch {
        throw retryableError("Ollama returned invalid classifier JSON", responseText);
      }
      if (!validate(parsed)) {
        throw retryableError(`Ollama returned an invalid ${operation} result`, responseText);
      }
      return { parsed, responseText };
    } finally {
      clearTimeout(timeout);
    }
  }

  async function classify<T>(request: ClassifierRequest<T>) {
    try {
      return await classifyOnce(request);
    } catch (error) {
      if (!isRetryableRequestError(error)) throw error;
      console.warn(`[ollama] ${request.operation} failed; retrying once: ${errorMessage(error)}`);
      await delay(retryDelayMs);
      return classifyOnce(request);
    }
  }

  return { model, classify };
}
