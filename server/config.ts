import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

export const serverDirectory = dirname(fileURLToPath(import.meta.url));

export function getDatabasePath() {
  return process.env.NEWS_DATABASE_PATH ?? join(serverDirectory, "data", "press-monitor.db");
}

export function getOllamaConfig() {
  return {
    url: process.env.OLLAMA_URL ?? "http://127.0.0.1:11434/api/chat",
    model: process.env.OLLAMA_MODEL ?? "qwen3.5:9b",
  };
}
