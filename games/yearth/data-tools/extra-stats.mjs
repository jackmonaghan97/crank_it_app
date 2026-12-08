/*
 * Extra Data Duel stats for Yearth. Called by fetch-data.mjs; returns, per stat key, values by ISO3 code and the years used.
 *
 *   World Bank WDI (CC BY 4.0)        obesity, tobacco use, alcohol, military spending, age at first marriage
 *   ILOSTAT (CC BY 4.0)               hours actually worked per week
 *   FAOSTAT Food Balances (CC BY 4.0) coffee, cocoa (chocolate) and meat supply per person
 *   Eurostat (CC BY 4.0)              average age young people leave the parental home (Europe only)
 *   Wikipedia tables (CC BY-SA 4.0)   prison population rate (World Prison Brief), billionaires (Forbes),
 *                                     McDonald's outlets (McDonald's), civilian guns (Small Arms Survey), divorce rate
 *
 * Needs the `unzip` command for the FAOSTAT bulk file (about 65 MB).
 */
import {spawn} from 'node:child_process';
import {createInterface} from 'node:readline';
import {mkdirSync, existsSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

const UA = 'YearthDataBuilder/1.0 (static geography game; data build)';
const log = (...a) => console.error(...a);
async function get(url, as = 'json', tries = 4) {
  for (let t = 1; ; t++) {
    try {
      const r = await fetch(url, {headers: {'User-Agent': UA}});
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      return as === 'json' ? await r.json() : as === 'buf' ? Buffer.from(await r.arrayBuffer()) : await r.text();
    } catch (e) {
      if (t >= tries) throw new Error(`${url.slice(0, 110)}: ${e.message}`);
      await new Promise(res => setTimeout(res, 3000 * t));
    }
  }
}

/* latest value per country from a World Bank series, with its year */
async function wbLatest(code, from = 2010) {
  const out = {}, rows = [];
  for (let page = 1, pages = 1; page <= pages; page++) {
    const j = await get(`https://api.worldbank.org/v2/country/all/indicator/${code}?format=json&per_page=20000&date=${from}:2030&page=${page}`);
    pages = j[0].pages || 1; rows.push(...(j[1] || []));
  }
  for (const r of rows) if (r.value !== null && r.countryiso3code && (!out[r.countryiso3code] || +r.date > out[r.countryiso3code][1])) out[r.countryiso3code] = [r.value, +r.date];
  return out;
}

/* --- Wikipedia tables: a small HTML table reader (wikitable class only) --- */
const strip = s => s.replace(/<sup[\s\S]*?<\/sup>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '').replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, '')
  .replace(/&#160;|&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/\s+/g, ' ').trim();
function wikiTables(html) {
  const out = [];
  for (const m of html.matchAll(/<table[^>]*class="[^"]*wikitable[^"]*"[^>]*>([\s\S]*?)<\/table>/gi))
    out.push([...m[1].matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)].map(r => [...r[1].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi)].map(c => strip(c[1]))));
  return out;
}
const wiki = async title => wikiTables(await get(`https://en.wikipedia.org/wiki/${encodeURIComponent(title)}`, 'text'));
const num = s => { const m = String(s || '').replace(/,/g, '').match(/-?\d+(\.\d+)?/); return m ? +m[0] : null; };

/* country name → ISO3, from the country list plus common alternatives */
function nameIndex(meta, ourNames) {
  const idx = {}, norm = s => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/^the /, '').replace(/[^a-z]+/g, ' ').trim();
  const add = (n, iso) => { if (n) idx[norm(n)] ??= iso; };
  for (const [iso, n] of Object.entries(ourNames)) add(n, iso);
  for (const c of meta) { const iso = c.cca3 === 'UNK' ? 'XKX' : c.cca3; add(c.name.common, iso); add(c.name.official, iso); (c.altSpellings || []).forEach(a => add(a, iso)); }
  Object.entries({'Ivory Coast': 'CIV', "Cote d'Ivoire": 'CIV', 'DR Congo': 'COD', 'Congo, Democratic Republic of the': 'COD', 'Democratic Republic of the Congo': 'COD',
    'Republic of the Congo': 'COG', 'Congo, Republic of the': 'COG', 'Congo': 'COG', 'Turkey': 'TUR', 'Swaziland': 'SWZ', 'Burma': 'MMR', 'Cape Verde': 'CPV',
    'East Timor': 'TLS', 'Macedonia': 'MKD', 'State of Palestine': 'PSE', 'Palestinian territories': 'PSE', 'Kosovo': 'XKX', 'Czech Republic': 'CZE',
    'Korea, South': 'KOR', 'Korea, North': 'PRK', 'Micronesia': 'FSM', 'Gambia': 'GMB', 'Bahamas': 'BHS', 'Vatican City': 'VAT', 'Russia': 'RUS',
    'Hong Kong': 'HKG', 'Taiwan': 'TWN', 'United States of America': 'USA', 'UK': 'GBR', 'Great Britain': 'GBR', 'England and Wales': 'GBR', 'England & Wales': 'GBR'})
    .forEach(([n, iso]) => add(n, iso));
  return raw => {
    const s = raw.replace(/\(.*?\)|\[.*?\]|\*/g, '').trim();
    return idx[norm(s)] || idx[norm(s.split(':')[0])] || idx[norm(s.split(',')[0])] || null;
  };
}

