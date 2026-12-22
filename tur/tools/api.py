import json,time,urllib.request,urllib.parse,urllib.error
def get(deadline=100,**q):
    q|=dict(format='json',formatversion=2,maxlag=5)
    end=time.time()+deadline;body=urllib.parse.urlencode(q).encode()
    while True:
        try:
            r=urllib.request.Request('https://he.wikisource.org/w/api.php?'+body.decode(),headers={'User-Agent':'TurPageLayout/1.0 (one-off reader script)','Accept-Encoding':'identity'})
            d=json.load(urllib.request.urlopen(r,timeout=60))
            if d.get('error',{}).get('code')!='maxlag':return d
            w=5
        except urllib.error.HTTPError as e:
            if e.code not in(429,503):raise
            w=int(e.headers.get('retry-after') or 10)+1
        print('wait',w,flush=True)
        if time.time()+w>end:raise SystemExit('still limited')
        time.sleep(w)
