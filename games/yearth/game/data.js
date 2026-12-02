/* All figures: World Bank, World Development Indicators, fetched from api.worldbank.org on 2 Dec 2026 (database last updated 11 Nov 2026). */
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

/* 2024 snapshot: iso, name, population, life exp, fertility, infant mortality, GDP pc (US$), internet % */
SC.SNAP_YEAR = 2024;
SC.SNAP = [
 ['USA','United States',340003797,78.8902,1.6265,5.5,86169.66,94.6938],
 ['CHN','China',1408975000,78.017,1.013,4.1,13293.12,92],
 ['IND','India',1450935791,72.235,1.962,23.3,2591.99,64.9435],
 ['BRA','Brazil',211998573,76.023,1.614,12.3,10310.55,84.4635],
 ['NGA','Nigeria',232679478,54.635,4.382,69.8,1084.16,41.2114],
 ['JPN','Japan',123975371,84.0363,1.15,1.8,33797.10,85.5415],
 ['DEU','Germany',83516593,80.7927,1.36,3.1,56103.73,93.5],
 ['FRA','France',68551653,82.9805,1.61,3.4,46103.08,88.6538],
 ['GBR','United Kingdom',69281000,81.3869,1.551,4.1,53341.31,95.4721],
 ['ITA','Italy',58952704,83.9512,1.18,2.3,40429.62,89.2207],
 ['ESP','Spain',48848840,83.8878,1.1,2.6,35326.77,95.7575],
 ['POL','Poland',36559233,78.4098,1.14,3.6,25103.57,88.585],
 ['MEX','Mexico',130861007,75.264,1.892,12.1,13988.04,83.1223],
 ['CAN','Canada',41262329,82.108,1.25,4.7,55015.71,94.3533],
 ['AUS','Australia',27194286,83.0512,1.481,3.1,64609.99,96.1314],
 ['KOR','South Korea',51751065,83.6293,0.748,2.3,36238.64,97.8956],
 ['IDN','Indonesia',283487931,71.288,2.115,15.2,4925.44,72.7808],
 ['PAK','Pakistan',251269164,67.799,3.547,48.2,1479.48,57.253],
 ['BGD','Bangladesh',173562364,74.93,2.138,24.4,2593.42,53.4217],
 ['EGY','Egypt',116538258,71.806,2.735,20.8,3338.47,74.6484],
 ['ETH','Ethiopia',132059767,67.603,3.909,34.5,1133.88,21.9413],
 ['ZAF','South Africa',64007187,66.312,2.205,24.2,6267.19,78.3576],
 ['KEN','Kenya',56432944,63.834,3.167,34.2,2133.46,34.9762],
 ['ARG','Argentina',45696159,77.543,1.504,8,13969.78,89.6672],
 ['CHL','Chile',19764771,81.359,1.14,5.8,16658.97,95.5902],
 ['TUR','Türkiye',85518661,77.421,1.48,8,15892.72,87.3079],
 ['VNM','Vietnam',100987686,74.736,1.895,12,4716.66,84.15],
 ['PHL','Philippines',115843670,69.946,1.894,21.7,3985.29,67.263],
 ['SWE','Sweden',10569709,84.0634,1.43,2,57222.71,95.5293],
 ['NOR','Norway',5572279,83.161,1.45,2,89888.95,99],
 ['EST','Estonia',1372341,79.2951,1.18,1.5,31428.35,92.238],
 ['IRL','Ireland',5395790,83.0098,1.47,3.4,112894.95,97.1877],
 ['RWA','Rwanda',14256567,68.017,3.645,29.4,1059.94,31.7033],
 ['SAU','Saudi Arabia',35300280,78.982,2.308,4.7,35527.79,100],
 ['MAR','Morocco',38081173,75.493,2.208,14.7,4153.19,91.2],
 ['PER','Peru',34217848,77.941,1.965,11,8526.30,81.9571]
].map(r => ({i: r[0], c: r[1], p: r[2], le: r[3], f: r[4], im: r[5], g: r[6], n: r[7]}));

