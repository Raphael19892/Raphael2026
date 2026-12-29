"""biur/*.json (one explanation per siman) + lessons.txt -> data/extra.json, data/b<k>.json"""
import json,glob,os,re
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'))
def val(h):
    v=dict(zip('אבגדהוזחטיכלמנסעפצקרשת',[*range(1,10),*range(10,100,10),100,200,300,400]));return sum(v[c] for c in h)
L={}
for l in reversed(open('tools/lessons.txt').readlines()): # the list has the newest first; a siman is learned from its beginning
    i,t,w=l.rstrip('\n').split('\t');m=re.search(r"סימן ([א-ת]+)(?:-([א-ת]+))?",t);a=m[1].replace('נסא','סא')
    n=[val(a)]
    if m[2]:n.append(val(m[2]) if val(m[2])>n[0] else n[0]//10*10+val(m[2]))
    n=list(range(n[0],n[-1]+1))
    if i=='8aN5Qiubmwk':n.append(114)
    for x in n:L.setdefault(x,[]).append([i,re.sub(r'^.*?סימן [א-ת-]+\s*','',t).strip() or t,w])
B={}
for f in glob.glob('biur/*.json'):
    d=json.load(open(f));B.setdefault((d['n']-1)//10,[]).append(d)
W=lambda p,x:open(p,'w').write(json.dumps(x,ensure_ascii=False,separators=(',',':')))
for k,b in B.items():W(f'data/b{k}.json',sorted(b,key=lambda d:d['n']))
W('data/extra.json',{'biur':sorted(d['n'] for b in B.values() for d in b),'lessons':L})
print('biur',sum(map(len,B.values())),'lessons',sum(1 for _ in open('tools/lessons.txt')),'simanim with lessons',len(L),sorted(L))
