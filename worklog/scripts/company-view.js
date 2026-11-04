#!/usr/bin/env node
/* company-view — "How the company sees my tracked time".
 *
 * Renders a day-by-day tracked-time picture (the Jira worklog = the company's view),
 * cross-checked against git so a worked-but-short day can't hide, PLUS the work that
 * reads as ~zero (commits, reviews, docs). TWO renderers off ONE data file:
 *
 *   node company-view.js [data.json]                 → terminal tables  (chat-render)
 *   node company-view.js [data.json] --html [out]    → tabbed web page  (publish via Artifact)
 *   node company-view.js [data.json] --json          → the gathered data, pretty-printed
 *
 * The data file is the "tooling file": per-day rows (date · hours · where · flag),
 * the shadows block, the backfill proposal, and the Jira deep links. The SKILL gathers
 * it from the Atlassian MCP (scripts never hold credentials) and drops it here; this
 * script only RENDERS. Default data file: ~/.claude/worklog/company-view.json.
 *
 * Read-only. Writes nothing except the --html output file you name. */
'use strict';
const fs = require('fs'), os = require('os'), path = require('path');

// ---- args ---------------------------------------------------------------
const argv = process.argv.slice(2);
const wantHtml = argv.includes('--html');
const wantJson = argv.includes('--json');
const htmlOutArg = (() => { const i = argv.indexOf('--html'); const n = argv[i + 1]; return (n && !n.startsWith('--')) ? n : null; })();
const dataArg = argv.find((a) => !a.startsWith('--') && a !== htmlOutArg);
const DATA = dataArg || path.join(os.homedir(), '.claude/worklog/company-view.json');

// ---- load ---------------------------------------------------------------
function load(f) {
  let raw; try { raw = fs.readFileSync(f, 'utf8'); }
  catch (e) {
    if (e.code === 'ENOENT') { console.error(`no data file at ${f}\n(the worklog skill gathers it from Jira first — see SKILL.md "COMPANY-VIEW")`); process.exit(2); }
    console.error(`cannot read ${f}: ${e.message}`); process.exit(2);
  }
  try { return JSON.parse(raw); } catch (e) { console.error(`bad JSON in ${f}: ${e.message}`); process.exit(2); }
}
const d = load(DATA);

// ---- flag vocabulary ----------------------------------------------------
// full | partial | gap | under | off | hole | open
const FLAG = {
  full:    { label: 'full',    glyph: '✅', ansi: '\x1b[32m', pill: 'p-full'  },
  partial: { label: 'partial', glyph: '◗',  ansi: '\x1b[33m', pill: 'p-part'  },
  gap:     { label: 'GAP',     glyph: '🔴', ansi: '\x1b[31m', pill: 'p-gap'   },
  under:   { label: 'UNDER',   glyph: '🔻', ansi: '\x1b[31m', pill: 'p-under' },
  off:     { label: 'off',     glyph: '·',  ansi: '\x1b[90m', pill: 'p-pto'   },
  hole:    { label: 'hole',    glyph: '◻',  ansi: '\x1b[35m', pill: 'p-hole'  },
  open:    { label: 'OPEN?',   glyph: '❓', ansi: '\x1b[36m', pill: 'p-open'  },
};
const R = '\x1b[0m', DIM = '\x1b[2m', B = '\x1b[1m';

const fmtH = (n) => { if (typeof n !== 'number') return String(n); const r = Math.round(n * 100) / 100; return Number.isInteger(r) ? r.toFixed(1) : String(r); };
const whereStr = (row) => Array.isArray(row.tickets) && row.tickets.length
  ? row.tickets.map((t) => Array.isArray(t) ? `${t[0]}:${t[1]}` : t).join(' · ')
  : (row.where || '');

// =========================================================================
// JSON passthrough
// =========================================================================
if (wantJson) { console.log(JSON.stringify(d, null, 2)); process.exit(0); }

