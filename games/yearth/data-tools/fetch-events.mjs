#!/usr/bin/env node
/*
 * Era Stack event builder: finds well-known dated events per country and writes events.json,
 * which fetch-data.mjs merges into SC.EVENTS (hand-written events in curated.json always win).
 *
 *   node fetch-events.mjs                 writes ./events.json and ./events-review.tsv (popularity by pageviews)
 *   node fetch-events.mjs --by-languages  same, but popularity = article exists in 12+ Wikipedia languages (fast, no rate limit)
 *
 * Sources (all free, no key):
 *   Wikidata SPARQL            query.wikidata.org   CC0     event items, their country, date, English label and description
 *   Wikimedia Pageviews API    wikimedia.org        CC0     English Wikipedia views over the last full year
 *
 * Rules
 *   - An event counts for a country when Wikidata links it by country (P17), by location's country (P276/P17)
 *     or, for wars and battles, by participant (P710). Events tied to more than MAX_COUNTRIES countries are dropped
 *     (a world war has no single year "for" a country).
 *   - Its English Wikipedia article needs MIN_VIEWS or more views in the last full calendar year.
 *   - Clues are written by templates from the event type and Wikidata's short label/description (CC0),
 *     never copied from article text. Years are stripped from every clue, or the game would give the answer away.
 *   - A country gets events only if it has at least MIN_EVENTS, a few years apart.
 *
 * Needs Node 18+. Behind a proxy: NODE_USE_ENV_PROXY=1.
 */
