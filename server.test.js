import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

async function getAvailablePort() {
  const probe = createServer();
  await new Promise((resolve, reject) => {
    probe.once('error', reject);
    probe.listen(0, '127.0.0.1', resolve);
  });
  const { port } = probe.address();
  await new Promise((resolve, reject) => probe.close(error => error ? reject(error) : resolve()));
  return port;
}

async function waitForServer(child, baseUrl) {
  const deadline = Date.now() + 8000;
  let lastError;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) {
      throw new Error('Media Metrics server exited early with code ' + child.exitCode + '.');
    }
    try {
      const response = await fetch(baseUrl + '/api/dashboard');
      if (response.ok) return;
      lastError = new Error('Server returned ' + response.status + ' while starting.');
    } catch (error) {
      lastError = error;
    }
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw new Error('Media Metrics server did not start: ' + (lastError?.message || 'timeout'));
}

test('HTTP API validates imports, preserves atomicity, updates duplicates, and filters dates', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'media-metrics-test-'));
  const port = await getAvailablePort();
  const baseUrl = 'http://127.0.0.1:' + port;
  const child = spawn(process.execPath, ['server.js'], {
    cwd: process.cwd(),
    env: { ...process.env, PORT: String(port), DB_PATH: join(directory, 'test.sqlite') },
    stdio: ['ignore', 'ignore', 'pipe']
  });
  let stderr = '';
  child.stderr.setEncoding('utf8');
  child.stderr.on('data', chunk => { stderr += chunk; });

  const stopServer = async () => {
    if (child.exitCode === null && child.signalCode === null) {
      await new Promise(resolve => {
        child.once('exit', resolve);
        child.kill();
      });
    }
    await rm(directory, { recursive: true, force: true });
  };
  t.after(stopServer);

  try {
    await waitForServer(child, baseUrl);
  } catch (error) {
    await stopServer();
    throw new Error(error.message + (stderr ? '\nServer output: ' + stderr : ''));
  }

  const csv = rows => fetch(baseUrl + '/api/import', {
    method: 'POST',
    headers: { 'Content-Type': 'text/csv' },
    body: rows
  });
  const header = 'date,campaign,channel,impressions,clicks,spend\n';

  await t.test('imports valid CSV data', async () => {
    const response = await csv(header + '2026-11-15,Winter Launch,Search,1000,40,800');
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { imported: 1 });
  });

  await t.test('rejects the whole file when any row is invalid', async () => {
    const response = await csv(header +
      '2026-11-16,Valid Row,Social,500,20,100\n' +
      '2026-02-30,Invalid Row,Social,500,20,100');
    assert.equal(response.status, 422);
    const body = await response.json();
    assert.match(body.error, /no data was changed/i);
    assert.equal(body.errors.length, 1);

    const dashboard = await (await fetch(baseUrl + '/api/dashboard')).json();
    assert.equal(dashboard.rows.length, 1, 'the valid row from a rejected file must not be stored');
  });

  await t.test('updates an existing date/campaign/channel key instead of duplicating it', async () => {
    const response = await csv(header + '2026-11-15,Winter Launch,Search,2000,80,1200');
    assert.equal(response.status, 200);
    const dashboard = await (await fetch(baseUrl + '/api/dashboard')).json();
    assert.equal(dashboard.rows.length, 1);
    assert.equal(dashboard.rows[0].impressions, 2000);
    assert.equal(dashboard.rows[0].clicks, 80);
    assert.equal(dashboard.rows[0].spend, 1200);
    assert.equal(dashboard.totals.ctr, 4);
    assert.equal(dashboard.totals.cpc, 15);
  });

  await t.test('rejects malformed and reversed date ranges', async () => {
    const malformed = await fetch(baseUrl + '/api/dashboard?from=2026-02-30');
    assert.equal(malformed.status, 400);
    assert.match((await malformed.json()).error, /YYYY-MM-DD/);

    const reversed = await fetch(baseUrl + '/api/dashboard?from=2026-12-01&to=2026-11-01');
    assert.equal(reversed.status, 400);
    assert.match((await reversed.json()).error, /start date/i);
  });

  await t.test('applies inclusive date filters', async () => {
    const response = await fetch(baseUrl + '/api/dashboard?from=2026-11-15&to=2026-11-15');
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.rows.length, 1);
    assert.equal(body.rows[0].date, '2026-11-15');
  });
});
