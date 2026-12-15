import * as T from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { assemble, dispose, patchAssembly, stats, type Assembly } from './vehicle'
import { addSavedAssets, defaultColliders } from './export'
import type { Recipe } from './recipe'

export type View='Orbit'|'Front'|'Rear'|'Side'|'Top'|'Cabin'|'Driver'|'Passenger'|'Rear seat'|'Cabin top'|'Cargo'|'Free interior'
export const cameraViews:View[]=['Orbit','Front','Rear','Side','Top','Cabin','Driver','Passenger','Rear seat','Cabin top','Cargo','Free interior']
export class Viewport{
 renderer:T.WebGLRenderer
 scene=new T.Scene()
 camera=new T.PerspectiveCamera(35,1,.025,100)
 controls:OrbitControls
 grid:T.Mesh
 floor:T.Mesh
 shadow:T.Mesh
 key:T.DirectionalLight
 helpers=new T.Group()
 current?:Assembly
 recipe?:Recipe
 view:View='Orbit'
 active=new Set<string>()
 hidden=new Set<string>()
 exploded=false
 showMarkers=false
 showColliders=false
 sequence=0
 clock=new T.Clock()
 reference?:T.Object3D
 verification?:T.Object3D
 graphics={resolution:1,shadows:true,grid:true}
 invalidated=true
 settle=0
 onUpdate=()=>{}
 onError=(_message:string)=>{}
 constructor(container:HTMLElement){
  const renderer=this.renderer=new T.WebGLRenderer({antialias:true,alpha:false,preserveDrawingBuffer:true})
  renderer.setClearColor('#181b20')
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=1.18
  const room=new RoomEnvironment()
  const pmrem=new T.PMREMGenerator(renderer)
  const environment=pmrem.fromScene(room,.05,.1,100,{size:128})
  this.scene.environment=environment.texture
  this.scene.environmentIntensity=.63
  room.dispose();pmrem.dispose()
  renderer.domElement.setAttribute('aria-label','Interactive 3D vehicle preview')
  renderer.domElement.tabIndex=0
  container.append(renderer.domElement)
  this.scene.background=new T.Color('#20232a')
  this.scene.fog=new T.FogExp2('#20232a',.068)
  const controls=this.controls=new OrbitControls(this.camera,renderer.domElement)
  controls.enableDamping=true;controls.dampingFactor=.11;controls.minDistance=.27;controls.maxDistance=29
  controls.maxPolarAngle=Math.PI*.49
  const hemi=new T.HemisphereLight('#e2ecff','#655242',1.45);this.scene.add(hemi)
  const key=this.key=new T.DirectionalLight('#fff0db',2.65);key.position.set(-4,8,5);key.castShadow=true
  key.shadow.mapSize.set(1024,1024);key.shadow.camera.left=-5;key.shadow.camera.right=5;key.shadow.camera.top=5;key.shadow.camera.bottom=-5;key.shadow.normalBias=.028;key.shadow.bias=-.00018;key.shadow.radius=3
  this.scene.add(key)
  const rim=new T.DirectionalLight('#bbc9ff',1.65);rim.position.set(3,5,-5);this.scene.add(rim)
  const fill=new T.DirectionalLight('#d9e2ff',.65);fill.position.set(5,2,6);this.scene.add(fill)
  this.floor=new T.Mesh(new T.PlaneGeometry(180,180),new T.MeshStandardMaterial({color:'#24262d',roughness:.96,metalness:0}))
  this.floor.rotation.x=-Math.PI/2;this.floor.position.y=-.017;this.floor.receiveShadow=true;this.scene.add(this.floor)
  const gridMaterial=new T.ShaderMaterial({
   transparent:true,depthWrite:false,
   vertexShader:'varying vec3 world; void main(){ vec4 p=modelMatrix*vec4(position,1.);world=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}',
   fragmentShader:`varying vec3 world;
    float lines(vec2 p){vec2 v=abs(fract(p-.5)-.5)/max(fwidth(p),vec2(.0001));return 1.-min(min(v.x,v.y),1.);}
    void main(){float fade=1.-smoothstep(5.,20.,length(world.xz));float minor=lines(world.xz*2.);float major=lines(world.xz*.5);
     gl_FragColor=vec4(.48,.51,.58,max(minor*.15,major*.24)*fade);}
   `
  })
  this.grid=new T.Mesh(new T.PlaneGeometry(72,72),gridMaterial)
  this.grid.rotation.x=-Math.PI/2;this.grid.position.y=-.009
  this.scene.add(this.grid)
  const canvas=document.createElement('canvas');canvas.width=128;canvas.height=128
  const ctx=canvas.getContext('2d')!
  const grad=ctx.createRadialGradient(64,64,10,64,64,62)
  grad.addColorStop(0,'rgba(3,4,6,.82)');grad.addColorStop(.46,'rgba(3,4,6,.66)');grad.addColorStop(1,'rgba(3,4,6,0)')
  ctx.fillStyle=grad;ctx.fillRect(0,0,128,128)
  const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace
  this.shadow=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false}))
  this.shadow.rotation.x=-Math.PI/2;this.shadow.position.y=-.004;this.shadow.renderOrder=1;this.scene.add(this.shadow,this.helpers)
  const resize=()=>{const width=container.clientWidth,height=container.clientHeight;if(!width||!height)return;this.camera.aspect=width/height;this.camera.updateProjectionMatrix();renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.6)*this.graphics.resolution);renderer.setSize(width,height,false);this.invalidated=true}
  new ResizeObserver(resize).observe(container)
  this.resize=resize
  renderer.setAnimationLoop(()=>this.frame())
 }
 resize:()=>void
 settings(next:Partial<Viewport['graphics']>){
  Object.assign(this.graphics,next)
  this.grid.visible=this.graphics.grid
  this.key.castShadow=this.graphics.shadows
  this.renderer.shadowMap.enabled=this.graphics.shadows
  this.resize()
 }
 async load(recipe:Recipe,refocus=false){
  const old=this.current
  const previous=this.recipe
  this.recipe=recipe
  if(!refocus&&old&&previous&&patchAssembly(old,previous,recipe)){
   this.closeVerification();this.drawHelpers();this.onUpdate();this.invalidated=true
   return
  }
  const tick=++this.sequence
  const next=assemble(recipe)
  this.closeVerification()
  if(old){this.scene.remove(old.root);dispose(old.root)}
  this.current=next;this.scene.add(next.root)
  this.shadow.scale.set(next.l.w*1.54,next.l.length*1.31,1)
  this.applyVisibility();this.drawHelpers()
  if(!old||old.l.p.id!==next.l.p.id||refocus)this.setView(this.view)
  this.onUpdate();this.invalidated=true
  try{await addSavedAssets(next,recipe,()=>tick!==this.sequence);if(tick===this.sequence){this.invalidated=true;this.onUpdate()}}
  catch(error){if(tick===this.sequence)this.onError((error as Error).message)}
 }
 setView(view:View){
  this.view=view
  const l=this.current?.l;if(!l)return
  const scale=Math.max(l.length/4.63,l.h/1.94,.64)
  const d=l.seats[0].position
  const target=new T.Vector3(0,l.h*.46,l.center)
  const p=new T.Vector3()
  const inside=['Driver','Passenger','Rear seat','Free interior'].includes(view)
  const wide=Math.max(1,1.26/this.camera.aspect)
  switch(view){
   case 'Front':p.set(0,2.25,7.6*wide);break
   case 'Rear':p.set(0,2.25,-7.6*wide);break
   case 'Side':p.set(8.2*wide,1.95,0);break
   case 'Top':p.set(0,9.2*wide,.001);break
   case 'Cabin':p.set(4.45*wide,3.3,4.2);break
   case 'Cabin top':p.set(0,5.7*wide,.001);break
   case 'Cargo':p.set(2.20*wide,2.72,-4.8);target.set(0,l.belt,l.tail+.52);break
   case 'Driver':
   case 'Passenger':
   case 'Rear seat':
   case 'Free interior':{
    const i=view==='Passenger'?1:view==='Rear seat'?2:0
    const seat=l.seats[i]?.position??d
    const eye=Math.min(l.roof-.12,seat[1]+.49)
    p.set(seat[0],eye,seat[2]-.13);target.set(seat[0]*.50,l.belt+.02,seat[2]+1.01);break
   }
   default:p.set(-4.80*wide,2.78*wide,5.36*wide)
  }
  if(!inside){
   p.multiplyScalar(scale);p.z+=l.center
   if(view==='Top'||view==='Cabin top')this.controls.maxPolarAngle=Math.PI*.49
  }
  this.camera.fov=inside?68:34;this.camera.updateProjectionMatrix()
  this.camera.position.copy(p);this.controls.target.copy(target);this.controls.minDistance=inside?.055:.38;this.controls.update();this.invalidated=true
 }
 action(id:string){
  if(this.active.has(id))this.active.delete(id);else this.active.add(id);this.settle=80
 }
 rest(){this.active.clear();this.settle=80}
 toggleHidden(id:string){if(this.hidden.has(id))this.hidden.delete(id);else this.hidden.add(id);this.applyVisibility()}
 applyVisibility(){
  this.invalidated=true
  const a=this.current;if(!a)return
  a.chassis.visible=!this.hidden.has('body')
  a.doors.visible=!this.hidden.has('doors')
  a.shell.visible=true
  const map:Record<string,string>={roof:'roof',windows:'windows',dash:'dashboard'}
  for(const [id,name] of Object.entries(map)){const node=a.root.getObjectByName(name);if(node)node.visible=!this.hidden.has(id)}
  for(const seat of a.l.seats){const node=a.root.getObjectByName(seat.nodeName);if(node)node.visible=!this.hidden.has('seats')}
  for(const motion of Object.values(a.motions)){
   if(!motion.node.name.startsWith('window_'))continue
   motion.node.visible=!this.hidden.has('windows')
  }
 }
 drawHelpers(){
  dispose(this.helpers);this.helpers.clear();this.invalidated=true
  const a=this.current
  if(!a||!this.recipe)return
  if(this.showMarkers)for(const marker of [...a.l.attachments,...a.l.interactionPoints,...a.l.cameras]){
   const markerMesh=new T.Mesh(new T.OctahedronGeometry(.035),new T.MeshBasicMaterial({color:0xf5a749,depthTest:false}))
   markerMesh.position.set(...marker.position);markerMesh.renderOrder=5;this.helpers.add(markerMesh)
  }
  if(this.showColliders)for(const shape of this.recipe.collisionProxies.length?this.recipe.collisionProxies:defaultColliders(this.recipe)){
   const [x,y,z]=shape.size
   const geo=shape.shape==='cylinder'?new T.CylinderGeometry(y*.5,y*.5,x,12):shape.shape==='capsule'?new T.CapsuleGeometry(Math.min(x,z)*.5,Math.max(.01,y-Math.min(x,z)),4,8):shape.shape==='convex-hull'?new T.DodecahedronGeometry(.66):new T.BoxGeometry(x,y,z)
   const node=new T.Mesh(geo,new T.MeshBasicMaterial({color:0x5be2bd,wireframe:true,transparent:true,opacity:.75,depthTest:false}))
   if(shape.shape==='cylinder')node.rotation.z=Math.PI/2
   if(shape.shape==='convex-hull')node.scale.set(x,y,z)
   node.position.set(...shape.center);node.renderOrder=5;this.helpers.add(node)
  }
 }
 thumbnail(){
  this.renderer.render(this.scene,this.camera)
  const canvas=document.createElement('canvas');canvas.width=288;canvas.height=166
  canvas.getContext('2d')!.drawImage(this.renderer.domElement,0,0,288,166)
  return canvas.toDataURL('image/webp',.78)
 }
 inspect(model:T.Object3D){
  this.closeVerification();this.verification=model;this.scene.add(model)
  if(this.current)this.current.root.visible=false
  this.setView('Orbit')
 }
 closeVerification(){
  if(this.verification){this.scene.remove(this.verification);dispose(this.verification);this.verification=undefined}
  if(this.current)this.current.root.visible=true
  this.invalidated=true
 }
 information(){return this.current?stats(this.current.root):undefined}
 frame(){
  const dt=Math.min(this.clock.getDelta(),.045)
  const time=performance.now()/1000
  const a=this.current
  const changed=this.controls.update()
  const animating=this.active.size>0||this.settle>0
  if(!this.invalidated&&!changed&&!animating)return
  this.invalidated=false
  if(this.settle>0)this.settle--
  if(a&&!this.verification){
   for(const [id,m] of Object.entries(a.motions)){
    const isWindow=id.startsWith('window-')
    const isDoor=id.startsWith('door-')
    const opened=this.active.has(id)||isWindow&&this.active.has('windows')||isDoor&&this.active.has('doors')||['boot','tailgate','cargo-left','cargo-right'].includes(id)&&this.active.has('cargo')
    const target=opened?m.target:0
    const mix=1-Math.exp(-dt*10)
    if(m.sliding){for(const [i,k] of (['x','y','z'] as const).entries())m.node.position[k]=T.MathUtils.lerp(m.node.position[k],m.closed[i]+m.axis[i]*target,mix)}
    else for(const [i,k] of (['x','y','z'] as const).entries())m.node.rotation[k]=T.MathUtils.lerp(m.node.rotation[k],m.axis[i]*target,mix)
   }
   const steer=this.active.has('steering')?Math.sin(time*1.8)*Number(this.recipe?.mechanical.steeringLimit??35)*Math.PI/180:0
   for(const w of a.l.wheels){
    const pivot=a.wheels.getObjectByName(w.nodeName)
    if(pivot)pivot.rotation.x=this.active.has('wheels')?pivot.rotation.x+dt*5:T.MathUtils.lerp(pivot.rotation.x,Math.round(pivot.rotation.x/(2*Math.PI))*2*Math.PI,dt*6)
    const axle=pivot?.parent
    if(axle&&w.steerable)axle.rotation.y=steer
   }
   if(a.l.small)a.steering.rotation.y=steer;else a.steering.rotation.z=steer*1.38
   for(const w of a.wipers)w.rotation.z=this.active.has('wipers')?Math.abs(Math.sin(time*2.3))*1.15:0
   for(const [kind,materials] of Object.entries(a.lightMaterials)){
    const indicator=kind.includes('indicators')
    const enabled=this.active.has(kind)||kind==='taillights'&&this.active.has('headlights')||kind==='dashboard'&&this.active.has('cabin')||indicator&&this.active.has('hazards')
    for(const mat of materials)mat.emissiveIntensity=enabled&&(!indicator||Math.sin(time*9)>0)?2.1:['headlights','taillights'].includes(kind)?.21:0
   }
   const amount=this.exploded?1:0
   for(const [node,x,y,z] of [[a.shell,0,.71,0],[a.wheels,0,-.17,0],[a.doors,0,.12,-.49],[a.cabinGroup,0,.37,.26],[a.lights,0,.18,.48]] as [T.Object3D,number,number,number][])node.position.lerp(new T.Vector3(x*amount,y*amount,z*amount),dt*7)
  }
  this.renderer.render(this.scene,this.camera)
 }
}
