// Writes named meshes with plain attributes to a GLB.
import fs from 'node:fs';
export function write(file,meshes,extras){
  const bin=[];let size=0;const g={asset:{version:'2.0',generator:'Red Rock 4x4 tools',extras},scene:0,scenes:[{nodes:[]}],nodes:[],meshes:[],accessors:[],bufferViews:[],buffers:[]};
  const put=(arr,type,comp,target,bounds)=>{const b=Buffer.from(arr.buffer,arr.byteOffset,arr.byteLength);while(size%4){bin.push(Buffer.alloc(1));size++}g.bufferViews.push({buffer:0,byteOffset:size,byteLength:b.length,target});bin.push(b);size+=b.length;
    const w={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[type],a={bufferView:g.bufferViews.length-1,componentType:comp,count:arr.length/w,type};if(bounds){a.min=[1e9,1e9,1e9];a.max=[-1e9,-1e9,-1e9];for(let i=0;i<arr.length;i++){a.min[i%3]=Math.min(a.min[i%3],arr[i]);a.max[i%3]=Math.max(a.max[i%3],arr[i])}}g.accessors.push(a);return g.accessors.length-1};
  // Importers want whole triangles, so plain lists end in up to two empty points.
  const pad=a=>{const n=Math.ceil(a.length/9)*9;if(n===a.length)return a;const b=new Float32Array(n);b.set(a);return b};
  for(const m of meshes){if(!m.index){m.position=pad(m.position);if(m.normal)m.normal=pad(m.normal)}const at={POSITION:put(m.position,'VEC3',5126,34962,true)};if(m.normal)at.NORMAL=put(m.normal,'VEC3',5126,34962);if(m.uv)at.TEXCOORD_0=put(m.uv,'VEC2',5126,34962);
    const p={attributes:at,mode:4};if(m.index)p.indices=put(m.index,'SCALAR',5125,34963);g.meshes.push({name:m.name,primitives:[p]});g.nodes.push({name:m.name,mesh:g.meshes.length-1});g.scenes[0].nodes.push(g.nodes.length-1)}
  while(size%4){bin.push(Buffer.alloc(1));size++}g.buffers.push({byteLength:size});
  let js=Buffer.from(JSON.stringify(g));while(js.length%4)js=Buffer.concat([js,Buffer.from(' ')]);
  const h=Buffer.alloc(12);h.write('glTF',0);h.writeUInt32LE(2,4);h.writeUInt32LE(12+8+js.length+8+size,8);const c=(n,t)=>{const b=Buffer.alloc(8);b.writeUInt32LE(n,0);b.write(t,4,'latin1');return b};
  fs.writeFileSync(file,Buffer.concat([h,c(js.length,'JSON'),js,c(size,'BIN\0'),...bin]))}
