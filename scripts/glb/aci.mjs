import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
const d = await io.read(process.argv[2]); const [ya, yb] = [Number(process.argv[3]), Number(process.argv[4])]
let pts=[]
for (const n of d.getRoot().listNodes()) { const m=n.getMesh(); if(!m) continue; const W=n.getWorldMatrix()
 for (const p of m.listPrimitives()){ const a=p.getAttribute('POSITION'),v=[0,0,0]
  for(let i=0;i<a.getCount();i++){a.getElement(i,v);const x=W[0]*v[0]+W[4]*v[1]+W[8]*v[2]+W[12],y=W[1]*v[0]+W[5]*v[1]+W[9]*v[2]+W[13],z=W[2]*v[0]+W[6]*v[1]+W[10]*v[2]+W[14]; if(y>=ya&&y<=yb) pts.push([x,z])}}}
const out=[]
for(let deg=0;deg<90;deg+=3){const t=deg*Math.PI/180,c=Math.cos(t),s=Math.sin(t);let a=1e9,b=-1e9,e=1e9,f=-1e9
 for(const [x,z] of pts){const u=c*x+s*z,w=-s*x+c*z;a=Math.min(a,u);b=Math.max(b,u);e=Math.min(e,w);f=Math.max(f,w)}
 out.push([deg,+(b-a).toFixed(2),+(f-e).toFixed(2),+((b-a)*(f-e)).toFixed(2)])}
console.log('n',pts.length); out.sort((p,q)=>p[3]-q[3]); console.log(out.slice(0,6)); console.log('0°:', out.find(o=>o[0]===0))
