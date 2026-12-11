import type { CompanySummary, CoverageArticle, CoverageCompany } from "../lib/types.ts";
import type { DatabaseSync } from "node:sqlite";

export const coverageDays = 90;
const periodStart = `datetime('now', '-${coverageDays} days')`;

function slugify(value: string) {
    return value
        .normalize('NFKD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
}

export function listCoverage(database: DatabaseSync) {
    return database.prepare(`
            SELECT
                c.id,
                c.name,
                c.domain,
                MAX(a.published_at) AS last_published_at,
                COUNT(a.id) AS article_count,
                COALESCE(SUM(CASE WHEN a.sentiment = 'positive' THEN 1 ELSE 0 END), 0) AS positive_count,
                COALESCE(SUM(CASE WHEN a.sentiment = 'negative' THEN 1 ELSE 0 END), 0) AS negative_count,
                COALESCE(SUM(CASE WHEN a.sentiment = 'neutral' THEN 1 ELSE 0 END), 0) AS neutral_count
            FROM companies c
            LEFT JOIN articles a
                ON a.company_id = c.id
                AND a.sentiment_status = 'completed'
                AND a.published_at IS NOT NULL
                AND datetime(a.published_at) >= ${periodStart}
            WHERE c.is_active = 1
            GROUP BY c.id
            ORDER BY last_published_at IS NULL, last_published_at DESC, lower(c.name)
    `).all() as unknown as CompanySummary[];
}

function findCompany(database: DatabaseSync, identifier: string) {
    const fields = "SELECT id, name, domain FROM companies WHERE is_active = 1";
    const id = Number.parseInt(identifier, 10);
    if (Number.isInteger(id) && String(id) === identifier) {
        const company = database.prepare(`${fields} AND id = ?`).get(id) as unknown as CoverageCompany | undefined;
        return { company, ambiguous: false };
    }
    const companies = database.prepare(fields).all() as unknown as CoverageCompany[];
    const matches = companies.filter((company) => slugify(company.name) === identifier);
    return { company: matches.length === 1 ? matches[0] : undefined, ambiguous: matches.length > 1 };
}

export function getCompanyCoverage(database: DatabaseSync, identifier: string) {
    const { company, ambiguous } = findCompany(database, identifier);
    if (!company) return { status: ambiguous ? "ambiguous" as const : "missing" as const };

    const articles = database.prepare(`
        SELECT id, title, canonical_url, source, published_at, sentiment, sentiment_confidence
        FROM articles
        WHERE company_id = ?
          AND sentiment_status = 'completed'
          AND published_at IS NOT NULL
          AND datetime(published_at) >= ${periodStart}
        ORDER BY datetime(published_at) DESC, id DESC
    `).all(company.id) as unknown as CoverageArticle[];

    return { status: "found" as const, data: { company, articles, period_days: coverageDays } };
}
