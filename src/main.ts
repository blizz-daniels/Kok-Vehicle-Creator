import '@fontsource-variable/inter'
import '@fontsource-variable/space-grotesk'
import './style.css'
import * as T from 'three'
import { fromBuild, clearOverrides, finishKeys, wheelKeys, collections, createRecipe, getPlatform, platforms, randomize, sampleRecipes, setDimension, uid, type Imported, type Recipe } from './recipe'
import { dispose, loadGlb } from './vehicle'
import { buildGlb, decodeRecipe, defaultColliders, download, recipeDocument, validate, vehicleSchema } from './export'
import { getAssets, getVehicles, removeVehicle, storeAsset, storeVehicle, type SavedAsset, type SavedVehicle } from './storage'
import { cameraViews, Viewport, type View } from './viewport'
import { inspector } from './inspector'
import { appShell, assetLabel, btn, categories, esc, ico, modes, options, type Icon, type Mode } from './ui'

const $=<E extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as E
$('app').innerHTML=appShell()
const modal=$<HTMLDialogElement>('modal')
const file=$<HTMLInputElement>('asset-input'),jsonFile=$<HTMLInputElement>('recipe-input')
let r=createRecipe(),mode:Mode='Exterior',category='paint',markerId='',colliderId='',dirty=false,saved=false
const back:Recipe[]=[],forward:Recipe[]=[]
let view:Viewport|undefined
let messageTimer:number|undefined, fileIntent:'asset'|'reference'|'verify'='asset'
let stored:SavedVehicle[]=[], assets:SavedAsset[]=[]
let lastGlb:ArrayBuffer|undefined
let readOnly=false
const qualityMap:Record<string,Recipe['quality']>={'Ambient traffic':'ambient','Standard playable':'standard','Hero vehicle':'hero'}
const platformIcon=(id:string):Icon=>id==='motorcycle'?'Bike':['minibus','van'].includes(id)?'BusFront':['truck','pickup','tricycle'].includes(id)?'Truck':'CarFront'
const titleCase=(value:string)=>value.replace(/\b\w/g,c=>c.toUpperCase())