// =========================================================================
// HTML renderer
// =========================================================================
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
function codeify(s) { return esc(s).replace(/\b([A-Z]{2,}-\d+|EP-\d+…\d+)\b/g, '<code>$1</code>'); }

function buildHtml(d) {
  const band = computeBand(d);
  const bandHtml = band.map((s) => `<div class="stat${s.warn ? ' warn' : ''}"><p class="k">${esc(s.k)}</p><p class="v">${s.v}</p><p class="n">${esc(s.n)}</p></div>`).join('\n      ');

  const monthTable = (m) => {
    const rows = m.rows.map((row) => {
      const f = FLAG[row.flag] || FLAG.partial;
      const cls = (row.flag === 'gap' || row.flag === 'under') ? ' flag-bad'
        : (row.flag === 'off' || row.hours === 0) ? ' zero' : '';
      const where = Array.isArray(row.tickets) && row.tickets.length
        ? row.tickets.map((t) => Array.isArray(t) ? `<code>${esc(t[0])}</code>:${esc(t[1])}` : esc(t)).join(' · ') + (row.note ? ` <span class="hole-tag">${esc(row.note)}</span>` : '')
        : codeify(row.where || '');
      return `        <tr class="${cls.trim()}"><td class="d">${esc(row.date)}</td><td class="wd">${esc(row.wd)}</td><td class="h">${esc(fmtH(row.hours))}</td><td class="where">${where}</td><td><span class="pill ${f.pill}">${esc(f.label)}</span></td></tr>`;
    }).join('\n');
    const sub = `        <tr class="sub"><td class="d">Total</td><td></td><td class="h">${esc(m.totalReadable)}</td><td class="where">${esc(m.subNote || (m.daysWorked + ' days worked'))}</td><td></td></tr>`;
    const note = m.note ? `    <div class="note">${codeify(m.note)}</div>\n` : '';
    return `    <div class="month-h"><h3>${esc(m.name)}</h3><span class="tot"><b>${esc(m.totalReadable)}</b> · ${esc(m.daysWorked)} / ${esc(m.weekdays)} weekdays${m.gaps ? ' · ' + m.gaps + ' gaps' : ''} · <b>${m.complete ? 'complete' : 'floor'}</b></span></div>\n${note}    <div class="tbl-wrap"><table>\n      <thead><tr><th>Date</th><th>Day</th><th>Logged</th><th>Where (ticket : h)</th><th>Flag</th></tr></thead>\n      <tbody>\n${rows}\n${sub}\n      </tbody>\n    </table></div>`;
  };

  const links = (d.reportLinks || []).map((l) => `<a class="btn" target="_blank" rel="noopener" href="${esc(l.url)}">🔗 Company report — <b>${esc(l.name)}</b></a>`).join('\n      ');

  const cards = ((d.shadows && d.shadows.cards) || []).map((c) =>
    `<div class="card ${esc(c.kind || '')}"><p class="ct">${esc(c.title)}</p><p class="cv">${esc(c.value)}</p><p class="cw">${esc(c.note)}</p><span class="why">${esc(c.why)}</span></div>`).join('\n      ');

  const revRows = ((d.shadows && d.shadows.reviews && d.shadows.reviews.rows) || []).map((r) =>
    `<tr><td><b>${esc(r.who)}</b> <span class="wd">(${esc(r.handle)})</span></td><td class="h">${esc(r.count)}</td><td class="where">${esc(r.what)}</td></tr>`).join('\n');
  const revTotal = d.shadows && d.shadows.reviews ? d.shadows.reviews.total : '';

  const docs = ((d.shadows && d.shadows.docs) || []).map((x) => `<li>${codeify(x)}</li>`).join('\n      ');

  const bfRows = ((d.backfill && d.backfill.september) || []).map((r) =>
    `<tr><td class="d">${esc(r.date)}</td><td class="where"><code>${esc(r.ticket)}</code></td><td class="h">${esc(r.hours)}</td><td class="where">${codeify(r.for)}</td></tr>`).join('\n');
  const bfTotal = ((d.backfill && d.backfill.september) || []).reduce((a, r) => a + (+r.hours || 0), 0);
  const bfNotes = ((d.backfill && d.backfill.notes) || []).map((n) =>
    `<div class="note${n.type === 'alert' ? ' alert' : ''}">${codeify(n.text)}</div>`).join('\n    ');
  const openQ = (d.openQuestions || []).map((q) => `<li><b>${esc(q.date)}</b> — ${codeify(q.text)}</li>`).join('\n        ');

  return `<title>${esc(d.title || 'Tracked time')}</title>
<meta name="description" content="${esc(d.subtitle || 'How the company sees my tracked time, day by day, plus the work that reads as zero.')}">
<style>${CSS}</style>

<header class="top">
  <div class="wrap">
    <p class="eyebrow">Proof of work · Jira worklog vs reality</p>
    <h1>${esc(d.title || 'How the company sees my tracked time')}</h1>
    <p class="sub">${esc(d.subtitle || '')}</p>
    <div class="links">
      ${links}
    </div>
  </div>
</header>

<div class="wrap">
  <div class="band">
      ${bandHtml}
  </div>

  <div class="tabs" role="tablist">
    <button class="tab" role="tab" aria-selected="true" aria-controls="p-company" id="t-company">What the company sees</button>
    <button class="tab" role="tab" aria-selected="false" aria-controls="p-shadows" id="t-shadows">In the shadows</button>
    <button class="tab" role="tab" aria-selected="false" aria-controls="p-plan" id="t-plan">Backfill plan</button>
  </div>

  <section class="panel on" id="p-company" role="tabpanel" aria-labelledby="t-company">
    <h2>The Jira worklog — day by day</h2>
    <p class="lede">This is what a manager sees in the worklog report. Each day is checked against git: a day with commits but little/no logged time is flagged.</p>
    <div class="legend">
      <span><i class="dot" style="background:var(--full)"></i> full day (≥8h)</span>
      <span><i class="dot" style="background:var(--partial)"></i> light / partial</span>
      <span><i class="dot" style="background:var(--bad)"></i> gap or under-logged</span>
      <span><i class="dot" style="background:var(--pto)"></i> day off</span>
      <span><i class="dot" style="background:var(--hole)"></i> API can't read it</span>
      <span><i class="dot" style="background:var(--open)"></i> open question</span>
    </div>
${d.months.map(monthTable).join('\n\n')}
  </section>

  <section class="panel" id="p-shadows" role="tabpanel" aria-labelledby="t-shadows">
    <h2>The work that reads as ~zero</h2>
    <p class="lede">A timesheet credits hours against tickets. It can't see code volume, the colleagues' PRs you reviewed, or the research/audit docs you authored — each below with <em>why</em> it's invisible.</p>
    <div class="cards">
      ${cards}
    </div>
    ${d.shadows && d.shadows.authorshipNote ? `<div class="note">${codeify(d.shadows.authorshipNote)}</div>` : ''}

    <h2 style="margin-top:26px">The biggest shadow — reviewing the team's work</h2>
    <p class="lede">${esc((d.shadows && d.shadows.reviews && d.shadows.reviews.lede) || '')}</p>
    <div class="tbl-wrap"><table>
      <thead><tr><th>Reviewed for</th><th>Count</th><th>What they were</th></tr></thead>
      <tbody>
${revRows}
        <tr class="sub"><td>Total</td><td class="h">${esc(revTotal)}</td><td class="where">${esc((d.shadows && d.shadows.reviews && d.shadows.reviews.foot) || '')}</td></tr>
      </tbody>
    </table></div>

    <h2 style="margin-top:26px">Research &amp; audit deliverables</h2>
    <ul class="tight">
      ${docs}
    </ul>
  </section>

  <section class="panel" id="p-plan" role="tabpanel" aria-labelledby="t-plan">
    <h2>Backfill plan</h2>
    <p class="lede">${d.backfill && d.backfill.lede ? codeify(d.backfill.lede) : 'Nothing is written to Jira yet — these are drafts. On your word each worklog is logged on its real date, delta-only.'}</p>
    <h3 style="margin:18px 0 4px;font-size:15px">September — fill the gaps${bfTotal ? ` (+${bfTotal}h)` : ''}</h3>
    <div class="tbl-wrap"><table>
      <thead><tr><th>Date</th><th>Ticket</th><th>Hours</th><th>For</th></tr></thead>
      <tbody>
${bfRows}
        <tr class="sub"><td class="d">+${bfTotal}h</td><td></td><td class="h">${bfTotal}</td><td></td></tr>
      </tbody>
    </table></div>
    ${bfNotes}
    ${openQ ? `<div class="ask"><h3>Open questions</h3><ul class="tight">\n        ${openQ}\n      </ul></div>` : ''}
  </section>

  <footer>${codeify(d.footer || '')}</footer>
</div>

<script>${JS}</script>`;
}

