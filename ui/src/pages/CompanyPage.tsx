import { useState } from 'react';
import { ArrowLeft, ArrowUpRight, Newspaper } from 'lucide-react';
import { SentimentBadge } from '../components/coverage';
import { Period, SearchBox, StatePanel } from '../components/layout';
import { Pagination } from '../components/Pagination';
import { externalUrl, formatDate, formatNumber, sentiments, type Article, type Coverage, type Sentiment } from '../data';
import { useApi } from '../useApi';

const pageSize = 10;

function ArticleRow({ article }: { article: Article }) {
    const url = externalUrl(article.canonical_url);
    return <li className="article">
        <span className="company-icon"><Newspaper size={17} /></span>
        <div className="article-copy">
            <div className="article-meta">{article.source || 'Unknown source'} <span aria-hidden="true">·</span> {formatDate(article.published_at)}</div>
            <h3>{url ? <a href={url} target="_blank" rel="noreferrer">{article.title} <ArrowUpRight size={16} aria-label="Opens in a new tab" /></a> : article.title}</h3>
        </div>
        <SentimentBadge sentiment={article.sentiment} />
    </li>;
}

function ArticleList({ articles }: { articles: Article[] }) {
    const [search, setSearch] = useState('');
    const [sentiment, setSentiment] = useState<Sentiment | 'all'>('all');
    const [page, setPage] = useState(0);
    const term = search.trim().toLowerCase();
    const results = articles.filter((article) => (sentiment === 'all' || article.sentiment === sentiment)
        && [article.title, article.source].some((field) => field?.toLowerCase().includes(term)));

    return <section className="panel results" aria-labelledby="articles-title">
        <div className="section-header">
            <div><h2 id="articles-title">Articles</h2><p>{formatNumber(articles.length)} analyzed {articles.length === 1 ? 'article' : 'articles'}</p></div>
            <SearchBox value={search} label="Search articles" placeholder="Search headline or source" onChange={(value) => { setSearch(value); setPage(0); }} />
        </div>
        <div className="toolbar">
            <div className="filters" role="group" aria-label="Filter articles by sentiment">
                {(['all', ...sentiments] as const).map((option) => <button key={option} type="button" aria-pressed={option === sentiment}
                    onClick={() => { setSentiment(option); setPage(0); }}>{option === 'all' ? 'All sentiments' : option}</button>)}
            </div>
        </div>
        {results.length > 0
            ? <ul className="article-list">{results.slice(page * pageSize, (page + 1) * pageSize).map((article) => <ArticleRow key={article.id} article={article} />)}</ul>
            : <StatePanel title={articles.length ? 'No matching articles' : 'No analyzed articles yet'} description={articles.length ? 'Try a different search or sentiment.' : 'This company has no completed sentiment analysis in the current window.'} />}
        <Pagination page={page} pageSize={pageSize} total={results.length} onChange={setPage} />
    </section>;
}

export function CompanyPage({ companyId }: { companyId: string }) {
    const { state, retry } = useApi<Coverage>(`/api/companies/${encodeURIComponent(companyId)}/articles`);
    return <>
        <a href="/" className="back-link"><ArrowLeft size={16} /> Back to portfolio</a>
        {state.status === 'loading' && <StatePanel title="Loading company coverage…" loading />}
        {state.status === 'error' && <StatePanel title="Couldn’t load company coverage" description={state.message} retry={retry} />}
        {state.status === 'success' && <>
            <header className="page-heading">
                <div><h1>{state.data.company.name}</h1><p>{state.data.company.domain || 'Portfolio company'}</p></div>
                <Period days={state.data.period_days} />
            </header>
            <ArticleList articles={state.data.articles} />
        </>}
    </>;
}