/* Data Rewind rounds: one country, one year */
SC.REWIND = [
 {c:'South Korea',i:'KOR',y:1975,p:35280725,le:64.1537,f:3.43,im:35,g:627.14,n:null},
 {c:'China',i:'CHN',y:1990,p:1135185000,le:68.155,f:2.514,im:43.3,g:318.50,n:0},
 {c:'India',i:'IND',y:2005,p:1154676322,le:64.939,f:2.958,im:56.5,g:710.49,n:2.3881},
 {c:'Brazil',i:'BRA',y:1985,p:135515595,le:63.98,f:3.48,im:62.3,g:1556.13,n:null},
 {c:'Nigeria',i:'NGA',y:2015,p:190671878,le:51.939,f:5.503,im:68,g:2585.73,n:22.5142},
 {c:'Poland',i:'POL',y:1995,p:38594998,le:71.8927,f:1.62,im:12.5,g:3700.96,n:0.648},
 {c:'Ireland',i:'IRL',y:1980,p:3412800,le:72.5954,f:3.21,im:11.9,g:6372.44,n:null},
 {c:'Vietnam',i:'VNM',y:2000,p:77154011,le:72.746,f:2.028,im:22.1,g:404.03,n:0.2542},
 {c:'United States',i:'USA',y:1970,p:205052000,le:70.8073,f:2.48,im:19.9,g:5234.30,n:null},
 {c:'Bangladesh',i:'BGD',y:2010,p:152201981,le:68.009,f:2.38,im:36.8,g:757.39,n:3.7},
 {c:'Mexico',i:'MEX',y:1972,p:54030168,le:60.051,f:6.281,im:77.4,g:836.57,n:null},
 {c:'Estonia',i:'EST',y:2008,p:1337090,le:73.7707,f:1.72,im:4.3,g:18205.91,n:70.58},
 {c:'Rwanda',i:'RWA',y:1998,p:8081681,le:43.099,f:6.171,im:124.4,g:246.15,n:0.0118},
 {c:'Japan',i:'JPN',y:1962,p:94933000,le:68.6349,f:1.98,im:25.4,g:698.98,n:null},
 {c:'Chile',i:'CHL',y:2020,p:19370624,le:79.349,f:1.307,im:5.8,g:13117.99,n:87.4593},
 {c:'United Kingdom',i:'GBR',y:1990,p:57247586,le:75.8805,f:1.83,im:7.9,g:19095.47,n:0.0874},
 {c:'South Korea',i:'KOR',y:1995,p:45092991,le:73.7,f:1.634,im:8.1,g:13001.72,n:0.82},
 {c:'Ethiopia',i:'ETH',y:2005,p:78367470,le:54.364,f:6.194,im:74.4,g:158.24,n:0.2197},
 {c:'Saudi Arabia',i:'SAU',y:1985,p:8151779,le:66.027,f:6.649,im:59.9,g:12745.42,n:null},
 {c:'Indonesia',i:'IDN',y:1980,p:148950540,le:58.701,f:4.495,im:86.9,g:486.62,n:null},
 {c:'Türkiye',i:'TUR',y:2002,p:67048795,le:72.605,f:2.268,im:26.4,g:3591.09,n:11.38},
 {c:'Kenya',i:'KEN',y:1990,p:22892651,le:58.334,f:6.135,im:67.5,g:374.46,n:0},
 {c:'Egypt',i:'EGY',y:1975,p:38875327,le:51.734,f:5.749,im:143,g:299.22,n:null},
 {c:'Germany',i:'DEU',y:1991,p:80013896,le:75.3195,f:1.33,im:6.6,g:23443.34,n:0.25},
 {c:'Argentina',i:'ARG',y:2001,p:37624825,le:74.154,f:2.531,im:16.2,g:7141.48,n:9.7808},
 {c:'Norway',i:'NOR',y:1975,p:4007313,le:74.8176,f:1.98,im:10.4,g:8170.70,n:null},
 {c:'Philippines',i:'PHL',y:1965,p:32625316,le:60.41,f:6.799,im:56.5,g:199.76,n:null},
 {c:'Morocco',i:'MAR',y:2010,p:32467016,le:70.821,f:2.629,im:28.1,g:3067.99,n:52},
 {c:'Canada',i:'CAN',y:1967,p:20412000,le:72.2078,f:2.528,im:21.2,g:3226.38,n:null},
 {c:'India',i:'IND',y:2023,p:1438069596,le:72.003,f:1.975,im:24.5,g:2434.45,n:60.2523},
 {c:'China',i:'CHN',y:2024,p:1408975000,le:78.017,f:1.013,im:4.1,g:13293.12,n:92}
];
SC.REWIND_MIN = 1960; SC.REWIND_MAX = 2024;

