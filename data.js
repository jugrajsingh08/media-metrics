import { parse } from 'csv-parse/sync';

export function readCampaigns(csv) {
  const required = ['date', 'campaign', 'channel', 'impressions', 'clicks', 'spend'];
  let headers;
  const records = parse(csv, { bom: true, skip_empty_lines: true, trim: true,
    columns: names => { headers = names; return names; }, max_record_size: 10000 });
  if (!headers || required.some(key => !headers.includes(key))) throw new Error(`CSV headers must include: ${required.join(', ')}`);
  if (!records.length) throw new Error('CSV has no data rows.');
  if (records.length > 10000) throw new Error('Maximum 10,000 rows per import.');
  const rows = [], errors = [];
  for (const [index, record] of records.entries()) {
    const { date, campaign, channel } = record;
    const impressions = Number(record.impressions), clicks = Number(record.clicks), spend = Number(record.spend);
    const validDate = /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date)) && new Date(date).toISOString().slice(0,10) === date;
    if (!validDate || !campaign || !channel || campaign.length > 120 || channel.length > 60 ||
      ['impressions','clicks','spend'].some(key => record[key] === '') ||
      !Number.isSafeInteger(impressions) || impressions < 0 || !Number.isSafeInteger(clicks) || clicks < 0 || clicks > impressions || !Number.isFinite(spend) || spend < 0 || spend > 1e12) {
      errors.push({ row: index + 2, reason: 'Check date, campaign/channel, non-negative numeric values, and clicks ≤ impressions.' });
    } else rows.push({ date, campaign, channel, impressions, clicks, spend });
  }
  return { rows, errors };
}

export function summarize(rows) {
  const totals = rows.reduce((acc, row) => ({ impressions: acc.impressions + row.impressions, clicks: acc.clicks + row.clicks, spend: acc.spend + row.spend }), { impressions: 0, clicks: 0, spend: 0 });
  return { ...totals, ctr: totals.impressions ? 100 * totals.clicks / totals.impressions : 0, cpc: totals.clicks ? totals.spend / totals.clicks : null };
}
