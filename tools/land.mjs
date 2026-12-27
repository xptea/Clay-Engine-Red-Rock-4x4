// Shapes the canyon, trail and creek, then plants it. node tools/land.mjs
// +X is east, -Z is north. The trail's first 440 m follow the film second by second.
import fs from 'node:fs';import {write} from './glb-write.mjs';import {encode} from './png.mjs';
import {Worker,isMainThread,workerData} from 'node:worker_threads';import os from 'node:os';
const out=n=>new URL('../assets/land/'+n,import.meta.url);
const N=2048,HALF=1024,FN=1024,FHALF=6144,LEN=1960;
let seed=90210;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;const range=(a,b)=>a+(b-a)*rnd();
const P=new Uint8Array(512);{const a=[...Array(256).keys()];for(let i=255;i>0;i--){const j=Math.floor(rnd()*(i+1));[a[i],a[j]]=[a[j],a[i]]}for(let i=0;i<512;i++)P[i]=a[i&255]}
const G=[[1,0],[-1,0],[0,1],[0,-1],[.707,.707],[-.707,.707],[.707,-.707],[-.707,-.707]];
function noise(x,y){const i=Math.floor(x),j=Math.floor(y),f=x-i,g=y-j,u=f*f*f*(f*(f*6-15)+10),v=g*g*g*(g*(g*6-15)+10);const d=(a,b)=>{const q=G[P[P[(i+a)&255]+((j+b)&255)]&7];return q[0]*(f-a)+q[1]*(g-b)};const a=d(0,0),b=d(1,0),c=d(0,1),e=d(1,1);return(a+(b-a)*u+((c+(e-c)*u)-(a+(b-a)*u))*v)*1.5}
const fbm=(x,y,o)=>{let s=0,a=.5;for(let k=0;k<o;k++){s+=a*noise(x+k*17.3,y-k*9.1);x*=2.03;y*=2.03;a*=.5}return s};
const sat=v=>Math.min(1,Math.max(0,v)),mix=(a,b,t)=>a+(b-a)*t,ss=(a,b,v)=>{const t=sat((v-a)/(b-a));return t*t*(3-2*t)};
const keyed=(k,s)=>{if(s<=k[0][0])return k[0][1];for(let i=1;i<k.length;i++)if(s<k[i][0])return mix(k[i-1][1],k[i][1],ss(k[i-1][0],k[i][0],s));return k[k.length-1][1]};
// Compass heading along the trail, and how far right of it the creek runs.
const TURN=[[0,0],[25,-13],[80,-14],[130,-20],[180,-38],[212,-55],[285,-50],[330,-42],[372,-30],[430,-26],[480,-20],[540,-5],[640,20],[740,25],[840,0],[940,-30],[1040,-35],[1140,-10],[1260,20],[1400,10],[1520,-25],[1640,-30],[1760,0],[1880,12],[1960,0]];
const CREEK=[[-40,13],[12,11],[27,1.5],[44,-1],[60,9],[100,12],[150,11],[167,1.2],[186,-1.2],[206,12],[240,16],[272,10.5],[290,.5],[304,.8],[312,8],[322,1],[333,.5],[346,9],[358,7],[371,.3],[440,0],[456,9],[520,15],[590,10],[612,0],[628,-2],[650,-12],[720,-15],[770,-9],[790,0],[850,.5],[868,9],[940,14],[985,10],[1004,0],[1020,-1],[1040,-10],[1120,-14],[1170,0],[1240,0],[1258,10],[1330,15],[1370,1],[1386,-1],[1405,-11],[1480,-14],[1530,0],[1590,0],[1610,11],[1700,14],[1745,0],[1765,-1],[1790,-12],[1960,-14]];
const T=[];{let x=330,z=925;for(let s=0;s<=LEN;s++){const h=(keyed(TURN,s)+(s>8?6.5*Math.sin(s/15.5)+4*Math.sin(s/8.7+1):0))*Math.PI/180;T.push({x,z,h});x+=Math.sin(h);z-=Math.cos(h)}}
const pre=[];for(let i=140;i>0;i--)pre.push({x:T[0].x+i*.08,z:T[0].z+i,h:0});
const C=[];for(let s=-140;s<=LEN;s++){const t=s<0?pre[s+140]:T[s],o=keyed(CREEK,s)+(Math.abs(keyed(CREEK,s))>5?1.6*Math.sin(s/11):0);C.push({x:t.x+Math.cos(t.h)*o,z:t.z+Math.sin(t.h)*o,s,w:mix(2.7,4.9,1-ss(1.5,6,Math.abs(o)))*(1+.16*Math.sin(s/9))})}
// The canyon follows a heavily smoothed trail and winds on past both ends.
const axis=[];{const all=[];for(let i=1200;i>0;i--)all.push({x:T[0].x+i*.35+160*Math.sin(i/330),z:T[0].z+i*.94});for(const t of T)all.push(t);const e=T[LEN];let x=e.x,z=e.z,h=0;for(let i=0;i<5200;i++){h=mix(h,(i<700?-14:i<1700?30:i<3000?-22:12)*Math.PI/180,.004);x+=Math.sin(h);z-=Math.cos(h);all.push({x,z})}
 for(let i=0;i<all.length;i+=14){let a=0,b=0,w=0;for(let k=-170;k<=170;k+=10){const q=all[Math.min(all.length-1,Math.max(0,i+k))],g=Math.exp(-k*k/9000);a+=q.x*g;b+=q.z*g;w+=g}axis.push([a/w,b/w])}}
