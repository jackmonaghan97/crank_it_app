window.SC = window.SC || {};
SC.fmtPop = p => p >= 1e9 ? (p / 1e9).toFixed(2) + ' billion' : p >= 1e6 ? (p / 1e6).toFixed(1) + ' million' : Math.round(p).toLocaleString('en-US');
SC.fmtUsd = g => '$' + Math.round(g).toLocaleString('en-US');
SC.fmtPct = n => n === null ? null : n === 0 ? '0%' : n < 0.1 ? '< 0.1%' : (n < 10 ? n.toFixed(1) : Math.round(n)) + '%';
SC.IND = {
  p:  {k: 'Population',        u: 'people',                      fmt: SC.fmtPop, hi: true,  code: 'SP.POP.TOTL'},
  le: {k: 'Life expectancy',   u: 'years at birth',              fmt: v => v.toFixed(1), hi: true, code: 'SP.DYN.LE00.IN'},
  f:  {k: 'Babies per woman',  u: 'fertility rate',              fmt: v => v.toFixed(2), hi: true, code: 'SP.DYN.TFRT.IN'},
  im: {k: 'Infant deaths',     u: 'per 1,000 live births',       fmt: v => String(+v.toFixed(1)), hi: false, code: 'SP.DYN.IMRT.IN'},
  g:  {k: 'Income per person', u: 'GDP per capita, US$ of that year', fmt: SC.fmtUsd, hi: true, code: 'NY.GDP.PCAP.CD'},
  n:  {k: 'Internet users',    u: '% of population',             fmt: SC.fmtPct, hi: true, code: 'IT.NET.USER.ZS'}
};

