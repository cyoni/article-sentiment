export const sentiments = ['positive', 'neutral', 'negative'] as const;
export type Sentiment = typeof sentiments[number];
export type SentimentCounts = Record<`${Sentiment}_count`, number>;

export interface Company {
    id: number;
    name: string;
    domain: string | null;
}

export interface CompanySummary extends Company, SentimentCounts {
    article_count: number;
    last_published_at: string | null;
}

export interface Article {
    id: number;
    title: string;
    canonical_url: string | null;
    source: string | null;
    published_at: string;
    sentiment: Sentiment | null;
    sentiment_confidence: number | null;
}

export interface Portfolio {
    companies: CompanySummary[];
    period_days: number;
}

export interface Coverage {
    company: Company;
    articles: Article[];
    period_days: number;
}

export const formatNumber = new Intl.NumberFormat('en').format;
const dateFormatter = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' });

export function formatDate(value: string | null) {
    if (!value) return '—';
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? value : dateFormatter.format(date);
}

export function externalUrl(value: string | null) {
    if (!value) return undefined;
    try {
        const url = new URL(value);
        if (['http:', 'https:'].includes(url.protocol) && !url.username && !url.password) return url.href;
    } catch {
        return undefined;
    }
}
