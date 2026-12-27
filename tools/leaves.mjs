// Paints the foliage sheet: 4 x 4 cells of 512. Red, green: which way each leaf
// faces. Blue: brightness and depth. Alpha: shape. node tools/leaves.mjs
import fs from 'node:fs';import {encode} from './png.mjs';
const S=1024,C=512,W=2048,H=2048,out=new Uint8Array(W*H*4);
let seed=1;const rnd=()=>(seed=seed*16807%2147483647)/2147483647,R=(a,b)=>a+(b-a)*rnd();
let px;const clear=()=>{px=new Float32Array(S*S*4)};
// One leaf: a width profile along a bent midrib, folded so its halves face apart.
function leaf(x,y,a,len,wide,shape,tone,curl=0){const steps=Math.ceil(len),tx=R(-.55,.55),ty=R(-.45,.45);let cx=x,cy=y,q=a;for(let i=0;i<=steps;i++){const t=i/steps,w=wide*shape(t);const c=Math.cos(q),s=Math.sin(q);
 for(let k=-Math.ceil(w);k<=Math.ceil(w);k++)for(const h of [0,.5]){const u=(k+h)/Math.max(.5,w);if(Math.abs(u)>1)continue;const X=Math.round(cx-s*(k+h)),Y=Math.round(cy+c*(k+h));if(X<2||Y<2||X>=S-2||Y>=S-2)continue;const o=(Y*S+X)*4;const f=(u>0?1:-1)*.33,rib=Math.abs(u)<.10&&w>5?.12:0;
  px[o]=.5+.5*Math.max(-.95,Math.min(.95,tx-s*f));px[o+1]=.5+.5*Math.max(-.95,Math.min(.95,ty-c*f));px[o+2]=tone*(1-rib)*(.88+.12*t);px[o+3]=1}
 cx+=c;cy+=s;q+=curl/steps}}
const heart=t=>t<.28?Math.sqrt(t/.28)*(1-.02):Math.pow(1-(t-.28)/.72,.80),lance=t=>Math.pow(Math.sin(Math.PI*Math.min(1,t*.92+.06)),.8),stem=()=>1,taper=t=>1-t*.8;
const UP=-Math.PI/2;
// Leaves sit along forking twigs and thin out towards the tips; the back ones are dark.
function broad(n,lo,hi,deep,loose){clear();const tips=[];const go=(x,y,a,l,d)=>{leaf(x,y,a,l,d>1?6:d>0?3.5:2,taper,.30,R(-.35,.35));for(let k=0;k<(d>1?5:9);k++){const t=R(d>1?.45:.12,1.02);tips.push([x+Math.cos(a)*l*t,y+Math.sin(a)*l*t,a+(k%2?1:-1)*R(.4,1.3)])}if(d>0)for(let k=0;k<6;k++){const t=.16+.15*k;go(x+Math.cos(a)*l*t,y+Math.sin(a)*l*t,a+(k%2?1:-1)*R(.45,1.0),l*R(.34,.56)*(1.12-t*.35),d-1)}};
 go(S/2,S-6,UP+R(-.06,.06),S*.74,deep);const list=[];for(let i=0;i<n;i++){const t=tips[Math.floor(rnd()*tips.length)],r=loose*Math.sqrt(rnd()),q=rnd()*6.283;list.push([t[0]+Math.cos(q)*r,t[1]+Math.sin(q)*r,t[2]+R(-1.4,1.4),i/n])}for(const [x,y,a,z] of list){const l=R(lo,hi);if(y>S-70)continue;leaf(x,y,a,l,l*R(.36,.47),heart,.26+.74*z*R(.72,1),R(-.35,.35))}}
