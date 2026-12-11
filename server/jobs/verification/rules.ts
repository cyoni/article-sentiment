import type {
  Candidate,
  Company,
  CompanyMatchResult,
  DuplicateResult,
  PreviousArticle,
} from "../../lib/types.ts";

const minimumCompanyConfidence = 0.8;
const minimumSimilarityConfidence = 0.8;

export function isValidCompanyResult(value: unknown): value is CompanyMatchResult {
  if (!value || typeof value !== "object") return false;
  const result = value as Partial<CompanyMatchResult>;
  return (
    result.company_match !== undefined &&
    ["yes", "no", "uncertain"].includes(result.company_match) &&
    typeof result.company_match_confidence === "number" &&
    Number.isFinite(result.company_match_confidence) &&
    result.company_match_confidence >= 0 &&
    result.company_match_confidence <= 1 &&
    typeof result.needs_review === "boolean" &&
    typeof result.reason === "string"
  );
}

export function isValidDuplicateResult(value: unknown, previousArticleIds: ReadonlySet<number>): value is DuplicateResult {
  if (!value || typeof value !== "object") return false;
  const result = value as Partial<DuplicateResult>;
  return (
    result.similarity_type !== undefined &&
    ["same_event", "related_topic", "different", "not_applicable"].includes(
      result.similarity_type,
    ) &&
    typeof result.similarity_type_confidence === "number" &&
    Number.isFinite(result.similarity_type_confidence) &&
    result.similarity_type_confidence >= 0 &&
    result.similarity_type_confidence <= 1 &&
    (result.matched_article_id === null ||
      (typeof result.matched_article_id === "number" && previousArticleIds.has(result.matched_article_id))) &&
    typeof result.needs_review === "boolean" &&
    typeof result.reason === "string"
  );
}

export function applyCompanyRules(result: CompanyMatchResult, candidate: Candidate, company: Company) {
  const titleMentionsCompany = candidate.title
    .toLowerCase()
    .includes(company.name.toLowerCase());
  return {
    ...result,
    needs_review:
      result.needs_review ||
      result.company_match === "uncertain" ||
      (result.company_match === "yes" &&
        result.company_match_confidence < minimumCompanyConfidence) ||
      (result.company_match === "no" && titleMentionsCompany),
  };
}

export function applyDuplicateRules(result: DuplicateResult, previousArticles: PreviousArticle[]) {
  const articleIds = new Set(previousArticles.map((article) => article.id));
  const requiresMatch = ["same_event", "related_topic"].includes(
    result.similarity_type,
  );
  return {
    ...result,
    needs_review:
      result.needs_review ||
      (result.similarity_type !== "not_applicable" &&
        result.similarity_type_confidence < minimumSimilarityConfidence) ||
      (result.matched_article_id !== null &&
        !articleIds.has(result.matched_article_id)) ||
      (requiresMatch && result.matched_article_id === null),
  };
}
