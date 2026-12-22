import * as T from 'three'
import Ajv from 'ajv'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { assemble, addImported, layout, loadGlb, dispose, stats, type Assembly } from './vehicle'
import { finishKeys, inherit, stripes, variantOptions, compatible, getPlatform, platforms, mechanicalLimits, type Recipe, type Collider } from './recipe'
import { getAsset } from './storage'

const vector={type:'array',items:{type:'number'},minItems:3,maxItems:3}
const point={type:'object',required:['id','nodeName','position'],properties:{id:{type:'string',minLength:1},nodeName:{type:'string',minLength:1},position:vector,rotation:vector}}
const items=(schema:object)=>({type:'array',items:schema})
export const vehicleSchema={
 $schema:'http://json-schema.org/draft-07/schema#',title:'KoK Vehicle 1.0.0',type:'object',
 required:['format','version','vehicleId','name','platform','model','dimensions','appearance','components','mechanical','wheels','doors','seats','lights','attachments','interactionPoints','collisionProxies','cameraAnchors','metadata'],
 properties:{format:{const:'kok-vehicle'},version:{const:'1.0.0'},vehicleId:{type:'string',pattern:'^[A-Za-z0-9_-]+$'},name:{type:'string',minLength:1},platform:{enum:platforms.map(p=>p.id)},
 model:{type:'object',required:['uri','units','upAxis','forwardAxis'],properties:{uri:{type:'string',pattern:'\\.glb$'},units:{const:'meters'},upAxis:{const:'Y'},forwardAxis:{const:'+Z'}}},
 dimensions:{type:'object',required:['length','width','height','wheelbase','groundClearance'],properties:Object.fromEntries(['length','width','height','wheelbase','groundClearance'].map(k=>[k,{type:'number',exclusiveMinimum:0}])),additionalProperties:{type:'number'}},
 appearance:{type:'object',required:['primaryColor','secondaryColor','condition'],properties:{primaryColor:{type:'string',pattern:'^#[0-9a-fA-F]{6}$'},secondaryColor:{type:'string',pattern:'^#[0-9a-fA-F]{6}$'},condition:{type:'integer',minimum:0,maximum:6}}},
 components:{type:'object',additionalProperties:{type:'string'}},
 mechanical:{type:'object',required:['drivetrain','transmission','engineType',...Object.keys(mechanicalLimits)],properties:{drivetrain:{enum:['FWD','RWD','AWD','4WD']},transmission:{enum:['manual','automatic','CVT','single-speed']},engineType:{type:'string',minLength:1},...Object.fromEntries(Object.entries(mechanicalLimits).map(([k,[,min,max]])=>[k,{type:'number',minimum:min,maximum:max}]))}},
 wheels:items({allOf:[point,{required:['radius','width','steerable','driven','rotationAxis'],properties:{radius:{type:'number',exclusiveMinimum:0},width:{type:'number',exclusiveMinimum:0},steerable:{type:'boolean'},driven:{type:'boolean'},rotationAxis:vector}}]}),
 doors:items({allOf:[point,{required:['movementType','pivot','rotationAxis','closedTransform','openTransform','interactionPointId'],properties:{movementType:{enum:['hinged','sliding']},pivot:vector,rotationAxis:vector}}]}),
 seats:items({allOf:[point,{required:['role','seatType','occupantPosition','occupantRotationDegrees','entryPointId'],properties:{role:{enum:['driver','passenger']},occupantPosition:vector,occupantRotationDegrees:vector}}]}),
 lights:items(point),attachments:items(point),interactionPoints:items(point),cameraAnchors:items(point),
 collisionProxies:items({type:'object',required:['id','shape','center','size','target'],properties:{shape:{enum:['box','capsule','cylinder','convex-hull']},center:vector,size:{...vector,items:{type:'number',exclusiveMinimum:0}}}}),
 metadata:{type:'object',required:['vehicleClass','district']}
 }
}
const schemaCheck=new Ajv({strict:false,allErrors:true}).compile(vehicleSchema)
export function defaultColliders(r:Recipe):Collider[]{
 const a=layout(r)
 return [{id:'chassis',shape:'box',target:'exterior_body',center:[0,(a.belt+a.low)/2,a.center],size:[a.w*.90,a.belt-a.low,a.length*.90]},
 ...a.wheels.map(w=>({id:w.id,shape:'cylinder',target:w.nodeName,center:w.position,size:[w.width,w.radius*2,w.radius*2] as [number,number,number]}))]
}
export function recipeDocument(r:Recipe){
 const a=layout(r)
 return {...r,model:{uri:r.vehicleId+'.glb',units:'meters',upAxis:'Y',forwardAxis:'+Z'},
  mechanical:{...r.mechanical,passengerCapacity:a.seats.length-1,centerOfMass:a.interactionPoints.find(p=>p.id==='center-of-mass')?.position},
  wheels:a.wheels,doors:a.doors.map(d=>({...d,pivot:d.position,
   closedTransform:{position:d.position,rotationDegrees:[0,0,0]},
   openTransform:{position:d.movementType==='sliding'?d.position.map((x,i)=>x+d.rotationAxis[i]*d.openDistance):d.position,rotationDegrees:d.rotationAxis.map(x=>x*d.openAngleDegrees)},
   interactionPointId:d.id+'-interaction'})),
  seats:a.seats,lights:a.lights,attachments:a.attachments,interactionPoints:a.interactionPoints,collisionProxies:r.collisionProxies.length?r.collisionProxies:defaultColliders(r),cameraAnchors:a.cameras,
  metadata:{vehicleClass:r.mechanical.vehicleClass,district:'kalagun',quality:r.quality,
   registrationConvention:'fictional',automaticCollision:r.collisionProxies.length===0,assetReferences:r.imports.map(a=>a.id)}
 }
}
export function validate(r:Recipe,a?:Assembly){
 const errors:string[]=[],warnings:string[]=[]
 for(const key of [...finishKeys,'frontTread','rearTread','wheelDirt']){
  const value=r.appearance[key]
  if(value!==undefined&&(!Number.isFinite(value)||Number(value)<0||Number(value)>100))errors.push(key+' must be between 0 and 100.')
 }
 for(const axle of ['front','rear'])for(const part of ['Tyre','Rim']){
  const choice=r.appearance[axle+part]
  if(choice!==undefined&&![inherit,...variantOptions[part==='Tyre'?'tyre':'wheel']].includes(String(choice)))errors.push('Unknown '+axle+' '+part)
 }
 if(r.appearance.sidewall!==undefined&&!stripes.includes(String(r.appearance.sidewall)))errors.push('Unknown sidewall.')
 const doc=recipeDocument(r),l=layout(r)
 if(!schemaCheck(doc))errors.push(...(schemaCheck.errors??[]).map(x=>(x.instancePath||'Recipe')+' '+x.message))
 if(doc.wheels.length!==l.p.axles[0]+l.p.axles[1])errors.push('Wheel count differs from the platform.')
 if(doc.seats.filter(s=>s.role==='driver').length!==1)errors.push('A driver seat is required.')
 for(const [key,value] of Object.entries(r.components))if(!compatible(r,key,value))errors.push(key+' is incompatible with '+l.p.label+'.')
 const points=[...doc.attachments,...doc.interactionPoints,...doc.cameraAnchors]
 if(new Set(points.map(x=>x.nodeName)).size!==points.length)errors.push('Marker IDs must produce unique node names.')
 for(const s of doc.seats)if(!doc.interactionPoints.some(p=>p.id===s.entryPointId))errors.push('Missing entry point for '+s.id+'.')
 for(const asset of r.imports){
  if(asset.platform!==r.platform||!doc.attachments.some(a=>a.id===asset.attachment))errors.push(asset.name+' has an incompatible platform or attachment.')
  if(![...asset.position,...asset.rotation,asset.scale].every(Number.isFinite)||asset.scale<=0)errors.push(asset.name+' has an invalid transform.')
 }
 if(a){
  const count=stats(a.root)
  const budget={ambient:6000,standard:15000,hero:35000}[r.quality]
  if(count.triangles>budget)warnings.push(count.triangles.toLocaleString()+' triangles exceeds the '+budget.toLocaleString()+' triangle target.')
  if(!count.meshes)errors.push('Missing vehicle geometry.')
  for(const ref of [...doc.wheels,...doc.doors,...doc.seats,...points])if(!a.root.getObjectByName(ref.nodeName))errors.push('Missing GLB node '+ref.nodeName+'.')
 }
 return {errors,warnings}
}
export function decodeRecipe(input:unknown):Recipe{
 const raw=input as Recipe
 if(!raw||raw.format!=='kok-vehicle'||raw.version!=='1.0.0'||!platforms.some(p=>p.id===raw.platform))throw new Error('Unsupported KoK recipe or platform.')
 if(!raw.dimensions||!raw.appearance||!raw.components||!raw.mechanical||!Array.isArray(raw.imports)||!Array.isArray(raw.markers)||!Array.isArray(raw.collisionProxies)||!Array.isArray(raw.decals)||!Array.isArray(raw.accessories))throw new Error('This file is missing editable recipe fields.')
 const {format,version,vehicleId,name,platform,collection,dimensions,appearance,components,mechanical,seatCount,rightHand,accessories,decals,markers,collisionProxies,imports,quality,seed}=raw
 const {centerOfMass:_center,passengerCapacity:_capacity,...editableMechanical}=mechanical
 const automatic=(input as {metadata?:{automaticCollision?:boolean}}).metadata?.automaticCollision
 const recipe={format,version,vehicleId,name,platform,collection,dimensions,appearance,components,mechanical:editableMechanical,seatCount,rightHand,accessories,decals,markers,collisionProxies:automatic?[]:collisionProxies,imports,quality,seed}
 if(!['ambient','standard','hero'].includes(quality))throw new Error('Unknown quality profile.')
 const checks=validate(recipe)
 if(checks.errors.length)throw new Error(checks.errors[0])
 return recipe
}
export function clips(a:Assembly){
 const openingClips=Object.entries(a.motions).map(([id,motion])=>{
  const {node,axis,target,sliding,closed}=motion
  const track=sliding?new T.VectorKeyframeTrack(node.name+'.position',[0,.65,1.3],[...closed,...closed.map((n,i)=>n+axis[i]*target),...closed]):
   new T.QuaternionKeyframeTrack(node.name+'.quaternion',[0,.65,1.3],[0,0,0,1,...new T.Quaternion().setFromAxisAngle(new T.Vector3(...axis),target).toArray(),0,0,0,1])
  return new T.AnimationClip('preview_'+id.replaceAll('-','_'),1.3,[track])
 })
 const quaternionTrack=(name:string,axis:T.Vector3,times:number[],angles:number[])=>new T.QuaternionKeyframeTrack(name+'.quaternion',times,angles.flatMap(angle=>new T.Quaternion().setFromAxisAngle(axis,angle).toArray()))
 const sweep=[0,.45,.9,1.35]
 const steering=a.l.wheels.filter(w=>w.steerable).map(w=>quaternionTrack(w.nodeName+'_steer',new T.Vector3(0,1,0),sweep,[0,-.43,.43,0]))
 steering.push(quaternionTrack(a.steering.name,new T.Vector3(0,a.l.small?1:0,a.l.small?0:1),sweep,[0,-.56,.56,0]))
 const spin=a.l.wheels.map(w=>quaternionTrack(w.nodeName,new T.Vector3(1,0,0),[0,.2,.4,.6,.8],[0,Math.PI/2,Math.PI,Math.PI*1.5,Math.PI*2]))
 const result=[...openingClips,new T.AnimationClip('preview_steering',1.35,steering),new T.AnimationClip('preview_wheel_spin',.8,spin)]
 if(a.wipers.length)result.push(new T.AnimationClip('preview_wipers',1.1,a.wipers.map(w=>quaternionTrack(w.name,new T.Vector3(0,0,1),[0,.55,1.1],[0,1.15,0]))))
 return result
}
export async function addSavedAssets(a:Assembly,r:Recipe,signal?:()=>boolean){
 for(const config of r.imports){
  if(config.platform!==r.platform)continue
  const asset=await getAsset(config.id)
  if(!asset)throw new Error('Missing local GLB for '+config.name+'. Reimport it before exporting.')
  const loaded=await loadGlb(asset.data)
  if(signal?.()){dispose(loaded.scene);return}
  addImported(a,config,loaded.scene)
 }
}
export async function buildGlb(r:Recipe,scope:string){
 const selected=structuredClone(r)
 if(scope==='traffic')selected.quality='ambient'
 const a=assemble(selected)
 try{
  const result=validate(selected,a)
  if(result.errors.length)throw new Error(result.errors[0])
  await addSavedAssets(a,selected)
  const single=scope.startsWith('component:')
  const subject=single?a.root.getObjectByName(scope.slice(10)):a.root
  if(!subject)throw new Error('This platform does not have the selected component.')
  const bin=await new GLTFExporter().parseAsync(subject,{binary:true,onlyVisible:false,maxTextureSize:512,animations:single?[]:clips(a)})
  if(!(bin instanceof ArrayBuffer))throw new Error('The exporter did not return a binary model.')
  const verify=await loadGlb(bin)
  try{
   if(!single)for(const node of [...a.l.wheels,...a.l.doors,...a.l.seats,...a.l.attachments])if(!verify.scene.getObjectByName(node.nodeName))throw new Error('Round-trip GLB verification failed for '+node.nodeName+'.')
  }finally{dispose(verify.scene)}
  return bin
 }finally{dispose(a.root)}
}
export function download(data:BlobPart,name:string,type:string){
 const url=URL.createObjectURL(new Blob([data],{type})),link=document.createElement('a')
 link.href=url;link.download=name;document.body.append(link);link.click();link.remove()
 setTimeout(()=>URL.revokeObjectURL(url),10000)
}
export const platformDescription=(r:Recipe)=>getPlatform(r.platform).label
