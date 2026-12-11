import type { ReactNode } from 'react';
import { ChartNoAxesColumnIncreasing } from 'lucide-react';
import { formatNumber, sentiments, type Sentiment, type SentimentCounts } from '../data';

export function Metric({ icon, label, value, detail }: { icon: ReactNode; label: string; value: number; detail: string }) {
    return <div className="panel metric">
        <div className="metric-icon">{icon}</div>
        <p>{label}</p>
        <strong>{formatNumber(value)}</strong>
        <small>{detail}</small>
    </div>;
}

export function SentimentBadge({ sentiment }: { sentiment: Sentiment | null }) {
    return <span className={`badge ${sentiment ?? 'unclassified'}`}><span />{sentiment ?? 'Unclassified'}</span>;
}

export function SentimentBreakdown({ counts }: { counts: SentimentCounts }) {
    const total = sentiments.reduce((sum, sentiment) => sum + counts[`${sentiment}_count`], 0);
    return <section className="panel breakdown" aria-labelledby="breakdown-title">
        <div className="metric-icon"><ChartNoAxesColumnIncreasing size={19} /></div>
        <h2 id="breakdown-title">Sentiment mix</h2>
        <div className="stack" aria-hidden="true">
            {total > 0 && sentiments.map((sentiment) =>
                <span key={sentiment} className={sentiment} style={{ flexGrow: counts[`${sentiment}_count`] }} />)}
        </div>
        <ul className="legend">
            {sentiments.map((sentiment) => <li key={sentiment}>
                <span className={`dot ${sentiment}`} /><span>{sentiment}</span><strong>{formatNumber(counts[`${sentiment}_count`])}</strong>
            </li>)}
        </ul>
    </section>;
}