// Side canyons cut the rims into separate mesas.
const SIDE=[];for(const [s,a,l] of [[560,-100,1700],[980,62,1600],[1900,-70,1700],[-500,-95,1200],[2700,70,1800],[3300,-75,1500],[4200,80,1500]]){const q=axis[Math.min(axis.length-2,Math.round((s+1200)/14))];let x=q[0],z=q[1],h=a*Math.PI/180;const p=[[x,z]];for(let k=0;k<l/60;k++){h+=.10*Math.sin(k*.7+s);x+=Math.sin(h)*60;z-=Math.cos(h)*60;p.push([x,z])}SIDE.push(p)}
const segd=(px,pz,a,b)=>{const dx=b[0]-a[0],dz=b[1]-a[1],t=sat(((px-a[0])*dx+(pz-a[1])*dz)/(dx*dx+dz*dz));return Math.hypot(px-a[0]-dx*t,pz-a[1]-dz*t)};
// Water level depends on northing alone, so the creek never steps.
const levelZ=[];{let k=0;for(let z=1100;z>=-6200;z--){while(k<LEN&&T[k].z>z)k++;levelZ.push(-.0105*(z>T[0].z?T[0].z-z:k>=LEN?LEN+(T[LEN].z-z)*.4:k))}for(let r=0;r<3;r++)for(let i=1;i<levelZ.length-1;i++)levelZ[i]=(levelZ[i-1]+levelZ[i]*2+levelZ[i+1])/4}
const level=z=>{const q=Math.min(levelZ.length-1.01,Math.max(0,1100-z)),i=Math.floor(q);return mix(levelZ[i],levelZ[i+1],q-i)};
function canyon(x,z,fine){let best=1e9,at=0;for(let i=0;i<axis.length;i++){const dx=x-axis[i][0],dz=z-axis[i][1],q=dx*dx+dz*dz;if(q<best){best=q;at=i}}
 let D=Math.min(at>0?segd(x,z,axis[at-1],axis[at]):1e9,at<axis.length-1?segd(x,z,axis[at],axis[at+1]):1e9);
 D-=80+26*noise(x/310,z/310);for(const p of SIDE){if(Math.abs(x-p[0][0])>2400||Math.abs(z-p[0][1])>2400)continue;let q=1e9;for(let i=1;i<p.length;i++)q=Math.min(q,segd(x,z,p[i-1],p[i]));D=Math.min(D,q-12+Math.max(0,34-D*.1))}
 D+=52*noise(x/230+3,z/230)+17*noise(x/74,z/74+8);const u=D;if(u<=0)return{u,h:0};
 let c=u+6*noise(x/27,z/27)+(fine?2.6*noise(x/9.5,z/9.5)+1.1*noise(x/4.2,z/4.2):0);
 const base=100+10*noise(x/400,z/400),tall=110+18*noise(x/520+9,z/520),foot=190;
 let t=sat(u/foot);let h=base*(.10*t+.90*Math.pow(t,1.42));
 // Gullies run down the talus, and hard beds stand out of it as ledges.
 const gul=Math.abs(noise(x/33+z/90,z/33-x/90))*.65+Math.abs(noise(x/13,z/13))*.35;h-=(1-Math.min(1,gul*3.2))*7.5*Math.sin(Math.PI*Math.pow(t,.8));
 const st=11.5,k=h/st+.5*noise(x/120,z/120),f=k-Math.floor(k);h+=st*(ss(.62,.80,f)-f)*.42*ss(3,14,h)*(1-ss(.80,.97,t))*(.55+.6*noise(x/60+4,z/60));
 h+=tall*(.10*ss(foot-7,foot-2,c)+.80*ss(foot,foot+9,c)+.10*ss(foot+13,foot+19,c));
 const top=sat((c-foot-20)/260);h+=top*(26+34*fbm(x/300,z/300,4))+ss(foot+16,foot+40,c)*2.5*fbm(x/22,z/22,3);
 return{u,h}}