import {writeFileSync, readFileSync, existsSync, mkdirSync} from 'node:fs';
import {dirname, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const WD = process.env.WD_SPARQL || 'https://query.wikidata.org/sparql';
const PV = 'https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/en.wikipedia/all-access/user';
const UA = 'YearthDataBuilder/1.0 (static geography game; one-off data build)';
const MIN_SITELINKS = 8;   /* pre-filter: articles in at least this many Wikipedias (keeps the pageview step small) */
const BY = process.argv.includes('--by-languages') ? 'languages' : 'pageviews';
const MIN_LANGUAGES = 12;  /* --by-languages: article exists in at least this many Wikipedias */
const DENY = /chimpanzee|kidnapping|beheading|victoria de/i;
const MAX_YEAR = new Date().getFullYear() - 2;   /* very recent events are often still being edited */
const MIN_VIEWS = 50000, MIN_YEAR = 1800, MAX_COUNTRIES = 4, MIN_EVENTS = 4, PER_COUNTRY = 8;
const VIEW_YEAR = new Date().getFullYear() - 1;

/* event types: Wikidata class → how to write the clue and which emblem to draw */
const TYPES = [
  {q: 'Q198',      kind: 'war',        ic: 'flag',      sub: false,  t: l => `${l} begins`,             d: 'An armed conflict breaks out.'},
  {q: 'Q1006311',  kind: 'war',        ic: 'flag',      sub: false, t: l => `${l} begins`,             d: 'A fight for independence begins.'},
  {q: 'Q8465',     kind: 'war',        ic: 'flag',      sub: false, t: l => `${l} begins`,             d: 'A civil war breaks out.'},
  {q: 'Q178561',   kind: 'battle',     ic: 'flag',      sub: false, t: l => `${l}`,                    d: 'A major battle is fought.'},
  {q: 'Q10931',    kind: 'revolution', ic: 'megaphone', sub: false,  t: l => `${l} begins`,             d: 'A revolution changes how the country is run.'},
  {q: 'Q45382',    kind: 'coup',       ic: 'megaphone', sub: false, t: l => `${l}`,                    d: 'The government is overthrown by force.'},
  {q: 'Q625298',   kind: 'treaty',     ic: 'doc',       sub: false, t: l => `${l} signed`,             d: 'A peace treaty is signed.'},
  {q: 'Q131569',   kind: 'treaty',     ic: 'doc',       sub: false,  t: l => `${l} signed`,             d: 'A treaty is signed.'},
  {q: 'Q43109',    kind: 'vote',       ic: 'ballot',    sub: false, t: l => `${l}`,                    d: 'Voters decide a national question.'},
  {q: 'Q7944',     kind: 'disaster',   ic: 'quake',     sub: false, t: l => `${l}`,                    d: 'A deadly earthquake strikes.'},
  {q: 'Q8070',     kind: 'disaster',   ic: 'quake',     sub: false, t: l => `${l}`,                    d: 'A tsunami hits the coast.'},
  {q: 'Q7692360',  kind: 'disaster',   ic: 'fire',      sub: false, t: l => `${l}`,                    d: 'A volcano erupts.'},
  {q: 'Q8092',     kind: 'disaster',   ic: 'globe',     sub: false,  t: l => `${l}`,                    d: 'A powerful storm makes landfall.'},
  {q: 'Q8068',     kind: 'disaster',   ic: 'globe',     sub: false, t: l => `${l}`,                    d: 'Severe flooding hits the country.'},
  {q: 'Q3839081',  kind: 'disaster',   ic: 'fire',      sub: false,  t: l => `${l}`,                    d: 'A major disaster strikes.'},
  {q: 'Q2223653',  kind: 'attack',     ic: 'fire',      sub: false, t: l => `${l}`,                    d: 'A terrorist attack takes place.'},
  {q: 'Q3882219',  kind: 'attack',     ic: 'star',      sub: false, t: l => `${l}`,                    d: 'A high-profile assassination.'},
  {q: 'Q159821', prop: 'wdt:P3450', kind: 'olympics',   ic: 'torch',     sub: false, t: (l, p) => `${p ? p + ' hosts' : 'Hosts'} the Summer Olympics`, d: 'The Summer Games come to the country.'},
  {q: 'Q82414', prop: 'wdt:P3450',  kind: 'olympics',   ic: 'torch',     sub: false, t: (l, p) => `${p ? p + ' hosts' : 'Hosts'} the Winter Olympics`, d: 'The Winter Games come to the country.'},
  {q: 'Q19317', prop: 'wdt:P3450',  kind: 'worldcup',   ic: 'ball',      sub: false, t: () => 'Hosts the FIFA World Cup',  d: 'The men\'s football World Cup is played here.'},
  {q: 'Q172754',   kind: 'expo',       ic: 'globe',     sub: false, t: (l, p) => `${p ? p + ' hosts' : 'Hosts'} a World's Fair`, d: 'Nations show off their inventions and culture.'},
  {q: 'Q12280',    kind: 'opens', minLang: 30,      ic: 'bridge',    sub: false, t: l => `${l} opens`,              d: 'A landmark bridge opens.'},
  {q: 'Q12518',    kind: 'opens', minLang: 30,      ic: 'tower',     sub: false, t: l => `${l} opens`,              d: 'A landmark tower opens.'},
  {q: 'Q11303',    kind: 'opens', minLang: 100,      ic: 'city',      sub: false, t: l => `${l} opens`,              d: 'A landmark skyscraper opens.'},
  {q: 'Q12284',    kind: 'opens',      ic: 'ship',      sub: false, t: l => `${l} opens`,              d: 'A major canal opens to ships.'},
  {q: 'Q12323',    kind: 'opens', minLang: 30,      ic: 'beams',     sub: false, t: l => `${l} is completed`,       d: 'A major dam is completed.'},
];
const WAR_LIKE = new Set(['war', 'battle']);

async function getJSON(url, tries = url.includes('sparql') ? 3 : 6) {
  for (let t = 1; ; t++) {
    try {
      const r = await fetch(url, {headers: {'User-Agent': UA, Accept: 'application/sparql-results+json, application/json'}});
      if (r.status === 404) return null;
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return await r.json();
    } catch (e) {
      if (t >= tries) throw new Error(`${url.slice(0, 120)}…: ${e.message}`);
      await new Promise(res => setTimeout(res, (url.includes('sparql') ? 3000 : 5000) * t));
    }
  }
}
const log = (...a) => console.error(...a);

/* lean candidate query: one link property at a time, query planner off (much faster on this shape) */
function sparql(type, link) {
  const cls = `${type.prop || 'wdt:P31'} wd:${type.q}`;   /* editions of the Olympics / World Cup link by P3450 */
  return `SELECT DISTINCT ?item ?iso3 ?date ?title ?sl WHERE {
  hint:Query hint:optimizer "None" .
  ?item ${cls} .
  ?item ${link} ?country .
  ?country wdt:P298 ?iso3 .
  OPTIONAL { ?item wdt:P585 ?d1 } OPTIONAL { ?item wdt:P580 ?d2 } OPTIONAL { ?item wdt:P1619 ?d3 } OPTIONAL { ?item wdt:P571 ?d4 }
  BIND(COALESCE(?d2, ?d1, ?d3, ?d4) AS ?date) FILTER(BOUND(?date) && YEAR(?date) >= ${MIN_YEAR})
  ?item wikibase:sitelinks ?sl . FILTER(?sl >= MIN_SITELINKS)
  ?article schema:about ?item; schema:isPartOf <https://en.wikipedia.org/>; schema:name ?title .
}`.replace('MIN_SITELINKS', MIN_SITELINKS);
}
/* labels, descriptions and place names, only for the events that passed the pageview bar */
const details = ids => `SELECT ?item ?label ?desc ?placeLabel WHERE {
  VALUES ?item { ${ids.map(i => 'wd:' + i).join(' ')} }
  ?item rdfs:label ?label FILTER(LANG(?label) = "en")
  OPTIONAL { ?item schema:description ?desc FILTER(LANG(?desc) = "en") }
  OPTIONAL { ?item wdt:P276 ?place . ?place rdfs:label ?placeLabel FILTER(LANG(?placeLabel) = "en") }
}`;

/* clue clean-up: no years, no brackets, a capital letter, a full stop */
const noYears = s => s.replace(/\([^)]*\)/g, '').replace(/\s+of\s+(1[89]\d\d|20\d\d)([–-]\d+)?\b/g, '').replace(/^(Emirate|City|Municipality) of /, '').replace(/\b(1[89]\d\d|20\d\d)(s|–\d+|-\d+)?\b/g, '').replace(/^[\s,–-]+|[\s,–-]+$/g, '').replace(/\s+(in|of|from|on)$/i, '').replace(/\s{2,}/g, ' ').replace(/\s+([,.])/g, '$1').trim();
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
function clue(type, row) {
  if (/cancel|scheduled|planned|proposed/i.test(row.desc || '')) return null;
  if (/[^\u0000-\u024F\u1E00-\u1EFF–—’ʻ]/.test(row.label) || DENY.test(row.label)) return null;   /* non-Latin labels; off-topic items */
  let place = row.place ? noYears(row.place) : '';
  if (type.kind === 'olympics' || type.kind === 'expo') {   /* the city, from "… in Munich, West Germany" */
    const m = (row.desc || '').match(/\bin ([^,]+?)(?: and [^,]+)?,/); place = m ? noYears(m[1]).replace(/^in /, '') : /stadium|park|arena/i.test(place) ? '' : place;
  }
  const label = noYears(row.label);
  if (!label) return null;
  let t = cap(type.t(label, place));
  if (/^(the )?(war|battle|treaty|revolution)$/i.test(label)) return null;   /* too vague once the year is gone */
  let d = row.desc && !/\d{3}/.test(row.desc) && row.desc.length <= 90 ? cap(row.desc.trim()) : type.d;
  if (!/[.!?]$/.test(d)) d += '.';
  if (t.length > 60) return null;
  return [row.year, t, d, type.ic];
}

