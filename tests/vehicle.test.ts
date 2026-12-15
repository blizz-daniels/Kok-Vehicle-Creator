import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRecipe, compatible, dimensionRange, platforms, randomize, setDimension } from '../src/recipe'
import { assemble, dispose, layout, patchAssembly, stats } from '../src/vehicle'
import { clips, decodeRecipe, recipeDocument, validate } from '../src/export'

test('all twelve platforms have real geometry, seat mounts and the correct wheel count',()=>{
 assert.equal(platforms.length,12)
 for(const platform of platforms){
  const recipe=createRecipe(platform.id), vehicle=assemble(recipe), report=validate(recipe,vehicle)
  assert.deepEqual(report.errors,[],platform.id)
  assert.equal(vehicle.l.wheels.length,platform.axles[0]+platform.axles[1])
  assert.equal(vehicle.l.seats.filter(s=>s.role==='driver').length,1)
  assert.ok(stats(vehicle.root).triangles>1500,platform.id)
  assert.ok(vehicle.l.seats.every(s=>vehicle.root.getObjectByName(s.nodeName)))
  dispose(vehicle.root)
 }
})
test('recipe serialization preserves settings and rejects bad versions and mechanics',()=>{
 const r=createRecipe();r.name='Ketu test';r.appearance.primaryColor='#111222';r.mechanical.enginePowerKw=90
 const doc=JSON.parse(JSON.stringify(recipeDocument(r)))
 assert.deepEqual(decodeRecipe(doc),r)
 assert.throws(()=>decodeRecipe({...doc,version:'2.0.0'}),/Unsupported/)
 assert.throws(()=>decodeRecipe({...doc,mechanical:{...doc.mechanical,massKg:-4}}),/massKg/)
})
test('platform compatibility rejects unsuitable parts and respects deterministic seed and locks',()=>{
 const r=createRecipe('motorcycle')
 assert.equal(compatible(r,'seat','Luxury'),false)
 assert.equal(compatible(r,'seat','Saddle'),true)
 assert.equal(compatible(r,'glass','Frosted'),false)
 const locks=new Set(['platform','exterior'])
 const a=randomize(r,'seed','commercial',locks),b=randomize(r,'seed','commercial',locks)
 assert.deepEqual(a,b)
 assert.equal(a.platform,r.platform)
 assert.equal(a.appearance.primaryColor,r.appearance.primaryColor)
 assert.ok(compatible(a,'seat',a.components.seat))
})
test('dimension and handedness changes move dependent mounts with bounded fitment',()=>{
 const r=createRecipe(),original=layout(r)
 const [,max]=dimensionRange(original.p,'wheelbase')
 setDimension(r,'wheelbase',999)
 r.rightHand=true
 const revised=layout(r)
 assert.equal(r.dimensions.wheelbase,max)
 assert.equal(revised.wheels[0].position[2],max/2)
 assert.ok(revised.seats[0].position[0]>0)
 assert.equal(revised.seats[0].associatedEntrance,'door-front-right')
 assert.notDeepEqual(revised.attachments.find(a=>a.id==='attach-'+revised.wheels[0].id)?.position,original.wheels[0].position)
 assert.equal(r.dimensions.length,r.dimensions.wheelbase+r.dimensions.frontOverhang+r.dimensions.rearOverhang)
})
test('door pivots and clips preserve both hinged and sliding movement',()=>{
 const r=createRecipe('minibus'),a=assemble(r),doc=recipeDocument(r)
 const sliding=doc.doors.find(d=>d.movementType==='sliding')
 assert.ok(sliding)
 assert.equal(sliding.position[2]+sliding.openDistance,sliding.openTransform.position[2])
 assert.deepEqual(a.root.getObjectByName(sliding.nodeName)?.position.toArray(),sliding.position)
 assert.ok(clips(a).some(c=>c.tracks[0].name===sliding.nodeName+'.position'))
 assert.ok(clips(a).some(c=>c.tracks[0].name==='door_front_left.quaternion'))
 assert.ok(a.root.getObjectByName('window_door_front_left')?.parent===a.root.getObjectByName('door_front_left'))
 dispose(a.root)
})
test('paint changes update the live material without replacing geometry or the door pivot',()=>{
 const r=createRecipe(),a=assemble(r),door=a.root.getObjectByName('door_front_left'),mesh=a.root.getObjectByName('body_side_left')
 const next=structuredClone(r);next.appearance.primaryColor='#5b8f93'
 const initial=a.m.paint.color.getHexString()
 assert.equal(patchAssembly(a,r,next),true)
 assert.notEqual(a.m.paint.color.getHexString(),initial)
 assert.equal(a.root.getObjectByName('body_side_left'),mesh)
 assert.equal(a.root.getObjectByName('door_front_left'),door)
 dispose(a.root)
})
