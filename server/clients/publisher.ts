import { setTimeout as delay } from "node:timers/promises";
import { errorMessage, isRetryableRequestError } from "../lib/errors.ts";
import { assertSafeArticleUrl } from "../lib/news-utils.ts";

const requestTimeoutMs = 90_000;
const maxRedirects = 5;
const contentFetchMaxAttempts = 2;
const contentFetchRetryDelayMs = 1_500;

function decodeHtml(value: string) {
  return String(value ?? "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&#x27;/gi, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([\da-f]+);/gi, (_, code) =>
      String.fromCodePoint(parseInt(code, 16)),
    );
}

function removeElements(html: string, pattern: string) {
  return html.replace(
    new RegExp(`<${pattern}\\b[^>]*>[\\s\\S]*?<\\/${pattern}>`, "gi"),
    " ",
  );
}

function cleanHtmlToText(html: string) {
  let cleaned = String(html ?? "");
  for (const tag of [
    "script",
    "style",
    "noscript",
    "svg",
    "nav",
    "header",
    "footer",
    "aside",
    "form",
    "iframe",
  ]) {
    cleaned = removeElements(cleaned, tag);
  }
  cleaned = cleaned.replace(
    /<(?:div|section|p|li|ul|ol|span)[^>]*(?:class|id)=["'][^"']*(?:ad|advert|banner|cookie|donat|newsletter|related|recommend|social|subscribe|promo|navigation|breadcrumb)[^"']*["'][^>]*>[\s\S]*?<\/(?:div|section|p|li|ul|ol|span)>/gi,
    " ",
  );
  const articleMatch = cleaned.match(/<article\b[^>]*>([\s\S]*?)<\/article>/i);
  const mainMatch = cleaned.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i);
  const selected = articleMatch?.[1] ?? mainMatch?.[1] ?? cleaned;
  const paragraphs = [...selected.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)]
    .map((match) =>
      decodeHtml(match[1].replace(/<[^>]+>/g, " "))
        .replace(/\s+/g, " ")
        .trim(),
    )
    .filter((paragraph) => paragraph.length >= 40);
  return paragraphs.length > 0
    ? paragraphs.join("\n\n")
    : decodeHtml(selected.replace(/<[^>]+>/g, " "))
        .replace(/\s+/g, " ")
        .trim();
}

function retryableContentFetchError(message: string, retryAfterMs: number | null = null) {
  return Object.assign(new Error(message), { retryable: true, retryAfterMs });
}

function retryAfterMilliseconds(value: string | null) {
  if (!value) return null;
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds >= 0) return seconds * 1_000;

  const retryAt = Date.parse(value);
  if (Number.isNaN(retryAt)) return null;
  return Math.max(0, retryAt - Date.now());
}

async function fetchArticleContentOnce(url: string) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), requestTimeoutMs);
  try {
    let requestUrl = await assertSafeArticleUrl(url);
    let response;
    for (let redirects = 0; redirects <= maxRedirects; redirects += 1) {
      response = await fetch(requestUrl, {
        headers: { Accept: "text/html,application/xhtml+xml" },
        redirect: "manual",
        signal: controller.signal,
      });
      if (![301, 302, 303, 307, 308].includes(response.status)) break;

      const location = response.headers.get("location");
      if (!location) throw new Error("Redirect response missing Location header");
      if (redirects === maxRedirects) throw new Error("Too many redirects");
      requestUrl = await assertSafeArticleUrl(
        new URL(location, requestUrl).toString(),
      );
    }
    if (!response) throw new Error("No article response received");
    if (!response.ok) {
      if (response.status === 408 || response.status === 429 || response.status >= 500) {
        throw retryableContentFetchError(
          `HTTP ${response.status}`,
          retryAfterMilliseconds(response.headers.get("retry-after")),
        );
      }
      throw new Error(`HTTP ${response.status}`);
    }
    const contentType = response.headers.get("content-type") ?? "";
    if (!contentType.includes("html"))
      throw new Error(`Unsupported content type: ${contentType}`);
    return {
      content: cleanHtmlToText(await response.text()),
      finalUrl: requestUrl,
    };
  } finally {
    clearTimeout(timeout);
  }
}

export async function fetchArticleContent(url: string) {
  let lastError;
  for (
    let attempt = 1;
    attempt <= contentFetchMaxAttempts;
    attempt += 1
  ) {
    try {
      return await fetchArticleContentOnce(url);
    } catch (error) {
      lastError = error;
      if (
        attempt === contentFetchMaxAttempts ||
        !isRetryableRequestError(error)
      ) {
        throw error;
      }
      const retryDelayMs = Math.max(
        contentFetchRetryDelayMs,
        error.retryAfterMs ?? 0,
      );
      console.warn(
        `[verify] content fetch attempt ${attempt} failed; retrying once in ${retryDelayMs}ms: ${errorMessage(error)}`,
      );
      await delay(retryDelayMs);
    }
  }
  throw lastError;
}