function computeBand(d) {
  const b = [];
  for (const m of d.months) {
    b.push({ k: m.name.split(' ')[0] + ' logged', v: `${m.totalReadable}<small>h</small>`, n: `${m.daysWorked} days · ${m.complete ? 'complete' : 'floor (tail unread)'}` });
  }
  const gaps = d.months.reduce((a, m) => a + (m.gaps || 0), 0);
  if (gaps) b.push({ k: 'Backfill gaps', v: String(gaps), n: ((d.backfill && d.backfill.gapsNote) || 'worked, 0h logged'), warn: true });
  if (d.underCount) b.push({ k: 'Under-logged', v: String(d.underCount), n: (d.underNote || ''), warn: true });
  if (d.loggedThisRun) b.push({ k: 'Logged this run', v: esc(d.loggedThisRun), n: (d.loggedNote || '') });
  if (d.shadows && d.shadows.commitsTotal) b.push({ k: 'In the shadows', v: `${d.shadows.commitsTotal}<small> commits</small>`, n: (d.shadows.shadowNote || '') });
  return b;
}

const CSS = `
  :root{--ground:#eef1f4;--panel:#fff;--ink:#1a2130;--muted:#5b6575;--faint:#8893a3;--hair:#dde1e8;--hair2:#eceff3;
    --accent:#1f6f8b;--accent-d:#155266;--accent-wash:#e5f0f3;--full:#2e7d55;--full-w:#e4f1ea;--partial:#a9711a;--partial-w:#f6edda;
    --bad:#c0392b;--bad-w:#f7e3e0;--pto:#8a93a3;--pto-w:#eef0f3;--hole:#6d55b8;--hole-w:#ece7f7;--open:#1f6f8b;--open-w:#e5f0f3;
    --mono:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;--sans:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif}
  *{box-sizing:border-box}
  body{background:var(--ground);color:var(--ink);font-family:var(--sans);line-height:1.5;margin:0;-webkit-font-smoothing:antialiased;padding:0 0 64px}
  .wrap{max-width:1040px;margin:0 auto;padding:0 20px}
  header.top{background:linear-gradient(135deg,var(--accent-d),var(--accent));color:#fff;padding:34px 0 30px;margin-bottom:26px;border-bottom:3px solid var(--accent-d)}
  .eyebrow{font-family:var(--mono);font-size:12px;letter-spacing:.14em;text-transform:uppercase;opacity:.82;margin:0 0 8px}
  h1{font-size:30px;line-height:1.12;margin:0 0 10px;text-wrap:balance;font-weight:650;letter-spacing:-.01em}
  .sub{max-width:64ch;opacity:.92;margin:0 0 18px;font-size:15px}
  .links{display:flex;gap:10px;flex-wrap:wrap}
  .btn{display:inline-flex;align-items:center;gap:7px;background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.4);color:#fff;text-decoration:none;font-size:13.5px;padding:8px 13px;border-radius:7px;font-weight:550;transition:background .15s}
  .btn:hover{background:rgba(255,255,255,.26)} .btn b{font-family:var(--mono);font-weight:600}
  .band{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin-bottom:26px}
  .stat{background:var(--panel);border:1px solid var(--hair);border-radius:10px;padding:15px 16px}
  .stat .k{font-family:var(--mono);font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:var(--faint);margin:0 0 7px}
  .stat .v{font-size:27px;font-weight:650;font-family:var(--mono);line-height:1;font-variant-numeric:tabular-nums}
  .stat .v small{font-size:14px;color:var(--muted);font-weight:500}
  .stat .n{font-size:12.5px;color:var(--muted);margin:7px 0 0}
  .stat.warn{border-color:var(--bad);background:var(--bad-w)} .stat.warn .v{color:var(--bad)}
  .tabs{display:flex;gap:4px;border-bottom:2px solid var(--hair);margin-bottom:22px;flex-wrap:wrap}
  .tab{appearance:none;background:none;border:0;border-bottom:2px solid transparent;margin-bottom:-2px;font-family:var(--sans);font-size:14.5px;font-weight:600;color:var(--muted);padding:11px 15px;cursor:pointer}
  .tab:hover{color:var(--ink)} .tab[aria-selected="true"]{color:var(--accent-d);border-bottom-color:var(--accent)}
  .tab:focus-visible{outline:2px solid var(--accent);outline-offset:2px;border-radius:4px}
  .panel{display:none} .panel.on{display:block;animation:fade .2s ease}
  @keyframes fade{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}
  @media (prefers-reduced-motion:reduce){.panel.on{animation:none}}
  h2{font-size:19px;margin:4px 0 4px;font-weight:650;letter-spacing:-.01em}
  .lede{color:var(--muted);font-size:14px;margin:0 0 18px;max-width:72ch}
  .month-h{display:flex;align-items:baseline;gap:12px;margin:26px 0 10px;flex-wrap:wrap}
  .month-h h3{font-size:16px;margin:0;font-weight:650}
  .month-h .tot{font-family:var(--mono);font-size:13px;color:var(--muted);font-variant-numeric:tabular-nums}
  .month-h .tot b{color:var(--ink)}
  .tbl-wrap{overflow-x:auto;border:1px solid var(--hair);border-radius:10px;background:var(--panel)}
  table{border-collapse:collapse;width:100%;font-size:13.5px;min-width:560px}
  th{text-align:left;font-family:var(--mono);font-size:10.5px;letter-spacing:.08em;text-transform:uppercase;color:var(--faint);font-weight:600;padding:10px 12px;border-bottom:1px solid var(--hair);white-space:nowrap}
  td{padding:9px 12px;border-bottom:1px solid var(--hair2);vertical-align:top}
  tr:last-child td{border-bottom:0}
  td.d{font-family:var(--mono);white-space:nowrap;color:var(--muted);font-variant-numeric:tabular-nums}
  td.wd{color:var(--faint);font-size:12.5px}
  td.h{font-family:var(--mono);font-weight:600;text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
  td.where{font-size:12.5px;color:var(--muted)}
  td.where code{font-family:var(--mono);font-size:11.5px;color:var(--ink);background:var(--hair2);padding:1px 4px;border-radius:3px}
  tr.sub td{background:var(--accent-wash);font-weight:600} tr.sub td.h{color:var(--accent-d)}
  tr.zero td{background:#fcfcfd} tr.flag-bad td.d,tr.flag-bad td.h{color:var(--bad)}
  .pill{display:inline-block;font-family:var(--mono);font-size:10.5px;font-weight:650;letter-spacing:.04em;padding:2px 8px;border-radius:20px;white-space:nowrap;text-transform:uppercase}
  .p-full{background:var(--full-w);color:var(--full)} .p-part{background:var(--partial-w);color:var(--partial)}
  .p-gap{background:var(--bad-w);color:var(--bad)} .p-pto{background:var(--pto-w);color:var(--pto)}
  .p-hole{background:var(--hole-w);color:var(--hole)} .p-under{background:var(--bad-w);color:var(--bad)}
  .p-open{background:var(--open-w);color:var(--open)}
  .hole-tag{display:inline-block;font-family:var(--mono);font-size:10px;color:var(--hole);background:var(--hole-w);padding:1px 6px;border-radius:20px}
  .note{background:var(--hole-w);border:1px solid #d9cff0;border-left:4px solid var(--hole);border-radius:8px;padding:13px 15px;margin:18px 0;font-size:13.5px;color:#443a66}
  .note.alert{background:var(--bad-w);border-color:#edc3bc;border-left-color:var(--bad);color:#7a241a}
  .legend{display:flex;gap:16px;flex-wrap:wrap;margin:14px 0 4px;font-size:12px;color:var(--muted)}
  .legend span{display:inline-flex;align-items:center;gap:6px} .dot{width:9px;height:9px;border-radius:50%;display:inline-block}
  .cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:14px;margin:4px 0 8px}
  .card{background:var(--panel);border:1px solid var(--hair);border-radius:10px;padding:16px 17px;position:relative;overflow:hidden}
  .card::before{content:"";position:absolute;left:0;top:0;bottom:0;width:4px;background:var(--accent)}
  .card.rev::before{background:var(--hole)} .card.doc::before{background:var(--full)} .card.code::before{background:var(--partial)}
  .card .ct{font-size:13px;font-weight:650;margin:0 0 4px;padding-left:4px}
  .card .cv{font-family:var(--mono);font-size:26px;font-weight:650;line-height:1;padding-left:4px;font-variant-numeric:tabular-nums}
  .card .cw{font-size:12px;color:var(--muted);margin:9px 0 0;padding-left:4px}
  .why{display:inline-block;font-family:var(--mono);font-size:10px;letter-spacing:.05em;text-transform:uppercase;color:var(--faint);border:1px solid var(--hair);border-radius:4px;padding:1px 6px;margin:9px 0 0 4px}
  ul.tight{margin:6px 0 0;padding-left:20px;font-size:13.5px;color:var(--muted)} ul.tight li{margin:4px 0}
  ul.tight code{font-family:var(--mono);font-size:11.5px;background:var(--hair2);padding:1px 4px;border-radius:3px;color:var(--ink)}
  .ask{background:var(--accent-wash);border:1px solid #c5dde4;border-radius:10px;padding:15px 17px;margin-top:20px} .ask h3{margin:0 0 8px;font-size:15px}
  footer{color:var(--faint);font-size:12px;margin-top:30px;border-top:1px solid var(--hair);padding-top:14px} footer code{font-family:var(--mono)}
`;

