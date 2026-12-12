# Media Metrics

![Media Metrics Hero](docs/hero.svg)

A campaign analytics dashboard built with React, Node.js, and SQLite. Import campaign data from CSV, filter by campaign/channel/date, and review calculated performance metrics.

> **Status:** Local single-user demo. The application can be deployed as one Node.js service; configure persistent storage for the SQLite database.

## Features

- Import campaign CSV files (maximum 2 MB and 10,000 data rows)
- CSV schema and row validation with row-level error reporting
- Atomic SQLite transactions: invalid files are rejected without partially importing rows
- Filters by campaign, channel, and inclusive date range
- Weighted click-through rate (CTR) and cost-per-click (CPC) calculations
- Dashboard metric cards, channel performance bars, and campaign records table
- Duplicate date/campaign/channel records are updated rather than duplicated

## Architecture

![Architecture](docs/architecture.svg)

1. React reads the selected CSV and sends it to `POST /api/import`.
2. `data.js` parses the CSV and validates its schema and row values.
3. `server.js` writes valid records using parameterized SQLite statements inside a transaction.
4. React requests `GET /api/dashboard?channel=...&from=...&to=...`.
5. The Node.js server filters records with SQL and computes totals and per-channel summaries.
6. React renders metric cards, channel bars, and a records table.

## Technology

| Layer | Technology |
|-------|-----------|
| Frontend | React 19, Vite, CSS |
| Backend | Node.js 22.19+ (built-in `node:sqlite`), HTTP server |
| Database | SQLite (file-based, `data/metrics.sqlite`) |
| Testing | Node.js built-in test runner (`node:test`) |

## Setup

Requires **Node.js 22.19 or later** for the built-in SQLite API.

```bash
npm ci
npm test
npm run build
npm start
```

Open `http://localhost:3001`.

### Database location

The default database file is `data/metrics.sqlite`. To use a persistent disk on a hosting platform, mount the disk and set `DB_PATH` to a file inside that mount (for example, `/data/metrics.sqlite`). The parent directory for a custom `DB_PATH` must already exist. The server uses the hosting platform's `PORT` environment variable when provided.

## Development

```bash
# Terminal 1 - API server
npm run server

# Terminal 2 - Vite development server
npm run dev
```

## Testing

Run the complete test suite with:

```bash
npm test
```

The suite uses Node.js built-in `node:test` and `node:assert`:

- `data.test.js` covers BOM and quoted CSV fields, invalid dates and values, weighted CTR, zero-denominator handling, missing headers, and malformed CSV.
- `server.test.js` starts the real HTTP server with a temporary SQLite database and checks valid imports, all-or-nothing rejection of invalid files, duplicate-record updates, inclusive date filtering, and invalid/reversed date ranges.

The integration tests use a temporary database and do not modify `data/metrics.sqlite`.

## CSV Format

```csv
date,campaign,channel,impressions,clicks,spend
2026-11-15,Winter Launch,Search,1000,40,800
```

- **Dates:** Real calendar dates in `YYYY-MM-DD` format
- **Impressions/clicks:** Non-negative integers; clicks cannot exceed impressions
- **Spend:** Non-negative values in INR
- **Limits:** Maximum 2 MB per file and 10,000 data rows
- **Validation:** Entire file is validated before saving; quoted fields and UTF-8 BOM are supported
- **Record key:** `date + campaign + channel`; re-importing replaces the existing metrics for that key
- **Atomicity:** SQLite transaction ensures each import is all-or-nothing

## Metric Formulas

- **CTR** = total clicks / total impressions × 100 (weighted, not an average of row-level CTRs)
- **CPC** = total spend / total clicks (shown as unavailable when there are zero clicks)

## Key Files

| File | Purpose |
|------|---------|
| `src.jsx` | React UI, state management, and API calls |
| `data.js` | CSV parsing, validation, and aggregation logic |
| `server.js` | HTTP routes, SQL queries, transactions, and date-filter validation |
| `data.test.js` | CSV parser and calculation unit tests |
| `server.test.js` | HTTP API integration tests using a temporary SQLite database |
| `vite.config.js` | Vite development proxy configuration |

## Limitations

- Single-user application; no authentication or multi-user support
- No production deployment or Docker setup yet
- SQLite is intended for this small portfolio/demo workload

## Future Steps

*Not yet implemented.*

- User authentication and multi-user support
- Docker deployment
- Additional chart visualizations
- API rate limiting

## Author

**Jugraj Singh** — [GitHub](https://github.com/jugrajsingh08)
