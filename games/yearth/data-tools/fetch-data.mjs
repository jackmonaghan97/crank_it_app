#!/usr/bin/env node
/*
 * Yearth data builder: regenerates game/data.js for every country from free, keyless APIs.
 *
 *   node fetch-data.mjs                  writes ./out/data.js (the live game is not touched)
 *   node fetch-data.mjs --out ../game/data.js
 *   node fetch-data.mjs --year 2024      pin the snapshot year (default: latest year with good coverage)
 *
 * Needs Node 18 or newer (built-in fetch). No npm install.
 *
 * Sources
 *   World Bank Indicators API  api.worldbank.org/v2   CC BY 4.0   country list, 7 indicators, 1960 to now
 *   mledoze/countries          raw.githubusercontent.com ODbL 1.0  common names, ISO codes, languages, independence status
 *   Wikidata SPARQL            query.wikidata.org     CC0        driving side (P1622)
 *   curated.json (this folder) hand-written: names and facts for the original 36, history events, flag look-alikes, Rewind picks
 *
 * Environment overrides for testing against a mirror: WB_BASE, META_URL, WD_SPARQL.
 */
import {readFileSync, writeFileSync, mkdirSync, existsSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {extraStats} from './extra-stats.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2), opt = k => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : undefined; };
const OUT = resolve(opt('out') || resolve(HERE, 'out/data.js'));
const WB = process.env.WB_BASE || 'https://api.worldbank.org/v2';
const META = process.env.META_URL || 'https://raw.githubusercontent.com/mledoze/countries/master/countries.json';
const WD = process.env.WD_SPARQL || 'https://query.wikidata.org/sparql';
const WD_SIDE = {Q14565199: 'R', Q11920728: 'L'};   /* right-hand traffic, left-hand traffic */
const FIRST_YEAR = 1960, LAST_YEAR = new Date().getFullYear();
const COVERAGE = 0.85;          /* snapshot year = latest year where this share of countries has p, le, f, im and g */
const AUTO_REWIND_PER_COUNTRY = 1;  /* extra Data Rewind rounds per country on top of curated.json's picks */
const AUTO_REWIND_MIN_POP = 1e6;    /* tiny countries make near-impossible Rewind rounds */

const CUR = JSON.parse(readFileSync(resolve(HERE, 'curated.json'), 'utf8'));
const IND = {p: 'SP.POP.TOTL', le: 'SP.DYN.LE00.IN', f: 'SP.DYN.TFRT.IN', im: 'SP.DYN.IMRT.IN', g: 'NY.GDP.PCAP.CD', n: 'IT.NET.USER.ZS', a: 'AG.SRF.TOTL.K2'};
const CORE = ['p', 'le', 'f', 'im', 'g'];
const DIGITS = {p: 0, le: 4, f: 3, im: 1, g: 2, n: 4, a: 0};
const RC_CODE = {XKX: 'UNK'};   /* World Bank code → mledoze cca3, where they differ */

const log = (...a) => console.error(...a);
async function getJSON(url, tries = 4) {
  for (let t = 1; ; t++) {
    try {
      const r = await fetch(url, {headers: {'User-Agent': 'yearth-data-builder/1.0', Accept: 'application/json'}});
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return await r.json();
    } catch (e) {
      if (t >= tries) throw new Error(`${url}: ${e.message}`);
      await new Promise(res => setTimeout(res, 1500 * t));
    }
  }
}

/* World Bank: every page of one query */
async function wbAll(path) {
  const rows = [];
  for (let page = 1, pages = 1; page <= pages; page++) {
    const sep = path.includes('?') ? '&' : '?';
    const j = await getJSON(`${WB}${path}${sep}format=json&per_page=20000&page=${page}`);
    if (!Array.isArray(j) || !j[0] || j[0].message) throw new Error(`World Bank error for ${path}: ${JSON.stringify(j && j[0])}`);
    pages = j[0].pages || 1; rows.push(...(j[1] || []));
    rows.meta = j[0];
  }
  return rows;
}

const round = (v, d) => v === null || v === undefined ? null : +(+v).toFixed(d);
const hash = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const listJoin = a => a.length <= 1 ? (a[0] || '') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
function langText(langs) {
  const L = Object.values(langs || {});
  if (L.length <= 4) return listJoin(L);
  return `${L.length} official, incl. ${listJoin(L.slice(0, 3))}`;
}

async function main() {
  log('World Bank: country list…');
  const wbCountries = (await wbAll('/country')).filter(c => c.region && c.region.value !== 'Aggregates');
  log(`  ${wbCountries.length} economies (aggregates removed)`);

  log('mledoze/countries: names, languages…');
  const rc = await getJSON(META);
  const rcBy = Object.fromEntries(rc.map(c => [c.cca3, c]));

  log('Wikidata: driving side…');
  /* current statements only: no end date, not deprecated (Argentina, Sweden etc. once switched sides) */
  const q = 'SELECT ?iso3 ?s WHERE { ?c wdt:P298 ?iso3; p:P1622 ?st. ?st ps:P1622 ?s. FILTER NOT EXISTS { ?st pq:P582 ?end } FILTER NOT EXISTS { ?st wikibase:rank wikibase:DeprecatedRank } }';
  const wd = await getJSON(`${WD}?format=json&query=${encodeURIComponent(q)}`);
  const sideBy = {};
  for (const b of wd.results.bindings) { const v = WD_SIDE[b.s.value.split('/').pop()]; if (v) (sideBy[b.iso3.value] ||= new Set()).add(v); }
  for (const k in sideBy) sideBy[k] = sideBy[k].size === 1 ? [...sideBy[k]][0] : null;   /* ambiguous → leave to curated.json */

  /* Which economies count as countries: independent per mledoze/countries, or listed in curated EXTRA_COUNTRIES */
  const countries = [];
  for (const w of wbCountries) {
    const r = rcBy[RC_CODE[w.id] || w.id];
    if (!(r && r.independent) && !CUR.EXTRA_COUNTRIES[w.id]) continue;
    countries.push({i: w.id, iso2: (w.iso2Code || (r && r.cca2) || '').toUpperCase(), c: CUR.NAMES[w.id] || CUR.EXTRA_COUNTRIES[w.id] || (r && r.name.common) || w.name, wbName: w.name, rc: r});
  }
  log(`  ${countries.length} countries kept`);
  if (countries.length < 150) throw new Error(`only ${countries.length} countries matched between the World Bank and mledoze/countries; one of the APIs probably changed`);

  /* indicator series: S[key][iso][year] = value */
  const S = {}; let lastUpdated = '';
  for (const [k, code] of Object.entries(IND)) {
    log(`World Bank: ${code}…`);
    const rows = await wbAll(`/country/all/indicator/${code}?date=${FIRST_YEAR}:${LAST_YEAR}`);
    if (rows.meta.lastupdated > lastUpdated) lastUpdated = rows.meta.lastupdated;
    S[k] = {};
    for (const x of rows) if (x.value !== null) (S[k][x.countryiso3code] ||= {})[+x.date] = x.value;
  }
  const val = (k, iso, y) => { const v = S[k][iso] && S[k][iso][y]; return v === undefined ? null : v; };

  /* snapshot year */
  let SNAP_YEAR = +opt('year') || 0;
  if (!SNAP_YEAR) for (let y = LAST_YEAR; y >= 2000 && !SNAP_YEAR; y--) {
    const ok = countries.filter(c => CORE.every(k => val(k, c.i, y) !== null)).length;
    if (ok >= COVERAGE * countries.length) SNAP_YEAR = y;
  }
  log(`Snapshot year: ${SNAP_YEAR}`);

  /* snapshot rows; area falls back to the latest earlier World Bank figure, then mledoze/countries */
  const latest = (k, iso, y) => { for (let t = y; t >= FIRST_YEAR; t--) { const v = val(k, iso, t); if (v !== null) return v; } return null; };
  const snap = [], area = {}, dropped = [];
  for (const c of countries) {
    const d = {i: c.i, c: c.c}; for (const k of ['p', 'le', 'f', 'im', 'g', 'n']) d[k] = round(val(k, c.i, SNAP_YEAR), DIGITS[k]);
    const a = latest('a', c.i, SNAP_YEAR) ?? (c.rc && c.rc.area) ?? null;
    const side = CUR.FACT[c.i]?.d || sideBy[c.i] || null;
    const lang = CUR.FACT[c.i]?.l || (c.rc && langText(c.rc.languages));
    const miss = [d.p === null && 'population', !a && 'area', !c.iso2 && 'flag code', !side && 'driving side', !lang && 'language'].filter(Boolean);
    if (miss.length) { dropped.push(`${c.c} (${miss.join(', ')})`); continue; }
    area[c.i] = round(a, a < 100 ? 2 : 0);
    c.fact = {d: side, l: lang, ...(CUR.FACT[c.i]?.x ? {x: CUR.FACT[c.i].x} : {})};
    snap.push({c, d});
  }
  if (dropped.length) log(`Dropped ${dropped.length}: ${dropped.join('; ')}`);
  snap.sort((a, b) => b.d.p - a.d.p);

  /* Data Rewind: curated picks first (values refreshed), then automatic picks */
  const kept = new Set(snap.map(s => s.c.i)), nameOf = Object.fromEntries(snap.map(s => [s.c.i, s.c.c]));

  /* extra Data Duel stats (extra-stats.mjs): values rounded to 3 significant decimals, plus the year range each covers */
  const XS = await extraStats({meta: rc, names: nameOf, pop: Object.fromEntries(snap.map(s => [s.c.i, s.d.p]))});
  const X = {}, XY = {};
  for (const [k, v] of Object.entries(XS)) {
    X[k] = {}; const ys = [];
    for (const iso of kept) if (v[iso] && v[iso][0] !== null && isFinite(v[iso][0])) { X[k][iso] = +(+v[iso][0]).toPrecision(4); if (v[iso][1]) ys.push(v[iso][1]); }
    const lo = Math.min(...ys), hi = Math.max(...ys);
    XY[k] = ys.length ? (lo === hi ? String(lo) : `${lo}–${hi}`) : '';
    log(`  ${k}: ${Object.keys(X[k]).length} of ${kept.size} countries, ${XY[k]}`);
  }
  const rewRow = (iso, y) => {
    const r = {c: nameOf[iso], i: iso, y}; for (const k of ['p', 'le', 'f', 'im', 'g', 'n']) r[k] = round(val(k, iso, y), DIGITS[k]);
    return CORE.every(k => r[k] !== null) ? r : null;
  };
  const rewind = [], used = new Set();
  for (const [iso, y] of CUR.REWIND) { const r = kept.has(iso) && rewRow(iso, y); if (r) { rewind.push(r); used.add(iso + y); } else log(`  Rewind pick ${iso} ${y} skipped (no full data)`); }
  for (const {c, d} of snap) {
    if (d.p < AUTO_REWIND_MIN_POP) continue;
    const years = []; for (let y = FIRST_YEAR + 2; y <= SNAP_YEAR; y++) if (!used.has(c.i + y) && rewRow(c.i, y)) years.push(y);
    for (let n = 0; n < AUTO_REWIND_PER_COUNTRY && years.length; n++) { const y = years.splice(hash(c.i + n) % years.length, 1)[0]; rewind.push(rewRow(c.i, y)); }
  }
  log(`Rewind rounds: ${rewind.length}`);

  /* write */
  const J = v => JSON.stringify(v).replace(/"([a-z]\w*)":/gi, '$1:');
  const today = new Date().toISOString().slice(0, 10);
  const L = [];
  L.push(`/* Generated by data-tools/fetch-data.mjs on ${today}. Do not edit by hand: edit data-tools/curated.json and re-run.`);
  L.push(`   Figures: World Bank, World Development Indicators (CC BY 4.0), api.worldbank.org, database last updated ${lastUpdated}.`);
  L.push(`   Names and languages for countries not in curated.json: mledoze/countries (ODbL); driving side: Wikidata (CC0). */`);
  L.push(...readFileSync(resolve(HERE, 'static-head.js'), 'utf8').replace(/\r/g, '').trimEnd().split('\n'));
  L.push('');
  L.push(`/* ${SNAP_YEAR} snapshot, ${snap.length} countries, largest population first: iso, name, population, life exp, fertility, infant mortality, GDP pc (US$), internet % */`);
  L.push(`SC.SNAP_YEAR = ${SNAP_YEAR};`, 'SC.SNAP = [');
  L.push(snap.map(({d}) => ' ' + JSON.stringify([d.i, d.c, d.p, d.le, d.f, d.im, d.g, d.n])).join(',\n'));
  L.push('].map(r => ({i: r[0], c: r[1], p: r[2], le: r[3], f: r[4], im: r[5], g: r[6], n: r[7]}));', '');
  L.push('/* Data Rewind rounds: one country, one year */', 'SC.REWIND = [', rewind.map(r => ' ' + J(r)).join(',\n'), '];');
  L.push(`SC.REWIND_MIN = ${FIRST_YEAR}; SC.REWIND_MAX = ${SNAP_YEAR};`, '');
  L.push('/* Surface area, km² (World Bank AG.SRF.TOTL.K2, snapshot year or latest before it) */');
  L.push('SC.AREA = ' + J(area) + ';');
  L.push('SC.SNAP.forEach(d => d.a = SC.AREA[d.i]);');
  L.push("SC.fmtArea = a => a >= 1e6 ? (a / 1e6).toFixed(2) + ' million km²' : a < 100 ? (+a.toFixed(1)) + ' km²' : Math.round(a).toLocaleString('en-US') + ' km²';");
  L.push("SC.IND.a = {k: 'Area', u: 'square kilometres (' + SC.SNAP_YEAR + ')', fmt: SC.fmtArea, hi: true, code: 'AG.SRF.TOTL.K2'};", '');
  L.push('/* Extra Data Duel stats by ISO3, and the year(s) they cover. Sources: see SC.XIND below and data-tools/extra-stats.mjs */');
  L.push('SC.X = {', Object.entries(X).map(([k, v]) => ` ${k}:${J(v)}`).join(',\n'), '};');
  L.push('SC.XY = ' + JSON.stringify(XY) + ';');
  L.push(...readFileSync(resolve(HERE, 'static-extra.js'), 'utf8').replace(/\r/g, '').trimEnd().split('\n'), '');
  L.push('/* Country facts. Hand-written in curated.json where present, otherwise mledoze/countries (language) and Wikidata (driving side).');
  L.push('   d: driving side, l: official language(s), x: independence year and from whom (hand-written only) */');
  L.push('SC.FACT = {', snap.map(({c}) => ` ${c.i}:${J(c.fact)}`).join(',\n'), '};');
  L.push('SC.POWERS = ' + JSON.stringify(CUR.POWERS) + ';');
  L.push(...readFileSync(resolve(HERE, 'static-overlap.js'), 'utf8').replace(/\r/g, '').trimEnd().split('\n'), '');
  L.push('/* Timeline events. Hand-written (curated.json) or generated from Wikidata events with 50,000+ English Wikipedia views a year (events.json). ic = drawn emblem. */', 'SC.EVENTS = {');
  /* hand-written events win; generated ones (events.json from fetch-events.mjs) fill the other countries */
  const GEN = existsSync(resolve(HERE, 'events.json')) ? JSON.parse(readFileSync(resolve(HERE, 'events.json'), 'utf8')).events : {};
  const drop = new Set(CUR.EVENT_DROP || []);
  /* longer descriptions from enrich-events.mjs (Wikidata, CC0), keyed "ISO|clue" */
  const DET = existsSync(resolve(HERE, 'events-detail.json')) ? JSON.parse(readFileSync(resolve(HERE, 'events-detail.json'), 'utf8')).detail : {};
  const EV = {};
  for (const iso of [...kept].sort()) {
    if (CUR.EVENTS[iso]) { EV[iso] = CUR.EVENTS[iso]; continue; }
    if ((CUR.EVENT_SKIP || []).includes(iso)) continue;
    const L = (GEN[iso] || []).filter(e => !drop.has(`${iso}:${e[1]}`)).map(e => [e[0], e[1], DET[`${iso}|${e[1]}`] || e[2], e[3]]);
    if (L.length >= 4) EV[iso] = L;
  }
  log(`Era Stack: ${Object.keys(EV).length} countries (${Object.keys(CUR.EVENTS).length} hand-written)`);
  L.push(Object.entries(EV).map(([k, v]) => ` ${k}:${JSON.stringify(v)}`).join(',\n'), '};', '');
  L.push('/* Flags: Unicode flag emoji, drawn by the device, or with Google\'s Noto Color Emoji font where it has no flags */');
  L.push('SC.ISO2 = ' + J(Object.fromEntries(snap.map(({c}) => [c.i, c.iso2]))) + ';');
  L.push('SC.flagChar = iso => String.fromCodePoint(...[...SC.ISO2[iso]].map(c => 127397 + c.charCodeAt(0)));');
  L.push('/* flags people often mix up: used for trickier wrong answers */');
  L.push('SC.LOOK = ' + J(Object.fromEntries(Object.entries(CUR.LOOK).filter(([k]) => kept.has(k)).map(([k, v]) => [k, v.filter(x => kept.has(x))]))) + ';');
  L.push("SC.flagOpts = (iso, n) => { const look = SC.shuffle(SC.LOOK[iso] || []), rest = SC.shuffle(Object.keys(SC.ISO2).filter(x => x !== iso && !look.includes(x))); return [...look, ...rest].slice(0, n); };");
  mkdirSync(dirname(OUT), {recursive: true});
  writeFileSync(OUT, L.join('\n') + '\n');
  log(`Wrote ${OUT}: ${snap.length} countries, ${rewind.length} Rewind rounds, snapshot ${SNAP_YEAR}.`);
}

main().catch(e => { console.error('Failed:', e.message); process.exit(1); });
