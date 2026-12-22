"""Download every Orach Chayim page. An interrupted run resumes from cont.json; a finished one starts afresh."""
from api import get;import json,os
c=json.load(open('cont.json')) if os.path.exists('cont.json') else None
P=json.load(open('pages.json')) if c and os.path.exists('pages.json') else {}
c=c or {}
while True:
    d=get(deadline=600,action='query',generator='allpages',gaplimit=50,gapprefix='טור אורח חיים',prop='revisions',rvprop='content|ids',rvslots='main',**c)
    for p in d['query']['pages']:
        if 'revisions' in p:P[p['title']]=p['revisions'][0]['slots']['main']['content']
    c=d.get('continue')
    if not c:break
    json.dump(P,open('pages.part.json','w'),ensure_ascii=False);os.replace('pages.part.json','pages.json')
    json.dump(c,open('cont.json','w'));print(len(P),flush=True)
json.dump(P,open('pages.part.json','w'),ensure_ascii=False);os.replace('pages.part.json','pages.json')
if os.path.exists('cont.json'):os.remove('cont.json')
print('DONE',len(P))
