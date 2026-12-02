# Versed data tools

- `bank.py`: the question bank, the single source of truth.
- `texts.py`: loaders for the public-domain texts.
- `verify.py SRC_DIR`: checks each question's `v` spec against the texts and writes `../data/questions.json`, `questions.js` and `verify-report.tsv`.

SRC_DIR needs (all free downloads from GitHub, which worked when Project Gutenberg was blocked):
- `kjv.json`: github.com/thiagobodruk/bible, `json/en_kjv.json`
- `bibles.db`: github.com/scrollmapper/bible_databases, `formats/sqlite/JPS.db` (JPS 1917)
- `pick.json`: github.com/fawazahmed0/quran-api, `editions/eng-mohammedmarmadu.json` (Pickthall)
- Perseus TEI from github.com/PerseusDL (canonical-greekLit / canonical-latinLit): `theog.xml` tlg0020.tlg001.perseus-eng2, `works.xml` tlg0020.tlg002.perseus-eng2, `hhymn.xml` tlg0013.tlg002.perseus-eng2, `il_eng4.xml` tlg0012.tlg001.perseus-eng4 (Butler), `od_eng4.xml` tlg0012.tlg002.perseus-eng4 (Butler), `apollod2.xml` tlg0548.tlg001.perseus-eng2 (Frazer), `met_eng3.xml` phi0959.phi006.perseus-eng3 (More), `aen2.xml` phi0690.phi003.perseus-eng2 (Williams), `livy1.xml` phi0914.phi001.perseus-eng2 (Spillan)

Last run 2 Dec 2026: 206 questions; 139 ok by script, 18 checked by hand online, 49 unchecked, 0 failures.
Also needed for the new traditions (Perseus, same folders): caesar.xml phi0448.phi001.perseus-eng2, annals.xml phi1351.phi005.perseus-eng2, germania.xml phi1351.phi002.perseus-eng2, lucan.xml phi0917.phi001.perseus-eng2, pliny.xml phi0978.phi001.perseus-eng1, hdt.xml tlg0016.tlg001.perseus-eng2.
