# Media Metrics

[![CI](https://github.com/jugrajsingh08/media-metrics/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/jugrajsingh08/media-metrics/actions/workflows/ci.yml)

![Media Metrics Hero](docs/hero.svg)

A campaign analytics dashboard built with React, Node.js, and SQLite. Import CSV data, filter by campaign/date/channel, and explore aggregated performance metrics.

**Live demo:** https://media-metrics.onrender.com/

> **Status:** Deployed on Render (Free plan). This is a single-user portfolio demo. The current free service uses an ephemeral filesystem, so SQLite records may reset when the service restarts, spins down, or is redeployed. Use **Load demo data** to populate the dashboard again.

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
| Testing | Node.js built-in test runner (unit and API integration tests) |

## Live Demo

Open https://media-metrics.onrender.com/ and select **Load demo data** to populate the dashboard with the included fictional campaign dataset. You can also import your own CSV file while the service is running.

**Persistence note:** The current Render Free deployment does not have a persistent disk. Data imported into its SQLite database is temporary and may be cleared when the instance restarts, spins down, or is redeployed. This limitation applies to the hosted demo; local development data is stored in the local `data/metrics.sqlite` file.

## Setup

Requires **Node.js 22.19 or later** for the built-in SQLite API.

```bash
npm ci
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

# Terminal 2 - Vite dev server
npm run dev
```

## Testing

```bash
npm test
```

The test suite uses Node.js built-in `node:test` and `node:assert`:

- `data.test.js` tests BOM and quoted CSV fields, invalid dates and values, weighted CTR, zero-denominator handling, missing headers, and malformed CSV.
- `server.test.js` starts the real HTTP server with a temporary SQLite database and tests successful imports, atomic rejection of invalid files, duplicate-record updates, dashboard filtering, and invalid date ranges.

Run `npm test` before committing changes. The integration tests use a temporary database and do not modify your local `data/metrics.sqlite` file.

## CSV Format

```csv
date,campaign,channel,impressions,clicks,spend
2026-11-15,Winter Launch,Search,1000,40,800
```

- **Dates:** Real calendar dates in `YYYY-MM-DD` format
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
| `server.js` | HTTP routing, SQL queries, transactions and date-filter validation |
| `data.test.js` | CSV parser and calculation unit tests |
| `server.test.js` | HTTP API integration tests using a temporary SQLite database |
| `vite.config.js` | Vite build configuration |

## Limitations

- Single-user application; no authentication or multi-user support
- The Render Free deployment uses temporary filesystem storage, so hosted SQLite data is not guaranteed to persist across restarts, spin-downs, or redeployments
- No Docker setup or persistent hosted database is currently configured

## Future Steps

*Not yet implemented.*

- User authentication and multi-user support
- Docker deployment
- Additional chart visualizations
- API rate limiting

## Author

**Jugraj Singh** — [GitHub](https://github.com/jugrajsingh08)
