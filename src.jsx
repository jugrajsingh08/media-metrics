import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './style.css';

const number = value => new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(value);
const money = value => '₹' + number(value);
function App() {
  const [data, setData] = useState(null), [filters, setFilters] = useState({ channel:'', campaign:'', from:'', to:'' });
  const [busy,setBusy] = useState(false), [notice,setNotice] = useState(''), [errors,setErrors] = useState([]), [failure,setFailure] = useState(false), [revision,setRevision] = useState(0);
  useEffect(() => {
    const abort = new AbortController();
    fetch('/api/dashboard?' + new URLSearchParams(filters), { signal:abort.signal }).then(async response => { const body=await response.json(); if (!response.ok) throw Error(body.error); return body; }).then(setData).catch(error => { if (error.name !== 'AbortError') { setFailure(true); setNotice(error.message || 'Could not load dashboard. Check the Node server and retry.'); } });
    return () => abort.abort();
  }, [filters,revision]);
  async function upload(csv) {
    setBusy(true); setNotice(''); setErrors([]); setFailure(false);
    try {
      const response=await fetch('/api/import', { method:'POST', headers:{ 'Content-Type':'text/csv' }, body:csv });
      const result=await response.json();
      if (!response.ok) { setErrors(result.errors || []); throw Error(result.error); }
      setNotice(`Imported ${result.imported} rows. Existing date/campaign/channel records were updated.`); setRevision(value=>value+1);
    } catch(error) { setFailure(true); setNotice(error.message); }
    finally { setBusy(false); }
  }
  async function filePicked(event) {
    const file=event.target.files[0]; event.target.value=''; if (!file) return;
    if (file.size > 2*1024*1024) { setFailure(true); setNotice('Choose a CSV smaller than 2 MB.'); return; }
    try { await upload(await file.text()); } catch { setFailure(true); setNotice('Could not read the selected file.'); }
  }
  const totals=data?.totals;
  return <div className="app">
    <header><a className="brand" href="/">m<span>✳</span></a><div>MEDIA METRICS <small>Campaign intelligence</small></div><span className="local">LOCAL WORKSPACE</span></header>
    <main>
      <div className="intro"><div><p className="eyebrow">PERFORMANCE OVERVIEW</p><h1>From raw data.<br/><span>To a clearer picture.</span></h1><p className="sub">Import campaign data. Explore performance. Find what works.</p></div><div className="actions"><label className={'primary '+(busy?'disabled':'')}>{busy?'Importing…':'↑ Import CSV'}<input type="file" accept=".csv,text/csv" onChange={filePicked} disabled={busy}/></label><button disabled={busy} onClick={async()=>{ try { const response=await fetch('/sample.csv'); if(!response.ok) throw Error('Sample unavailable'); await upload(await response.text()); } catch(error) { setFailure(true); setNotice(error.message); } }}>Load demo data ↗</button><a href="/sample.csv" download>Download CSV template</a><small>Demo uses fictional campaign data · spend in INR</small></div></div>
      {notice && <div role="status" className={'notice '+(failure?'error':'')}>{notice}{errors.length>0 && <ul>{errors.map(e=><li key={e.row}>Row {e.row}: {e.reason}</li>)}</ul>}</div>}
      <section className="filters" aria-label="Dashboard filters">{['campaign','channel'].map(key=><label key={key}>{key}<select value={filters[key]} onChange={e=>setFilters({...filters,[key]:e.target.value})}><option value="">All {key}s</option>{(data?.[key+'s'] || []).map(value=><option key={value}>{value}</option>)}</select></label>)}{['from','to'].map(key=><label key={key}>{key}<input aria-label={key+' date'} type="date" value={filters[key]} onChange={e=>setFilters({...filters,[key]:e.target.value})}/></label>)}<button onClick={()=>setFilters({channel:'',campaign:'',from:'',to:''})}>Reset filters</button></section>
      <section className="cards" aria-label="Performance metrics">{[['Impressions',number(totals?.impressions||0),'Total ad views'],['Clicks',number(totals?.clicks||0),'Recorded interactions'],['Click-through rate',number(totals?.ctr||0)+'%','Clicks ÷ impressions'],['Total spend',money(totals?.spend||0),'Across filtered records'],['Cost per click',totals?.cpc==null?'—':money(totals.cpc),'Spend ÷ clicks']].map(([label,value,hint])=><article key={label}><p>{label}</p><strong>{value}</strong><small>{hint}</small></article>)}</section>
      <section className="panel"><div className="section-title"><h2>Channel performance</h2><span>Share of impressions</span></div>{!data?.byChannel.length ? <p className="empty">Import a CSV or load the demo to explore channel performance.</p> : data.byChannel.map(row=><div className="channel" key={row.channel}><b>{row.channel}</b><div className="track"><div style={{width:(totals.impressions ? row.impressions/totals.impressions*100 : 0)+'%'}}/></div><span>{number(row.impressions)} views</span><span>{number(row.ctr)}% CTR</span></div>)}</section>
      <section className="panel"><div className="section-title"><h2>Campaign records</h2><span>{data?.rows.length||0} records</span></div><div className="table-wrap"><table><thead><tr>{['Date','Campaign','Channel','Impressions','Clicks','Spend','CTR'].map(label=><th key={label}>{label}</th>)}</tr></thead><tbody>{data?.rows.map(row=><tr key={row.date+row.campaign+row.channel}><td>{row.date}</td><td>{row.campaign}</td><td><span className="tag">{row.channel}</span></td><td>{number(row.impressions)}</td><td>{number(row.clicks)}</td><td>{money(row.spend)}</td><td>{number(row.impressions?100*row.clicks/row.impressions:0)}%</td></tr>)}</tbody></table>{!data?.rows.length && <p className="empty">No records match. Import data or adjust your filters.</p>}</div></section>
      <footer>MEDIA METRICS <span>React · Node.js · SQLite | Independent learning project</span></footer>
    </main>
  </div>;
}
createRoot(document.getElementById('root')).render(<App/>);
