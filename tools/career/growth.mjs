// Where a career's overall comes from, year by year: matches, training, shop, milestones. Also coins earned.
import * as L from '../../src/life/life.js'
import {answer} from '../../src/life/asks.js'
import {mix} from '../../src/life/people.js'
import {doors,request} from '../../src/life/move.js'
import {shelf,buy,overall,exact} from '../../src/life/shop.js'
const N=+process.argv[2]||6,Y=+process.argv[3]||8,off=+process.argv[4]||0,thrift=process.argv[5]!=='none',roles=['opener','middle-order','wicket-keeper','all-rounder','pace-bowler','spin-bowler'],IND=[],SEN=[],IP=[]
for(let n=0;n<N;n++){const r=mix(n*99+off),st=L.HOMES[Math.floor(r()*36)].id,s=L.newLife({name:'Kabir Rao',role:roles[n%6]},st,n%4,n*31+7+off),out=[];let ind=0,sen=0,ip=0
 for(let y=0;y<Y;y++){const e0=exact(s.h);let sh=0,mi=0,ma=0,g=0,co=0;while(g++<600){const w=L.go(s,364,'mine')
  if(thrift)for(const x of shelf(s))if(!x.done&&x.price<=s.h.coins&&!x.many){const b=exact(s.h);buy(s,x.id);sh+=exact(s.h)-b}
  if(!s.req&&r()<.05){const D=doors(s),c=[...D.t20,...D.clubs,...D.ipl].filter(x=>!x.off&&!x.me&&x.want<=D.ov).at(-1);if(c)request(s,c.key)}
  if(w==='ask')answer(s,0);else if(w==='trial'){while(s.trial.got.length<2)L.testDone(s,L.testSim(s))}else if(w==='call')s.call=null;else if(w==='match'){const h=s.h,b=exact(h),d=h.done_.length;const c=L.quick(s);if(c.up){co+=c.up.coins;const m=c.up.miles.length;(m?mi+=exact(h)-b:ma+=exact(h)-b)}}else if(w==='review'||w===null)break}
  const h=s.h,top=Math.max(1,...Object.keys(h.yr).map(Number));if(h.yr[10]&&!ind)ind=h.a;if((h.yr[7])&&!sen)sen=h.a;if(h.yr[9]&&!ip)ip=h.a;out.push(`${h.a}:${overall(h)}${'·cdjtu·s·iN'[top]}(m${ma.toFixed(1)} s${sh.toFixed(1)} M${mi.toFixed(1)} t${(exact(h)-e0-ma-sh-mi).toFixed(1)} ¢${Math.round(co/100)/10}k)`);L.nextYear(s)}
 IND.push(ind);SEN.push(sen);IP.push(ip);if(n<8)console.log(roles[n%6].slice(0,5),L.STATES[st].q,'pot',Math.round(30+.7*s.h.pot),out.join(' '))}
console.log('state',SEN.join(),'| ipl',IP.join(),'| india',IND.join())