const JS = `
  const tabs=[...document.querySelectorAll('.tab')];
  const panels={'t-company':'p-company','t-shadows':'p-shadows','t-plan':'p-plan'};
  function sel(id){tabs.forEach(t=>{const on=t.id===id;t.setAttribute('aria-selected',on);document.getElementById(panels[t.id]).classList.toggle('on',on);});}
  tabs.forEach((t,i)=>{t.addEventListener('click',()=>sel(t.id));
    t.addEventListener('keydown',e=>{if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();const n=(i+(e.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length;tabs[n].focus();sel(tabs[n].id);}});});
`;

if (wantHtml) {
  const out = htmlOutArg || path.join(os.homedir(), '.claude/worklog/company-view.html');
  fs.writeFileSync(out, buildHtml(d));
  console.log(out);
  process.exit(0);
}

// =========================================================================
// Terminal renderer (default)
// =========================================================================
function pad(s, n) { s = String(s); return s.length >= n ? s : s + ' '.repeat(n - s.length); }
function lpad(s, n) { s = String(s); return s.length >= n ? s : ' '.repeat(n - s.length) + s; }
const line = (c = '─', n = 78) => DIM + c.repeat(n) + R;

console.log('');
console.log(B + (d.title || 'How the company sees my tracked time') + R);
if (d.subtitle) console.log(DIM + wrap(d.subtitle, 78) + R);
console.log('');