// Feathery scale-leaved sprays: main stem, side plumes, then hair-fine tips.
function plume(n,m,fine,spread=1,extra=0){clear();const spray=(x,y,a,l,d,z)=>{leaf(x,y,a,l,d===2?5:d===1?2.2:fine,taper,d===2?.30:.26+.74*z,R(-.45,.45));if(d===0)return;const c=d===2?n:m;for(let k=0;k<c;k++){const t=.10+.90*(k+rnd())/c;spray(x+Math.cos(a)*l*t,y+Math.sin(a)*l*t,a+(k%2?1:-1)*R(.28,.80),l*(d===2?R(.12,.46)*(1.15-t*.6)*spread:R(.20,.42)*(1.1-t*.4)),d-1,rnd())}};
 const stems=[[0,.84,.5],[-.42,.5,.3],[.36,.66,.4]];for(let k=0;k<extra;k++)stems.push([R(-.75,.75),R(.45,.85),rnd()]);for(const [q,l,z] of stems)spray(S/2+q*30,S-6,UP+q,S*l,2,z)}
// Solid little twigs with clear gaps between them. Single needles are far
// thinner than a pixel at driving distance and would average into a veil.
function sprig(n,fat,long,sub){clear();
 const twig=(x,y,a,l,w,z)=>{leaf(x,y,a,l,5,taper,.22);const m=Math.max(6,Math.round(l/6));const bend=R(-.25,.25);for(let k=0;k<m;k++){const t=(k+rnd()*.6)/m,b=a+bend*t,px=x+Math.cos(b)*l*t,py=y+Math.sin(b)*l*t,wide=w*(.55+.45*Math.sin(Math.PI*Math.min(1,t*1.15)))*(1-.35*t);for(const q of [-1,1])leaf(px,py,b+q*R(.45,.85),wide*R(.75,1.2),R(4,6),lance,sat1((.30+.62*t)*z+R(-.08,.08)),q*.35+R(-.25,.25))}};
 const stem=(x,y,a,l,w)=>{leaf(x,y,a,l,7,taper,.18);for(let k=0;k<n;k++){const t=.10+.88*(k+.6*rnd())/n,q=k%2?1:-1,tl=long*S*(1.12-.62*t)*R(.75,1.15),b=a+q*R(.42,.80);const px=x+Math.cos(a)*l*t,py=y+Math.sin(a)*l*t,z=R(.62,1.08);twig(px,py,b,tl,w,z);for(let j=0;j<sub;j++){const u=R(.3,.75);twig(px+Math.cos(b)*tl*u,py+Math.sin(b)*tl*u,b+(j%2?1:-1)*R(.45,.8),tl*R(.35,.5),w*.8,z*R(.85,1.1))}}twig(x+Math.cos(a)*l*.8,y+Math.sin(a)*l*.8,a,l*.2,w,1)};
 stem(S/2,S-6,UP+R(-.06,.06),S*.86,fat);}
const sat1=v=>Math.min(1,Math.max(.05,v));
// Leaves in loose bunches on forking twigs, with sky between the bunches.
function bunches(m,per,lo,hi,r){clear();const list=[];for(let k=0;k<m;k++){const t=(k+.5)/m,a=UP+(k%2?1:-1)*R(.15,.95)*(1.1-.5*t),l=S*(.26+.52*t)*R(.85,1.05);const x=S/2+Math.cos(a)*l,y=S-8+Math.sin(a)*l;list.push([Math.min(S-r*.8,Math.max(r*.8,x)),Math.min(S-r*.8,Math.max(r*.8,y)),R(.72,1.05)])}
 for(const [x,y] of list){const a=Math.atan2(y-S+8,x-S/2);leaf(S/2,S-8,a,Math.hypot(x-S/2,y-S+8),7,taper,.2)}
 for(let k=0;k<per;k++)for(const [x,y,z] of list){const q=Math.sqrt(rnd())*(1-k/per*.25),b=rnd()*6.283,l=R(lo,hi);leaf(x+Math.cos(b)*r*q,y+Math.sin(b)*r*q,b+R(-1.2,1.2),l,l*R(.40,.50),heart,sat1((.34+.62*(k/per))*z+R(-.1,.1)),R(-.55,.55))}}
