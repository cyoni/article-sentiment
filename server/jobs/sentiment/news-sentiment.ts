import type {
  ClassifierLogWriter,
  Company,
  PendingArticle,
  SentimentResult,
  SentimentStore,
} from "../../lib/types.ts";
import { prepareCompanyLookup } from "../../db/companies.ts";
import { prepareSentimentStore } from "../../db/sentiment.ts";
import { createOllamaClient } from "../../clients/ollama.ts";
import { createClassifierLogWriter } from "../../db/classifier-logs.ts";
import { openDatabase } from "../../db/connection.ts";
import { runIfMain } from "../../lib/cli.ts";
import { readFile } from "node:fs/promises";
import { errorMessage, errorResponseText } from "../../lib/errors.ts";
import {
  companyContextJson,
  fillTemplate,
  normalizeIsoDate,
  truncate,
} from "../../lib/news-utils.ts";

const promptTemplate = await readFile(
  new URL("./news-sentiment.prompt.txt", import.meta.url),
  "utf8",
);
const ollama = createOllamaClient();
const { model } = ollama;
const promptVersion = "news-sentiment-v4";
const minimumConfidence = 0.7;
const contentLimit = 8_000;

const sentimentSchema = {
  type: "object",
  additionalProperties: false,
  required: ["sentiment", "sentiment_confidence"],
  properties: {
    sentiment: { type: "string", enum: ["positive", "negative", "neutral"] },
    sentiment_confidence: { type: "number", minimum: 0, maximum: 1 },
    reason: { type: "string" },
  },
};

function buildPrompt(article: PendingArticle, company: Company) {
  const values = {
    TARGET_COMPANY_JSON: companyContextJson(company),
    ARTICLE_JSON: JSON.stringify(
      {
        company: company.name,
        title: article.title,
        candidate_url: article.canonical_url,
        source: article.source,
        published_at: normalizeIsoDate(article.published_at),
        content: truncate(article.content, contentLimit),
      },
      null,
      2,
    ),
  };
  return fillTemplate(promptTemplate, values);
}

function isSentimentResult(value: unknown): value is SentimentResult {
  if (!value || typeof value !== "object") return false;
  const result = value as Partial<SentimentResult>;
  return result.sentiment !== undefined &&
    ["positive", "negative", "neutral"].includes(result.sentiment) &&
    typeof result.sentiment_confidence === "number" &&
    result.sentiment_confidence >= 0 &&
    result.sentiment_confidence <= 1;
}

async function classifyArticle(article: PendingArticle, company: Company, store: SentimentStore, writeLog: ClassifierLogWriter) {
  if (!article.content || article.content.trim().length < 80) {
    store.markReview(article.id, new Date().toISOString());
    writeLog({
      articleId: article.id,
      operation: "news_sentiment",
      status: "skipped",
      errorMessage: "content_empty_or_too_short",
    });
    return "needs_review";
  }

  const prompt = buildPrompt(article, company);
  const startedAt = Date.now();
  let call;
  try {
    call = await ollama.classify({
      prompt,
      systemPrompt: "You are a careful sentiment classifier. Follow the requested JSON schema exactly.",
      schema: sentimentSchema,
      validate: isSentimentResult,
      operation: "sentiment",
    });
  } catch (error) {
    store.markError(article.id);
    writeLog({
      articleId: article.id,
      operation: "news_sentiment",
      requestJson: JSON.stringify({ model, promptVersion, prompt }),
      responseText: errorResponseText(error),
      status: "error",
      errorMessage: errorMessage(error),
      durationMs: Date.now() - startedAt,
    });
    return "error";
  }

  const result = call.parsed;
  const status =
    result.sentiment_confidence < minimumConfidence
      ? "needs_review"
      : "completed";
  const sentimentAt = new Date().toISOString();
  store.save(article.id, result.sentiment, result.sentiment_confidence, status, sentimentAt);
  writeLog({
    articleId: article.id,
    operation: "news_sentiment",
    requestJson: JSON.stringify({ model, promptVersion, prompt }),
    responseText: call.responseText,
    resultJson: JSON.stringify(result),
    status: "success",
    durationMs: Date.now() - startedAt,
  });
  return status;
}

async function main() {
  const database = openDatabase();
  try {
    const store = prepareSentimentStore(database);
    const findCompany = prepareCompanyLookup(database);
    const writeLog = createClassifierLogWriter(database, model, promptVersion);
    const limit = Number.parseInt(process.env.NEWS_SENTIMENT_LIMIT ?? "0", 10);
    const articles = store.listPending(limit > 0 ? limit : -1);
    const totals = {
      articles: articles.length,
      completed: 0,
      needsReview: 0,
      errors: 0,
    };

    for (const article of articles) {
      const company = findCompany(article.company_id);
      if (!company) {
        store.markError(article.id);
        totals.errors += 1;
        continue;
      }
      const status = await classifyArticle(
        article,
        company,
        store,
        writeLog,
      );
      if (status === "completed") totals.completed += 1;
      else if (status === "needs_review") totals.needsReview += 1;
      else totals.errors += 1;
      console.log(`${article.id}: ${company.name} -> ${status}`);
    }
    console.log(JSON.stringify({ model, ...totals }, null, 2));
  } finally {
    database.close();
  }
}

export { main };

runIfMain(import.meta.url, main);
