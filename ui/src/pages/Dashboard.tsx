import { useState } from 'react';
import { Building2, Newspaper, Radio } from 'lucide-react';
import { CompanyTable } from '../components/CompanyTable';
import { Metric, SentimentBreakdown } from '../components/coverage';
import { Period, SearchBox, StatePanel } from '../components/layout';
import { Pagination } from '../components/Pagination';
import { type CompanySummary, type Portfolio } from '../data';
import { useApi } from '../useApi';

const pageSize = 8;
const sorts = {
    latest: () => 0,
    mentions: (a: CompanySummary, b: CompanySummary) => b.article_count - a.article_count,
    negative: (a: CompanySummary, b: CompanySummary) => b.negative_count - a.negative_count,
    name: (a: CompanySummary, b: CompanySummary) => a.name.localeCompare(b.name),
};

function PortfolioContent({ companies }: { companies: CompanySummary[] }) {
    const [search, setSearch] = useState('');
    const [coverageOnly, setCoverageOnly] = useState(false);
    const [sort, setSort] = useState<keyof typeof sorts>('latest');
    const [page, setPage] = useState(0);
    const totals = companies.reduce((total, company) => ({
        article_count: total.article_count + company.article_count,
        positive_count: total.positive_count + company.positive_count,
        neutral_count: total.neutral_count + company.neutral_count,
        negative_count: total.negative_count + company.negative_count,
        covered: total.covered + Number(company.article_count > 0),
    }), { article_count: 0, positive_count: 0, neutral_count: 0, negative_count: 0, covered: 0 });
    const term = search.trim().toLowerCase();
    const results = companies.filter((company) =>
        (!coverageOnly || company.article_count > 0) &&
        [company.name, company.domain].some((field) => field?.toLowerCase().includes(term)),
    ).sort(sorts[sort]);

    return <>
        <div className="metrics">
            <Metric icon={<Building2 size={20} />} label="Tracked companies" value={companies.length} detail="Active in the portfolio" />
            <Metric icon={<Newspaper size={20} />} label="Company mentions" value={totals.article_count} detail="Articles with completed analysis" />
            <Metric icon={<Radio size={20} />} label="Companies with coverage" value={totals.covered} detail="At least one analyzed article" />
            <SentimentBreakdown counts={totals} />
        </div>
        <section className="panel results" aria-labelledby="companies-title">
            <div className="section-header">
                <div><h2 id="companies-title">Company coverage</h2><p>Explore press mentions by portfolio company.</p></div>
                <SearchBox value={search} label="Search companies" placeholder="Search name or domain" onChange={(value) => { setSearch(value); setPage(0); }} />
            </div>
            <div className="toolbar">
                <label className="checkbox"><input type="checkbox" checked={coverageOnly} onChange={(event) => { setCoverageOnly(event.target.checked); setPage(0); }} /> With coverage only</label>
                <label className="select-label">Sort by <select value={sort} onChange={(event) => { setSort(event.target.value as keyof typeof sorts); setPage(0); }}>
                    <option value="latest">Latest coverage</option><option value="mentions">Most articles</option>
                    <option value="negative">Most negative mentions</option><option value="name">Company name</option>
                </select></label>
            </div>
            {results.length > 0
                ? <CompanyTable companies={results.slice(page * pageSize, (page + 1) * pageSize)} />
                : <StatePanel title={companies.length ? 'No matching companies' : 'No tracked companies'} description={companies.length ? 'Try a different search or clear the coverage filter.' : undefined} />}
            <Pagination page={page} pageSize={pageSize} total={results.length} onChange={setPage} />
        </section>
    </>;
}

export function Dashboard() {
    const { state, retry } = useApi<Portfolio>('/api/companies');
    return <>
        <header className="page-heading">
            <div><h1>Portfolio overview</h1><p>Track media coverage and sentiment across your portfolio.</p></div>
            {state.status === 'success' && <Period days={state.data.period_days} />}
        </header>
        {state.status === 'loading' && <StatePanel title="Loading portfolio…" loading />}
        {state.status === 'error' && <StatePanel title="Couldn’t load the portfolio" description={state.message} retry={retry} />}
        {state.status === 'success' && <PortfolioContent companies={state.data.companies} />}
    </>;
}