function notice(message:string,error=false){
 const toast=$('toast');toast.innerHTML=ico(error?'TriangleAlert':'CheckCircle2',18)+'<span>'+esc(message)+'</span>'
 toast.classList.toggle('error',error);toast.hidden=false
 window.clearTimeout(messageTimer);messageTimer=window.setTimeout(()=>{toast.hidden=true},4700)
}
try{
 view=new Viewport($('viewport'))
 view.onUpdate=()=>refreshStatus()
 view.onError=msg=>notice(msg,true)
}catch{
 $('viewport').innerHTML='<div class="no-webgl"><h2>3D preview unavailable</h2><p>Enable WebGL in your browser to inspect the vehicle. Recipe editing is still available.</p></div>'
}
function panel(force=false){
 const current=$('inspector').querySelector('.inspector-scroll')
 const top=force?0:current?.scrollTop??0
 $('inspector').innerHTML=inspector(r,category,view,markerId,colliderId)
 $('inspector').querySelector('.inspector-scroll')?.scrollTo(0,top)
}
function syncToolbar(){
 const name=$('project-name')
 name.innerHTML=esc(r.name)+ico('Pencil',12)
 $('project-subtitle').textContent=getPlatform(r.platform).label+' project'
 $('project-state').innerHTML='<i class="'+(dirty?'unsaved':'')+'"></i>'+esc(dirty?'Unsaved changes':saved?'Saved locally':'Local workspace')
 for(const [key,length] of [['undo',back.length],['redo',forward.length]] as const){
  const element=document.querySelector<HTMLButtonElement>('[data-action="'+key+'"]')
  if(element)element.disabled=length===0
 }
 $('mode-tabs').innerHTML=modes.map(m=>btn('mode|'+m,m,m==='Exterior'?'CarFront':m==='Interior'?'Armchair':'Wrench',m===mode?'is-active':'')).join('')
 const groups:Record<Mode,string>={Exterior:'Exterior',Interior:'Interior',Mechanical:'Mechanical'}
 $('sidebar').innerHTML='<div class="sidebar-cap"><span>WORKSPACE</span>'+ico('Layers3',15)+'</div><div class="sidebar-list">'+modes.map(m=>'<div class="nav-group"><h2>'+groups[m]+'</h2>'+categories.filter(c=>c.mode===m).map(c=>'<button class="nav-item '+(c.id===category?'is-active':'')+'" data-action="category|'+c.id+'">'+ico(c.icon,16)+'<span>'+esc(c.name)+'</span>'+(c.id===category?ico('ChevronRight',14):'')+'</button>').join('')+'</div>').join('')+'</div><div class="sidebar-footer"><div class="quality-icon">'+ico('Layers3',16)+'</div><div><small>QUALITY PROFILE</small><strong>'+esc(assetLabel(r))+'</strong></div>'+btn('quality','','ChevronDown','icon-button','Change quality profile')+'</div>'
}
function platformCard(p:typeof platforms[number]){
 return '<button class="platform-card '+(p.id===r.platform?'selected':'')+'" data-action="platform|'+p.id+'"><div class="platform-image"><img draggable="false" alt="" src="./platforms/'+p.id+'.webp" onerror="this.hidden=true"><span>'+ico(platformIcon(p.id),28)+'</span>'+(p.id===r.platform?'<i>'+ico('Check',10)+'</i>':'')+'</div><strong>'+esc(p.label)+'</strong></button>'
}
function strip(){
 const target=$('platform-strip'), old=target.scrollLeft
 const ids=['suv','sedan','hatchback','pickup','coupe','minibus','tricycle','motorcycle','van','wagon','truck','luxury-sedan']
 target.innerHTML=ids.map(id=>platformCard(getPlatform(id))).join('')
 target.scrollLeft=old
}
function refreshStatus(){
 const s=view?.information(),find=getPlatform(r.platform),checks=validate(r,view?.current)
 const items=[['Triangles',s?.triangles.toLocaleString()??'—'],['Materials',s?.materials??'—'],['Textures',s?.textures??'—'],['Components',s?.meshes??'—'],['Seats',view?.current?.l.seats.length??r.seatCount],['Est. geometry',s?(s.bytes/1048576).toFixed(2)+' MB':'—']]
 const state=checks.errors.length?'Validation errors':checks.warnings.length?'Budget warning':'Validation passed'
 $('statusbar').innerHTML='<div class="status-vehicle">'+ico('CarFront',15)+'<b>'+esc(r.name)+'</b><span>'+esc(find.label)+'</span></div><div class="status-metrics">'+items.map(([label,value])=>'<span>'+esc(label)+' <b>'+esc(value)+'</b></span>').join('')+'</div>'+btn('validate',state,checks.errors.length||checks.warnings.length?'TriangleAlert':'CheckCircle2','validation '+(checks.errors.length?'has-error':checks.warnings.length?'has-warnings':''))
}
function refresh(rebuild=true,fit=false){
 if(rebuild&&view)void view.load(r,fit)
 panel();syncToolbar();strip();refreshStatus()
}
function commit(next:Recipe,fit=false){
 readOnly=false;lastGlb=undefined;$('stage-message').innerHTML=''
 back.push(structuredClone(r));if(back.length>32)back.shift()
 forward.length=0;r=next;dirty=true
 refresh(true,fit)
}
function change(update:(next:Recipe)=>void,fit=false){const next=structuredClone(r);update(next);commit(next,fit)}
function walkHistory(undo:boolean){
 const from=undo?back:forward,to=undo?forward:back
 const next=from.pop();if(!next)return
 to.push(structuredClone(r));r=next;dirty=true;refresh()
}
function replace(next:Recipe,isSaved=false){
 readOnly=false;lastGlb=undefined;r=next;saved=isSaved;dirty=!isSaved
 back.length=0;forward.length=0;markerId='';colliderId=''
 if(view){view.hidden.clear();view.rest();view.exploded=false;view.setView('Orbit');syncStage()}
 refresh(true,true)
}
function setCategory(value:string){
 const info=categories.find(c=>c.id===value)
 if(!info)return
 mode=info.mode;category=info.id;syncToolbar();panel(true)
}
function setView(value:View){view?.setView(value);$<HTMLSelectElement>('view-select').value=value;panel()}
function syncStage(){
 if(!view)return
 $<HTMLSelectElement>('view-select').value=view.view
 for(const [id,checked] of [['grid',view.graphics.grid],['cutaway',view.hidden.has('roof')],['explode',view.exploded]] as const)
  document.querySelector('[data-action="'+id+'"]')?.classList.toggle('active',checked)
}
function dialog(title:string,body:string,description='',wide=false){
 modal.classList.toggle('wide',wide)
 modal.innerHTML='<header class="modal-heading"><div><h2>'+esc(title)+'</h2>'+(description?'<p>'+esc(description)+'</p>':'')+'</div>'+btn('close','','X','icon-button','Close dialog')+'</header><div class="modal-content">'+body+'</div>'
 if(!modal.open)modal.showModal()
}
const foot=(html:string)=>'<div class="modal-actions">'+html+'</div>'
async function save(){
 await storeVehicle(r,view?.thumbnail()??'');dirty=false;saved=true;syncToolbar();notice('Vehicle saved to your local library.')
}
function choosePlatform(id:string){
 if(!platforms.some(p=>p.id===id))return
 if(r.platform!==id){
  const next=createRecipe(id);next.vehicleId=r.vehicleId;next.collection=r.collection
  commit(next,true)
 }
 if(modal.open)modal.close()
}
function listPlatforms(isNew:boolean){
 dialog(isNew?'New vehicle':'Starter platforms',
  '<div class="modal-platforms">'+platforms.map(p=>isNew?platformCard(p).replace('data-action="platform|','data-action="new-platform|'):platformCard(p)).join('')+'</div>',
  isNew?'Choose a platform for the new project.':'Selecting a platform loads its compatible components and dimensions.',true)
}
async function library(){
 stored=(await getVehicles()).sort((a,b)=>b.updated-a.updated)
 dialog('Vehicle library','<div class="library-controls"><label class="field"><span>Search</span><input id="library-search" placeholder="Search vehicles"></label><label class="field"><span>Collection</span><select id="library-filter">'+options(['All collections',...collections],'All collections')+'</select></label></div><div id="library-results"></div>'+foot(btn('recipe-file','Open KoK JSON','Upload','outline')+btn('demos','Demo vehicles','CarFront','outline')), 'Projects and imported assets are saved in this browser.',true)
 showLibraryResults()
}
function showLibraryResults(){
 const search=$<HTMLInputElement>('library-search')?.value.toLowerCase()??''
 const collection=$<HTMLSelectElement>('library-filter')?.value??'All collections'
 const result=stored.filter(x=>(collection==='All collections'||x.recipe.collection===collection)&&(x.recipe.name+' '+getPlatform(x.recipe.platform).label).toLowerCase().includes(search))
 $('library-results').innerHTML=result.length?result.map(x=>'<article class="saved-row">'+(x.thumbnail?'<img alt="" src="'+esc(x.thumbnail)+'">':'<div class="saved-icon">'+ico(platformIcon(x.recipe.platform),28)+'</div>')+'<div><strong>'+esc(x.recipe.name)+'</strong><small>'+esc(getPlatform(x.recipe.platform).label)+' · '+esc(x.recipe.collection)+'</small></div>'+btn('load-saved|'+x.id,'Open','FolderOpen','outline')+btn('delete-saved|'+x.id,'','Trash2','icon-button danger','Delete '+x.recipe.name)+'</article>').join(''):'<p class="empty">No matching vehicles.</p>'
}
function editIdentity(){
 dialog('Project details','<label class="field"><span>Vehicle name</span><input id="edit-name" maxlength="80" value="'+esc(r.name)+'"></label><label class="field"><span>Collection</span><select id="edit-collection">'+options(collections,r.collection)+'</select></label>'+foot(btn('close','Cancel',undefined,'outline')+btn('rename-apply','Apply','Check','primary')))
 $<HTMLInputElement>('edit-name').select()
}
function openExport(){
 const result=validate(r,view?.current)
 const optionsMarkup=['Playable vehicle','Traffic vehicle','Exterior body','Cabin','Wheel assembly','Openings','Lights'].map((v,i)=>'<option value="'+['playable','traffic','component:exterior_body','component:interior','component:wheel_assembly','component:openings','component:lighting'][i]+'">'+v+'</option>').join('')
 dialog('Export vehicle','<div class="export-info">'+ico('Box',24)+'<div><strong>'+esc(r.name)+'</strong><small>GLB · Metres · Y-up · +Z forward</small></div></div>'+
  (result.errors.length?'<div class="warning">'+result.errors.map(esc).join('<br>')+'</div>':'')+
  '<label class="field"><span>Export scope</span><select id="export-scope">'+optionsMarkup+'</select></label>'+
  '<div class="export-secondary">'+btn('export-json','Vehicle JSON','FileJson','outline')+btn('schema','JSON Schema','FileJson','outline')+btn('verify-file','Inspect GLB','Eye','outline')+'</div>'+
  (lastGlb?btn('inspect-export','Inspect last export','CheckCircle2','outline'):'')+
  foot(btn('export-glb','Download GLB','Download','primary')), 'GLB exports are reimported and checked before download.')
}
async function inspectGlb(data:ArrayBuffer){
 if(!view)throw new Error('The 3D viewport is unavailable.')
 const result=await loadGlb(data)
 view.inspect(result.scene);readOnly=true
 $('stage-message').innerHTML='<div class="inspection-banner">'+ico('CheckCircle2',16)+'<span>Inspecting reimported GLB</span>'+btn('close-inspect','Back to editor','X','outline')+'</div>'
 modal.close();notice('GLB reimported successfully.')
}
function openSettings(){
 const g=view?.graphics??{resolution:1,shadows:false,grid:true}
 dialog('Studio settings','<label class="field"><span>Rendering resolution</span><select id="resolution">'+options(['1','0.75','0.5'],String(g.resolution))+'</select></label>'+
  '<label class="toggle"><span>Studio shadows</span><input id="setting-shadow" type="checkbox" '+(g.shadows?'checked':'')+'><i></i></label>'+
  '<label class="toggle"><span>Viewport grid</span><input id="setting-grid" type="checkbox" '+(g.grid?'checked':'')+'><i></i></label>'+
  '<label class="field"><span>Quality profile</span><select id="setting-quality">'+options(Object.keys(qualityMap),assetLabel(r))+'</select></label>'+foot(btn('settings-apply','Apply settings','Check','primary')))
}
async function openAssets(){
 assets=await getAssets()
 dialog('Custom asset library',
  '<p class="modal-note">Import a GLB and calibrate its transform on this platform. Imported geometry is stored in this browser.</p>'+
  (assets.length?assets.map(a=>'<article class="saved-row"><div class="saved-icon">'+ico('Box',23)+'</div><div><strong>'+esc(a.config.name)+'</strong><small>'+esc(a.config.category)+' · '+esc(getPlatform(a.config.platform).label)+'</small></div>'+
   (a.config.platform===r.platform?btn('attach-asset|'+a.id,r.imports.some(x=>x.id===a.id)?'Calibrate':'Attach','Plus','outline'):'<small>Different platform</small>')+
   (r.imports.some(x=>x.id===a.id)?btn('detach-asset|'+a.id,'','X','icon-button','Remove from vehicle'):'')+'</article>').join(''):'<p class="empty">No imported components yet.</p>')+foot(btn('asset-file','Import GLB','Upload','primary')),undefined,true)
}
function calibrate(asset:SavedAsset){
 const config=r.imports.find(x=>x.id===asset.id)??asset.config
 const attachments=view?.current?.l.attachments.map(a=>a.id)??['accessory']
 dialog('Calibrate component','<div class="form-row"><label class="field"><span>Asset name</span><input id="asset-name" value="'+esc(config.name)+'"></label><label class="field"><span>Category</span><select id="asset-category">'+options(['accessory','platform','body','door','wheel','seat','dashboard','steering','light','mechanical'],config.category)+'</select></label></div>'+
  '<label class="field"><span>Attachment point</span><select id="asset-point">'+options(attachments,config.attachment)+'</select></label>'+
  ['position','rotation'].map(k=>'<div class="form-row">'+config[k as 'position'|'rotation'].map((n,i)=>'<label class="field"><span>'+titleCase(k)+' '+'XYZ'[i]+'</span><input id="asset-'+k+'-'+i+'" type="number" step=".01" value="'+n+'"></label>').join('')+'</div>').join('')+
  '<label class="field"><span>Uniform scale</span><input id="asset-scale" type="number" min=".001" step=".01" value="'+config.scale+'"></label>'+
  foot(btn('import','Library','FolderOpen','outline')+btn('apply-asset|'+asset.id,'Save & attach','Check','primary')),'Offsets are relative to the named attachment. Positions use metres and rotations use degrees.',true)
}
function assignPath(path:string,value:string|number|boolean){
 const keys=path.split('.')
 if(keys[0]==='editor'){if(keys[1]==='marker')markerId=String(value);else colliderId=String(value);panel();return}
 if(path==='quality-name'){change(next=>{next.quality=qualityMap[String(value)]});return}
 change(next=>{
  const [root,id,property,index]=keys
  if(path==='appearance.condition')clearOverrides(next,finishKeys)
  if(root==='dimensions'){setDimension(next,id,Number(value));return}
  if(root==='marker'){
   let m=next.markers.find(x=>x.id===id)
   if(!m){
    const l=view?.current?.l
    const orig=l&&[...l.attachments,...l.interactionPoints,...l.cameras].find(x=>x.id===id)
    if(!orig)return
    m={id,position:[...orig.position],rotation:[...orig.rotation]};next.markers.push(m)
   }
   if(property==='position'||property==='rotation')m[property][Number(index)]=Number(value)
   return
  }
  if(root==='collider'){
   if(!next.collisionProxies.length)next.collisionProxies=defaultColliders(next)
   const c=next.collisionProxies.find(x=>x.id===id);if(!c)return
   if(property==='size'||property==='center')c[property][Number(index)]=property==='size'?Math.max(.01,Number(value)):Number(value)
   if(property==='shape'||property==='target')c[property]=String(value)
   return
  }
  let object=next as unknown as Record<string,unknown>
  for(const k of keys.slice(0,-1))object=object[k] as Record<string,unknown>
  object[keys[keys.length-1]]=value
 })
}
async function run(action:string,button?:HTMLButtonElement){
 const [id,arg,arg2]=action.split('|')
 switch(id){
  case 'close':modal.close();break
  case 'new':listPlatforms(true);break
  case 'new-platform':replace(createRecipe(arg));modal.close();break
  case 'open':await library();break
  case 'save':await save();break
  case 'undo':walkHistory(true);break
  case 'redo':walkHistory(false);break
  case 'settings':case 'quality':openSettings();break
  case 'settings-apply':{
   const next=qualityMap[$<HTMLSelectElement>('setting-quality').value]
   const settings={resolution:Number($<HTMLSelectElement>('resolution').value),shadows:$<HTMLInputElement>('setting-shadow').checked,grid:$<HTMLInputElement>('setting-grid').checked}
   view?.settings(settings);localStorage.setItem('kok-studio-settings',JSON.stringify(settings));syncStage()
   if(next!==r.quality)change(draft=>{draft.quality=next})
   modal.close();break
  }
  case 'rename':editIdentity();break
  case 'rename-apply':{
   const name=$<HTMLInputElement>('edit-name').value.trim()
   if(!name)throw new Error('Enter a vehicle name.')
   change(next=>{next.name=name;next.collection=$<HTMLSelectElement>('edit-collection').value});modal.close();break
  }
  case 'boatyard':modal.close();(await import('./boatyard')).boatyard();break
  case 'more':dialog('Project tools','<div class="button-stack">'+btn('boatyard','Boatyard','Boxes','outline')+btn('duplicate','Duplicate vehicle','Copy','outline')+btn('reset','Reset vehicle','RotateCcw','outline')+btn('demos','Demo vehicles','CarFront','outline')+btn('validate','Validate vehicle','CheckCircle2','outline')+'</div>');break
  case 'reset':dialog('Reset vehicle','<p class="modal-note">Restore the current platform to its factory settings. You can undo the reset.</p>'+foot(btn('close','Cancel',undefined,'outline')+btn('reset-confirm','Reset','RotateCcw','primary')));break
  case 'reset-confirm':{const next=createRecipe(r.platform);Object.assign(next,{vehicleId:r.vehicleId,name:r.name,collection:r.collection});commit(next,true);modal.close();notice('Factory settings restored.');break}
  case 'duplicate':{const copy={...structuredClone(r),vehicleId:uid(),name:r.name+' copy'};replace(copy);modal.close();await save();break}
  case 'category':setCategory(arg);break
  case 'mode':{
   setCategory(arg==='Exterior'?'paint':arg==='Interior'?'interior':'mechanical')
   if(view){
    view.hidden.clear()
    if(arg==='Interior'){view.hidden.add('roof');view.hidden.add('windows')}
    view.applyVisibility();setView(arg==='Interior'?'Cabin':'Orbit');syncStage()
   }
   break
  }
  case 'view':setView(arg as View);break
  case 'platforms':listPlatforms(false);break
  case 'platform':choosePlatform(arg);break
  case 'grid':if(view){view.settings({grid:!view.graphics.grid});syncStage()}break
  case 'fit':setView('Orbit');break
  case 'explode':if(view){view.exploded=!view.exploded;view.settle=75;syncStage();}break
  case 'cutaway':if(view){for(const key of ['roof','windows','doors'])view.toggleHidden(key);syncStage();panel()}break
  case 'hide':view?.toggleHidden(arg);syncStage();panel();break
  case 'preview':view?.action(arg);panel();break
  case 'rest':view?.rest();panel();break
  case 'fullscreen':if(document.fullscreenElement)await document.exitFullscreen();else await $('viewport').parentElement?.requestFullscreen();break
  case 'build':{const next=fromBuild(Number(arg));next.vehicleId=r.vehicleId;commit(next,true);break}
  case 'choose':assignPath(arg,arg==='appearance.condition'?Number(arg2):arg2);break
  case 'accessory':change(next=>{next.accessories=next.accessories.includes(arg)?next.accessories.filter(x=>x!==arg):[...next.accessories,arg]});break
  case 'add-decal':change(next=>{next.decals.push({id:uid(),text:'KALA TRANSIT',surface:'left',colour:'#eee6d4',x:0,y:0,scale:.62,rotation:0})});break
  case 'remove-decal':change(next=>{next.decals.splice(Number(arg),1)});break
  case 'show-markers':if(view){view.showMarkers=!view.showMarkers;view.drawHelpers();panel()}break
  case 'show-colliders':if(view){view.showColliders=!view.showColliders;view.drawHelpers();panel()}break
  case 'add-marker':dialog('Add gameplay marker','<label class="field"><span>Marker ID</span><input id="new-marker" placeholder="cargo-latch" maxlength="40"></label>'+foot(btn('commit-marker','Create marker','Plus','primary')));break
  case 'commit-marker':{
   const key=$<HTMLInputElement>('new-marker').value.trim().toLowerCase()
   if(!/^[a-z][a-z0-9-]*$/.test(key))throw new Error('Use lowercase letters, numbers and hyphens.')
   const doc=recipeDocument(r)
   if([...doc.attachments,...doc.interactionPoints,...doc.cameraAnchors].some(x=>x.id===key))throw new Error('This marker ID already exists.')
   markerId=key;change(next=>{next.markers.push({id:key,position:[0,1,0],rotation:[0,0,0]})});modal.close();break
  }
  case 'reset-marker':markerId='';change(next=>{next.markers=next.markers.filter(x=>x.id!==arg)});break
  case 'add-collider':colliderId='proxy-'+uid().slice(0,6);change(next=>{if(!next.collisionProxies.length)next.collisionProxies=defaultColliders(next);next.collisionProxies.push({id:colliderId,shape:'box',target:'exterior_body',center:[0,.5,0],size:[.6,.6,.6]})});break
  case 'remove-collider':colliderId='';change(next=>{if(!next.collisionProxies.length)next.collisionProxies=defaultColliders(next);next.collisionProxies=next.collisionProxies.filter(x=>x.id!==arg)});break
  case 'reset-category':{
   const defaults=createRecipe(r.platform)
   const componentKeys:Record<string,string[]>={bodywork:['body','front','rear','sides','bonnet','grille','frontBumper','rearBumper','fenders','skirts','roof','boot'],windows:['glass'],lights:['lights'],wheels:['wheel','tyre'],paint:['finish'],seats:['seat'],dashboard:['dash'],controls:['steering','shift']}
   const appearanceKeys:Record<string,string[]>={windows:['glassOpacity','glassColor'],wheels:['rimColor'],paint:['primaryColor','secondaryColor','accentColor','metallic','roughness'],condition:['condition'],seats:['seatColor','stitchColor','seatWear','seatSlide','seatAngle','headrest'],dashboard:['dashColor']}
   if(category==='doors'||category==='interior'){view?.rest();if(view){view.hidden.clear();view.applyVisibility()}panel();break}
   change(next=>{
    for(const key of componentKeys[category]??[])next.components[key]=defaults.components[key]
    for(const key of appearanceKeys[category]??[])next.appearance[key]=defaults.appearance[key]
    if(category==='condition')clearOverrides(next,finishKeys)
    if(category==='wheels')clearOverrides(next,wheelKeys)
    if(category==='chassis')next.dimensions=defaults.dimensions
    if(category==='wheels')for(const k of ['wheelSize','wheelWidth','tyreThickness','wheelOffset'])next.dimensions[k]=defaults.dimensions[k]
    if(category==='platform')next.quality=defaults.quality
    if(category==='decals')next.decals=[]
    if(category==='seats')next.seatCount=defaults.seatCount
    if(category==='controls')next.rightHand=false
    if(category==='accessories')next.accessories=defaults.accessories
    if(category==='mechanical')next.mechanical=defaults.mechanical
    if(category==='markers')next.markers=[]
    if(category==='collision')next.collisionProxies=[]
   });break
  }
  case 'random':dialog('Randomize vehicle','<label class="field"><span>Seed</span><input id="random-seed" value="'+esc(r.seed)+'"></label><label class="field"><span>Appearance profile</span><select id="random-profile">'+options(['civilian','executive','commercial','delivery','construction','street','old family','government'],'civilian')+'</select></label><h3>Keep current settings</h3>'+['platform','exterior','interior','mechanical'].map(k=>'<label class="toggle"><span>'+titleCase(k)+'</span><input type="checkbox" value="'+k+'" data-lock '+(k==='platform'?'checked':'')+'><i></i></label>').join('')+foot(btn('random-apply','Generate vehicle','Dices','primary')),'The same seed, profile and locks reproduce the same choices.');break
  case 'random-apply':commit(randomize(r,$<HTMLInputElement>('random-seed').value,$<HTMLSelectElement>('random-profile').value,new Set([...modal.querySelectorAll<HTMLInputElement>('[data-lock]:checked')].map(x=>x.value))));modal.close();break
  case 'demos':dialog('Demo vehicles','<div class="modal-platforms">'+sampleRecipes.map(([name,platform],i)=>'<button data-action="demo|'+i+'" class="platform-card"><div class="platform-image"><img alt="" src="./platforms/'+platform+'.webp"><span>'+ico(platformIcon(platform),26)+'</span></div><strong>'+esc(name)+'</strong></button>').join('')+'</div>','Open any sample as an editable vehicle.',true);break
  case 'demo':{
   const [name,platform,condition]=sampleRecipes[Number(arg)]
   const demo=createRecipe(platform);demo.name=name;demo.appearance.condition=condition
   if(['minibus','tricycle','motorcycle','van'].includes(platform)){
    demo.decals.push({id:'route',text:platform==='van'?'KETU DELIVERY':'KALA TRANSIT',surface:'left',colour:'#222222',x:0,y:0,scale:.66,rotation:0})
    demo.accessories.push(platform==='motorcycle'?'Cargo carrier':'Passenger handles')
   }
   if(platform==='coupe'){demo.components.body='Street';demo.components.wheel='Turbine';demo.accessories.push('Spoiler')}
   replace(demo);modal.close();break
  }
  case 'load-saved':{const item=stored.find(s=>s.id===arg);if(item){replace(decodeRecipe(item.recipe),true);modal.close()}break}
  case 'delete-saved':dialog('Delete saved vehicle','<p class="modal-note">Remove '+esc(stored.find(x=>x.id===arg)?.recipe.name)+' from the local library?</p>'+foot(btn('open','Cancel',undefined,'outline')+btn('delete-confirm|'+arg,'Delete','Trash2','primary')));break
  case 'delete-confirm':await removeVehicle(arg);if(r.vehicleId===arg){saved=false;dirty=true;syncToolbar()}await library();break
  case 'recipe-file':jsonFile.click();break
  case 'import':await openAssets();break
  case 'asset-file':fileIntent='asset';file.click();break
  case 'reference':fileIntent='reference';file.click();break
  case 'verify-file':fileIntent='verify';file.click();break
  case 'remove-reference':if(view?.reference){view.scene.remove(view.reference);dispose(view.reference);view.reference=undefined;view.invalidated=true;panel()}break
  case 'attach-asset':{const asset=assets.find(x=>x.id===arg);if(asset)calibrate(asset);break}
  case 'detach-asset':change(next=>{next.imports=next.imports.filter(x=>x.id!==arg)});await openAssets();break
  case 'apply-asset':{
   const asset=assets.find(x=>x.id===arg)
   if(!asset)throw new Error('The asset could not be found.')
   const read=(key:string)=>$<HTMLInputElement>('asset-'+key).value
   const config:Imported={...asset.config,name:read('name').trim()||asset.config.name,category:read('category'),attachment:read('point'),position:[0,1,2].map(i=>Number(read('position-'+i))) as Imported['position'],rotation:[0,1,2].map(i=>Number(read('rotation-'+i))) as Imported['rotation'],scale:Number(read('scale'))}
   if(!(config.scale>0)||![...config.position,...config.rotation,config.scale].every(Number.isFinite))throw new Error('Enter a valid transform with positive scale.')
   await storeAsset({...asset,config});change(next=>{next.imports=[...next.imports.filter(x=>x.id!==config.id),config]});modal.close();notice('Asset calibrated and attached.');break
  }
  case 'export':openExport();break
  case 'export-json':{
   const result=validate(r,view?.current)
   if(result.errors.length)throw new Error(result.errors[0])
   download(JSON.stringify(recipeDocument(r),null,2),r.vehicleId+'.json','application/json');notice('KoK vehicle JSON downloaded.');break
  }
  case 'schema':download(JSON.stringify(vehicleSchema,null,2),'kok-vehicle.schema.json','application/json');break
  case 'export-glb':{
   const scope=$<HTMLSelectElement>('export-scope').value
   if(button){button.disabled=true;button.innerHTML=ico('Download')+'<span>Validating GLB…</span>'}
   try{
    lastGlb=await buildGlb(r,scope);download(lastGlb,r.vehicleId+(scope.startsWith('component:')?'-'+scope.slice(10):'')+'.glb','model/gltf-binary')
    notice('GLB exported and reimported successfully.');openExport()
   }finally{if(button){button.disabled=false;button.innerHTML=ico('Download')+'<span>Download GLB</span>'}}
   break
  }
  case 'inspect-export':if(lastGlb)await inspectGlb(lastGlb);break
  case 'close-inspect':readOnly=false;view?.closeVerification();$('stage-message').innerHTML='';break
  case 'validate':{
   const result=validate(r,view?.current)
   const missing:string[]=[]
   for(const asset of r.imports)if(!(await getAssets()).some(x=>x.id===asset.id))missing.push('Missing local asset '+asset.name+'.')
   dialog('Vehicle validation','<div class="validation-report">'+[...result.errors,...missing,...result.warnings].map(v=>'<div class="warning">'+ico('TriangleAlert',17)+esc(v)+'</div>').join('')+(!result.errors.length&&!missing.length?'<div class="check-message">'+ico('CheckCircle2',18)+'Recipe and functional nodes validated.</div>':'')+'</div>'+foot(btn('close','Done',undefined,'primary')))
   break
  }
 }
}
document.addEventListener('click',event=>{
 const button=(event.target as Element).closest<HTMLButtonElement>('[data-action]')
 if(!button||button.disabled)return
 if(readOnly&&!['close-inspect','grid','fit','fullscreen','export','validate','close','inspect-export','verify-file'].includes(button.dataset.action!)){
  readOnly=false;view?.closeVerification();$('stage-message').innerHTML=''
 }
 void run(button.dataset.action!,button).catch(error=>notice((error as Error).message||'Unable to complete this action.',true))
})
$('app').addEventListener('input',event=>{
 const el=event.target as HTMLInputElement
 if(el.id==='library-search')showLibraryResults()
 if(el.type==='range'){
  const progress=(Number(el.value)-Number(el.min))/(Number(el.max)-Number(el.min))*100
  el.style.setProperty('--fill',progress+'%')
  const output=el.parentElement?.querySelector('output');if(output)output.value=el.value+(el.dataset.unit??'')
 }
})
$('app').addEventListener('change',event=>{
 const el=event.target as HTMLInputElement|HTMLSelectElement
 if(el.id==='library-filter'){showLibraryResults();return}
 if(el.id==='view-select'){setView(el.value as View);return}
 if(!el.dataset.field)return
 const current=el as HTMLInputElement
 if(current.type==='number'&&!current.reportValidity())return
 const value=current.type==='checkbox'?current.checked:['number','range'].includes(current.type)?Number(el.value):el.value
 try{assignPath(el.dataset.field,value)}catch(e){notice((e as Error).message,true)}
})
file.addEventListener('change',()=>{
 const selected=file.files?.[0];file.value=''
 if(!selected)return
 void (async()=>{
  if(selected.size>24*1024*1024)throw new Error('Choose a GLB under 24 MB.')
  const data=await selected.arrayBuffer()
  if(fileIntent==='verify'){await inspectGlb(data);return}
  const gltf=await loadGlb(data)
  if(fileIntent==='reference'){
   if(!view){dispose(gltf.scene);throw new Error('The 3D viewport is unavailable.')}
   if(view.reference){view.scene.remove(view.reference);dispose(view.reference)}
   const seat=view.current?.l.seats[0];gltf.scene.position.set(seat?.position[0]??0,seat?.position[1]??0,seat?.position[2]??0)
   gltf.scene.name='editor_humanoid_reference';view.reference=gltf.scene;view.scene.add(gltf.scene);view.invalidated=true;panel();return
  }
  const size=new T.Box3().setFromObject(gltf.scene).getSize(new T.Vector3()).toArray()
  dispose(gltf.scene);const id=uid()
  const config:Imported={id,name:selected.name.replace(/\.glb$/i,''),category:'accessory',attachment:'accessory',platform:r.platform,position:[0,0,0],rotation:[0,0,0],scale:1,dimensions:size,channels:[]}
  const asset={id,config,data};assets=[...assets,asset];calibrate(asset)
 })().catch(e=>notice((e as Error).message,true))
})
jsonFile.addEventListener('change',()=>{
 const f=jsonFile.files?.[0];jsonFile.value=''
 if(f)void f.text().then(text=>{replace(decodeRecipe(JSON.parse(text)));modal.close();notice('KoK recipe opened.')}).catch(e=>notice((e as Error).message,true))
})
document.addEventListener('keydown',event=>{
 if(event.key==='Escape'&&readOnly){void run('close-inspect');return}
 if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='s'){
  event.preventDefault();void save().catch(e=>notice((e as Error).message,true));return
 }
 if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='z'&&!(event.target instanceof HTMLInputElement)){event.preventDefault();walkHistory(!event.shiftKey)}
})
$<HTMLSelectElement>('view-select').innerHTML=options(cameraViews,'Orbit')
try{const settings=localStorage.getItem('kok-studio-settings');if(settings)view?.settings(JSON.parse(settings))}catch{/* Defaults remain available if storage is disabled. */}
refresh(true,true);syncStage()
if(import.meta.env.PROD&&'serviceWorker'in navigator)void navigator.serviceWorker.register('./sw.js?v='+encodeURIComponent(new URL(import.meta.url).pathname)).catch(()=>{})
if(import.meta.env.DEV){Object.assign(window,{kokStudio:{view,get recipe(){return structuredClone(r)},assembleRecipe:(recipe:Recipe)=>replace(recipe)}})}
