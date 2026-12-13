// Kullanım: node normalize.mjs girdi.glb cikti.glb <yawDerece> <eksen:x|y|z> <hedefMetre>
// Modeli Y ekseninde döndürür, seçilen eksendeki boyu hedefe ölçekler, tabanı y=0'a ve
// taban merkezini orijine taşır. Işık/kamera düğümlerini siler.
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { getBounds, prune, dedup } from '@gltf-transform/functions'

const [, , input, output, yawStr, axis, targetStr] = process.argv
const yaw = (Number(yawStr) * Math.PI) / 180
const target = Number(targetStr)

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
const doc = await io.read(input)
const root = doc.getRoot()
const scene = root.getDefaultScene() ?? root.listScenes()[0]

for (const n of root.listNodes()) {
  if (n.getCamera()) n.setCamera(null)
  const light = n.getExtension('KHR_lights_punctual')
  if (light) n.setExtension('KHR_lights_punctual', null)
}

const { min, max } = getBounds(scene)
const c = Math.cos(yaw), s = Math.sin(yaw)
// Y etrafında döndür: x' = c*x + s*z, z' = -s*x + c*z
const corners = []
for (const x of [min[0], max[0]]) for (const z of [min[2], max[2]]) corners.push([c * x + s * z, -s * x + c * z])
const rx = corners.map((p) => p[0]), rz = corners.map((p) => p[1])
const rmin = [Math.min(...rx), min[1], Math.min(...rz)]
const rmax = [Math.max(...rx), max[1], Math.max(...rz)]
const size = [rmax[0] - rmin[0], rmax[1] - rmin[1], rmax[2] - rmin[2]]
// hedef "2.4,0.85,0.95" ise eksen başına ölçek (dönmüş çerçevede), tek sayıysa eşit ölçek
const per = targetStr.includes(',') ? targetStr.split(',').map(Number) : null
const k = per ? null : target / size[{ x: 0, y: 1, z: 2 }[axis]]
const kr = per ? per.map((t, i) => t / size[i]) : [k, k, k]
// ölçek dönmeden önce uygulanır: 90/270 derecede x ile z yer değiştirir
const swap = Math.abs(Math.sin(yaw)) > 0.5
const ks = swap ? [kr[2], kr[1], kr[0]] : kr

const wrapper = doc.createNode('kok')
for (const child of scene.listChildren()) {
  scene.removeChild(child)
  wrapper.addChild(child)
}
scene.addChild(wrapper)
wrapper.setScale(ks)
wrapper.setRotation([0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2)])
wrapper.setTranslation([
  -kr[0] * (rmin[0] + rmax[0]) / 2,
  -kr[1] * rmin[1],
  -kr[2] * (rmin[2] + rmax[2]) / 2,
])

await doc.transform(prune(), dedup())
await io.write(output, doc)
const b = getBounds(scene)
console.log(JSON.stringify({ input, onceki: size.map((v) => +v.toFixed(3)), olcek: kr.map((v) => +v.toFixed(4)),
  sonra: b.min.map((v, i) => +(b.max[i] - v).toFixed(3)), min: b.min.map((v) => +v.toFixed(3)) }))
