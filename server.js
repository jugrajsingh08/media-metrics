import http from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { readFile, mkdir } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { readCampaigns, summarize } from './data.js';

await mkdir('data', { recursive: true });
const db = new DatabaseSync(process.env.DB_PATH || 'data/metrics.sqlite');
db.exec(`CREATE TABLE IF NOT EXISTS metrics (
  date TEXT, campaign TEXT, channel TEXT, impressions INTEGER, clicks INTEGER, spend REAL,
  PRIMARY KEY (date, campaign, channel))`);
const insert = db.prepare('INSERT INTO metrics VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(date,campaign,channel) DO UPDATE SET impressions=excluded.impressions, clicks=excluded.clicks, spend=excluded.spend');
const send = (res, status, data) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(data)); };

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    if (req.method === 'POST' && url.pathname === '/api/import') {
      if (!req.headers['content-type']?.startsWith('text/csv')) return send(res, 415, { error: 'Send text/csv.' });
      let size = 0; const chunks = [];
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 2 * 1024 * 1024) return send(res, 413, { error: 'Maximum file size is 2 MB.' });
        chunks.push(chunk);
      }
      let result;
      try { result = readCampaigns(Buffer.concat(chunks).toString('utf8')); }
      catch (error) { return send(res, 400, { error: error.message }); }
      // Atomic validation: no rows are persisted unless the entire file is valid.
      if (result.errors.length) return send(res, 422, { error: 'Import rejected. Fix invalid rows and retry; no data was changed.', errors: result.errors.slice(0, 25) });
      db.exec('BEGIN');
      try {
        for (const row of result.rows) insert.run(row.date, row.campaign, row.channel, row.impressions, row.clicks, row.spend);
        db.exec('COMMIT');
      } catch (error) { db.exec('ROLLBACK'); throw error; }
      return send(res, 200, { imported: result.rows.length });
    }
    if (req.method === 'GET' && url.pathname === '/api/dashboard') {
      // Validate date filters before comparing their ISO strings in SQL.
      const from = url.searchParams.get('from');
      const to = url.searchParams.get('to');
      const isValidDate = value => {
        if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(value || '')) return false;
        const parsed = new Date(value + 'T00:00:00.000Z');
        return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
      };
      if ((from && !isValidDate(from)) || (to && !isValidDate(to))) {
        return send(res, 400, { error: 'Date filters must use a real date in YYYY-MM-DD format.' });
      }
      if (from && to && from > to) {
        return send(res, 400, { error: 'The start date must be on or before the end date.' });
      }

      const clauses = [], params = [];
      for (const field of ['channel','campaign']) {
        if (url.searchParams.get(field)) { clauses.push(`${field} = ?`); params.push(url.searchParams.get(field)); }
      }
      for (const [key,op] of [['from','>='],['to','<=']]) {
        if (url.searchParams.get(key)) { clauses.push(`date ${op} ?`); params.push(url.searchParams.get(key)); }
      }
      const rows = db.prepare(`SELECT * FROM metrics ${clauses.length ? 'WHERE '+clauses.join(' AND ') : ''} ORDER BY date DESC, campaign, channel`).all(...params);
      const groups = new Map();
      for (const row of rows) { const list = groups.get(row.channel) || []; list.push(row); groups.set(row.channel, list); }
      return send(res, 200, { rows, totals: summarize(rows), byChannel: [...groups].map(([channel,list]) => ({ channel, ...summarize(list) })),
        channels: db.prepare('SELECT DISTINCT channel FROM metrics ORDER BY channel').all().map(x=>x.channel),
        campaigns: db.prepare('SELECT DISTINCT campaign FROM metrics ORDER BY campaign').all().map(x=>x.campaign) });
    }
    if (url.pathname.startsWith('/api/')) return send(res, 404, { error: 'API endpoint not found.' });
    if (req.method !== 'GET') return send(res, 405, { error: 'Method not allowed.' });
    const root = resolve('dist');
    let path = resolve(root, '.' + decodeURIComponent(url.pathname));
    if (!path.startsWith(root + sep) && path !== root) return send(res, 403, { error: 'Forbidden' });
    if (url.pathname === '/') path = resolve(root, 'index.html');
    try {
      const body = await readFile(path);
      res.writeHead(200, { 'Content-Type': ({ '.html':'text/html', '.js':'text/javascript', '.css':'text/css', '.csv':'text/csv' })[extname(path)] || 'application/octet-stream' }); res.end(body);
    } catch { send(res, 404, { error: 'File not found. Run npm run build first.' }); }
  } catch (error) { console.error(error); send(res, 500, { error: 'Unexpected server error.' }); }
});
server.listen(Number(process.env.PORT || 3001), '0.0.0.0', () => console.log('Media Metrics running on port ' + (process.env.PORT || 3001)));