for (const m of d.months) {
  console.log(B + m.name + R + '   ' + DIM + `${m.totalReadable}h · ${m.daysWorked}/${m.weekdays} weekdays` + (m.gaps ? ` · ${m.gaps} gaps` : '') + ` · ${m.complete ? 'complete' : 'FLOOR (tail unread)'}` + R);
  if (m.note) console.log('  ' + '\x1b[35m' + wrap(stripCode(m.note), 76, '  ') + R);
  console.log('  ' + DIM + pad('DATE', 8) + pad('DAY', 5) + lpad('H', 6) + '  ' + pad('FLAG', 10) + 'WHERE' + R);
  console.log('  ' + line('─', 76));
  for (const row of m.rows) {
    const f = FLAG[row.flag] || FLAG.partial;
    const h = fmtH(row.hours);
    const flagCell = f.ansi + pad(f.glyph + ' ' + f.label, 10) + R;
    const where = clip(stripCode(whereStr(row)) + (row.note ? ` [${row.note}]` : ''), 46);
    console.log('  ' + pad(row.date, 8) + DIM + pad(row.wd, 5) + R + f.ansi + lpad(h, 6) + R + '  ' + flagCell + DIM + where + R);
  }
  console.log('  ' + line('─', 76));
  console.log('  ' + B + pad('TOTAL', 13) + lpad(String(m.totalReadable), 6) + R + '  ' + DIM + (m.subNote || `${m.daysWorked} days worked`) + R);
  console.log('');
}

