/* Extra Data Duel stats: values in SC.X (by ISO3), the year(s) each covers in SC.XY. Higher wins in a duel unless hi is false.
   src: where the figure comes from, shown under each Data Duel showdown. */
SC.fmt1 = v => (Math.round(v * 10) / 10).toLocaleString('en-US', {maximumFractionDigits: 1});
SC.XIND = {
  ob: {k: 'Obesity',              u: '% of adults',                 fmt: v => SC.fmt1(v) + '%', src: 'WHO via World Bank WDI (SH.STA.OB18.MA/FE.ZS), mean of men and women'},
  sm: {k: 'Tobacco use',          u: '% of adults',                 fmt: v => SC.fmt1(v) + '%', src: 'WHO via World Bank WDI (SH.PRV.SMOK)'},
  al: {k: 'Alcohol',              u: 'litres of pure alcohol per adult per year', fmt: v => SC.fmt1(v) + ' L (about ' + Math.round(v * 789 / 14 / 52) + (Math.round(v * 789 / 14 / 52) === 1 ? ' drink' : ' drinks') + ' a week)', src: 'WHO via World Bank WDI (SH.ALC.PCAP.LI); a drink is 14 g of alcohol'},
  ms: {k: 'Military spending',    u: '% of GDP',                    fmt: v => SC.fmt1(v) + '% of GDP', src: 'SIPRI via World Bank WDI (MS.MIL.XPND.GD.ZS)'},
  ma: {k: 'Age at first marriage', u: 'years, mean of men and women', fmt: v => SC.fmt1(v) + ' years', src: 'UN via World Bank (SP.DYN.SMAM.FE/MA)'},
  hw: {k: 'Hours worked',         u: 'per week, per worker',        fmt: v => SC.fmt1(v) + ' h a week', src: 'ILOSTAT, mean weekly hours actually worked (HOW_TEMP_SEX_ECO_NB)'},
  cf: {k: 'Coffee',               u: 'kg per person per year',      fmt: v => SC.fmt1(v) + ' kg a year', src: 'FAOSTAT Food Balances, coffee and products'},
  ch: {k: 'Chocolate',            u: 'kg of cocoa per person per year', fmt: v => SC.fmt1(v) + ' kg a year', src: 'FAOSTAT Food Balances, cocoa beans and products'},
  mt: {k: 'Meat',                 u: 'kg per person per year',      fmt: v => Math.round(v) + ' kg a year', src: 'FAOSTAT Food Balances, meat'},
  lh: {k: 'Age leaving home',     u: 'years, average',              fmt: v => SC.fmt1(v) + ' years', src: 'Eurostat (yth_demo_030)'},
  pr: {k: 'Prisoners',            u: 'per 100,000 people',          fmt: v => Math.round(v).toLocaleString('en-US') + ' per 100k', src: 'World Prison Brief, via Wikipedia'},
  bn: {k: 'Billionaires',         u: 'per 10 million people',       fmt: v => v === 0 ? 'None' : SC.fmt1(v) + ' per 10m people', src: 'Forbes billionaires list, via Wikipedia'},
  mc: {k: "McDonald's",           u: 'restaurants per million people', fmt: v => v === 0 ? 'None' : SC.fmt1(v) + ' per million', src: "McDonald's outlet counts, via Wikipedia"},
  gn: {k: 'Civilian guns',        u: 'per 100 people',              fmt: v => SC.fmt1(v) + ' per 100 people', src: 'Small Arms Survey, via Wikipedia'},
  dv: {k: 'Divorce rate',         u: 'per 1,000 people per year',   fmt: v => SC.fmt1(v) + ' per 1,000', src: 'UN and national statistics, via Wikipedia'}
};
for (const [k, m] of Object.entries(SC.XIND)) { m.hi = m.hi !== false; m.y = SC.XY[k]; SC.IND[k] = m; SC.SNAP.forEach(d => d[k] = SC.X[k] ? SC.X[k][d.i] ?? null : null); }
/* "Latest figures for X": two of the extra stats for a country, shown after an answer in Data Rewind and Era Stack (extra facts, never replacing a clue) */
SC.todayFacts = (iso, n = 2) => {
  const d = SC.SNAP.find(x => x.i === iso); if (!d) return '';
  const ks = SC.shuffle(Object.keys(SC.XIND).filter(k => d[k] !== null && d[k] !== undefined)).slice(0, n);
  if (!ks.length) return '';
  return `<p class="src" style="text-align:left;margin-top:12px"><b>Latest figures for ${SC.esc(d.c)}:</b> ${ks.map(k => `${SC.esc(SC.XIND[k].k)} ${SC.esc(SC.XIND[k].fmt(d[k]))} <span style="opacity:.75">(${SC.esc(SC.XIND[k].src.split(' (')[0])}, ${SC.XY[k]})</span>`).join('; ')}.</p>`;
};
