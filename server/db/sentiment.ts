import type { PendingArticle, Sentiment, SentimentStore } from "../lib/types.ts";
import type { DatabaseSync } from "node:sqlite";

export function prepareSentimentStore(database: DatabaseSync): SentimentStore {
  const statements = {
    articles: database.prepare(`
            SELECT a.id, a.company_id, a.title, a.canonical_url, a.source, a.published_at, a.content
            FROM articles a
            WHERE a.sentiment IS NULL AND a.sentiment_status IN ('pending', 'error')
            ORDER BY a.id
            LIMIT ?
        `),
    saveSentiment: database.prepare(`
            UPDATE articles
            SET sentiment = ?, sentiment_confidence = ?, sentiment_status = ?, sentiment_at = ?, updated_at = datetime('now')
            WHERE id = ?
        `),
    markReview: database.prepare(`
            UPDATE articles
            SET sentiment_status = 'needs_review', sentiment_at = ?, updated_at = datetime('now')
            WHERE id = ?
        `),
    markError: database.prepare(`
            UPDATE articles
            SET sentiment_status = 'error', updated_at = datetime('now')
            WHERE id = ?
        `),
  };
  return {
    listPending(limit: number) {
      return statements.articles.all(limit) as unknown as PendingArticle[];
    },
    markReview(articleId: number, timestamp: string) {
      statements.markReview.run(timestamp, articleId);
    },
    markError(articleId: number) {
      statements.markError.run(articleId);
    },
    save(
      articleId: number,
      sentiment: Sentiment,
      confidence: number,
      status: "needs_review" | "completed",
      timestamp: string,
    ) {
      statements.saveSentiment.run(sentiment, confidence, status, timestamp, articleId);
    },
  };
}
