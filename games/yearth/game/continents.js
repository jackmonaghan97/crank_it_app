/* Continent for each country, by ISO 3166 alpha-3 code. Kept in game code (not data.js) so the data rebuild never drops it.
   Six-continent convention; the Americas split at Panama/Colombia. Transcontinental countries follow the UN M49 region:
   Russia is Europe; Turkey, Cyprus, Georgia, Armenia, Azerbaijan and Kazakhstan are Asia; Egypt is Africa. */
window.SC = window.SC || {};
SC.CONTINENT = (() => {
  const m = {}, src = {
 'Africa':'DZA AGO BEN BWA BFA BDI CPV CMR CAF TCD COM COD COG CIV DJI EGY GNQ ERI SWZ ETH GAB GMB GHA GIN GNB KEN LSO LBR LBY MDG MWI MLI MRT MUS MAR MOZ NAM NER NGA RWA STP SEN SYC SLE SOM ZAF SSD SDN TZA TGO TUN UGA ZMB ZWE ESH',
 'Asia':'AFG ARM AZE BHR BGD BTN BRN KHM CHN CYP GEO IND IDN IRN IRQ ISR JPN JOR KAZ KWT KGZ LAO LBN MYS MDV MNG MMR NPL PRK OMN PAK PSE PHL QAT SAU SGP KOR LKA SYR TWN TJK THA TLS TUR TKM ARE UZB VNM YEM HKG MAC',
 'Europe':'ALB AND AUT BLR BEL BIH BGR HRV CZE DNK EST FIN FRA DEU GRC HUN ISL IRL ITA XKX LVA LIE LTU LUX MLT MDA MCO MNE NLD MKD NOR POL PRT ROU RUS SMR SRB SVK SVN ESP SWE CHE UKR GBR VAT',
 'North America':'ATG BHS BRB BLZ CAN CRI CUB DMA DOM SLV GRD GTM HTI HND JAM MEX NIC PAN KNA LCA VCT TTO USA PRI',
 'South America':'ARG BOL BRA CHL COL ECU GUY PRY PER SUR URY VEN',
 'Oceania':'AUS FJI KIR MHL FSM NRU NZL PLW PNG WSM SLB TON TUV VUT'
  };
  for (const [c, list] of Object.entries(src)) for (const i of list.split(' ')) m[i] = c;
  return m;
})();
SC.continent = iso => SC.CONTINENT[iso] || null;
