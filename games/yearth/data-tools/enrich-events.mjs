#!/usr/bin/env node
/* Longer Era Stack descriptions, from Wikidata (CC0) facts about each generated event:
 * where it happened (P276), who took part (P710), what it was part of (P361), deaths (P1120),
 * earthquake magnitude (P2528), winner (P1346) and how long it lasted (P580/P582).
 * Reads events-review.tsv (written by fetch-events.mjs), writes events-detail.json: {"ISO|clue": "longer text"}.
 * fetch-data.mjs uses these in place of the short detail. No years are written, so a card never gives its date away.
 *   NODE_USE_ENV_PROXY=1 node enrich-events.mjs
 */
import {readFileSync, writeFileSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const WD = process.env.WD_SPARQL || 'https://query.wikidata.org/sparql';
const UA = 'yearth-data-tools/1.0 (game data build)';
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function sparql(q) {
  for (let t = 1; t <= 4; t++) {
    try {
      const r = await fetch(`${WD}?format=json&query=${encodeURIComponent(q)}`, {headers: {'User-Agent': UA, Accept: 'application/sparql-results+json'}});
      if (r.ok) return (await r.json()).results.bindings;
      console.error('  Wikidata', r.status, '- retrying');
    } catch (e) { console.error('  Wikidata', e.message, '- retrying'); }
    await sleep(5000 * t);
  }
  throw new Error('Wikidata failed');
}

const query = urls => `SELECT ?article
  (GROUP_CONCAT(DISTINCT ?locL; separator="|") AS ?loc) (GROUP_CONCAT(DISTINCT ?partL; separator="|") AS ?part)
  (GROUP_CONCAT(DISTINCT ?ofL; separator="|") AS ?of) (GROUP_CONCAT(DISTINCT ?winL; separator="|") AS ?win)
  (MAX(?dead) AS ?deaths) (MAX(?mag) AS ?magn) (MIN(?s) AS ?start) (MAX(?e) AS ?end) WHERE {
  hint:Query hint:optimizer "None".
  VALUES ?article { ${urls.map(u => `<${u}>`).join(' ')} }
  ?article schema:about ?item .
  OPTIONAL { ?item wdt:P276 ?l . ?l rdfs:label ?locL FILTER(LANG(?locL) = "en") }
  OPTIONAL { ?item wdt:P710 ?p . FILTER NOT EXISTS { ?p wdt:P31 wd:Q5 } ?p rdfs:label ?partL FILTER(LANG(?partL) = "en") }
  OPTIONAL { ?item wdt:P361 ?o . ?o rdfs:label ?ofL FILTER(LANG(?ofL) = "en") }
  OPTIONAL { ?item wdt:P1346 ?w . ?w rdfs:label ?winL FILTER(LANG(?winL) = "en") }
  OPTIONAL { ?item wdt:P1120 ?dead }
  OPTIONAL { ?item wdt:P2528 ?mag }
  OPTIONAL { ?item wdt:P580 ?s }
  OPTIONAL { ?item wdt:P582 ?e }
} GROUP BY ?article`;

/* labels with a year (or any long number) in them would give the answer away */
const clean = s => (s || '').split('|').map(x => x.trim()).filter(x => x && !/\d{3}/.test(x) && x.length <= 60);
const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
const the = s => /^(the |World War)/i.test(s) || /^[A-Z][a-z]+ (of|and) /.test(s) || /^[A-Z]{2,}/.test(s) ? s : 'the ' + s;
const team = s => s.replace(/ (men's |women's )?national (association )?football team$/, '');
const round2 = n => { const p = Math.pow(10, Math.max(0, Math.floor(Math.log10(n)) - 1)); return Math.round(n / p) * p; };

/* membership events have no article: a longer, fixed text */
const MEMBER = {
  'Joins the United Nations': 'Becomes a member of the UN, the world body where almost every country has a seat and a vote.',
  'Joins NATO': 'Becomes a member of NATO, the North Atlantic military alliance led from Brussels.',
  'Joins the European Union': 'Becomes a member of the European Union, sharing its single market and laws.',
  'Adopts the euro': 'The euro replaces the old national currency in shops, banks and wages.'
};

function describe(row, b, country) {
  const [, , clue, detail] = row, out = [detail];
  const add = s => { if (s && (out.join(' ') + ' ' + s).length <= 230) out.push(s); };
  const title = clue.replace(/ (begins|ends|opens)$/, '').toLowerCase();
  if (!b) return MEMBER[clue] || detail;
  const of = clean(b.of?.value).filter(x => /war|conflict|campaign|front|offensive|revolution|movement|crisis|dispute|invasion|games|olympic|cup|scramble|decoloni|independence|uprising|rebellion|operation|theatre|occupation|insurgency|troubles|spring|struggle|game$/i.test(x) && !title.includes(x.toLowerCase()) && !x.toLowerCase().includes(title));
  if (of.length) add(`Part of ${the(of[0])}.`);
  const loc = clean(b.loc?.value).filter(x => x !== country && !out[0].includes(x));
  if (loc.length && loc.length <= 2) add(`It happens in ${list(loc.slice(0, 2))}.`);
  const part = clean(b.part?.value).filter(x => !/^(people|human|civilian)s?$/i.test(x));
  if (part.length >= 2 && part.length <= 3) add(`Sides: ${list(part)}.`); else if (part.length === 1) add(`Involves ${part[0]}.`);
  const win = clean(b.win?.value);
  if (win.length) add(`Won by ${team(win[0])}.`);
  if (b.magn) add(`Magnitude ${(+b.magn.value).toFixed(1)}.`);
  if (b.deaths && +b.deaths.value >= 10) add(`About ${round2(+b.deaths.value).toLocaleString('en-US')} people die.`);
  if (b.start && b.end) {
    const yrs = Math.round((Date.parse(b.end.value) - Date.parse(b.start.value)) / 3.156e10);
    if (yrs >= 2 && yrs <= 60) add(`It lasts about ${yrs} years.`);
  }
  return out.join(' ');
}

const rows = readFileSync(resolve(HERE, 'events-review.tsv'), 'utf8').trim().split('\n').slice(1).map(l => l.split('\t'));
const names = {};
try {
  const src = readFileSync(resolve(HERE, '../game/data.js'), 'utf8');
  for (const m of src.matchAll(/^ \["([A-Z]{3})","([^"]+)"/gm)) names[m[1]] = m[2];
} catch {}
const urls = [...new Set(rows.map(r => r[5]).filter(u => u && !u.endsWith('/wiki/')))];
const facts = {};
for (let k = 0; k < urls.length; k += 60) {
  console.error(`Wikidata: events ${k + 1}–${Math.min(k + 60, urls.length)} of ${urls.length}`);
  for (const b of await sparql(query(urls.slice(k, k + 60)))) facts[b.article.value] = b;
  await sleep(1500);
}
const out = {};
for (const r of rows) out[`${r[0]}|${r[2]}`] = describe(r, facts[r[5]], names[r[0]]);
writeFileSync(resolve(HERE, 'events-detail.json'), JSON.stringify({_about: `Generated by enrich-events.mjs on ${new Date().toISOString().slice(0, 10)} from Wikidata (CC0). Longer Era Stack descriptions, keyed "ISO|clue".`, detail: out}, null, 1) + '\n');
const longer = Object.entries(out).filter(([k, v]) => v.length > 60).length;
console.error(`Wrote events-detail.json: ${Object.keys(out).length} events, ${longer} with more than one sentence of detail.`);