function sage(){clear();for(let b=0;b<11;b++){const a=UP+(b-5)*.16+R(-.08,.08),l=S*R(.50,.84);leaf(S/2+(b-5)*8,S-6,a,l,4,taper,.32);for(let k=0;k<44;k++){const t=.16+.84*k/44;leaf(S/2+(b-5)*8+Math.cos(a)*l*t,S-6+Math.sin(a)*l*t,a+(k%2?1:-1)*R(.3,1.1),R(34,62),R(6,10),lance,.5+.5*rnd())}}}
function twigs(){clear();const go=(x,y,a,l,w,d)=>{leaf(x,y,a,l,w,taper,.6+.4*rnd(),R(-.3,.3));if(d>0)for(let k=0;k<7;k++){const t=.2+.11*k;go(x+Math.cos(a)*l*t,y+Math.sin(a)*l*t,a+(k%2?1:-1)*R(.35,.9),l*R(.35,.55),w*.55,d-1)}};go(S/2,S-6,UP,S*.8,7,3)}
function willow(){clear();for(let b=0;b<6;b++){const a=UP+(b-2.5)*.22,l=S*R(.6,.86);leaf(S/2,S-6,a,l,4,taper,.35);for(let k=0;k<42;k++){const t=.12+.88*k/42;leaf(S/2+Math.cos(a)*l*t,S-6+Math.sin(a)*l*t,a+(k%2?1:-1)*R(.25,.8),R(80,130),R(7,11),lance,.45+.55*rnd(),R(-.4,.4))}}}
function bank(col,row){for(let y=0;y<C;y++)for(let x=0;x<C;x++){let a=0,s=[0,0,0];for(let j=0;j<2;j++)for(let i=0;i<2;i++){const o=((y*2+j)*S+x*2+i)*4;if(px[o+3]>0){a++;for(let k=0;k<3;k++)s[k]+=px[o+k]}}const o=((row*C+y)*W+col*C+x)*4;for(let k=0;k<3;k++)out[o+k]=a?s[k]/a*255:0;out[o+3]=a/4*255}
 // Bleed colour outward so smaller mips never pick up black.
 for(let r=0;r<10;r++){const add=[];for(let y=1;y<C-1;y++)for(let x=1;x<C-1;x++){const o=((row*C+y)*W+col*C+x)*4;if(out[o+2])continue;let n=0,s=[0,0,0];for(const d of [-4,4,-W*4,W*4])if(out[o+d+2]){n++;for(let k=0;k<3;k++)s[k]+=out[o+d+k]}if(n)add.push([o,s[0]/n,s[1]/n,s[2]/n])}for(const [o,a,b,c] of add){out[o]=a;out[o+1]=b;out[o+2]=Math.max(1,c)}}
 for(let y=0;y<C;y++)for(let x=0;x<C;x++){const o=((row*C+y)*W+col*C+x)*4;if(!out[o+2]){out[o]=out[o+1]=128;out[o+2]=150}}}
const jobs=[()=>bunches(7,24,54,78,122),()=>bunches(8,22,50,72,112),()=>sprig(21,25,.30,1),()=>sprig(18,27,.32,2),sage,twigs,willow,()=>bunches(9,24,46,64,104),()=>bunches(14,26,36,50,80),()=>bunches(13,28,38,52,86),()=>sprig(20,31,.34,2),()=>sprig(18,34,.36,2),()=>sprig(20,27,.32,1)];jobs.forEach((j,i)=>{seed=101+i*977;j();bank(i%4,i>>2);let a=0;for(let k=3;k<px.length;k+=4)a+=px[k];console.log('cell',i,'cover',(a/S/S).toFixed(2))});
fs.writeFileSync(new URL('../assets/scans/leaves.png',import.meta.url),encode(W,H,4,out,6));
