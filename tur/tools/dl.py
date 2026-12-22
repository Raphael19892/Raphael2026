from api import get;import json,os
P=json.load(open('pages.json')) if os.path.exists('pages.json') else {}
c=json.load(open('cont.json')) if os.path.exists('cont.json') else {}
while c is not None:
    d=get(deadline=600,action='query',generator='allpages',gaplimit=50,gapprefix='טור אורח חיים',prop='revisions',rvprop='content|ids',rvslots='main',**c)
    for p in d['query']['pages']:
        if 'revisions' in p:P[p['title']]=p['revisions'][0]['slots']['main']['content']
    c=d.get('continue');json.dump(P,open('pages.json','w'),ensure_ascii=False);json.dump(c,open('cont.json','w'))
    print(len(P),flush=True)
print('DONE')
