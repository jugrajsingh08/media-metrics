import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readCampaigns, summarize } from './data.js';
const header='date,campaign,channel,impressions,clicks,spend\n';
test('quoted CSV fields and BOM are parsed',()=>{
  const result=readCampaigns('\uFEFF'+header+'2026-11-15,"Winter, launch",Search,100,5,10');
  assert.equal(result.rows[0].campaign,'Winter, launch'); assert.equal(result.errors.length,0);
});
test('rejects impossible dates, negative spend, excess clicks, and empty numbers',()=>{
  const result=readCampaigns(header+'2026-02-30,A,B,100,5,10\n2026-11-15,A,B,100,5,-1\n2026-11-15,A,B,100,101,1\n2026-11-15,A,B,,0,0');
  assert.equal(result.rows.length,0); assert.equal(result.errors.length,4);
});
test('CTR is computed from combined totals rather than mean percentages',()=>{
  const result=summarize([{impressions:100,clicks:10,spend:20},{impressions:900,clicks:9,spend:18}]);
  assert.equal(result.ctr,1.9); assert.equal(result.cpc,2);
});
test('zero denominator is safe',()=>{ assert.equal(summarize([]).ctr,0); assert.equal(summarize([]).cpc,null); });
test('missing header and malformed CSV produce errors',()=>{
  assert.throws(()=>readCampaigns('date,campaign\n2026-11-15,A'));
  assert.throws(()=>readCampaigns(header+'2026-11-15,"unclosed'));
});
