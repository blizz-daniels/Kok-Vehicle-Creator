import {test} from 'node:test'
import assert from 'node:assert/strict'
import {builds,fromBuild,createRecipe} from '../src/recipe'
import {assemble,dispose,patchAssembly} from '../src/vehicle'
import {recipeDocument,decodeRecipe,validate} from '../src/export'
test('workshop presets persist through KoK export',()=>{
 builds.forEach((_,i)=>{
  const r=fromBuild(i),a=assemble(r)
  assert.deepEqual(validate(r,a).errors,[])
  assert.deepEqual(validate(r,a).warnings,[])
  assert.deepEqual(decodeRecipe(recipeDocument(r)),r)
  dispose(a.root)
 })
})
test('axle overrides, door damage and reset',()=>{
 const r=createRecipe('sedan')
 Object.assign(r.appearance,{rearTread:100,frontTyre:'Mud terrain',frontRim:'Wire',sidewall:'Ivory band',rust:90,scratches:80})
 const a=assemble(r)
 for(const w of a.l.wheels){
  const node=a.wheels.getObjectByName(w.nodeName)!
  assert.ok(node.getObjectByName('sidewall_band'))
  assert.equal(!!node.getObjectByName('tread_block'),w.steerable)
  assert.equal(node.userData.design,w.steerable?'Wire':'Factory alloy')
 }
 assert.ok(a.doors.getObjectByName('rust_chip'))
 assert.ok(a.doors.getObjectByName('paint_scratch'))
 assert.equal(patchAssembly(a,r,createRecipe('sedan')),false)
 const doc=recipeDocument(r)
 assert.equal(doc.wheels.at(-1)?.wearPercent,100)
 doc.appearance.frontTread=150
 assert.throws(()=>decodeRecipe(doc))
 dispose(a.root)
})
