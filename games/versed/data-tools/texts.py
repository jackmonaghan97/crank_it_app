import json, sqlite3, re, html
def init(src):
    global S,_k,_db,_q
    S=src.rstrip('/')+'/'
    _k=json.load(open(S+'kjv.json',encoding='utf-8-sig'))
    _db=sqlite3.connect(S+'bibles.db')
    _q={(x['chapter'],x['verse']):x['text'] for x in json.load(open(S+'pick.json'))['quran']}
S=None
NAMES=["Genesis","Exodus","Leviticus","Numbers","Deuteronomy","Joshua","Judges","Ruth","1 Samuel","2 Samuel","1 Kings","2 Kings","1 Chronicles","2 Chronicles","Ezra","Nehemiah","Esther","Job","Psalms","Proverbs","Ecclesiastes","Song of Solomon","Isaiah","Jeremiah","Lamentations","Ezekiel","Daniel","Hosea","Joel","Amos","Obadiah","Jonah","Micah","Nahum","Habakkuk","Zephaniah","Haggai","Zechariah","Malachi","Matthew","Mark","Luke","John","Acts","Romans","1 Corinthians","2 Corinthians","Galatians","Ephesians","Philippians","Colossians","1 Thessalonians","2 Thessalonians","1 Timothy","2 Timothy","Titus","Philemon","Hebrews","James","1 Peter","2 Peter","1 John","2 John","3 John","Jude","Revelation"]
def kjv(b,c,v): return re.sub(r'\{[^}]*\}','',_k[NAMES.index(b)]['chapters'][c-1][v-1])
def kjv_count(b,c): return len(_k[NAMES.index(b)]['chapters'][c-1])
def jps(b,c,v):
    r=_db.execute('select text from JPS_verses where book_id=? and chapter=? and verse=?',(NAMES.index(b)+1,c,v)).fetchone()
    if not r: return ''
    # The digitised JPS 1917 writes G-d and HaShem; the 1917 print reads God and the LORD.
    s=r[0].replace('G-d','God').replace('THE HaShem','THE LORD')
    s=re.sub(r'\bO HaShem','O LORD',s); s=re.sub(r'(^|[.!?:;] )HaShem',lambda m:m.group(1)+'The LORD',s)
    return s.replace('HaShem','the LORD').strip()
def quran(s,a): return _q.get((s,a),'')
def quran_count(s): return max(a for (ss,a) in _q if ss==s)
def quran_all(): return _q
PF={'theog':'theog.xml','works':'works.xml','iliad':'il_eng4.xml','odyssey':'od_eng4.xml','met':'met_eng3.xml','aen':'aen2.xml','apollod':'apollod2.xml','livy':'livy1.xml','demeter':'hhymn.xml','caesar':'caesar.xml','annals':'annals.xml','lucan':'lucan.xml','pliny':'pliny.xml','hdt':'hdt.xml','germania':'germania.xml'}
_pc={}
def _strip(x): return re.sub(r'\s+',' ',html.unescape(re.sub(r'<note.*?</note>|<[^>]+>',' ',x,flags=re.S)))
def perseus(w,book=None):
    key=(w,book)
    if key in _pc: return _pc[key]
    x=open(S+PF[w],encoding='utf-8').read()
    if book is None: t=_strip(x)
    else:
        m=next((mm for mm in re.finditer(r'<div[^>]*>',x) if 'subtype="book"' in mm.group(0).lower() and re.search(r'\bn="%s"'%book,mm.group(0))),None)
        if not m: raise ValueError('no book %s %s'%(w,book))
        nxt=re.search(r'<div[^>]*subtype="book"',x[m.end():])
        t=_strip(x[m.end(): m.end()+nxt.start() if nxt else len(x)])
    _pc[key]=t; return t
def find(text,phrase):
    n=lambda s: re.sub(r'[^a-z0-9 ]','',re.sub(r'\s+',' ',s.lower().replace('’',"'")))
    return n(phrase) in n(text)