/* Surface area, km² (World Bank AG.SRF.TOTL.K2, same year as the snapshot) */
SC.AREA = {ARG:2.7804e+06,AUS:7.74122e+06,BGD:147570,BRA:8.51042e+06,CAN:1.56344e+07,CHL:756556,CHN:9.56291e+06,DEU:357680,EGY:1.00145e+06,ESP:505981,EST:45340,ETH:1.12982e+06,FRA:606410,GBR:243610,IDN:1.91691e+06,IND:3.28726e+06,IRL:70280,ITA:302070,JPN:377975,KEN:591970,KOR:100460,MAR:446550,MEX:1.95719e+06,NGA:923768,NOR:624500,PAK:796100,PER:1.28522e+06,PHL:300000,POL:313940,RWA:26340,SAU:2.14969e+06,SWE:528860,TUR:785350,USA:9.83151e+06,VNM:331338,ZAF:1.2196e+06};
SC.SNAP.forEach(d => d.a = SC.AREA[d.i]);
SC.fmtArea = a => a >= 1e6 ? (a / 1e6).toFixed(2) + ' million km²' : Math.round(a).toLocaleString('en-US') + ' km²';
SC.IND.a = {k: 'Area', u: 'square kilometres (' + SC.SNAP_YEAR + ')', fmt: SC.fmtArea, hi: true, code: 'AG.SRF.TOTL.K2'};

/* Country facts.
   d: driving side (Wikipedia, "Left- and right-hand traffic")
   l: official language(s), or de facto where none is official (Wikipedia, "List of official languages by country and territory")
   x: independence year and from whom, as commemorated on the national independence day (Wikipedia, "List of national independence days") */
SC.FACT = {
 USA:{d:'R',l:'English (de facto)',x:[1776,'Great Britain']},
 CHN:{d:'R',l:'Standard Chinese (Mandarin)'},
 IND:{d:'L',l:'Hindi and English',x:[1947,'the United Kingdom']},
 BRA:{d:'R',l:'Portuguese',x:[1822,'Portugal']},
 NGA:{d:'R',l:'English',x:[1960,'the United Kingdom']},
 JPN:{d:'L',l:'Japanese (de facto)'},
 DEU:{d:'R',l:'German'},
 FRA:{d:'R',l:'French'},
 GBR:{d:'L',l:'English (de facto)'},
 ITA:{d:'R',l:'Italian'},
 ESP:{d:'R',l:'Spanish'},
 POL:{d:'R',l:'Polish',x:[1918,'Russia, Austria-Hungary and Germany']},
 MEX:{d:'R',l:'Spanish (de facto)',x:[1810,'Spain']},
 CAN:{d:'R',l:'English and French',x:[1867,'the United Kingdom']},
 AUS:{d:'L',l:'English (de facto)'},
 KOR:{d:'R',l:'Korean'},
 IDN:{d:'L',l:'Indonesian',x:[1945,'the Netherlands (and Japan)']},
 PAK:{d:'L',l:'Urdu and English',x:[1947,'the United Kingdom']},
 BGD:{d:'L',l:'Bengali',x:[1971,'Pakistan']},
 EGY:{d:'R',l:'Arabic'},
 ETH:{d:'R',l:'Amharic, Oromo, Afar, Somali and Tigrinya'},
 ZAF:{d:'L',l:'12 official, incl. Zulu, Xhosa, Afrikaans and English'},
 KEN:{d:'L',l:'Swahili and English',x:[1963,'the United Kingdom']},
 ARG:{d:'R',l:'Spanish (de facto)',x:[1816,'Spain']},
 CHL:{d:'R',l:'Spanish',x:[1810,'Spain']},
 TUR:{d:'R',l:'Turkish'},
 VNM:{d:'R',l:'Vietnamese',x:[1945,'France (and Japan)']},
 PHL:{d:'R',l:'Filipino and English',x:[1898,'Spain']},
 SWE:{d:'R',l:'Swedish'},
 NOR:{d:'R',l:'Norwegian and Sami',x:[1905,'Sweden']},
 EST:{d:'R',l:'Estonian',x:[1918,'Russia and Germany']},
 IRL:{d:'L',l:'Irish and English'},
 RWA:{d:'R',l:'Kinyarwanda, English, French and Swahili',x:[1962,'Belgium']},
 SAU:{d:'R',l:'Arabic'},
 MAR:{d:'R',l:'Arabic and Berber',x:[1956,'France and Spain']},
 PER:{d:'R',l:'Spanish',x:[1821,'Spain']}
};
SC.POWERS = ['Spain','Portugal','the United Kingdom','France','the Netherlands','Belgium','Sweden','Pakistan'];
/* true if two answers share a main word (so one can't be a distractor for the other) */
SC.overlap = (a, b) => { const w = s => s.replace(/\(.*?\)/g, '').toLowerCase().replace(/great britain/, 'united kingdom').split(/[^a-z]+/).filter(x => x.length > 3 && !['official','incl','facto','and','the'].includes(x)); const A = w(a); return w(b).some(x => A.includes(x)); };