/* Wikimedia rate-limits per client: one request at a time, a short pause, and honour Retry-After on 429.
   Results are cached in .cache/ so an interrupted run picks up where it stopped. */
const CACHE = resolve(HERE, `.cache/pageviews-${VIEW_YEAR}.json`);
const cache = existsSync(CACHE) ? JSON.parse(readFileSync(CACHE, 'utf8')) : {};
const sleep = ms => new Promise(res => setTimeout(res, ms));
async function pageviews(title) {
  if (title in cache) return cache[title];
  const url = `${PV}/${encodeURIComponent(title.replace(/ /g, '_'))}/monthly/${VIEW_YEAR}0101/${VIEW_YEAR}1231`;
  for (let t = 1; t <= 10; t++) {
    let r;
    try { r = await fetch(url, {headers: {'User-Agent': UA}}); } catch (e) { await sleep(3000 * t); continue; }
    if (r.status === 429) { await sleep((+r.headers.get('retry-after') || 5) * 1000 + 500); continue; }
    if (r.status === 404) return (cache[title] = 0);
    if (!r.ok) { await sleep(2000 * t); continue; }
    const j = await r.json();
    await sleep(300);
    return (cache[title] = j.items.reduce((a, x) => a + x.views, 0));
  }
  log(`  no pageviews for ${title} (gave up)`); return 0;
}
const saveCache = () => { mkdirSync(dirname(CACHE), {recursive: true}); writeFileSync(CACHE, JSON.stringify(cache)); };

