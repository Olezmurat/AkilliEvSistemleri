import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
const d = await io.read(process.argv[2]); const yMin = Number(process.argv[3])
const N = 24, g = Array.from({length:N},()=>Array(N).fill(0))
let pts=[]
for (const n of d.getRoot().listNodes()) { const m=n.getMesh(); if(!m) continue; const W=n.getWorldMatrix()
 for (const p of m.listPrimitives()){ const a=p.getAttribute('POSITION'),v=[0,0,0]
  for(let i=0;i<a.getCount();i++){a.getElement(i,v);const x=W[0]*v[0]+W[4]*v[1]+W[8]*v[2]+W[12],y=W[1]*v[0]+W[5]*v[1]+W[9]*v[2]+W[13],z=W[2]*v[0]+W[6]*v[1]+W[10]*v[2]+W[14];pts.push([x,y,z])}}}
const xs=pts.map(p=>p[0]),zs=pts.map(p=>p[2]),x0=Math.min(...xs),x1=Math.max(...xs),z0=Math.min(...zs),z1=Math.max(...zs)
for(const [x,y,z] of pts){ if(y<yMin) continue; const i=Math.min(N-1,Math.floor((z-z0)/(z1-z0)*N)), j=Math.min(N-1,Math.floor((x-x0)/(x1-x0)*N)); g[i][j]++ }
console.log('satır = z (-z üstte), sütun = x');
for(const r of g) console.log(r.map(c=>c>40?'#':c>0?'.':' ').join(''))