// shadows
if (d.shadows) {
  console.log(B + 'IN THE SHADOWS' + R + DIM + '  (work that reads as ~zero)' + R);
  for (const c of (d.shadows.cards || [])) console.log('  ' + pad(stripCode(String(c.value)), 10) + pad(c.title, 30) + DIM + `[${c.why}]` + R);
  if (d.shadows.reviews) {
    console.log('  ' + DIM + 'reviews: ' + R + d.shadows.reviews.rows.map((r) => `${r.who} ×${r.count}`).join(' · ') + DIM + `  (total ${d.shadows.reviews.total}, ~1h logged)` + R);
  }
  console.log('');
}

// backfill
if (d.backfill && d.backfill.september && d.backfill.september.length) {
  const tot = d.backfill.september.reduce((a, r) => a + (+r.hours || 0), 0);
  console.log(B + `BACKFILL PLAN` + R + DIM + `  (+${tot}h · nothing logged yet — draft)` + R);
  for (const r of d.backfill.september) console.log('  ' + pad(r.date, 14) + pad(r.ticket, 9) + lpad(r.hours + 'h', 5) + '  ' + DIM + clip(stripCode(r.for), 44) + R);
  for (const n of (d.backfill.notes || [])) console.log('  ' + (n.type === 'alert' ? '\x1b[31m' : '\x1b[35m') + '▸ ' + wrap(stripCode(n.text), 74, '    ') + R);
  console.log('');
}
if (d.openQuestions && d.openQuestions.length) {
  console.log(B + 'OPEN QUESTIONS' + R);
  for (const q of d.openQuestions) console.log('  ' + '\x1b[36m' + '❓ ' + q.date + R + ' — ' + DIM + stripCode(q.text) + R);
  console.log('');
}

// links
for (const l of (d.reportLinks || [])) console.log(DIM + '🔗 ' + l.name + ': ' + R + l.url);
console.log('');

// ---- small helpers ----
function clip(s, n) { s = String(s); return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s; }
function stripCode(s) { return String(s).replace(/`/g, ''); }
function wrap(s, n, indent = '') {
  const words = String(s).split(/\s+/); const out = []; let cur = '';
  for (const w of words) { if ((cur + ' ' + w).trim().length > n) { out.push(cur); cur = w; } else cur = (cur + ' ' + w).trim(); }
  if (cur) out.push(cur);
  return out.join('\n' + indent);
}