/* a Wikipedia table → {iso: value}; first matching row wins (sub-national rows such as "United Kingdom: Scotland" come after the national one) */
function fromTable(rows, nameCol, valCol, isoOf, label) {
  const out = {}, miss = [];
  for (const r of rows) {
    if (r.length <= Math.max(nameCol, valCol)) continue;
    const iso = isoOf(r[nameCol]), v = num(r[valCol]);
    if (v === null) continue;
    if (!iso) { if (!/world|total|average/i.test(r[nameCol])) miss.push(r[nameCol]); continue; }
    if (!(iso in out) || (/:/.test(r[nameCol]) === false && out[iso].sub)) out[iso] = Object.assign([v, null], {sub: /:/.test(r[nameCol])});
  }
  if (miss.length) log(`  ${label}: no country match for ${miss.slice(0, 12).join('; ')}${miss.length > 12 ? '…' : ''}`);
  return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, [v[0], v[1]]]));
}

export async function extraStats({meta, names, pop}) {
  const isoOf = nameIndex(meta, names), S = {};

  log('Extra stats: World Bank…');
  const obM = await wbLatest('SH.STA.OB18.MA.ZS'), obF = await wbLatest('SH.STA.OB18.FE.ZS');
  S.ob = {}; for (const k in obM) if (obF[k]) S.ob[k] = [(obM[k][0] + obF[k][0]) / 2, obM[k][1]];   /* adults, mean of men and women */
  S.sm = await wbLatest('SH.PRV.SMOK');
  S.al = await wbLatest('SH.ALC.PCAP.LI');
  S.ms = await wbLatest('MS.MIL.XPND.GD.ZS', 2018);
  const maF = await wbLatest('SP.DYN.SMAM.FE', 2000), maM = await wbLatest('SP.DYN.SMAM.MA', 2000);
  S.ma = {}; for (const k in maF) if (maM[k] && Math.abs(maM[k][1] - maF[k][1]) <= 2) S.ma[k] = [(maF[k][0] + maM[k][0]) / 2, maF[k][1]];

  log('Extra stats: ILOSTAT hours worked…');
  const ilo = await get('https://rplumber.ilo.org/data/indicator/?id=HOW_TEMP_SEX_ECO_NB_A&sex=SEX_T&classif1=ECO_AGGREGATE_TOTAL&timefrom=2015&type=code&format=.csv', 'text');
  S.hw = {};
  for (const line of ilo.split(/\r?\n/).slice(1)) {
    const c = line.match(/("([^"]*)"|[^,]*)(,|$)/g)?.map(x => x.replace(/,$/, '').replace(/^"|"$/g, '')) || [];
    const iso = c[0], y = +c[5], v = parseFloat(c[6]);
    if (iso && iso.length === 3 && !isNaN(v) && v >= 15 && (!S.hw[iso] || y > S.hw[iso][1])) S.hw[iso] = [v, y];   /* under 15 h is a survey artefact */
  }

  log('Extra stats: FAOSTAT food balances (65 MB download)…');
  const dir = join(tmpdir(), 'yearth-fao'); mkdirSync(dir, {recursive: true});
  const zip = join(dir, 'fbs.zip');
  if (!existsSync(zip)) writeFileSync(zip, await get('https://bulks-faostat.fao.org/production/FoodBalanceSheets_E_All_Data_(Normalized).zip', 'buf'));
  const m49 = Object.fromEntries(meta.filter(c => c.ccn3).map(c => [c.ccn3, c.cca3 === 'UNK' ? 'XKX' : c.cca3]));
  const ITEMS = {2630: 'cf', 2633: 'ch', 2943: 'mt'};
  S.cf = {}; S.ch = {}; S.mt = {};
  await new Promise((res, rej) => {
    const p = spawn('unzip', ['-p', zip, 'FoodBalanceSheets_E_All_Data_(Normalized).csv']);
    p.on('error', rej);
    const rl = createInterface({input: p.stdout});
    rl.on('line', line => {
      if (!line.includes('"645"')) return;   /* Food supply quantity (kg/capita/yr) */
      const c = line.split('","').map(x => x.replace(/^"|"$/g, ''));
      const key = ITEMS[c[3]], iso = m49[c[1].replace(/^'/, '')], y = +c[9], v = parseFloat(c[11]);
      if (key && iso && c[6] === '645' && !isNaN(v) && (!S[key][iso] || y > S[key][iso][1])) S[key][iso] = [v, y];
    });
    rl.on('close', res);
  });

  log('Extra stats: Eurostat age leaving home…');
  const es = await get('https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/yth_demo_030?format=JSON&sex=T&sinceTimePeriod=2018');
  const geo = es.dimension.geo.category, time = es.dimension.time.category, nT = Object.keys(time.index).length;
  const iso2 = Object.fromEntries(meta.map(c => [c.cca2, c.cca3 === 'UNK' ? 'XKX' : c.cca3]));
  S.lh = {};
  for (const [g, gi] of Object.entries(geo.index)) {
    const iso = iso2[{EL: 'GR', UK: 'GB'}[g] || g]; if (!iso || g.length !== 2) continue;
    for (const [t, ti] of Object.entries(time.index)) { const v = es.value[gi * nT + ti]; if (v != null && (!S.lh[iso] || +t > S.lh[iso][1])) S.lh[iso] = [v, +t]; }
  }

  log('Extra stats: Wikipedia tables…');
  const pr = (await wiki('List_of_countries_by_incarceration_rate'))[0];
  S.pr = {}; for (const r of pr.slice(1)) { const iso = isoOf(r[0]), v = num(r[1]); if (iso && v !== null && !S.pr[iso] && !/:/.test(r[0])) S.pr[iso] = [v, num(r[2])]; }
  for (const r of pr.slice(1)) { const iso = isoOf(r[0]), v = num(r[1]); if (iso && v !== null && !S.pr[iso]) S.pr[iso] = [v, num(r[2])]; }   /* e.g. only "England & Wales" for the UK */

  const bn = (await wiki('List_of_countries_by_number_of_billionaires'))[0];
  const bnHead = bn[0].join(' '), bnYear = num(bn[1]?.[0]) || num(bnHead.match(/20\d\d/)?.[0]);
  const bnCount = fromTable(bn.filter(r => r.length >= 5), 1, 2, isoOf, 'billionaires');
  S.bn = {};   /* billionaires per 10 million people, only for countries on the list (missing = not offered in a duel) */
  for (const iso in bnCount) if (pop[iso]) S.bn[iso] = [(bnCount[iso][0] / pop[iso]) * 1e7, bnYear];

  const mcT = await wiki("List_of_countries_with_McDonald's_restaurants");
  const mcCount = fromTable(mcT[0].slice(1), 1, 4, isoOf, "McDonald's");
  S.mc = {};   /* outlets per million people, only for countries on the list (missing = not offered in a duel) */
  for (const iso in mcCount) if (pop[iso]) S.mc[iso] = [(mcCount[iso][0] / pop[iso]) * 1e6, 2025];
  delete S.mc.CUB;   /* the only outlet is on the US base at Guantánamo Bay */

  S.gn = fromTable((await wiki('Estimated_number_of_civilian_guns_per_capita_by_country'))[0].slice(1), 0, 1, isoOf, 'guns');
  for (const k in S.gn) S.gn[k][1] = 2017;

  const dv = (await wiki('Divorce_demography'))[0];
  S.dv = {}; for (const r of dv.slice(2)) { const iso = isoOf(r[0]), v = num(r[3]); if (iso && v !== null && !S.dv[iso]) S.dv[iso] = [v, num(r[5])]; }

  for (const [k, v] of Object.entries(S)) log(`  ${k}: ${Object.keys(v).length} countries`);
  return S;
}
