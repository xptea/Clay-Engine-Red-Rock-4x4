// Minimal PNG reader and writer (8 bit, RGB or RGBA).
import zlib from 'node:zlib';
const T=new Int32Array(256).map((_,n)=>{let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;return c});
const crc=b=>{let c=-1;for(const x of b)c=T[(c^x)&255]^(c>>>8);return(c^-1)>>>0};
const chunk=(t,d)=>{const o=Buffer.alloc(12+d.length);o.writeUInt32BE(d.length,0);o.write(t,4,'latin1');d.copy(o,8);o.writeUInt32BE(crc(o.subarray(4,8+d.length)),8+d.length);return o};
const paeth=(a,b,c)=>{const p=a+b-c,x=Math.abs(p-a),y=Math.abs(p-b),z=Math.abs(p-c);return x<=y&&x<=z?a:y<=z?b:c};
export function encode(w,h,ch,px,level=9){const st=w*ch,raw=Buffer.alloc((st+1)*h);const cand=[Buffer.alloc(st),Buffer.alloc(st),Buffer.alloc(st)];
 for(let y=0;y<h;y++){let best=0,bs=1/0;for(let f=0;f<3;f++){let s=0;const o=cand[f];for(let x=0;x<st;x++){const i=y*st+x,a=x>=ch?px[i-ch]:0,b=y?px[i-st]:0,c=x>=ch&&y?px[i-st-ch]:0;const v=(px[i]-(f===0?a:f===1?b:paeth(a,b,c)))&255;o[x]=v;s+=v<128?v:256-v}if(s<bs){bs=s;best=f}}raw[y*(st+1)]=[1,2,4][best];cand[best].copy(raw,y*(st+1)+1)}
 const hd=Buffer.alloc(13);hd.writeUInt32BE(w,0);hd.writeUInt32BE(h,4);hd[8]=8;hd[9]=ch===3?2:ch===4?6:0;return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',hd),chunk('IDAT',zlib.deflateSync(raw,{level})),chunk('IEND',Buffer.alloc(0))])}
export function decode(b){let p=8,w,h,ct,id=[];while(p<b.length){const n=b.readUInt32BE(p),t=b.toString('latin1',p+4,p+8),d=b.subarray(p+8,p+8+n);if(t==='IHDR'){w=d.readUInt32BE(0);h=d.readUInt32BE(4);ct=d[9]}if(t==='IDAT')id.push(d);p+=12+n}
 const ch=ct===2?3:ct===6?4:1,r=zlib.inflateSync(Buffer.concat(id)),st=w*ch,o=new Uint8Array(st*h);for(let y=0;y<h;y++){const f=r[y*(st+1)];for(let x=0;x<st;x++){const i=y*st+x,a=x>=ch?o[i-ch]:0,B=y?o[i-st]:0,c=x>=ch&&y?o[i-st-ch]:0;o[i]=r[y*(st+1)+1+x]+(f===1?a:f===2?B:f===3?(a+B)>>1:f===4?paeth(a,B,c):0)}}return{w,h,ch,data:o}}
