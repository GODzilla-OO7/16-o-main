// many careers, summary
import * as L from '../../src/life/life.js'
import {answer} from '../../src/life/asks.js'
import {mix} from '../../src/life/people.js'
import {doors,request} from '../../src/life/move.js'
import {shelf,buy,overall} from '../../src/life/shop.js'
const N=+process.argv[2]||12,Y=+process.argv[3]||6,off=+process.argv[4]||0
const roles=['opener','middle-order','wicket-keeper','all-rounder','pace-bowler','spin-bowler'],bad={},B=(k,x)=>{(bad[k]||=[]).push(x)}
let B0=0;const T={};for(let n=0;n<N;n++){const r=mix(n*99+off),st=L.HOMES[Math.floor(r()*36)].id;let s=L.newLife({name:'Kabir Rao',role:roles[n%6]},st,n%4,n*31+7+off);const out=[]
for(let y=0;y<Y;y++){let g=0,ended=0;const played=new Map();while(g++<600){const w=L.go(s,364,'mine')
 for(const x of shelf(s))if(!x.done&&x.price<=s.h.coins&&!x.many){const o=overall(s.h),c=s.h.coins;buy(s,x.id);if(s.h.coins!==c-x.price||overall(s.h)<o)B('shop',x.id)}
 if(!s.req&&r()<.12){const D=doors(s),L_=[...D.clubs,...D.t20,...D.own,...D.far.slice(0,3),...D.ipl].filter(x=>!x.off&&!x.me);for(const x of L_)if(!(x.want>30&&x.want<99))B('want',[x.key,x.want]);if(L_.length){const q=request(s,L_[Math.floor(r()*L_.length)].key);if(/undefined|NaN/.test(q.t))B('req',q.t);if(q.no)T.no=(T.no||0)+1}}
 for(const i of s.trip.items)if(/undefined|NaN|\bnull\b|\[object/.test(i.t))B('text',i.t)
 if(w==='ask'){const a=s.ask;for(const t of [a.from,a.sub,a.text,...a.opts.flat()])if(/undefined|NaN|\[object/.test(t))B('asktext',t);if(a.t==='register'&&!s.h.sen)B('auction before senior',s.y);const re=answer(s,Math.floor(r()*a.opts.length));if(!re||/undefined|NaN/.test(re))B('re',a.t+re)}
 else if(w==='trial'){const mv=s.trial;while(s.trial.got.length<2)L.testDone(s,L.testSim(s));if(s.trial.fr!=null&&s.h.reg)s.h.reg.mark=s.trial.total;if(mv.k==='mv'){if(mv.ok&&mv.ov<mv.want)B('passed too low',mv.key);if(/undefined|NaN/.test(mv.say))B('say',mv.say);T[mv.ok?'pass':'fail']=(T[mv.ok?'pass':'fail']||0)+1}}
 else if(w==='match'){const m=L.next(s);if(L.hurt(s))B('hurt plays',s.d);for(let d=m.d;d<m.d+m.days;d++){if(played.has(d))B('two matches a day',[s.y,d,m.c,played.get(d)]);played.set(d,m.c)}
  const X=L.lineup(s,m).xi;if(X.length!==11||new Set(X.map(p=>p.id)).size!==11)B('eleven',X.length);if(!X.some(p=>p.r==='wicket-keeper'))B('no keeper',m.c);if(X.filter(p=>p.id==='hero'?p.r.match(/bowler|round/)||L.heroW(p,'od')>25:p.r.match(/bowler|round/)).length<5)B('few bowlers',[m.c,s.y]);if(X.filter(p=>p.os).length>4)B('overseas',1);if(new Set(X.map(p=>p.n)).size!==11)B('same name',X.map(p=>p.n).join());if((m.c==='mankad'||m.c==='cooch'||m.c==='dist')&&s.h.a>18)B('too old',s.h.a)
  const c=L.quick(s,m);if(!c.rain&&/undefined|NaN/.test(JSON.stringify(c)))B('card',c.comp);if(!c.rain){const t=c.inn.filter(i=>i.me),sum=t.reduce((a,i)=>a+i.bat.reduce((x,b)=>x+b[1],0),0),tot=t.reduce((a,i)=>a+parseInt(i.sc),0);if(sum!==tot)B('card sum',[sum,tot])}}
 else if(w==='call'){B0++;s.call=null}else if(w==='review')break; else if(w===null){ended=1;break}}
 for(const p of s.press)if(/undefined|NaN|\bnull\b/.test(p.h+p.b.join()))B('press',p.h+p.b.join());for(const p of s.inbox)if(/undefined|NaN|\bnull\b/.test(p.sub+p.text))B('mail',p.text)
 const h=s.h;out.push(`${h.a}:${overall(h)}${'·cdjtu·s·iN'[Math.max(1,...Object.keys(h.yr).map(Number))]||''}${h.sen?'('+h.sen+')':''}${h.fr!=null?'$'+(h.price/1e5):''}`);if(g>=600)B('stuck',s.d);L.nextYear(s)}
console.log(L.STATES[st].code,roles[n%6].slice(0,6),'pot',s.h.pot|0,out.join(' '))}
console.log('calls',B0,T);console.log(Object.fromEntries(Object.entries(bad).map(([k,v])=>[k,[v.length,...v.slice(0,3)]])))
