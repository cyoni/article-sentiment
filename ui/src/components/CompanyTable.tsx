import { ArrowUpRight, Building2 } from 'lucide-react';
import { formatDate, formatNumber, sentiments, type CompanySummary } from '../data';

export function CompanyTable({ companies }: { companies: CompanySummary[] }) {
    return <div className="table-wrap">
        <table aria-label="Tracked companies">
            <thead><tr><th scope="col">Company</th><th scope="col">Latest coverage</th><th scope="col">Articles</th><th scope="col">Sentiment</th><th scope="col"><span className="sr-only">Company coverage</span></th></tr></thead>
            <tbody>{companies.map((company) => <tr key={company.id}>
                <th scope="row">
                    <a className="company-link" href={`/companies/${company.id}`}>
                        <span className="company-icon"><Building2 size={17} /></span>
                        <span><strong>{company.name}</strong>{company.domain && <small>{company.domain}</small>}</span>
                    </a>
                </th>
                <td>{formatDate(company.last_published_at)}</td>
                <td className="numeric">{formatNumber(company.article_count)}</td>
                <td>{company.article_count ? <div className="row-sentiment">{sentiments.map((sentiment) =>
                    <span key={sentiment} title={sentiment}><span className={`dot ${sentiment}`} /><span className="sr-only">{sentiment} </span>{formatNumber(company[`${sentiment}_count`])}</span>
                )}</div> : '—'}</td>
                <td><a className="row-arrow" href={`/companies/${company.id}`} aria-label={`View coverage for ${company.name}`}><ArrowUpRight size={17} /></a></td>
            </tr>)}</tbody>
        </table>
    </div>;
}
