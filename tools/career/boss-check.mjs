// Whole manager careers, played by a careless manager, looking for things that cannot happen.
import * as B from '../../src/life/boss.js'
const N=+process.argv[2]||6,Y=+process.argv[3]||4,off=+process.argv[4]||0,bad={},F=(k,x)=>(bad[k]||=[]).push(x),jobs=process.argv[5]?process.argv[5].split(','):['f0','s8','n0','o1','j25','f7','s20','k3']
const sane=(s,w)=>{const all=s.fr.flat();if(new Set(all).size!==all.length)F('one man two sides',w);s.fr.forEach((l,f)=>{if(B.purse(s,f)<0)F('over the purse',[w,f,B.purse(s,f)/1e7]);if(l.length>25)F('too many',l.length);if(l.map(i=>B.C.person(s,i)).filter(p=>p?.os).length>8)F('overseas',w)})}
for(let n=0;n<N;n++){const s=B.newBoss('Asha Menon',jobs[n%jobs.length],n*37+5+off),out=[s.my];const t0=Date.now()
 for(let y=0;y<Y;y++){let g=0;while(g++<400){const w=B.go(s,366,'mine');for(const i of s.trip.items)if(/undefined|NaN|\bnull\b/.test(i.t))F('text',i.t)
  if(w==='match'){const m=B.next(s),x=B.eleven(s,m.c),e=B.wrong(s,x);if(e)F('eleven',[s.my,m.c,e]);if(g%3){B.open(s,m);let k=0,c=null;while(!c&&k++<60){s.plan={go:[.8,1,1.2][k%3],at:[.85,1,1.15][(k+1)%3]};c=B.on(s);if(!c&&s.live?.mo)c=B.played(s,{won:1,runs:12,wkts:1,balls:s.live.mo.balls,hero:{runs:8,balls:6,conceded:5,bowled:6,wkts:1}})}if(!c)F('match stuck',m.c);s.plan={go:1,at:1}}else B.quick(s,m)}
  else if(w==='squad'){if(s.sel.ids.length!==16)F('squad size',s.sel.ids.length);B.nameSquad(s)}
  else if(w==='keep'){const f=+s.my.slice(1);B.drop(s,f,s.fr[f].slice(0,6));s.kept=s.y}
  else if(w==='auction'){let k=0;while(!s.auc.done&&k++<40){if(!B.canBid(s)&&k%2)B.bid(s);else B.hammer(s)}B.skip(s,1);sane(s,'auction');const f=+s.my.slice(1);if(s.fr[f].length<18)F('short squad',[s.fr[f].length,B.purse(s,f)/1e7]);out.push(`top ${B.T.money(Math.max(...s.auc.sold.map(x=>x.p)))} ${s.auc.sold.length} sold, me ${s.fr[f].length}`)}
  else if(w==='review')break;else if(w===null){F('no review',s.d);break}
  if(B.kind(s.my)==='bbl'){if(g%5===0){const f=B.free(s);if(f[0])B.sign(s,f[g%f.length].id);if(g%2)B.letGo(s,B.bbMen(s).at(-1).id)}const a=s.bb.flat();if(new Set(a).size!==a.length)F('one man two clubs',s.y);if(B.room(s)<-1e5)F('wages',B.room(s))}
  if(B.kind(s.my)==='ipl'&&B.windowOpen(s)&&g%9===0){const f=+s.my.slice(1),o=B.offers(s,s.fr[f][0]);if(o[0])B.sell(s,s.fr[f][0],o[0]);const t=s.fr[(f+1)%10][3];if(t)B.buy(s,t);sane(s,'trade')}}
 if(g>=400)F('stuck',[s.my,s.d,s.stop]);for(const p of [...s.press,...s.inbox])if(/undefined|NaN|\bnull\b/.test(JSON.stringify(p.b||p.text)+p.h))F('press',p.h||p.text)
 const r=s.review;if(!r)break;out.push(`${s.y}:trust ${s.trust|0} rep ${s.me.rep|0} ${r.L.map(x=>`${x.n.slice(0,6)} ${x.won?'WON':x.ko||x.at+'/'+x.of}(${x.want})`).join(' ')}${r.series?` series ${r.won}/${r.series}`:''}${r.out?' OUT':''}`);B.nextYear(s,r.out?r.jobs[0]:0);if(r.out)out.push('-> '+s.my)}
 console.log(out.join(' | '),(Date.now()-t0)+'ms',(JSON.stringify(s).length/1024|0)+'KB')}
console.log(Object.fromEntries(Object.entries(bad).map(([k,v])=>[k,[v.length,...v.slice(0,3)]])))
