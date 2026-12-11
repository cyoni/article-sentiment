import type { ClassifierLogWriter } from "../lib/types.ts";
import type { DatabaseSync } from "node:sqlite";

export function createClassifierLogWriter(
  database: DatabaseSync,
  model: string,
  promptVersion: string,
): ClassifierLogWriter {
  const insert = database.prepare(`
    INSERT INTO llm_logs
      (candidate_id, article_id, operation, model, prompt_version, request_json,
       response_text, result_json, status, error_message, duration_ms)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  return (log) => {
    insert.run(
      log.candidateId ?? null,
      log.articleId ?? null,
      log.operation,
      model,
      promptVersion,
      log.requestJson ?? null,
      log.responseText ?? null,
      log.resultJson ?? null,
      log.status,
      log.errorMessage ?? null,
      log.durationMs ?? null,
    );
  };
}