// Rows of the canyon do not depend on each other, so worker threads share them.
const fc=2*FHALF/FN,shared=k=>new Float32Array(new SharedArrayBuffer(k*4));
if(!isMainThread){const {U,K,F,next}=workerData;for(let j;(j=Atomics.add(next,0,1))<N+FN;){if(j<N)for(let i=0;i<N;i++){const c=canyon(i+.5-HALF,j+.5-HALF,true);U[j*N+i]=c.u;K[j*N+i]=c.h}
 else for(let i=0;i<FN;i++){const x=(i+.5)*fc-FHALF,z=(j-N+.5)*fc-FHALF;F[(j-N)*FN+i]=level(z)+1.8+canyon(x,z,false).h}}process.exit(0)}
console.time('shape');
const H=new Float32Array(N*N),U=shared(N*N),K=new Float64Array(new SharedArrayBuffer(N*N*8)),F=shared(FN*FN),next=new Int32Array(new SharedArrayBuffer(4));
await Promise.all(Array.from({length:Math.max(1,Math.min(12,os.cpus().length-2))},()=>new Promise((yes,no)=>new Worker(new URL(import.meta.url),{workerData:{U,K,F,next}}).on('error',no).on('exit',yes))));
if(process.env.CHECK){let bad=0,n=0;for(let j=5;j<N;j+=41)for(let i=0;i<N;i++){const c=canyon(i+.5-HALF,j+.5-HALF,true);n++;if(Math.fround(c.u)!==U[j*N+i]||c.h!==K[j*N+i])bad++}
 for(let j=3;j<FN;j+=37)for(let i=0;i<FN;i++){const x=(i+.5)*fc-FHALF,z=(j+.5)*fc-FHALF;n++;if(Math.fround(level(z)+1.8+canyon(x,z,false).h)!==F[j*FN+i])bad++}console.log('checked',n,'points against one thread, different:',bad);if(bad)process.exit(1)}
const td=new Float32Array(N*N).fill(99),ts=new Float32Array(N*N),cd=new Float32Array(N*N).fill(99);
const splat=(list,R,f)=>{for(let k=0;k<list.length;k++){const p=list[k],i0=Math.floor(p.x+HALF),j0=Math.floor(p.z+HALF);for(let j=Math.max(0,j0-R);j<=Math.min(N-1,j0+R);j++)for(let i=Math.max(0,i0-R);i<=Math.min(N-1,i0+R);i++)f(j*N+i,i+.5-HALF,j+.5-HALF,p,k)}};
splat(T,46,(o,x,z,p,k)=>{const dx=x-p.x,dz=z-p.z,d=Math.hypot(dx,dz);if(d<Math.abs(td[o])){td[o]=(dx*Math.cos(p.h)+dz*Math.sin(p.h))<0?-d:d;ts[o]=k}});
splat(C,46,(o,x,z,p)=>{const d=Math.hypot(x-p.x,z-p.z)-p.w;if(d<cd[o])cd[o]=d});
const floorAt=(x,z,e)=>{const L=level(z),far=sat(e/30);let bank=1.0+.95*noise(x/31,z/31)+.38*noise(x/8.5,z/8.5)+.12*noise(x/2.9,z/2.9)+1.5*far+1.6*far*noise(x/70,z/70);bank=Math.max(.45,bank);
 const steep=ss(.05,.45,noise(x/26+40,z/26)),k=mix(ss(-1.6,6.5,e),ss(-.3,1.5,e),steep);return L+mix(-.40-.10*noise(x/5,z/5),bank,k)};
