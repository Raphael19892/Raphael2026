// every run of ten simanim: rendered words per text == source words; nothing outside the frame, no overlaps between columns
const {chromium}=require('playwright'),fs=require('fs');
(async()=>{const D=__dirname+'/../data/',ns=JSON.parse(fs.readFileSync(D+'index.json')).map(x=>x.n).filter(n=>n%10===1),b=await chromium.launch();let bad=0,done=0,pages=0,mx=[0];const q=[...ns];
await Promise.all([0,1,2,3].map(async()=>{const p=await b.newPage({viewport:{width:1060,height:900}});p.on('pageerror',e=>{bad++;console.log('ERR',e.message)});
await p.goto('http://localhost:8123/#'+(q[0]));let n;while((n=q.shift())!==undefined){await p.evaluate(n=>{location.hash=n},n);await p.waitForFunction(n=>document.body.dataset.ready===String(n),n,{timeout:30000});
const r=await p.evaluate(async n=>{const Q=await(await fetch(`data/${(n-1)/10|0}.json`)).json();
const src=k=>Q.flatMap(R=>R[k]).map(p=>p.map(x=>x[0]).join('')).join(' ').replace(/\s+/g,'');
const all=[...document.querySelectorAll('.ln:not(.sh)')].map(e=>e.textContent.replace(/\s+/g,'').length).reduce((a,b)=>a+b,0);
const want=['tur','by','bach','ex'].reduce((a,k)=>a+src(k).length,0);
let over=0,hit=0,wide=0;document.querySelectorAll('.page').forEach(q=>{const B=[...q.querySelectorAll('.ln')].map(e=>({l:e.offsetLeft,r:e.offsetLeft+e.offsetWidth,t:e.offsetTop+3,b:e.offsetTop+e.offsetHeight-3}));
B.forEach(x=>{if(x.l<42||x.r>958||x.b>1392)over++});B.sort((x,y)=>x.t-y.t);for(let i=0;i<B.length;i++)for(let j=i+1;j<B.length&&B[j].t<B[i].b;j++)if(B[i].l+2<B[j].r&&B[j].l+2<B[i].r)hit++});
return{pages:document.querySelectorAll('.page').length,all,want,over,hit}},n);
pages+=r.pages;done++;if(r.pages>mx[0])mx=[r.pages,n];if(r.all!==r.want||r.over||r.hit){bad++;if(bad<25)console.log(n,JSON.stringify(r))}}}));
console.log({done,pages,bad,longest:mx});await b.close()})()
