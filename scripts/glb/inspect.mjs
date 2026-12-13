import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { getBounds } from '@gltf-transform/functions'
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
for (const f of process.argv.slice(2)) {
  const d = await io.read(f); const r = d.getRoot(); const s = r.listScenes()[0]
  const b = getBounds(s)
  let tris = 0; for (const m of r.listMeshes()) for (const p of m.listPrimitives()) tris += (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount())/3
  console.log(f, 'size', b.min.map((v,i)=>+(b.max[i]-v).toFixed(3)), 'min', b.min.map(v=>+v.toFixed(3)), 'tris', tris,
    'tex', r.listTextures().map(t=>t.getMimeType()+' '+(t.getSize()||[]).join('x')), 'mats', r.listMaterials().length, 'ext', r.listExtensionsUsed().map(e=>e.extensionName))
}