for(let j=0;j<N;j++)for(let i=0;i<N;i++){const o=j*N+i,x=i+.5-HALF,z=j+.5-HALF;H[o]=floorAt(x,z,cd[o]>98?46:cd[o])+K[o]}
// The trail's own grade: the land smoothed along it, with humps, fords at the creek.
const pick=(a,x,z)=>{const u=x+HALF-.5,v=z+HALF-.5,i=Math.floor(u),j=Math.floor(v),f=u-i,g=v-j,o=j*N+i;return mix(mix(a[o],a[o+1],f),mix(a[o+N],a[o+N+1],f),g)};
const raw=T.map(t=>pick(H,t.x,t.z)),off=T.map((t,s)=>Math.abs(keyed(CREEK,s)));
const grade=T.map((t,s)=>{let a=0,w=0;for(let k=-14;k<=14;k++){const q=raw[Math.min(LEN,Math.max(0,s+k))],g=Math.exp(-k*k/50);a+=q*g;w+=g}const dry=ss(2.5,8,off[s]),L=level(t.z);return mix(L-.30-.07*Math.sin(s/3.1),Math.max(L+.42,a/w-.12)+.40*Math.sin(s/4.9)*noise(s/21,3)*1.5+.16*noise(s/3.4,9),dry)});
// The trail leans to one side and the other, so the truck rolls as it goes.
const tilt=T.map((t,s)=>(.17*noise(s/10.5,21)+.07*noise(s/4.3,3))*ss(2.5,8,off[s])*ss(4,30,s));
for(let o=0;o<N*N;o++){const d=Math.abs(td[o]);if(d<9){const s=ts[o],w=1-ss(1.75,5.2+1.5*noise(s/9,d>0?1:5),d);H[o]=mix(H[o],grade[s]+td[o]*tilt[s]+(d<3?.03*noise((o%N)/1.7,Math.floor(o/N)/1.7):0),w)}}
console.timeEnd('shape');
// Sun past the ridges and share of open sky, on a 2 m grid.
console.time('light');
const AZ=+(process.env.AZ??104),AL=+(process.env.AL??43),az=AZ*Math.PI/180,al=AL*Math.PI/180,sx=Math.sin(az),sz=-Math.cos(az),M=1024,mask=new Uint8Array(M*M*4);
const far=(x,z)=>{const u=(x+FHALF)/fc-.5,v=(z+FHALF)/fc-.5,i=Math.min(FN-2,Math.max(0,Math.floor(u))),j=Math.min(FN-2,Math.max(0,Math.floor(v))),f=sat(u-i),g=sat(v-j),o=j*FN+i;return mix(mix(F[o],F[o+1],f),mix(F[o+FN],F[o+FN+1],f),g)};
const land=(x,z)=>Math.abs(x)<HALF-2&&Math.abs(z)<HALF-2?pick(H,x,z):far(x,z);
for(let j=0;j<M;j++)for(let i=0;i<M;i++){const x=i*2+1-HALF,z=j*2+1-HALF,h=land(x,z)+.4,o=j*M+i;let lit=1;for(let t=5;t<420;t*=1.13){const g=(land(x+sx*t,z+sz*t)-h)/t;lit=Math.min(lit,sat((Math.tan(al)-g)/.05+.5))}
 let open=0;for(let k=0;k<8;k++){const a=k*Math.PI/4;let m=0;for(let t=4;t<500;t*=1.9)m=Math.max(m,(land(x+Math.cos(a)*t,z+Math.sin(a)*t)-h)/t);open+=1/(1+m*m)}
 const q=(j*2)*N+i*2,e=cd[q],wet=e>90?0:1-ss(.2,4.5+2*noise(x/6,z/6),e),floor=U[q]<=0?1:1-ss(0,60,U[q]);
 const green=sat(floor*(.45+.8*noise(x/16,z/16)+.25*noise(x/5,z/5)));mask[o*4]=lit*255;mask[o*4+1]=open/8*255;mask[o*4+2]=wet*255;mask[o*4+3]=Math.max(1,green*255)}