/* Timeline events: widely documented events and their years. ic = drawn emblem. */
SC.EVENTS = {
 GBR:[[1953,'Coronation of Queen Elizabeth II','Crowned at Westminster Abbey in London.','crown'],[1966,'England win the FIFA World Cup','They beat West Germany in the final at Wembley.','ball'],[1979,'First woman Prime Minister','Margaret Thatcher takes office.','ballot'],[1994,'The Channel Tunnel opens','Trains now run under the sea to France.','train'],[2012,'London hosts the Summer Olympics','London becomes the first city to host three times.','torch'],[2016,'The Brexit referendum','Voters choose to leave the European Union.','ballot']],
 USA:[[1941,'Attack on Pearl Harbor','The US enters the Second World War.','ship'],[1964,'Civil Rights Act signed','It outlaws discrimination by race, colour, religion, sex or national origin.','doc'],[1969,'Apollo 11 lands on the Moon','Neil Armstrong takes the first steps.','moon'],[2001,'September 11 attacks','Attacks on New York and Washington.','beams'],[2008,'Barack Obama elected','He becomes the first Black president.','ballot'],[1959,'Hawaii becomes a state','It\'s the 50th and newest state.','star']],
 ZAF:[[1976,'Soweto uprising','Students protest against apartheid schooling.','megaphone'],[1990,'Nelson Mandela freed','Released after 27 years in prison.','star'],[1994,'First elections open to all races','Apartheid rule ends at the ballot box.','ballot'],[1995,'Rugby World Cup win at home','The Springboks win the final in Johannesburg.','trophy'],[2010,'Hosts the FIFA World Cup','The first World Cup held in Africa.','ball'],[1960,'Sharpeville massacre','Police kill protesters against the pass laws.','megaphone']],
 JPN:[[1945,'Second World War ends','Japan surrenders in August.','flag'],[1964,'Tokyo Olympics and bullet train','The first Shinkansen line opens.','train'],[1970,'Expo \'70 in Osaka','The first World Expo held in Asia.','tower'],[1995,'Great Hanshin earthquake','It devastates the city of Kobe.','quake'],[2011,'Tōhoku earthquake and tsunami','The Fukushima nuclear accident follows.','quake'],[2021,'Tokyo hosts the delayed Olympics','The 2020 Games are held a year late.','torch']],
 IND:[[1947,'Independence from Britain','The country is split into India and Pakistan.','flag'],[1950,'India becomes a republic','The constitution comes into force.','doc'],[1983,'Cricket World Cup win','India\'s first World Cup win.','trophy'],[1991,'Economic reforms open the economy','The start of liberalisation.','globe'],[2023,'Chandrayaan-3 lands on the Moon','The first landing near the Moon\'s south pole.','rocket']],
 BRA:[[1960,'Brasília becomes the capital','A planned city built in the interior.','city'],[1970,'Third World Cup win','Brazil keeps the Jules Rimet trophy.','trophy'],[1985,'Military rule ends','A civilian president returns.','flag'],[1994,'The real becomes the currency','The Real Plan tames hyperinflation.','coin'],[2014,'Hosts the FIFA World Cup','Its second time hosting.','ball'],[2016,'Rio hosts the Olympics','The first Games held in South America.','torch']],
 DEU:[[1961,'The Berlin Wall goes up','The city is divided overnight.','wall'],[1974,'World Cup win at home','West Germany lifts the trophy in Munich.','trophy'],[1989,'The Berlin Wall falls','The border opens on 9 November.','wall'],[2002,'Euro notes and coins arrive','They replace the Deutsche Mark.','coin'],[2014,'Fourth World Cup win','Germany wins the final in Rio de Janeiro.','trophy']],
 CHN:[[1949,'People\'s Republic founded','Proclaimed in Beijing on 1 October.','flag'],[1972,'Nixon visits China','The first visit by a US president.','globe'],[1997,'Hong Kong handover','Britain returns Hong Kong to China.','flag'],[2001,'China joins the WTO','It becomes a member of the World Trade Organization.','globe'],[2003,'First Chinese astronaut','Yang Liwei orbits the Earth.','rocket'],[2008,'Beijing hosts the Olympics','The opening ceremony is on 8 August.','torch']],
 AUS:[[1932,'Sydney Harbour Bridge opens','It becomes the city\'s famous "coathanger".','bridge'],[1956,'Melbourne hosts the Olympics','The first Games held in the Southern Hemisphere.','torch'],[1966,'Dollars replace pounds','Decimal currency is introduced.','coin'],[1973,'Sydney Opera House opens','Its sail-shaped roofs become an icon.','sails'],[2000,'Sydney hosts the Olympics','The "best Games ever", said the IOC president.','torch']],
 FRA:[[1889,'Eiffel Tower completed','Built for the World\'s Fair in Paris.','tower'],[1958,'The Fifth Republic begins','A new constitution under de Gaulle.','doc'],[1968,'May 1968 protests','Student protests and a nationwide general strike.','megaphone'],[1998,'First World Cup win','France wins the final at home.','trophy'],[2002,'Euro notes and coins arrive','They replace the franc.','coin'],[2019,'Notre-Dame fire','Fire destroys the cathedral\'s roof and spire.','fire']],
 MEX:[[1910,'The Mexican Revolution begins','A decade of upheaval follows.','flag'],[1968,'Mexico City hosts the Olympics','The first Games held in Latin America.','torch'],[1985,'Mexico City earthquake','A magnitude 8.0 quake strikes the capital.','quake'],[1986,'Hosts the FIFA World Cup','Its second time hosting.','ball'],[1994,'NAFTA takes effect','A trade deal with the US and Canada.','globe'],[2000,'The PRI loses power','The first defeat in 71 years.','ballot']]
};