async function pool(items, n, fn) {
  const out = new Array(items.length); let i = 0;
  await Promise.all(Array.from({length: n}, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k]); } }));
  return out;
}

async function main() {
  /* 1. candidates from Wikidata */
  const byItem = new Map();
  for (const type of TYPES) {
    /* rank 0 = the event's own country, 1 = country of its location, 2 = participant / signatory; an event keeps only its best-ranked countries */
    const links = [['wdt:P17', 0], ['wdt:P276/wdt:P17', 1], ...(WAR_LIKE.has(type.kind) ? [['wdt:P710', 2]] : []), ...(type.kind === 'treaty' ? [['wdt:P1891', 0]] : [])];
    let n = 0;
    for (const [link, rank] of links) {
      let j;
      try { j = await getJSON(`${WD}?format=json&query=${encodeURIComponent(sparql(type, link))}`); }
      catch (e) { log(`  ${type.kind} ${type.q} via ${link} skipped: ${e.message}`); continue; }
      for (const b of j.results.bindings) {
        const id = b.item.value.split('/').pop();
        let e = byItem.get(id);
        if (!e) { e = {id, type, title: b.title.value, year: +b.date.value.slice(0, 4), sl: +b.sl.value, links: {}}; byItem.set(id, e); n++; }
        e.links[b.iso3.value] = Math.min(e.links[b.iso3.value] ?? 9, rank);
      }
    }
    log(`Wikidata: ${type.kind} (${type.q}): ${n} new events`);
  }
  /* wars and battles may belong to up to MAX_COUNTRIES participants; anything else must point at one country */
  for (const e of byItem.values()) { const best = Math.min(...Object.values(e.links)); e.countries = new Set(Object.keys(e.links).filter(k => e.links[k] === best)); }
  const cands = [...byItem.values()].filter(e => e.countries.size <= (WAR_LIKE.has(e.type.kind) ? MAX_COUNTRIES : 1) && e.year <= MAX_YEAR);
  log(`${cands.length} candidates linked to ${MAX_COUNTRIES} countries or fewer`);

  /* 2. popularity: English Wikipedia pageviews (default), or number of Wikipedia languages (--by-languages) */
  let popular;
  if (BY === 'languages') {
    popular = cands.filter(e => e.sl >= Math.max(MIN_LANGUAGES, e.type.minLang || 0));
    for (const e of popular) e.views = e.sl;
    log(`${popular.length} events with articles in ${MIN_LANGUAGES}+ Wikipedia languages`);
  } else {
    log(`Pageviews for ${VIEW_YEAR}…`);
    let done = 0;
    await pool(cands, 1, async e => { e.views = await pageviews(e.title); if (++done % 200 === 0) { saveCache(); log(`  ${done}/${cands.length}`); } });
    saveCache();
    popular = cands.filter(e => e.views >= MIN_VIEWS);
    log(`${popular.length} events with ${MIN_VIEWS.toLocaleString('en-US')}+ views`);

  }

  log('Wikidata: labels and descriptions…');
  const byId = Object.fromEntries(popular.map(e => [e.id, e]));
  for (let k = 0; k < popular.length; k += 150) {
    const j = await getJSON(`${WD}?format=json&query=${encodeURIComponent(details(popular.slice(k, k + 150).map(e => e.id)))}`);
    for (const b of j.results.bindings) {
      const e = byId[b.item.value.split('/').pop()];
      e.label ||= b.label.value; e.desc ||= b.desc?.value; e.place ||= b.placeLabel?.value;
    }
  }

  /* 3. per country: most-viewed first, one clue per title, years at least 2 apart */
  const per = {};
  for (const e of popular.sort((a, b) => b.views - a.views)) {
    if (!e.label) continue;
    const c = clue(e.type, e); if (!c) continue;
    for (const iso of e.countries) {
      const L = (per[iso] ||= []);
      if (L.length >= PER_COUNTRY || L.some(x => x.c[1] === c[1] || Math.abs(x.c[0] - c[0]) < 2)) continue;
      L.push({c, views: e.views, id: e.id, title: e.title});
    }
  }
  /* 4. milestones every country has: joining the UN, EU or NATO, adopting the euro. They fill free slots only. */
  log('Wikidata: UN, EU, NATO membership and euro adoption…');
  const MS = {Q1065: ['Joins the United Nations', 'Becomes a member of the UN.', 'globe'],
              Q458: ['Joins the European Union', 'Becomes a member of the EU.', 'star'],
              Q7184: ['Joins NATO', 'Becomes a member of the North Atlantic alliance.', 'flag'],
              Q4916: ['Adopts the euro', 'The euro becomes the national currency.', 'coin']};
  const mq = `SELECT ?iso3 ?org ?start WHERE {
  { VALUES ?org { wd:Q1065 wd:Q458 wd:Q7184 } ?c wdt:P298 ?iso3 ; p:P463 ?st . ?st ps:P463 ?org ; pq:P580 ?start . }
  UNION { BIND(wd:Q4916 AS ?org) ?c wdt:P298 ?iso3 ; p:P38 ?st . ?st ps:P38 wd:Q4916 ; pq:P580 ?start . }
}`;
  const mj = await getJSON(`${WD}?format=json&query=${encodeURIComponent(mq)}`);
  for (const b of mj.results.bindings) {
    const iso = b.iso3.value, m = MS[b.org.value.split('/').pop()], year = +b.start.value.slice(0, 4);
    if (!m || year < MIN_YEAR) continue;
    const c = [year, ...m], L = (per[iso] ||= []);
    if (L.length >= PER_COUNTRY || L.some(x => x.c[1] === c[1] || Math.abs(x.c[0] - c[0]) < 2)) continue;
    L.push({c, views: '', id: b.org.value.split('/').pop(), title: ''});
  }

  const events = {}, review = [`iso3\tyear\tclue\tdetail\t${BY}\twikipedia`];
  for (const [iso, L] of Object.entries(per).sort()) {
    if (L.length < MIN_EVENTS) continue;
    events[iso] = L.map(x => x.c).sort((a, b) => a[0] - b[0]);
    for (const x of L) review.push([iso, x.c[0], x.c[1], x.c[2], x.views, 'https://en.wikipedia.org/wiki/' + x.title.replace(/ /g, '_')].join('\t'));
  }
  writeFileSync(resolve(HERE, 'events.json'), JSON.stringify({_about: `Generated by fetch-events.mjs on ${new Date().toISOString().slice(0, 10)}: Wikidata events with ${BY === 'languages' ? MIN_LANGUAGES + '+ Wikipedia language editions' : MIN_VIEWS + '+ English Wikipedia views in ' + VIEW_YEAR}. Do not edit; override in curated.json EVENTS or list event clues to drop in curated.json EVENT_DROP.`, events}, null, 1));
  writeFileSync(resolve(HERE, 'events-review.tsv'), review.join('\n') + '\n');
  log(`Wrote events.json: ${Object.keys(events).length} countries, ${Object.values(events).reduce((a, x) => a + x.length, 0)} events. Review list: events-review.tsv`);
}

main().catch(e => { console.error('Failed:', e.message); process.exit(1); });