fs.writeFileSync(out('mask.png'),encode(M,M,4,mask,6));console.timeEnd('light');
// Planting: x, y, z then size, turn, tint, stored as six floats per plant.
console.time('plant');const kinds={};const put=(k,x,z,size,tint,sink=0)=>{(kinds[k]??=[]).push(x,land(x,z)-sink,z,size,rnd()*6.2832,tint)};
const cell=(x,z)=>Math.floor(z+HALF)*N+Math.floor(x+HALF);const ok=(x,z)=>Math.abs(x)<HALF-6&&Math.abs(z)<HALF-6;
const busy=new Map();const room=(x,z,r)=>{const a=Math.floor(x/8),b=Math.floor(z/8);for(let i=a-1;i<=a+1;i++)for(let j=b-1;j<=b+1;j++)for(const q of busy.get(i*4096+j)??[])if(Math.hypot(q[0]-x,q[1]-z)<(q[2]+r))return false;return true};const take=(x,z,r)=>{const k=Math.floor(x/8)*4096+Math.floor(z/8);if(!busy.has(k))busy.set(k,[]);busy.get(k).push([x,z,r])};
const along=(reach,n,f)=>{for(let i=0;i<n;i++){const s=Math.floor(range(-120,LEN+118)),t=s<0?pre[Math.max(0,s+140)]:s>LEN?{x:T[LEN].x,z:T[LEN].z-(s-LEN),h:0}:T[s],d=(rnd()<.5?-1:1)*Math.pow(rnd(),1.35)*reach;const x=t.x+Math.cos(t.h)*d+range(-1,1),z=t.z+Math.sin(t.h)*d+range(-1,1);if(ok(x,z)){const o=cell(x,z);f(x,z,Math.abs(td[o]),cd[o],U[o],s,o)}}};
along(95,5200,(x,z,d,e,u)=>{const size=range(7.4,13.5)*(d<9?.82:1);if(d<4.6+size*.10||e<1.2||u>10||e>60)return;if(d<16&&rnd()<.4)return;if(noise(x/34+7,z/34)<-.08&&d>8)return;if(!room(x,z,size*.21))return;take(x,z,size*.21);put('cottonwood',x,z,size,rnd(),.12)});
along(125,36000,(x,z,d,e,u)=>{const size=range(2.5,6.3)*(d<8?.78:1);if(d<2.7+size*.44||e<.5||u>35)return;const g=noise(x/19,z/19+30);if(g<-.24&&rnd()<.8)return;if(!room(x,z,size*.27))return;take(x,z,size*.27);const rust=noise(x/23+60,z/23)+range(-.22,.22)>.09;put(rust?'rust':'tamarisk',x,z,size,rnd(),.08)});
along(70,30000,(x,z,d,e,u)=>{const size=range(.45,1.15);if(d<1.9+size*.5||e<1.4)return;if(noise(x/9+12,z/9)<-.12)return;if(!room(x,z,size*.25))return;put('sage',x,z,size,rnd(),.03)});
along(52,420000,(x,z,d,e,u)=>{if(d<1.75||e<.15)return;const g=noise(x/8.5+80,z/8.5)+.45*noise(x/2.9,z/2.9)-(d>24?.16:0);if(g<(d<3?.10:-.24))return;const moist=1-ss(1.0,5.0,e);if(rnd()<moist*.45)return;put('straw',x,z,range(.75,1.5)*(d<2.8?.55:1),rnd(),.03)});
along(40,130000,(x,z,d,e)=>{if(d<1.9||e<-.75||e>5)return;if(rnd()<ss(.8,5,e))return;if(noise(x/7+33,z/7)<-.22)return;put('reed',x,z,range(.75,1.35)*(d<3?.65:1),rnd(),.05)});
along(38,3400,(x,z,d,e)=>{if(d<2.6||e<3||!room(x,z,.4))return;take(x,z,.4);put(rnd()<.5?'pear':'yucca',x,z,range(.5,.95),rnd(),.02)});
along(34,60000,(x,z,d,e)=>{const near=1-ss(-.5,2.6,e);if(e<-2.2)return;if(d<2.2&&rnd()<.72)return;if(rnd()>.07+.93*near*(noise(x/6,z/6+90)>-.1?1:.1))return;put('stone',x,z,Math.pow(rnd(),2.4)*.42+.07,rnd(),.02)});
for(let i=0;i<9000;i++){const s=Math.floor(range(2,LEN-2)),t=T[s],d=(rnd()<.5?-1:1)*(.8+(rnd()<.5?-1:1)*range(.26,.62)),x=t.x+Math.cos(t.h)*d+range(-.5,.5),z=t.z+Math.sin(t.h)*d+range(-.5,.5);if(off[s]>4&&noise(s/6,71)>-.2)put('stone',x,z,Math.pow(rnd(),2)*.09+.03,rnd()*.5,.005)}
along(60,2600,(x,z,d,e)=>{const size=range(.35,1.25);if(d<2.6+size||!room(x,z,size*.6))return;take(x,z,size*.6);put('boulder',x,z,size,rnd(),size*.18)});
for(let s=6;s<LEN;s+=1){const c=C[s+140],t=T[s];if(noise(s/17,55)<.12||rnd()<.5)continue;const side=Math.abs(keyed(CREEK,s))<3?(noise(s/40,5)>0?1:-1):Math.sign(keyed(CREEK,s)),q=c.w+range(.1,.9),x=c.x+Math.cos(t.h)*q*side,z=c.z+Math.sin(t.h)*q*side,o=cell(x,z);if(Math.abs(td[o])<4.1)continue;(kinds.slab??=[]).push(x,level(z)+.04,z,range(.9,1.7),-t.h+range(-.25,.25)+(side>0?Math.PI:0),rnd())}
for(let i=0;i<150000;i++){const x=range(-HALF+8,HALF-8),z=range(-HALF+8,HALF-8),o=cell(x,z),u=U[o];if(u<20||u>232)continue;const near=Math.min(...[0]);const sl=Math.abs(H[o+2]-H[o-2])+Math.abs(H[o+2*N]-H[o-2*N]);if(sl>7)continue;const r=rnd();if(r<.30)put('sage',x,z,range(.6,1.5),rnd(),.04);else if(r<.52)put('boulder',x,z,Math.pow(rnd(),4)*5.5+.45,rnd(),.25)}
// What the plants do to the light on the ground, a metre to a texel, so far
// shadows never have to load: sun let through, open sky, straw, green.
{const R=new Float32Array(N*N).fill(1),O=new Float32Array(N*N).fill(1),S=new Float32Array(N*N),L=new Float32Array(N*N),tan=Math.tan(al),up=Math.sin(al),flat=Math.cos(al);
 const crown=(k,unit,mid,wide,tall,thick,sky)=>{const a=kinds[k];for(let i=0;i<a.length;i+=6){const s=a[i+3]/unit,x=a[i],z=a[i+2],h=mid*s,w=wide*s,t=tall*s;const cx=x-sx*h/tan,cz=z-sz*h/tan,rr=w+t/tan;
  const around=(px,pz,r,f)=>{for(let j=Math.max(0,Math.floor(pz-r+HALF));j<=Math.min(N-1,Math.floor(pz+r+HALF));j++)for(let q=Math.max(0,Math.floor(px-r+HALF));q<=Math.min(N-1,Math.floor(px+r+HALF));q++)f(j*N+q,q+.5-HALF,j+.5-HALF)};
  around(cx,cz,rr,(o,gx,gz)=>{const ox=(gx-x)/w,oy=-h/t,oz=(gz-z)/w,dx=sx*flat/w,dy=up/t,dz=sz*flat/w,A=dx*dx+dy*dy+dz*dz,B=ox*dx+oy*dy+oz*dz,C=ox*ox+oy*oy+oz*oz-1,D=B*B-A*C;if(D>0)R[o]*=Math.exp(-2*Math.sqrt(D)/A*thick)});
  around(x,z,w*1.6,(o,gx,gz)=>{const d=Math.hypot(gx-x,gz-z)/w;O[o]*=1-sky*Math.exp(-d*d*1.6)})}};
 crown('cottonwood',9,5.2,4.0,3.6,.42,.55);crown('tamarisk',3.4,1.3,1.7,1.7,1.1,.78);crown('rust',3.4,1.3,1.7,1.7,.9,.7);
 const lay=(k,T,g,r)=>{const a=kinds[k];for(let i=0;i<a.length;i+=6){const u=a[i]+HALF-.5,v=a[i+2]+HALF-.5,p=Math.floor(u),q=Math.floor(v);for(let j=q-1;j<=q+2;j++)for(let e=p-1;e<=p+2;e++){if(e<0||j<0||e>=N||j>=N)continue;const d=((e-u)**2+(j-v)**2);T[j*N+e]+=g*a[i+3]*Math.exp(-d*r)}}};
 lay('straw',S,.42,1.3);lay('reed',L,.6,1.3);lay('sage',L,.5,1.0);
 const c=new Uint8Array(N*N*4);for(let o=0;o<N*N;o++){c[o*4]=255*Math.sqrt(R[o]);c[o*4+1]=255*O[o];c[o*4+2]=255*sat(S[o]);c[o*4+3]=Math.max(1,255*sat(L[o]))}
 fs.writeFileSync(out('cover.png'),encode(N,N,4,c,6))}