/* Flags: Unicode flag emoji, drawn with Google's Noto Color Emoji font so they look the same on every device */
SC.ISO2 = {USA:'US',CHN:'CN',IND:'IN',BRA:'BR',NGA:'NG',JPN:'JP',DEU:'DE',FRA:'FR',GBR:'GB',ITA:'IT',ESP:'ES',POL:'PL',MEX:'MX',CAN:'CA',AUS:'AU',KOR:'KR',IDN:'ID',PAK:'PK',BGD:'BD',EGY:'EG',ETH:'ET',ZAF:'ZA',KEN:'KE',ARG:'AR',CHL:'CL',TUR:'TR',VNM:'VN',PHL:'PH',SWE:'SE',NOR:'NO',EST:'EE',IRL:'IE',RWA:'RW',SAU:'SA',MAR:'MA',PER:'PE'};
SC.flagChar = iso => String.fromCodePoint(...[...SC.ISO2[iso]].map(c => 127397 + c.charCodeAt(0)));
/* flags people often mix up: used for trickier wrong answers */
SC.LOOK = {IDN:['POL'],POL:['IDN'],IRL:['ITA','MEX'],ITA:['IRL','MEX'],MEX:['ITA','IRL'],NOR:['SWE','EST'],SWE:['NOR','EST'],EST:['SWE','NOR'],AUS:['GBR'],GBR:['AUS','USA'],USA:['CHL','GBR'],CHL:['USA','PER'],PER:['CHL','CAN'],CAN:['PER','TUR'],TUR:['VNM','CHN'],VNM:['CHN','TUR'],CHN:['VNM','TUR'],ARG:['ESP'],ESP:['ARG'],EGY:['SAU'],SAU:['PAK','EGY'],PAK:['SAU'],ETH:['RWA','ZAF'],RWA:['ETH','ZAF'],KEN:['ZAF','ETH'],ZAF:['KEN','RWA'],JPN:['BGD','KOR'],BGD:['JPN'],KOR:['JPN'],IND:['NGA','IRL'],NGA:['IND','ITA'],BRA:['ARG','PHL'],PHL:['BRA','USA'],FRA:['ITA','NOR'],DEU:['BRA','ESP'],MAR:['VNM','TUR']};
SC.flagOpts = (iso, n) => { const look = SC.shuffle(SC.LOOK[iso] || []), rest = SC.shuffle(Object.keys(SC.ISO2).filter(x => x !== iso && !look.includes(x))); return [...look, ...rest].slice(0, n); };
