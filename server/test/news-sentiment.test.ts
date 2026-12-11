import assert from "node:assert/strict";
import test from "node:test";
import { createTestDatabase, addCompany } from "./support/news-test-db.ts";

const fixture = createTestDatabase();
process.env.NEWS_DATABASE_PATH = fixture.path;
process.env.OLLAMA_URL = "http://test-ollama.local/api/chat";

const { main } = await import("../jobs/sentiment/news-sentiment.ts");

test("sentiment retries a temporary Ollama failure and stores the completed classification", async (t) => {
  t.after(() => fixture.cleanup());
  addCompany(fixture.database, { name: "Acme" });
  fixture.database
    .prepare(`
      INSERT INTO articles
        (id, company_id, title, canonical_url, source, content, sentiment_status)
      VALUES (1, 1, 'Acme growth', 'https://publisher.example/acme', 'Publisher', ?, 'pending')
    `)
    .run("Acme reported strong customer growth and expanded its successful product line during the quarter.");

  const originalFetch = globalThis.fetch;
  let requests = 0;
  globalThis.fetch = async () => {
    requests += 1;
    if (requests === 1) return new Response("Unavailable", { status: 503 });
    return Response.json({
      message: {
        content: JSON.stringify({
          sentiment: "positive",
          sentiment_confidence: 0.91,
        }),
      },
    });
  };

  try {
    await main();
  } finally {
    globalThis.fetch = originalFetch;
  }

  const article = fixture.database
    .prepare("SELECT sentiment, sentiment_confidence, sentiment_status FROM articles WHERE id = 1")
    .get();
  assert.ok(article);
  assert.equal(article.sentiment, "positive");
  assert.equal(article.sentiment_confidence, 0.91);
  assert.equal(article.sentiment_status, "completed");
  assert.equal(requests, 2);
  const log = fixture.database
    .prepare("SELECT candidate_id, article_id, operation, status FROM llm_logs")
    .get();
  assert.ok(log);
  assert.equal(log.candidate_id, null);
  assert.equal(log.article_id, 1);
  assert.equal(log.operation, "news_sentiment");
  assert.equal(log.status, "success");
});
