import type { Candidate, PreviousArticle, VerifyStore } from "../lib/types.ts";
import type { DatabaseSync } from "node:sqlite";
import { normalizeIsoDate } from "../lib/news-utils.ts";

export function prepareVerificationStore(database: DatabaseSync): VerifyStore {
  const statements = {
    candidates: database.prepare(`
      SELECT id, company_id, title, canonical_url, source, published_at
      FROM candidates
      WHERE status = 'pending' AND needs_review = 0
      ORDER BY id
      LIMIT ?
    `),
    previousArticles: database.prepare(`
      SELECT id, title, content, published_at
      FROM articles
      WHERE company_id = ?
        AND (candidate_id IS NULL OR candidate_id != ?)
        AND COALESCE(published_at, created_at) >= datetime('now', '-' || ? || ' days')
      ORDER BY COALESCE(published_at, created_at) DESC, id DESC
      LIMIT ?
    `),
    markReview: database.prepare(
      "UPDATE candidates SET needs_review=1,updated_at=datetime('now') WHERE id=?",
    ),
    updateCandidate: database.prepare(
      "UPDATE candidates SET status=?,needs_review=?,updated_at=datetime('now') WHERE id=?",
    ),
    existingArticle: database.prepare(
      "SELECT id, company_id FROM articles WHERE company_id=? AND canonical_url=?",
    ),
    insertArticle: database.prepare(
      "INSERT INTO articles (company_id,candidate_id,title,canonical_url,source,published_at,content) VALUES (?,?,?,?,?,?,?)",
    ),
    linkCandidate: database.prepare(
      "UPDATE candidates SET article_id=?,status='relevant',updated_at=datetime('now') WHERE id=?",
    ),
  };
  return {
    listPending(limit: number) {
      return statements.candidates.all(limit) as unknown as Candidate[];
    },
    listPreviousArticles(companyId: number, candidateId: number, days: number, limit: number) {
      return statements.previousArticles.all(companyId, candidateId, days, limit) as unknown as PreviousArticle[];
    },
    markReview(candidateId: number) {
      statements.markReview.run(candidateId);
    },
    saveDecision(status: "pending" | "not_relevant", needsReview: boolean, candidateId: number) {
      statements.updateCandidate.run(status, Number(needsReview), candidateId);
    },
    approveCandidate(candidate: Candidate, content: string) {
      const existing = statements.existingArticle.get(candidate.company_id, candidate.canonical_url);
      if (existing) {
        statements.linkCandidate.run(existing.id, candidate.id);
        return;
      }
      const inserted = statements.insertArticle.run(
        candidate.company_id,
        candidate.id,
        candidate.title,
        candidate.canonical_url,
        candidate.source,
        normalizeIsoDate(candidate.published_at),
        content,
      );
      statements.linkCandidate.run(inserted.lastInsertRowid, candidate.id);
    },
  };
}
