#!/usr/bin/env node
/* ============================================================================
 * coverage-research-report — GENERIC builder
 * ----------------------------------------------------------------------------
 * Renders the tabbed HTML "honest researcher" report from EITHER:
 *   (A) a PROJECT FOLDER — REPORT_DIR=<dir> with report.config.json + one folder
 *       per section (= one tab). This is the house layout (see data_root README).
 *   (B) a single markdown — REPORT_MD=<file> with a leading ```json config block
 *       + `##`-delimited sections. (backward-compatible.)
 *
 * Output → $TMPDIR/coverage-report.html (override REPORT_OUT). Publish via the
 * Artifact tool with url=<the /code/artifact/uuid> to redeploy the SAME artifact.
 *
 * Stats "auto:<marker>" are TALLIED from the prose (never hand-typed). Status
 * comes from tracks[] (plan/tracks.json in folder mode, else config.tracks) and
 * the Plan tab's table is GENERATED from it. A tab may carry `views:[…]` for a
 * 3-way-style switcher (per-feature / unified / oracle).
 * ==========================================================================*/
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');

function loadMarked() {
  const tries = [
    process.env.MARKED_PATH, 'marked',
    path.join(__dirname, 'node_modules/marked'),      // vendored next to the skill (npm i marked here)
    path.join(process.cwd(), 'node_modules/marked'),
  ].filter(Boolean);
  for (const t of tries) { try { const m = require(t); return m.marked || m; } catch (_) {} }
  throw new Error('`marked` not found. `npm i -g marked`, or set MARKED_PATH.');
}
const marked = loadMarked();
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// Raw `<`/`>` in a markdown table cell (e.g. a bug summary "id > INT_MAX", "<script>") makes `marked`
// emit a real tag that breaks the table and foster-parents everything after it (incl. the trailing
// <script>) out of the DOM — killing tab-switching. Escape angles on table-row lines, then restore a
// tight allowlist of tags we intentionally put in rows (e.g. tracksTable's <sub>, a cell's <pre class="code">).
const escTableAngles = (md) => md.split('\n').map((ln) => (/^\s*\|/.test(ln)
  // code spans are left alone: marked escapes them itself, so escaping here showed a literal "&gt;"
  ? ln.split(/(`[^`]*`)/).map((seg) => (seg.startsWith('`') ? seg
    : seg.replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/&lt;(\/?(?:sub|sup|br))\s*\/?&gt;/g, '<$1>')
      .replace(/&lt;(pre class="code"|\/pre|span class="chip(?: lbl(?: bad| warn| ok| q)?)?"|\/span)&gt;/g, '<$1>'))).join('')
  : ln)).join('\n');
// a table whose first header is "#" holds short row ids: tag it so that column stays narrow
// …and give its other columns widths that follow how much text each holds, so a long cell is not
// squeezed while a short one wastes space (sqrt damps one huge cell; each column gets at least 8%)
const colWidths = (tbl) => {
  const rows = tbl.split(/<tr>/).slice(1).map((r) => (r.match(/<t[hd][^>]*>[\s\S]*?<\/t[hd]>/g) || [])
    .map((c) => c.replace(/<[^>]+>/g, '').length));
  const n = rows[0] ? rows[0].length : 0;
  if (n < 3) return '';
  const w = Array.from({ length: n - 1 }, (_, i) => Math.sqrt(rows.reduce((a, r) => a + (r[i + 1] || 0), 0) + 1));
  const pct = w.map((x) => Math.max(8, (x / w.reduce((a, b) => a + b, 0)) * 100));
  const sum = pct.reduce((a, b) => a + b, 0);
  return '<colgroup><col class="idc">' + pct.map((x) => `<col style="width:${(x * 100 / sum).toFixed(1)}%">`).join('') + '</colgroup>';
};
const md2html = (md) => marked(escTableAngles(md)).replace(/<table>(\s*<thead>\s*<tr>\s*<th[^>]*>#<\/th>[\s\S]*?<\/table>)/g,
  (_, rest) => '<table class="idcol">' + colWidths(rest) + rest);
const readSafe = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch (_) { return ''; } };
// A section file's leading YAML frontmatter (---…---) is metadata for the folder index, not tab content.
const stripFm = (md) => md.replace(/^---\n[\s\S]*?\n---\n/, '');
// section content = *.md in the folder, SORTED by name — but never README.md
// (that's the folder's index/navigation, not tab content) nor _underscore files.
const globMd = (dir) => { try { return fs.readdirSync(dir).filter((f) => /\.md$/.test(f) && !/^readme\.md$/i.test(f) && !f.startsWith('_')).sort().map((f) => stripFm(readSafe(path.join(dir, f)))).join('\n\n'); } catch (_) { return ''; } };

