# Media Metrics

![Media Metrics Hero](docs/hero.svg)

A local campaign analytics dashboard built with React, Node.js, and SQLite. Import CSV data, filter by campaign/date/channel, and view aggregated metrics.

> **Status:** Local single-user demo; not deployed.

This is an independent learning project, not a Nielsen product or integration.

## Features

- Import campaign CSV files (max 2 MB, 10,000 rows)
- Schema validation with row-level error reporting
- Atomic SQLite transactions for data integrity
- Filter by channel, date range, and campaign
- Weighted CTR and CPC metric calculation
- Dashboard cards, channel bars, and data table

## Architecture

![Architecture](docs/architecture.svg)

1. React reads the selected CSV and sends it to `POST /api/import`
2. `data.js` parses CSV, validates schema and row values
3. `server.js` writes validated records with parameterized SQLite statements inside a transaction
4. React calls `GET /api/dashboard?channel=...&from=...&to=...`
5. The server filters records with SQL and computes totals and per-channel summaries
6. React renders metric cards, channel bars, and a record table

## Technology

| Layer | Technology |
|-------|-----------|
| Frontend | React, Vite, CSS |
| Backend | Node.js 22.19+ (built-in `node:sqlite`), HTTP server |
| Database | SQLite (file-based, `data/metrics.sqlite`) |
| Testing | Node test runner (5 test files) |

## Setup

Requires **Node.js 22.19 or later** for the built-in SQLite API.

```bash
npm ci
npm run build
npm start
```

Open `http://localhost:3001`.

## Development

```bash
# Terminal 1 - API server
npm run server

# Terminal 2 - Vite dev server
npm run dev
```

## Testing

```bash
npm test
```

Five test suites cover: BOM/quoted CSV fields, invalid dates/rows/spend/clicks, weighted CTR, zero denominator, and malformed CSV.

## CSV Format

```csv
date,campaign,channel,impressions,clicks,spend
2026-11-15,Winter Launch,Search,1000,40,800
```

- **Dates:** YYYY-MM-DD format
- **Impressions/Clicks:** Non-negative integers; clicks cannot exceed impressions
- **Spend:** Non-negative, in INR
- **Limits:** Max 2 MB file, max 10,000 data rows
- **Validation:** Entire file validated before saving; quoted CSV fields and UTF-8 BOM supported
- **Record key:** `date + campaign + channel` — reimporting replaces metrics
- **Atomicity:** SQLite transaction ensures import is all-or-nothing

## Metric Formulas

- **CTR** = total clicks / total impressions x 100 (weighted, not averaged per row)
- **CPC** = total spend / total clicks (null when clicks are zero)

## Key Files

| File | Purpose |
|------|---------|
| `src.jsx` | React UI, state management, API calls |
| `data.js` | CSV parsing, validation, aggregation logic |
| `server.js` | HTTP routing, SQL queries, transactions |
| `data.test.js` | Parser and calculation test suites |
| `vite.config.js` | Vite build configuration |

## Limitations

- Single-user local application; no authentication
- No production deployment or Docker setup
- No public deployment

## Future Steps

*Not yet implemented.*

- User authentication and multi-user support
- Docker deployment
- Additional chart visualizations
- API rate limiting

## Author

**Jugraj Singh** — [GitHub](https://github.com/jugrajsingh08)
