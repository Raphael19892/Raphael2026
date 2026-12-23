"""Wikitext -> data/index.json + data/<k>.json for the Tur reader."""
import json,re,sys,os,html,collections,itertools
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','data')
P=json.load(open('pages.json'))
def heb(n):
    s=''
    for v,c in((400,'ת'),(300,'ש'),(200,'ר'),(100,'ק')):
        while n>=v:s+=c;n-=v
    if n in(15,16):return s+('טו' if n==15 else 'טז')
    return s+['','י','כ','ל','מ','נ','ס','ע','פ','צ'][n//10]+['','א','ב','ג','ד','ה','ו','ז','ח','ט'][n%10]
unk=collections.Counter()
DROP={'דהג','המרת או.סי.אר','טור','ניווט טור','עוגן','שוליים','שולייםלמטה','עוגן בשורה','הערה','פרשן טור','ררר','להשלים','ס','היברובוקס','ש','הערות שוליים','הערות','בעבודה','מיזוג','חלקי','עריכה'}
def tpl(m):
    a=[x.strip() for x in m[1].split('|')];n=a[0].replace('_',' ');b=[re.sub(r'^\d+=','',x) for x in a[1:] if not re.match(r'(מסכת|פרק|דף|תצוגה|ארוך)\s*=',x)]
    if n in DROP or n.startswith('#'):return ' ' if n in('ש','ררר') else ''
    if n=='רווח קשיח':return ' '
    if n in('ד"מ','פרישה','הגהה','דרישה'):
        x=b[0].strip('()') if b else '';return f'({x})' if x else ''
    if n in('הפניה-גמ','הפנייה-גמ','הפניה-גמ1','הפניה-ירושלמי','ממ משנה','הפניה לפסוק','ממ','הפניה לפסוקים','שם'):return '('+re.sub(r'\s+',' ',' '.join(b[:4]))+')' if b else ''
    if n in('קישור למשנה תורה','ממ רמב"ם'):return '('+(f'רמב"ם {b[1]} {b[2]} {b[0]}' if n[0]=='מ' and len(b)>2 else 'רמב"ם '+' '.join(b))+')'
    if n=='מקור':return '('+b[-1]+')'
    if n=='קיצור':return b[0]
    if n in('קטן','ק','צ','צ זהר','גמט','גמט דגש','דה מפרש'):return b[0] if b else ''
    if n in('מצ','דף ויקיפדיה'):return b[-1]
    if n=='גודל גופן':return b[-1]
    unk[m[0][:90]]+=1
    return b[0] if b else ''
def clean(s):
    s=re.sub(r'<!--.*?-->','',s,flags=re.S)
    s=re.sub(r'<ref[^>/]*/>|<ref[^>]*>.*?</ref>','',s,flags=re.S)
    g=lambda m:f'({heb(int(m[1]))})'
    s=re.sub(r'<i data-commentator="Darchei Moshe" data-order="(\d+)">\s*</i>',g,s)
    s=re.sub(r'<br\s*/?>','\n\n',s)
    # links first: a pipe inside a link must not split the template around it
    s=re.sub(r'\[\[(?:קטגוריה|קובץ|Category|File|תמונה)[^\]]*\]\]','',s)
    s=re.sub(r'\[\[(?:[^\]|]*\|)?([^\]]*)\]\]',r'\1',s)
    for _ in range(8):
        t=re.sub(r'\{\{([^{}]*)\}\}',tpl,s)
        if t==s:break
        s=t
    s=re.sub(r'\[\[(?:קטגוריה|קובץ|Category|File|תמונה)[^\]]*\]\]','',s)
    s=re.sub(r'\[\[(?:[^\]|]*\|)?([^\]]*)\]\]',r'\1',s)
    s=re.sub(r'\[https?://\S+\s*([^\]]*)\]',r'\1',s)
    s=re.sub(r'\[\[(?:[^\]|\[()]*\|)?','',s).replace(']]','')
    s=re.sub(r'\(\(שוליים\|\(?.\)?\}\}|\{?\[?\{?\[שוליים\|.{1,3}\}\}','',s)
    s=re.sub(r'<[^<>]{1,200}>','',s);s=html.unescape(s)
    s=re.sub(r'\s*(?:-->|<--)','',s)
    s=re.sub(r'__\w+__','',s)
    return re.sub(r"[\u200e\u200f\u202a-\u202e\ufeff]",'',s).replace('\u00a0',' ')
def paras(s,lead=0):
    out=[]
    for p in re.split(r'\n\s*\n|\n(?=[*#:;])|\n',clean(s)):
        p=re.sub(r'^[*#:;]+(?=\s|[^\s])','',p.strip()).strip();p=re.sub(r'\s+',' ',p)
        if not p or re.fullmatch(r'[-\s]+',p) :continue
        runs=[];b=False
        for i,x in enumerate(re.split(r"'''''|'''",p)):
            x=x.replace("''",'') if "''" in x and "'''" not in x else x
            if x:runs.append([x,1] if i%2 else [x])
        if not runs:continue
        # opening words of a comment are set square, as in print
        if lead and len(runs)==1 and len(runs[0])==1:
            m=re.match(r'((?:\([א-ת]{1,3}\)\s*)?(?:\S+\s+){%d})(.*)'%lead,runs[0][0],re.S)
            if m and m[2]:runs=[[m[1],1],[m[2]]]
        out.append(runs)
    return out
title={};topic={};t=''
for l in P['טור אורח חיים'].splitlines():
    m=re.match(r'==\s*([^=].*?)\s*==',l)
    if m:t=m[1]
    for a,b in re.findall(r'\[\[טור אורח חיים ([א-ת"]+)\|([^\]]*)\]\]',l):
        if t!='תוכן':topic.setdefault(a,t)
        if re.search(' ?[-–] ',b):title[a]=re.split(' ?[-–] ',b,maxsplit=1)[1].strip()
recs=[];rep=collections.Counter();missing=[]
for n in range(1,698):
    h=heb(n);alts=[h]+[''.join(x) for x in itertools.permutations(h)]+[h[:-1]+'ץ' if h[-1]=='צ' else h]  # some pages use another letter order
    s=next((P[k] for a in alts if (k:='טור אורח חיים '+a) in P and not P[k].startswith('#')),None)
    if s is None:missing.append((n,h));continue
    m=re.search(r'\{\{טור\|([^{}]*)\}\}',s);a=m[1].split('|') if m else []
    ti=title.get(h) or (a[4].strip() if len(a)>4 else '');ti=clean(ti).strip()
    r=dict(n=n,h=h,head=f'טור אורח חיים סימן {h}',tur=[],by=[],bach=[],ex=[])
    parts=re.split(r'(?m)^==(?!=)\s*(.*?)\s*==[ \t]*(?:<[^>]*>)*\s*$',s)
    secs=[('טור',parts[0])]+list(zip(parts[1::2],parts[2::2]))
    for name,body in secs:
        name=clean(name).strip()
        body=re.sub(r'(?ms)^===\s*הערות.*','',body);body=re.sub(r'(?m)^===+\s*(.*?)\s*===+\s*$',r"'''\1'''",body)
        rep[name]+=1
        if re.match('הערות|תוכן|קישורים|ראו גם',name):continue
        if name.startswith('טור'):r['tur']+=paras(body)
        elif name.startswith('בית יוסף'):r['by']+=paras(body,2)
        elif re.match(r'בית חדש|ב"ח',name):r['bach']+=paras(body,2)
        else:
            p=paras(body)
            if p:p[0]=[[name+': ',1]]+p[0];r['ex']+=p
    r['title']=ti;r['topic']=topic.get(h,'');recs.append(r)
# Passages of Beit Yosef repeated under the Bach heading: share of a paragraph's letter 10-grams found in Beit Yosef.
# Siman 345 on Wikisource holds a run of them; they are dropped from Bach there and only reported elsewhere.
REPEATED={345}
let=lambda p:re.sub('[^א-ת]','',''.join(u[0] for u in p))
for r in recs:
    B=' '.join(map(let,r['by']));g={B[i:i+10] for i in range(len(B)-9)};keep=[]
    for i,p in enumerate(r['bach']):
        a=let(p);n=len(a)-9;q=sum(a[k:k+10] in g for k in range(n))/n if n>0 else 0
        if q>.6 and (len(a)>=150 or r['n'] in REPEATED and len(a)>40):
            print('Bach repeats Beit Yosef:',r['h'],'paragraph',i,len(a),round(q,2),'dropped' if r['n'] in REPEATED else 'kept')
            if r['n'] in REPEATED:continue
        keep.append(p)
    r['bach']=keep
# In siman 12 on Wikisource a stretch of Beit Yosef, which has it in its place too, cuts a sentence of the Bach in two.
SLIPPED={12:('דבריו גבי סדר עשיית הציצית','לכ"ע דינא הכי ')}
for r in recs:
    if r['n'] in SLIPPED:
        a,z=SLIPPED[r['n']]
        for u in (u for p in r['bach'] for u in p):
            i=u[0].find(a);j=u[0].find(z,i)
            if i>=0 and j>0:print('Beit Yosef inside the Bach:',r['h'],'letters dropped',j+len(z)-i);u[0]=u[0][:i]+u[0][j+len(z):]
last=''
for r in recs:
    # the contents page stops before Hanukkah
    if r['n']>=670:r['topic']='הלכות חנוכה' if r['n']<686 else 'הלכות פורים'
    r['topic']=last=r['topic'] or last or 'אורח חיים'
os.makedirs(OUT,exist_ok=True)
D=lambda x:json.dumps(x,ensure_ascii=False,separators=(',',':'))
# biur.py gives the simanim their titles; one that is there already stays
have={x['n']:x['title'] for x in json.load(open(OUT+'/index.json'))} if os.path.exists(OUT+'/index.json') else {}
json.dump([{**{k:r[k] for k in('n','h','title','topic')},'title':have.get(r['n']) or r['title']} for r in recs],open(OUT+'/index.json','w'),ensure_ascii=False,separators=(',',':'))
for k in range(70):
    b=[r for r in recs if (r['n']-1)//10==k]
    if b:open(f'{OUT}/{k}.json','w').write('[\n'+',\n'.join(map(D,b))+'\n]')
print(len(recs),'missing',missing[:20],len(missing));print(rep.most_common(40));print('unknown',unk.most_common(40))
for f in('tur','by','bach'):print('no',f,[r['h'] for r in recs if not r[f]][:60])
x=[(r['h'],m) for r in recs for f in('tur','by','bach','ex') for p in r[f] for u in p for m in re.findall(r".{0,15}(?:[{}<>|=]|\[\[|\]\]|'').{0,25}",u[0])]
print('residue',len(x),x[:25]);
sz=sorted(((sum(len(u[0]) for f in('tur','by','bach','ex') for p in r[f] for u in p),r['n'],r['h']) for r in recs),reverse=True);print(sz[:4],sz[-6:])

# completeness: Hebrew letters in the source (without notes and link targets) against the output
low=[]
for r in recs:
    s=next(P[k] for a in [r['h']]+[''.join(x) for x in itertools.permutations(r['h'])]+[r['h'][:-1]+'ץ'] if (k:='טור אורח חיים '+a) in P and not P[k].startswith('#'))
    s=re.sub(r'<ref[^>/]*>.*?</ref>|<!--.*?-->','',s,flags=re.S);s=re.sub(r'(?ms)^=+\s*הערות.*?(?=^==[^=]|\Z)','',s)
    s=re.sub(r'\[\[[^\]|]*\|','',s);s=re.sub(r'\{\{(טור|המרת|שוליים|הערה|עוגן)[^{}]*\}\}','',s)
    a=len(re.findall('[א-ת]',s));b=sum(len(re.findall('[א-ת]',u[0])) for f in('tur','by','bach','ex') for p in r[f] for u in p)
    if b<a*.985-60 and r['n'] not in {*REPEATED,*SLIPPED}:low.append((r['h'],a,b))
print('possible loss',len(low),low[:40])
