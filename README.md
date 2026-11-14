# Media Metrics

A local campaign analytics application built with React, a Node.js HTTP API, and SQLite. The sample CSV is fictional; this is an independent learning project, not a Nielsen product or integration.

## Run on your computer

Install **Node.js 22.19 or later** (for the built-in SQLite API). Extract this directory, open a terminal here, and run:

```sh
npm ci
npm run build
npm start
```

Open http://localhost:3001. Click **Load demo data**, try campaign/date/channel filters, and import your own CSV. Data persists in `data/metrics.sqlite` after restarting. This is a single-user local application, without authentication or production deployment hardening.

For development, run `npm run server` and `npm run dev` in separate terminals, then visit the address Vite prints. Run `npm test` for the parser and calculation tests.

## CSV format

```csv
date,campaign,channel,impressions,clicks,spend
2026-11-15,Winter Launch,Search,1000,40,800
```

Dates use YYYY-MM-DD. Impressions and clicks must be non-negative integers; clicks cannot exceed impressions. Spend is non-negative and expressed in INR. A file must be at most 2 MB and contain at most 10,000 data rows. All rows are validated before saving. If any row is invalid, the entire file is rejected with row numbers. Quoted CSV fields and UTF-8 BOM are supported.

The record key is **date + campaign + channel**. Reimporting that key replaces its metrics; it does not add another record. A SQLite transaction makes each import atomic.

## Architecture and interview walkthrough

1. React reads the selected CSV and sends it to `POST /api/import`.
2. `data.js` parses CSV, checks schema and validates row values.
3. `server.js` writes validated records with parameterized SQLite statements inside a transaction.
4. React calls `GET /api/dashboard?channel=Search&from=2026-11-01&to=2026-11-30`.
5. The server filters records with SQL and computes totals and per-channel summaries.
6. React renders metric cards, channel bars and a record table.

**CTR** = total clicks / total impressions × 100. Do not average row CTRs: differently sized campaigns need weighting. **CPC** = total spend / total clicks. CPC is unavailable when clicks are zero.

### Files to understand

- `src.jsx`: React state, effect cleanup, API calls, import feedback, filters, rendering.
- `data.js`: CSV schema, validation, aggregation.
- `server.js`: HTTP routing, request limits, parameterized SQL, transactions, static frontend serving.
- `data.test.js`: malformed data, quoted fields, invalid dates, weighted CTR, zero denominators.

### Practise answering

- Why does import validation happen on the server as well as in the browser?
- What happens when the same CSV is uploaded twice?
- How does a transaction prevent partially imported data?
- Why are SQL values passed as parameters?
- Why is averaging row percentages incorrect?
- What would you change for millions of rows? (Streaming imports, background jobs, database aggregation, pagination, indexes and load tests—these are future improvements, not implemented features.)

## Resume wording — use after running and understanding the project

**Media Metrics — Campaign Analytics Dashboard | React, Node.js, SQLite**

- Implemented CSV ingestion with schema and row validation, atomic database writes, and duplicate record updates.
- Built REST endpoints and React filters to explore campaign performance by date, campaign, and channel.
- Calculated impressions, clicks, click-through rate, and cost per click, with automated tests for parsing and aggregation.

This starter was generated with AI assistance. Review, run, change and understand it; explain your actual contributions accurately. It does not implement cloud infrastructure, machine learning, distributed data processing, real-time reporting or authentication.
