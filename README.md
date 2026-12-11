# Press Monitor

Press Monitor turns news about tracked companies into a searchable portfolio dashboard. It finds press mentions, checks whether each article is about the right company, filters duplicate coverage, and labels approved articles by sentiment.

![Press Monitor portfolio dashboard showing coverage totals, sentiment mix, and companies sorted by article count](docs/screenshots/portfolio-dashboard.png)

## Try the dashboard

Use Node.js 22.12 or later in the Node 22 series, or a newer supported release.

```bash
npm ci
npm run ui:build
npm run ui:start
```

Open [http://localhost:3001](http://localhost:3001). The demo uses the bundled SQLite database and runs without Ollama or email credentials. The dashboard shows a rolling 90-day window of completed analysis. Older sample articles age out of that window.

1. Turn on **With coverage only** and sort by **Most negative mentions** to find companies to investigate.
2. Open a company and filter its articles by **Positive**, **Neutral**, or **Negative**. Search by headline or publisher to narrow the list.
3. Open an article to read the original publisher’s coverage.

![Company coverage page showing publisher links and an active sentiment filter](docs/screenshots/company-coverage.png)

Use `npm run ui:dev` for frontend development with hot reload.

## How it works

```mermaid
flowchart LR
    RSS["Google News RSS"] --> Verify["Company match and duplicate check"]
    Verify --> Score["Sentiment classification"]
    Verify --> Review["Flag for review"]
    Score --> Review
    Score --> DB[("SQLite")]
    DB --> Dashboard["React dashboard"]
    DB --> Digest["Optional daily email"]
```

- **Discovery** searches recent Google News RSS results and resolves links to publisher URLs. An unresolved result stays in the candidate table with a review flag.
- **Verification** fetches publisher text and checks [company relevance](server/jobs/verification/news-company-match.prompt.txt) before [comparing events](server/jobs/verification/news-duplicate-check.prompt.txt). The comparison uses up to five approved articles from the previous seven days. A separate event on a related topic can still count as new coverage.
- **Sentiment** uses [a separate prompt](server/jobs/sentiment/news-sentiment.prompt.txt) to classify approved articles as positive, neutral, or negative. Results below 0.70 confidence are flagged in SQLite and excluded from the dashboard’s completed coverage.
- **Alerts** create a daily digest of newly classified articles. SQLite stores the delivery status and article membership, and the job sends an idempotency key with the email request.

The review flags are stored in the database. The dashboard displays completed coverage and currently has no review queue.

## Code organization

| Location | Responsibility |
| --- | --- |
| [`ui/src/pages/`](ui/src/pages) and [`ui/src/components/`](ui/src/components) | React and TypeScript views with reusable search, tables, pagination, and loading or error states |
| [`server/api/`](server/api) | Express routes for the portfolio and individual company coverage |
| [`server/jobs/`](server/jobs) | Search, verification, sentiment, and email workflows, with prompts beside their classifiers |
| [`server/clients/`](server/clients) | Publisher fetching and the shared Ollama client, including timeouts and retry handling |
| [`server/db/`](server/db) and [`server/migrations/`](server/migrations) | SQLite queries, schema migrations, and local company seeding |

## Run the news pipeline

Start Ollama with `qwen3.5:9b` available locally. To create an independent database and run the pipeline with email delivery disabled:

```bash
export NEWS_DATABASE_PATH="$(mktemp -d)/press-monitor.db"
npm run db:migrate
npm run db:seed
NEWS_ALERT_DRY_RUN=1 npm run news:pipeline
npm run ui:start
```

Run the server from the same shell so it reads the database you populated. The seed command loads company metadata. The pipeline populates coverage from live sources.

| Setting | Purpose |
| --- | --- |
| `NEWS_DATABASE_PATH` | Database path shared by the API, jobs, migrations, and seed command |
| `COMPANIES_FILE` | Optional seed file. Accepts JSON or one company name per line in a text file |
| `OLLAMA_URL`, `OLLAMA_MODEL` | Override the local chat endpoint or default model |
| `NEWS_ALERT_DRY_RUN=1` | Preview the digest with email delivery disabled |
| `AISEND_API_KEY`, `ALERT_RECIPIENT_EMAIL`, `AISEND_FROM_EMAIL` | Configure live digest delivery |

## Design decisions and production work

- **Coverage quality.** RSS surfaced more small-company coverage than the news APIs evaluated for this project. It also introduces rate limits and publisher pages that block bots, require JavaScript, or sit behind paywalls. Verification flags cases where usable article text is unavailable because a headline alone is weak evidence.
- **Classification reliability.** Company relevance, event duplication, and sentiment have separate prompts. The Ollama client validates structured responses and retries transient or invalid responses once. The jobs record model responses and errors in `llm_logs` so decisions can be inspected. In the initial comparison with Llama 3.1:8b, Qwen 3.5:9b was slower but produced more reliable results on the project’s examples.
- **Worker concurrency.** SQLite keeps local setup simple. For a multi-worker deployment, use PostgreSQL with transactional job claims and bounded retries. Make article approval and candidate linking one transaction, and verify retry behavior for digest delivery before running parallel workers.
- **Operations.** Run collection, classification, and delivery as scheduled workers separate from the read-only dashboard API. Record last successful runs, stage counts, and failure reasons so operators can distinguish stale data from a quiet news cycle.

## Development with AI tools

AI assisted with the TypeScript migration, React component design, and backend refactoring. One example was consolidating duplicate Ollama request code from verification and sentiment into a shared client. The sentiment test simulates an HTTP 503 followed by a valid response and checks that the job retries, saves the classification, and writes a successful log entry.

```bash
npm run check
```

This runs backend and frontend type checks, automated tests, and the production frontend build. The tests use temporary SQLite databases and mock external responses.