const meshes=[];const pack=(name,a)=>{const n=Math.ceil(a.length/3)*3,b=new Float32Array(Math.ceil(n/9)*9);b.set(a);meshes.push({name,position:b})};
pack('heights',H);pack('far',F);pack('trail',T.flatMap(t=>[t.x,t.z,t.h]));pack('creek',C.flatMap(t=>[t.x,t.z,t.w]));pack('level',levelZ);
const count={};for(const [k,a] of Object.entries(kinds)){count[k]=a.length/6;pack(k,a)}
write(out('land.glb'),meshes);fs.writeFileSync(out('info.json'),JSON.stringify({sun:AZ,sunUp:AL,trail:T.length,creek:C.length,level:levelZ.length,...count}));console.timeEnd('plant');console.log(count);
// Plan view for a quick look.
const V=new Uint8Array(N/2*N/2*3);for(let j=0;j<N/2;j++)for(let i=0;i<N/2;i++){const o=j*2*N+i*2,q=j*(N/2)+i,g=sat(.55+(H[o]-H[Math.min(N*N-1,o+2)])*.12+(H[o]-H[Math.min(N*N-1,o+2*N)])*.12);let c=[200*g+H[o]*.2,120*g+H[o]*.2,80*g+H[o]*.2];if(cd[o]<0)c=[60,90,160];if(Math.abs(td[o])<2)c=[255,190,40];V.set(c.map(v=>Math.min(255,Math.max(0,v))),q*3)}
for(const [k,c] of [['tamarisk',[50,110,70]],['cottonwood',[90,190,40]],['rust',[190,90,30]]])for(let i=0;i<kinds[k].length;i+=6){const a=Math.floor((kinds[k][i]+HALF)/2),b=Math.floor((kinds[k][i+2]+HALF)/2);V.set(c,(b*N/2+a)*3)}
fs.mkdirSync(new URL('../.agents/', import.meta.url), {recursive:true});
fs.writeFileSync(new URL('../.agents/plan.png',import.meta.url),encode(N/2,N/2,3,V,3));
