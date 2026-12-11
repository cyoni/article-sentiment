import type { StatementSync } from "node:sqlite";

export interface CompanyIdentity {
  id: number;
  name: string;
}

export interface CompanyDetails {
  name: string;
  domain: string | null;
  sector: string | null;
  description: string | null;
}

export interface Company extends CompanyIdentity, CompanyDetails {}

export type Sentiment = "positive" | "negative" | "neutral";

export interface ArticleMetadata {
  id: number;
  title: string;
  canonical_url: string;
  source: string;
  published_at: string | null;
}

export interface ClassifierLog {
  candidateId?: number;
  articleId?: number;
  operation: string;
  status: "success" | "error" | "skipped";
  requestJson?: string;
  responseText?: string | null;
  resultJson?: string;
  errorMessage?: string;
  durationMs?: number;
}

// Coverage API

export interface CoverageCompany extends CompanyIdentity {
    domain: string | null;
}

export interface CompanySummary extends CoverageCompany {
    last_published_at: string | null;
    article_count: number;
    positive_count: number;
    negative_count: number;
    neutral_count: number;
}

export interface CoverageArticle {
    id: number;
    title: string;
    canonical_url: string;
    source: string;
    published_at: string;
    sentiment: Sentiment | null;
    sentiment_confidence: number | null;
}

// Article search

export interface Decoder {
  decode(url: string): Promise<{ status?: boolean; decoded_url?: string; message?: string } | null>;
}

export interface RssItem {
  title?: unknown;
  link?: unknown;
  source?: { "#text"?: unknown } | string;
  pubDate?: unknown;
  description?: unknown;
}

export interface SearchCandidate {
  id: number;
  canonical_url: string;
  rss_url: string;
}

export interface FeedItem {
  title: string;
  rssUrl: string;
  source: string;
  publishedAt: string | null;
  description: string;
}

// Verification

export interface Candidate extends ArticleMetadata {
  company_id: number;
}

export interface PreviousArticle extends Pick<ArticleMetadata, "id" | "title" | "published_at"> {
  content: string | null;
}

export interface CompanyMatchResult {
  company_match: "yes" | "no" | "uncertain";
  company_match_confidence: number;
  needs_review: boolean;
  reason: string;
}

export interface DuplicateResult {
  similarity_type: "same_event" | "related_topic" | "different" | "not_applicable";
  similarity_type_confidence: number;
  matched_article_id: number | null;
  needs_review: boolean;
  reason: string;
}

export interface FetchedCandidate extends Candidate {
  cleanedContent: string;
}

export interface VerifyStore {
  listPending(limit: number): Candidate[];
  listPreviousArticles(companyId: number, candidateId: number, days: number, limit: number): PreviousArticle[];
  markReview(candidateId: number): void;
  saveDecision(status: "pending" | "not_relevant", needsReview: boolean, candidateId: number): void;
  approveCandidate(candidate: Candidate, content: string): void;
}

export type VerifyTotals = Record<"relevant" | "notRelevant" | "review", number>;

// Sentiment

export interface PendingArticle extends ArticleMetadata {
  company_id: number;
  content: string | null;
}

export interface SentimentResult {
  sentiment: Sentiment;
  sentiment_confidence: number;
  reason?: string;
}

export interface SentimentStore {
  listPending(limit: number): PendingArticle[];
  markReview(articleId: number, timestamp: string): void;
  markError(articleId: number): void;
  save(articleId: number, sentiment: Sentiment, confidence: number, status: "needs_review" | "completed", timestamp: string): void;
}

// Alerts

export interface AlertArticle extends ArticleMetadata {
  company: string;
  sentiment: string;
  sentiment_confidence: number | null;
}

export interface Alert {
  id: number;
  status: string;
  article_count: number;
  subject: string;
  body_text: string;
  body_html: string;
  idempotency_key: string;
}

export type AlertStatements = Record<"alertByDate" | "insertAlert" | "linkArticle", StatementSync>;

// Classifier requests and logging

export interface ClassifierRequest<T> {
  prompt: string;
  systemPrompt: string;
  schema: object;
  validate: (value: unknown) => value is T;
  operation: string;
}

export type ClassifierLogWriter = (log: ClassifierLog) => void;

export interface OllamaResponse {
  message?: { content?: unknown };
}

export type VerificationClassifier<T> = Pick<ClassifierRequest<T>, "schema" | "validate" | "operation">;