// ---- resolve source: (A) folder project, or (B) single markdown ------------
const DIR = process.env.REPORT_DIR && path.resolve(process.env.REPORT_DIR);
let cfg, mode, projectDir = '', mdDir = '', bodyForStats = '';
const sections = {};
function slug(s) { return s.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''); }

if (DIR) {
  mode = 'folder'; projectDir = DIR;
  const cfgPath = path.join(DIR, 'report.config.json');
  if (!fs.existsSync(cfgPath)) throw new Error(`folder mode: ${cfgPath} not found`);
  cfg = JSON.parse(readSafe(cfgPath));
  bodyForStats = (cfg.tabs || []).map((t) => t.section ? globMd(path.join(DIR, t.section)) : '').join('\n');
} else {
  mode = 'md';
  const MD_PATH = process.env.REPORT_MD || path.join(process.cwd(), 'report.md');
  if (!fs.existsSync(MD_PATH)) throw new Error(`report markdown not found: ${MD_PATH} (set REPORT_MD or REPORT_DIR)`);
  mdDir = path.dirname(MD_PATH);
  const raw = fs.readFileSync(MD_PATH, 'utf8');
  const cfgMatch = raw.match(/```json\s+config\s*\n([\s\S]*?)\n```/);
  if (!cfgMatch) throw new Error('single-md mode: missing a leading ```json config block');
  cfg = JSON.parse(cfgMatch[1]);
  const body = raw.slice(cfgMatch.index + cfgMatch[0].length);
  bodyForStats = body;
  body.split(/\n(?=## )/).forEach((chunk) => {
    const m = chunk.match(/^##\s+(.+)/m);
    if (m) sections[slug(m[1])] = chunk.replace(/^##\s+.+\n/, '');
  });
}
function pickSection(frag) {
  const want = slug(frag);
  const key = Object.keys(sections).find((k) => k === want) || Object.keys(sections).find((k) => k.includes(want));
  return key ? sections[key] : '';
}
// a file ref resolves: absolute · else relative to the tab's section folder (folder mode) · else the md dir
function resolveRef(tab, rel) {
  if (path.isAbsolute(rel)) return rel;
  if (mode === 'folder') return path.join(projectDir, tab.section || '', rel);
  return path.join(mdDir, rel);
}

// ---- stats: "auto:<marker>" tallied from the prose; else literal ----------
// A stat may add `from:"<section>"` to tally WITHIN one section (folder: that
// section's md; single-md: that `##` section) instead of the whole doc.
const tallyIn = (text, marker) => {
  if (marker === '####') return (text.match(/^#### /gm) || []).length;
  if (marker === '###') return (text.match(/^### /gm) || []).length;
  const re = marker.startsWith('/') && marker.lastIndexOf('/') > 0
    ? new RegExp(marker.slice(1, marker.lastIndexOf('/')), marker.slice(marker.lastIndexOf('/') + 1) || 'g')
    : new RegExp(marker.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g');
  return (text.match(re) || []).length;
};
// `from` may be one section or a list (tally across several view folders)
const statScope = (from) => !from ? bodyForStats : [].concat(from).map((f) => (mode === 'folder' ? globMd(path.join(projectDir, f)) : pickSection(f))).join('\n\n');
const stats = (cfg.stats || []).map((s) => ({ ...s, value: typeof s.value === 'string' && s.value.startsWith('auto:') ? tallyIn(statScope(s.from), s.value.slice(5)) : s.value }));

// ---- tracks[] — folder: plan/tracks.json else config.tracks ---------------
function loadTracks() {
  if (mode === 'folder') {
    const tp = path.join(projectDir, 'plan', 'tracks.json');
    if (fs.existsSync(tp)) { try { return JSON.parse(readSafe(tp)); } catch (_) {} }
  }
  return cfg.tracks || [];
}
const TRACKS = loadTracks();
const JIRA = (ref) => (cfg.jiraBase || 'https://your-org.atlassian.net/browse/') + ref;
const GLYPH = { done: '🟢', in_progress: '🟡', blocked: '🔴', planned: '⚪' };
function tracksTableMd(tracks) {
  if (!Array.isArray(tracks) || !tracks.length) return '';
  const rows = tracks.map((t) => `| [${t.jira}](${JIRA(t.jira)}) | ${GLYPH[t.status] || '⚪'} ${t.status || ''} | ${t.now_next || '—'}${t.updated ? ` <sub>${t.updated}</sub>` : ''} |`).join('\n');
  return `### Where we are — status by track\n\n| Track | Status | Now / next |\n|---|---|---|\n${rows}\n\n`;
}

// ---- a tab's html (md section · oracle file · or a view-switcher) ----------
function codeBlock(file) { return `<pre class="code">${esc(readSafe(file) || '// not readable: ' + file)}</pre>`; }
function sectionMd(tab) { return mode === 'folder' && tab.section ? globMd(path.join(projectDir, tab.section)) : pickSection(tab.from || tab.id); }
function viewHtml(tab, v) {
  const lead = v.lead ? `<p class="schema-lead">${v.lead}</p>` : '';
  if (v.oracleFile) return lead + codeBlock(resolveRef(tab, v.oracleFile));
  // v.linkBase: where a view file's relative ./links point once rendered outside its repo (e.g. a GitHub tree URL).
  const rebase = (md) => v.linkBase ? md.replace(/\]\(\.\//g, '](' + v.linkBase.replace(/\/?$/, '/')) : md;
  if (v.file) return lead + (/\.(md|markdown)$/.test(v.file) ? `<div class="md">${md2html(rebase(stripFm(readSafe(resolveRef(tab, v.file)))))}</div>` : codeBlock(resolveRef(tab, v.file)));
  if (v.section) return lead + `<div class="md">${md2html(globMd(path.join(projectDir, v.section)))}</div>`;
  return lead;
}
function tabHtml(tab) {
  if (Array.isArray(tab.views)) {
    const btns = tab.views.map((v, i) => `<button role="tab" aria-selected="${i === 0}" data-sw="${tab.id}-${v.id}">${v.label}</button>`).join('');
    const panes = tab.views.map((v, i) => `<div id="${tab.id}-${v.id}" class="sview${i === 0 ? ' on' : ''}">${viewHtml(tab, v)}</div>`).join('');
    return `${tab.lead ? `<p class="schema-lead">${tab.lead}</p>` : ''}<div class="switch" role="tablist">${btns}</div>${panes}`;
  }
  if (tab.oracleFile) return `${tab.lead ? `<p class="lead">${tab.lead}</p>` : ''}${codeBlock(resolveRef(tab, tab.oracleFile))}`;
  let md = sectionMd(tab);
  if (tab.tracksTable) md = tracksTableMd(TRACKS) + md;
  return `<div class="md">${md2html(md)}</div>`;
}

const tabs = cfg.tabs || [];
const tabsBar = tabs.map((t, i) => `<button class="tab" role="tab" aria-selected="${i === 0}" data-go="${t.id}">${t.label}${t.ref ? `<span class="ref">${t.ref}</span>` : ''}</button>`).join('');
const panels = tabs.map((t, i) => {
  const refLine = t.ref ? `<div class="panel-ref"><a href="${JIRA(t.ref)}">${t.ref}</a></div>` : (t.refLabel ? `<div class="panel-ref">${t.refLabel}</div>` : '');
  return `<section class="panel${i === 0 ? ' on' : ''}" id="p-${t.id}">${refLine}${tabHtml(t)}</section>`;
}).join('\n');
const statsBar = stats.length ? `<div class="stats">${stats.map((s) => `<div class="stat${s.tone ? ' ' + s.tone : ''}"><div class="n">${s.value}</div><div class="l">${s.label}</div></div>`).join('')}</div>` : '';

const css = `
  :root{--ground:#F4F6F9;--panel:#FFFFFF;--ink:#14202B;--muted:#55636F;--faint:#8A96A3;--line:#E3E8EF;
    --primary:#3B52C4;--teal:#0E7C86;--violet:#7A4FC0;--ok:#1F9D6B;--warn:#C07E16;--bad:#D4483B;--mute:#9AA6B2;
    --soft:#eef1f6;--h4bg:#eef1fb;--quote:#eef7f8;--thbg:#fbfcfe;--switchon:#FFFFFF;
    --chip-bad-bg:#fde8e6;--chip-bad-fg:#b3261e;--chip-warn-bg:#fdf1dc;--chip-warn-fg:#8a5a00;--chip-ok-bg:#e3f5ec;--chip-ok-fg:#16704c;
    --chip-q-bg:#eef1f6;--chip-q-fg:#55636f;--chip-info-bg:#e8ecfb;--chip-info-fg:#3b52c4;color-scheme:light;
    --mono:ui-monospace,"SF Mono","Cascadia Code",Menlo,monospace;--sans:system-ui,-apple-system,"Segoe UI",sans-serif;}
  @media (prefers-color-scheme:dark){:root:not([data-theme="light"]){--ground:#0f141a;--panel:#161d26;--ink:#e6edf3;--muted:#a9b4bf;--faint:#7d8a97;--line:#2a3441;--primary:#8fa2ff;--teal:#4cc3cc;--violet:#b99af0;--ok:#4cc38a;--warn:#e0a84a;--bad:#ff8a7d;--mute:#8d99a5;--soft:#1f2833;--h4bg:#1c2540;--quote:#15292c;--thbg:#1a222c;--switchon:#2a3441;--chip-bad-bg:#3a1d1b;--chip-bad-fg:#ff9b90;--chip-warn-bg:#3a2c12;--chip-warn-fg:#f0c070;--chip-ok-bg:#163126;--chip-ok-fg:#7fd8a8;--chip-q-bg:#25303b;--chip-q-fg:#b5c0cb;--chip-info-bg:#1f2850;--chip-info-fg:#a9b6ff;color-scheme:dark}}
  :root[data-theme="dark"]{--ground:#0f141a;--panel:#161d26;--ink:#e6edf3;--muted:#a9b4bf;--faint:#7d8a97;--line:#2a3441;--primary:#8fa2ff;--teal:#4cc3cc;--violet:#b99af0;--ok:#4cc38a;--warn:#e0a84a;--bad:#ff8a7d;--mute:#8d99a5;--soft:#1f2833;--h4bg:#1c2540;--quote:#15292c;--thbg:#1a222c;--switchon:#2a3441;--chip-bad-bg:#3a1d1b;--chip-bad-fg:#ff9b90;--chip-warn-bg:#3a2c12;--chip-warn-fg:#f0c070;--chip-ok-bg:#163126;--chip-ok-fg:#7fd8a8;--chip-q-bg:#25303b;--chip-q-fg:#b5c0cb;--chip-info-bg:#1f2850;--chip-info-fg:#a9b6ff;color-scheme:dark}
  *{box-sizing:border-box}
  body{margin:0;background:var(--ground);color:var(--ink);font-family:var(--sans);line-height:1.5}
  .wrap{max-width:1080px;margin:0 auto;padding:40px 24px 90px}
  .eyebrow{font:600 12px/1 var(--mono);letter-spacing:.16em;text-transform:uppercase;color:var(--primary)}
  h1{font-size:30px;font-weight:760;letter-spacing:-.02em;margin:11px 0 8px;text-wrap:balance}
  .lede{font-size:16px;color:var(--muted);max-width:74ch;margin-bottom:22px}
  .stats{display:flex;flex-wrap:wrap;gap:0;margin:0 0 26px;border:1px solid var(--line);border-radius:12px;overflow:hidden;background:var(--panel)}
  .stat{flex:1 1 110px;padding:13px 15px;border-right:1px solid var(--line)}.stat:last-child{border-right:none}
  .stat .n{font:750 22px/1 var(--sans);letter-spacing:-.03em}.stat .l{font-size:11px;color:var(--faint);margin-top:4px}
  .stat.ok .n{color:var(--ok)}.stat.warn .n{color:var(--warn)}.stat.q .n{color:var(--mute)}.stat.bad .n{color:var(--bad)}
  .tabs{display:flex;flex-wrap:wrap;gap:4px;border-bottom:2px solid var(--line);margin-bottom:24px;position:sticky;top:0;background:var(--ground);z-index:5;padding-top:4px}
  .tab{appearance:none;border:none;background:none;font:600 14px/1 var(--sans);color:var(--muted);padding:12px 16px 13px;cursor:pointer;border-bottom:2px solid transparent;margin-bottom:-2px;display:flex;align-items:center;gap:8px}
  .tab:hover{color:var(--ink)}
  .tab[aria-selected="true"]{color:var(--primary);border-bottom-color:var(--primary)}
  .tab .ref{font:600 10px/1 var(--mono);color:var(--faint);background:var(--soft);padding:3px 6px;border-radius:5px}
  .panel{display:none}.panel.on{display:block;animation:fade .2s ease}
  @keyframes fade{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}
  .panel-ref{font-size:12.5px;color:var(--faint);margin:-6px 0 16px}
  .panel-ref a{color:var(--primary);text-decoration:none;font-weight:600}
  .md h2{font-size:20px;font-weight:720;margin:30px 0 12px;padding-bottom:8px;border-bottom:1px solid var(--line)}
  .md h2:first-child{margin-top:0}
  .md h3{font-size:15px;font-weight:700;margin:26px 0 9px;color:var(--primary)}
  .md h4{font:650 13.5px/1.3 var(--sans);margin:20px 0 6px;padding:6px 10px;background:var(--h4bg);border-left:3px solid var(--primary);border-radius:0 6px 6px 0}
  .md p,.lead{max-width:78ch;margin:0 0 11px;color:var(--muted)}.md p b,.md li b{color:var(--ink)}
  .md li{color:var(--muted);margin:3px 0}
  .md code{font-family:var(--mono);font-size:.86em;background:var(--soft);padding:1px 5px;border-radius:4px}
  .md blockquote{border-left:3px solid var(--teal);background:var(--quote);margin:0 0 13px;padding:9px 15px;border-radius:0 8px 8px 0;color:var(--muted)}
  .md blockquote p{margin:0}
  .md table{border-collapse:collapse;width:100%;font-size:12.5px;margin:4px 0 18px;display:block;overflow-x:auto}
  .md th,.md td{text-align:left;padding:7px 11px;border-bottom:1px solid var(--line);vertical-align:top}
  .md th{font:600 11px/1.3 var(--mono);letter-spacing:.04em;text-transform:uppercase;color:var(--faint);background:var(--thbg)}
  .md td:first-child{font-family:var(--mono);font-size:11.5px;white-space:nowrap}
  .switch{display:inline-flex;background:var(--soft);border-radius:9px;padding:3px;gap:3px;margin-bottom:16px}
  .switch button{appearance:none;border:none;background:none;font:600 12.5px/1 var(--sans);color:var(--muted);padding:8px 14px;border-radius:7px;cursor:pointer}
  .switch button[aria-selected="true"]{background:var(--switchon);color:var(--primary);box-shadow:0 1px 2px rgba(0,0,0,.06)}
  .sview{display:none}.sview.on{display:block}
  .schema-lead{font-size:14px;color:var(--muted);max-width:76ch;margin:0 0 16px}
  pre.code{background:#0f1620;color:#cdd8e3;border-radius:11px;padding:16px 18px;overflow-x:auto;font-family:var(--mono);font-size:12.5px;line-height:1.65;margin:0}
  .md pre{overflow-x:auto;max-width:100%}
  .md .chip{display:inline-block;font:700 10.5px/1.4 var(--mono);letter-spacing:.04em;padding:1px 6px;margin:0 0 4px;border-radius:var(--chip-radius,4px);background:var(--chip-warn-bg);color:var(--chip-warn-fg);white-space:normal;max-width:100%;overflow-wrap:anywhere;box-sizing:border-box}
  .md .chip.lbl{background:var(--chip-info-bg);color:var(--chip-info-fg);margin:0}.md .chip a{color:inherit}.md .chip.lbl.bad{background:var(--chip-bad-bg);color:var(--chip-bad-fg)}.md .chip.lbl.warn{background:var(--chip-warn-bg);color:var(--chip-warn-fg)}.md .chip.lbl.ok{background:var(--chip-ok-bg);color:var(--chip-ok-fg)}.md .chip.lbl.q{background:var(--chip-q-bg);color:var(--chip-q-fg)}.md p,.md li{overflow-wrap:anywhere}
  .switch{flex-wrap:wrap}
  @media (max-width:600px){.wrap{padding:24px 16px 60px}.tabs{flex-wrap:nowrap;overflow-x:auto}.tab{white-space:nowrap}}
  .panel [id]{scroll-margin-top:72px}
  .xlinks{font-size:12.5px;color:var(--muted);margin:8px 0 2px}.xlinks a{color:var(--primary);text-decoration:none}.xlinks a:hover{text-decoration:underline}.xlinks b{color:var(--ink)}
  .foot{margin-top:56px;padding-top:16px;border-top:1px solid var(--line);font-size:12px;color:var(--faint)}
`;

// Optional "morning" theme (cfg.theme === 'morning'): warm paper palette, Fraunces headline, square corners, one clay accent.
// Default reports are unchanged. Fraunces is embedded as a data URI (SIL OFL, assets/Fraunces-OFL.txt) — no network.
const MORNING_FONT = (() => { try { return fs.readFileSync(path.join(__dirname, 'assets/fraunces-latin-600-normal.woff2')).toString('base64'); } catch (_) { return ''; } })();
const MORNING_DARK = '--ground:#1C1B18;--panel:#22211E;--wash:#201F1C;--ink:#ECEAE3;--muted:#B5B3AA;--faint:#8E8C84;--line:#3A3833;--primary:#E07A55;--teal:#7FB3AE;--violet:#B9A3D6;--ok:#7DBF96;--warn:#D9A15A;--bad:#E07A55;--mute:#8E8C84;--soft:#2A2925;--h4bg:#2A2925;--quote:#262521;--thbg:#26251F;--switchon:#34322D;--chip-bad-bg:#3A2219;--chip-bad-fg:#F0A07F;--chip-warn-bg:#3A2D17;--chip-warn-fg:#E3B877;--chip-ok-bg:#1F3127;--chip-ok-fg:#8FD0A8;--chip-q-bg:#2E2D28;--chip-q-fg:#C2C0B6;--chip-info-bg:#2C2A35;--chip-info-fg:#C9C2E6;color-scheme:dark';
const morningCss = `
  ${MORNING_FONT ? `@font-face{font-family:"Fraunces";font-weight:600;font-style:normal;font-display:block;src:url(data:font/woff2;base64,${MORNING_FONT}) format("woff2")}` : ''}
  :root{--ground:#FCFCFB;--panel:#FCFCFB;--wash:#F9F9F7;--ink:#2E2C27;--muted:#6B6A63;--faint:#8E8C84;--line:#E4E3DC;
    --primary:#C6613F;--teal:#4F7F7A;--violet:#6F5A93;--ok:#3F7D5C;--warn:#A86A1D;--bad:#C6613F;--mute:#8E8C84;
    --soft:#F3F2EE;--h4bg:#F3F2EE;--quote:#F6F5F1;--thbg:#F6F5F1;--switchon:#FCFCFB;
    --chip-bad-bg:#F7E6DF;--chip-bad-fg:#9A4527;--chip-warn-bg:#F6ECDB;--chip-warn-fg:#7D5114;--chip-ok-bg:#E5EFE8;--chip-ok-fg:#2F5E45;
    --chip-q-bg:#EFEEE9;--chip-q-fg:#5E5D57;--chip-info-bg:#ECEAF2;--chip-info-fg:#4D4366;--card-radius:0;--chip-radius:2px;
    --sans:-apple-system,"Segoe UI",sans-serif;color-scheme:light}
  @media (prefers-color-scheme:dark){:root:not([data-theme="light"]){${MORNING_DARK}}}
  :root[data-theme="dark"]{${MORNING_DARK}}
  body{background:var(--ground)}
  .wrap{padding-top:0}
  .band{background:var(--wash);box-shadow:0 0 0 100vmax var(--wash);clip-path:inset(0 -100vmax);border-bottom:1px solid var(--line);padding:40px 0 22px;margin-bottom:22px}
  .eyebrow{color:var(--muted);letter-spacing:.12em}
  h1{font-family:"Fraunces",Georgia,serif;font-weight:600;font-size:40px;letter-spacing:-.01em;color:var(--ink)}
  @media (max-width:640px){h1{font-size:30px}}
  .md h3{color:var(--ink)}
  .md h4{border-left-color:var(--primary)}
  .stats,.md h4,pre.code,.switch,.switch button,.tab .ref,.md code,.md blockquote{border-radius:0}
  .stats{background:var(--panel)}
  .tabs{background:var(--ground)}
  .md a,.panel-ref a{color:var(--primary)}
  pre.code{background:#2E2C27;color:#ECEAE3}
  .md table{font-size:13px;line-height:1.5}
  .md th,.md td{min-width:9em}
  .md td:first-child{font-family:var(--sans);font-size:inherit;font-weight:600;color:var(--ink);white-space:normal;width:11em;min-width:8em}
  .md th:first-child{min-width:8em}
  @media (min-width:900px){.md table.idcol{display:table;table-layout:fixed}.md table.idcol col.idc{width:4.5em}.md table.idcol th,.md table.idcol td{min-width:0}}
  .md table.idcol th:first-child,.md table.idcol td:first-child{width:4.5em;min-width:4.5em;white-space:nowrap}
  .md table.idcol td a{white-space:normal;overflow-wrap:anywhere}
  .md th{color:var(--muted)}
  .md td a{white-space:nowrap}
  .md td code{overflow-wrap:anywhere}
  .switch{display:flex;flex-wrap:wrap;background:none;padding:0;gap:0;border-bottom:1px solid var(--line)}
  .switch button{padding:9px 13px;margin-bottom:-1px;border-bottom:2px solid transparent;white-space:nowrap}
  .switch button:hover{color:var(--ink)}
  .switch button[aria-selected="true"]{background:var(--soft);color:var(--ink);box-shadow:none;border-bottom-color:var(--primary)}
  @media (max-width:600px){.switch button{padding:8px 10px}.md th,.md td{min-width:11em}}
`;

const html = `<meta charset="utf-8">
<title>${cfg.title || 'Coverage report'}</title>
<meta name="description" content="${(cfg.description || cfg.lede || '').replace(/"/g, '&quot;')}">
<style>${css}${cfg.theme === 'morning' ? morningCss : ''}</style>
<div class="wrap">
  <header class="band">
  ${cfg.eyebrow ? `<div class="eyebrow">${cfg.eyebrow}</div>` : ''}
  ${Array.isArray(cfg.links) && cfg.links.length ? `<nav class="xlinks" aria-label="Related reports">${cfg.links.map((l) => l.current ? `<b>${l.label}</b>` : `<a href="${l.url}">${l.label}</a>`).join('<span aria-hidden="true"> · </span>')}</nav>` : ''}
  <h1>${cfg.title || 'Coverage report'}</h1>
  ${cfg.lede ? `<p class="lede">${cfg.lede}</p>` : ''}
  ${statsBar}
  </header>
  <div class="tabs" role="tablist">${tabsBar}</div>
  ${panels}
  ${cfg.footer ? `<div class="foot">${cfg.footer}</div>` : ''}
</div>
<script>
  function go(id, el){
    document.querySelectorAll('.tab').forEach(t=>t.setAttribute('aria-selected','false'));
    el.setAttribute('aria-selected','true');
    document.querySelectorAll('.panel').forEach(p=>p.classList.remove('on'));
    document.getElementById('p-'+id).classList.add('on');
    window.scrollTo({top:0,behavior:'smooth'});
  }
  function sw(el, id){
    el.parentElement.querySelectorAll('button').forEach(b=>b.setAttribute('aria-selected','false'));
    el.setAttribute('aria-selected','true');
    var panel = el.closest('.panel');
    panel.querySelectorAll('.sview').forEach(v=>v.classList.remove('on'));
    document.getElementById(id).classList.add('on');
  }
  // CSP-safe wiring — artifact CSP blocks inline onclick= handlers, so attach listeners here
  document.querySelectorAll('.tab').forEach(function(t){ t.addEventListener('click', function(){ go(t.dataset.go, t); }); });
  document.querySelectorAll('.switch button').forEach(function(b){ b.addEventListener('click', function(){ sw(b, b.dataset.sw); }); });
  // Deep links: an in-page #id link (or a URL hash) opens the tab + sub-view holding the target and expands its <details>.
  function reveal(id){
    var t = id && document.getElementById(id); if (!t) return;
    var v = t.closest('.sview'); if (v) { var b = document.querySelector('.switch button[data-sw="' + v.id + '"]'); if (b) sw(b, v.id); }
    var p = t.closest('.panel'); if (p) { var g = document.querySelector('.tab[data-go="' + p.id.slice(2) + '"]'); if (g) go(p.id.slice(2), g); }
    if (t.tagName === 'DETAILS') t.open = true;
    setTimeout(function(){ t.scrollIntoView({block:'start'}); }, 60);
  }
  document.addEventListener('click', function(e){ var a = e.target.closest('a[href^="#"]'); if (!a) return; var id = a.getAttribute('href').slice(1); if (document.getElementById(id)) { e.preventDefault(); history.replaceState(null, '', '#' + id); reveal(id); } });
  // external links open outside the artifact frame
  document.querySelectorAll('a[href^="http"]').forEach(function(a){ a.target = '_blank'; a.rel = 'noopener'; });
  if (location.hash) reveal(location.hash.slice(1));
</script>`;

const OUT = process.env.REPORT_OUT || path.join(os.tmpdir(), 'coverage-report.html');
fs.writeFileSync(OUT, html);
console.log('wrote', OUT, '·', mode, 'mode ·', html.length, 'chars · tabs', tabs.length,
  '· stats', JSON.stringify(stats.map((s) => `${s.label}=${s.value}`)));
console.log(cfg.artifactUrl
  ? 'publish: Artifact tool, file_path=' + OUT + ', url=' + cfg.artifactUrl
  : 'publish: Artifact tool (no url yet) → paste the returned /code/artifact/<uuid> into config.artifactUrl');
