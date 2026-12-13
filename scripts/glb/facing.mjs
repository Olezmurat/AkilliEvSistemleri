import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
const d = await io.read(process.argv[2])
// dört yarı-uzayda en yüksek noktaların ortalaması (sırt hangi tarafta?)
const acc = { '+z': [], '-z': [], '+x': [], '-x': [] }
for (const n of d.getRoot().listNodes()) {
  const m = n.getMesh(); if (!m) continue
  const W = n.getWorldMatrix()
  for (const p of m.listPrimitives()) {
    const a = p.getAttribute('POSITION'); const v = [0,0,0]
    for (let i = 0; i < a.getCount(); i++) {
      a.getElement(i, v)
      const x = W[0]*v[0]+W[4]*v[1]+W[8]*v[2]+W[12], y = W[1]*v[0]+W[5]*v[1]+W[9]*v[2]+W[13], z = W[2]*v[0]+W[6]*v[1]+W[10]*v[2]+W[14]
      acc[z>0?'+z':'-z'].push(y); acc[x>0?'+x':'-x'].push(y)
    }
  }
}
for (const [k, ys] of Object.entries(acc)) { ys.sort((a,b)=>a-b); console.log(k, 'n', ys.length, 'p90 y', ys[Math.floor(ys.length*0.9)].toFixed(3), 'ort', (ys.reduce((s,y)=>s+y,0)/ys.length).toFixed(3)) }
