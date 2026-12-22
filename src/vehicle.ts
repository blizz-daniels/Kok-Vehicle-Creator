import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { condition, tyreSpec, finishKeys, wheelKeys, getPlatform, maxSeats, type Recipe, type Vec } from './recipe'

const pi=Math.PI
const rad=(n:number)=>n*pi/180
export type Part={id:string;nodeName:string;position:Vec}
export type Opening=Part & {movementType:'hinged'|'sliding';rotationAxis:Vec;openAngleDegrees:number;openDistance:number;associatedSeatId?:string}
const part=(id:string,position:Vec,nodeName=id.replaceAll('-','_')):Part=>({id,nodeName,position})
export function layout(r:Recipe){
 const p=getPlatform(r.platform),d=r.dimensions
 const {width:w,height:h,wheelbase:base}=d
 const nose=base/2+d.frontOverhang, tail=-base/2-d.rearOverhang
 const length=nose-tail, center=(nose+tail)/2, radius=d.wheelSize/2
 const low=Math.max(d.groundClearance+d.rideHeight,radius*.57), belt=Math.min(h*.76,Math.max(radius*1.97,low+h*.36))
 const roof=h+d.rideHeight, small=p.shape==='trike'||p.shape==='bike'
 const hood=p.hood*(length/p.size[2]), cabFront=nose-hood
 const cabRear=p.shape==='pickup'?-.95*length/5.16:p.shape==='truck'?.54: ['sedan','luxury-sedan','coupe'].includes(p.id)?tail+length*.20:tail+length*.065
 const cabLength=cabFront-cabRear, driverSide=r.rightHand?1:-1
 const wheels=[true,false].flatMap((front,axle)=>{
  const z=(front?1:-1)*base/2, track=front?d.frontTrack:d.rearTrack
  return (p.axles[axle]===1?[0]:[-1,1]).map(side=>{
    const axleId=front?'front':'rear', sideId=side===0?'':side<0?'_left':'_right'
    const id='wheel_'+axleId+sideId
    const drive=r.mechanical.drivetrain
    return {...tyreSpec(r,front),...part(id,[side*(Math.min(track,w-d.wheelWidth*.61)/2+d.wheelOffset),radius,z]),radius,width:d.wheelWidth,steerable:front,driven:drive==='AWD'||drive==='4WD'||(drive==='FWD'?front:!front),brakeEnabled:true,rotationAxis:[1,0,0] as Vec}
  })
 })
 const doors:Opening[]=[]
 function opening(id:string,pos:Vec,axis:Vec,angle:number,distance=0,seat?:string){
  doors.push({...part(id,pos),movementType:distance?'sliding':'hinged',rotationAxis:distance?[0,0,1]:axis,openAngleDegrees:angle,openDistance:distance,associatedSeatId:seat})
 }
 if(!small){
  const frontDepth=cabLength*(p.doors===2?.73:p.doors===3?.33:.51)
  for(const side of [-1,1]){
    const tag=side<0?'left':'right'
    opening('door-front-'+tag,[side*w*.493,belt,cabFront-.08],[0,1,0],side*-67,0,side===driverSide?'seat-driver':'seat-passenger-1')
    if(p.doors===4||p.doors===3&&side===1)opening('door-rear-'+tag,[side*w*.493,belt,cabFront-frontDepth-.09],[0,1,0],side*-62,p.doors===3?-cabLength*.37:0,'seat-passenger-2')
  }
  opening('bonnet',[0,belt,cabFront],[1,0,0],-53)
  if(p.shape==='van'||p.shape==='truck'){
   opening('cargo-left',[-w*.455,belt,tail+.015],[0,1,0],-102)
   opening('cargo-right',[w*.455,belt,tail+.015],[0,1,0],102)
  }else if(p.shape==='pickup')opening('tailgate',[0,low+.15,tail+.025],[1,0,0],-88)
  else opening('boot',[0, ['bus','utility'].includes(p.shape)||p.id==='hatchback'||p.id==='wagon'?roof-.09:belt,tail+.04],[1,0,0],65)
 }
 const seatLocations:[number,number][]=[]
 const driverZ=small?(p.shape==='bike'?-.14:.32):cabFront-Math.min(.80,cabLength*.29)
 const cabinWidth=Math.min(w*.87,d.cabinWidth)
 seatLocations.push([small?0:driverSide*cabinWidth*.28,driverZ])
 if(p.shape==='bike')seatLocations.push([0,-.55])
 else if(p.shape==='trike')seatLocations.push([-.29,-.57],[.29,-.57])
 else {
  seatLocations.push([-driverSide*cabinWidth*.28,driverZ])
  for(let row=1;row<p.rows;row++){
    const z=driverZ-row*Math.min(.89,(driverZ-cabRear-.21)/Math.max(1,p.rows-1))
    for(const offset of [-.33,0,.33]){
      if(p.id==='coupe'&&offset===0)continue
      seatLocations.push([cabinWidth*offset,z])
    }
  }
 }
 const floor=small?low+.11:low+.11
 const seatY=p.shape==='bike'?.68+d.rideHeight:p.shape==='trike'?.45+d.rideHeight:Math.max(floor+.21,belt-.24)
 const seats=seatLocations.slice(0,Math.min(Math.max(1,r.seatCount),maxSeats(p))).map(([x,z],i)=>{
  const id=i===0?'seat-driver':'seat-passenger-'+i
  const position:Vec=[x,seatY,z+Number(r.appearance.seatSlide)]
  const entryPointId=i===0?'entry-driver':'entry-passenger-'+i
  const associatedEntrance=small?entryPointId:'door-'+(i<2||p.doors===2?'front':'rear')+'-'+(x<0?'left':'right')
  return {...part(id,position),role:i===0?'driver':'passenger',seatType:p.shape==='bike'?'Saddle':p.shape==='trike'&&i>0?'Passenger bench':r.components.seat,occupantPosition:[x,seatY+.10,position[2]] as Vec,occupantRotationDegrees:[0,Number(r.appearance.seatAngle),0] as Vec,entryPointId,cameraAnchorId:i===0?'camera-driver':undefined,associatedEntrance:doors.some(d=>d.id===associatedEntrance)?associatedEntrance:entryPointId,hipPosition:[x,seatY+.10,position[2]] as Vec,headClearance:Math.max(.65,roof-seatY-.10),legPosition:[x,floor+.08,position[2]+.32] as Vec,posture:p.shape==='bike'?'rider':'seated'}
 })
 const lights=(['headlights','high-beams','drl','fog','front-indicators','taillights','brake','reverse','rear-indicators','cabin','dashboard'] as const).flatMap(kind=>{
  const rear=['taillights','brake','reverse','rear-indicators'].includes(kind), inside=kind==='cabin'||kind==='dashboard'
  return (inside||small?[0]:[-1,1]).map(side=>({...part('light-'+kind+(side===0?'':side<0?'-left':'-right'),[side*w*.365,inside?(kind==='cabin'?roof-.04:belt):kind==='fog'?low+.12:belt-.09,inside?cabFront-.21:rear?tail-.018:nose+.018]),kind,side}))
 })
 const cameras=[part('camera-driver',[seats[0].position[0],Math.min(roof-.07,seatY+.54),driverZ+.08]),part('camera-third-person',[0,h*1.45,tail-length*.74])]
 const driverX=seats[0].position[0]
 const interactionPoints=[
  ...seats.map((s,i)=>part(s.entryPointId,[Math.sign(s.position[0]||-1)*(w/2+.28),.06,s.position[2]+.25] as Vec)),
  part('exit-driver',[-w*.7,.1,driverZ]),part('fueling',[w*.52,belt,tail+.39]),
  part('steering-hand-left',[driverX-.11,belt,driverZ+.37]),part('steering-hand-right',[driverX+.11,belt,driverZ+.37]),
  part('pedal-foot',[driverX,floor+.08,driverZ+.50]),part('center-of-mass',[0,low+(belt-low)*.45,center]),
  part('collision-reference',[0,low,0]),
  ...doors.map(o=>part(o.id+'-interaction',[o.position[0],o.position[1],o.position[2]-.18])),
  ...(['pickup','van','truck','bus','bike','trike'].includes(p.shape)?[part('cargo-loading',[0,low+.14,tail-.20])]:[]),
 ]
 const attachments=[
  ...(small?[]:[part('front-bumper',[0,low+.15,nose]),part('rear-bumper',[0,low+.15,tail])]),
  ...wheels.map(o=>part('attach-'+o.id,o.position)),...doors.map(o=>part('attach-'+o.id,o.position)),...seats.map(o=>part('attach-'+o.id,o.position)),
  part('steering-wheel',[driverX,belt-.04,driverZ+.42]),part('dashboard',[driverX,belt,cabFront-.13]),part('accessory',[0,belt,center]),
  part('licence-plate',[0,low+.18,tail]),part('front-light',[0,belt-.08,nose]),part('exhaust',[w*.31,low,tail]),
  ...(p.shape==='bike'?[]:[part('roof-accessory',[0,roof,(cabFront+cabRear)/2])]),part('cargo-attachment',[0,low+.15,tail+.43])
 ]
 const overrides=new Map(r.markers.map(m=>[m.id,m]))
 const apply=<P extends Part>(values:P[])=>values.map(o=>({...o,position:overrides.get(o.id)?.position??o.position,rotation:overrides.get(o.id)?.rotation??[0,0,0] as Vec}))
 const standard=new Set([...cameras,...interactionPoints,...attachments].map(o=>o.id))
 return {p,d,w,h,nose,tail,length,center,radius,low,belt,roof,cabFront,cabRear,cabLength,floor,seatY,small,wheels,doors,seats,lights,cameras:apply(cameras),interactionPoints:apply(interactionPoints),attachments:apply([...attachments,...r.markers.filter(m=>!standard.has(m.id)).map(m=>part(m.id,m.position))])}
}
export type Layout=ReturnType<typeof layout>
const group=(parent:T.Object3D,name:string,position:Vec=[0,0,0])=>{
 const node=new T.Group();node.name=name;node.position.set(...position);parent.add(node);return node
}
const material=(colour:string|number,roughness=.67,metalness=.06)=>new T.MeshStandardMaterial({color:colour,roughness,metalness})
function mesh(parent:T.Object3D,geometry:T.BufferGeometry,mat:T.Material,position:Vec,name=''){
 const node=new T.Mesh(geometry,mat);node.position.set(...position);node.name=name;node.castShadow=true;node.receiveShadow=true;parent.add(node);return node
}
function chamferBox(x:number,y:number,z:number,bevel:number){
 const ext=[x/2,y/2,z/2]
 const inner=ext.map(n=>n-bevel)
 const output:number[]=[]
 const vertex=(signs:number[],axis:number)=>new T.Vector3(...signs.map((s,k)=>s*(k===axis?ext[k]:inner[k])) as Vec)
 const face=(points:T.Vector3[])=>{
  const n=points[1].clone().sub(points[0]).cross(points[2].clone().sub(points[0]))
  if(n.dot(points[0])<0)points.reverse()
  for(let i=1;i<points.length-1;i++)output.push(...points[0].toArray(),...points[i].toArray(),...points[i+1].toArray())
 }
 for(const axis of [0,1,2])for(const s of [-1,1]){
  const a=(axis+1)%3,b=(axis+2)%3
  const signs=[1,1,1];signs[axis]=s
  face([[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>{signs[a]=i;signs[b]=j;return vertex(signs,axis)}))
  for(const edge of [-1,1]){
   signs[a]=edge;signs[b]=-1
   const first=vertex(signs,axis),second=vertex(signs,a)
   signs[b]=1;face([first,second,vertex(signs,a),vertex(signs,axis)])
  }
 }
 for(const x of [-1,1])for(const y of [-1,1])for(const z of [-1,1])face([0,1,2].map(a=>vertex([x,y,z],a)))
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(output,3));geo.computeVertexNormals()
 return geo
}
function box(parent:T.Object3D,size:Vec,position:Vec,mat:T.Material,bevel=.035,name=''){
 const [x,y,z]=size.map(n=>Math.max(.006,n)) as Vec
 const geo=bevel>0?chamferBox(x,y,z,Math.min(bevel,x*.35,y*.35,z*.35)):new T.BoxGeometry(x,y,z)
 return mesh(parent,geo,mat,position,name)
}
function cylinder(parent:T.Object3D,r:number,depth:number,pos:Vec,mat:T.Material,axis:'x'|'y'|'z'='y',segments=20,name=''){
 const n=mesh(parent,new T.CylinderGeometry(r,r,depth,segments,1),mat,pos,name)
 if(axis==='x')n.rotation.z=pi/2
 if(axis==='z')n.rotation.x=pi/2
 return n
}
function bar(parent:T.Object3D,a:Vec,b:Vec,diameter:number,mat:T.Material,round=false,name=''){
 const av=new T.Vector3(...a),bv=new T.Vector3(...b),dist=av.distanceTo(bv),mid=av.clone().lerp(bv,.5).toArray() as Vec
 const n=round?cylinder(parent,diameter/2,dist,mid,mat,'y',8,name):box(parent,[diameter,dist,diameter],mid,mat,0,name)
 n.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),bv.sub(av).normalize())
 return n
}
function quad(parent:T.Object3D,pts:Vec[],mat:T.Material,name:string){
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pts.flat(),3));g.setIndex([0,1,2,0,2,3]);g.computeVertexNormals();return mesh(parent,g,mat,[0,0,0],name)
}
function glassMaterial(r:Recipe){
 const offsets:Record<string,number>={Clear:0,'Light tint':.15,'Dark tint':.35,Frosted:.23}
 const frost=r.components.glass==='Frosted'
 return new T.MeshStandardMaterial({color:String(r.appearance.glassColor),transparent:true,opacity:Math.min(.92,Number(r.appearance.glassOpacity)+(offsets[r.components.glass]??0)),roughness:frost?.8:.21,metalness:.13,side:T.DoubleSide,depthWrite:false})
}
type Mats=ReturnType<typeof palette>
function palette(r:Recipe){
 const a=r.appearance,c=r.components,{fade,dust}=condition(r),wear=fade*.06
 const grime=Number(a.wheelDirt??0)/100
 const muddy=(color:string)=>new T.Color(color).lerp(new T.Color('#8a6848'),grime*.66).getHex()
 const paint=new T.Color(String(a.primaryColor)).lerp(new T.Color('#bab3a9'),fade*.0052).lerp(new T.Color('#99734b'),dust*.0032)
 const rough=c.finish==='Matte'?.84:c.finish==='Gloss'?.19:c.finish==='Satin'?.53:Number(a.roughness)
 return {paint:material(paint.getHex(),Math.min(.95,rough+wear*.043),Number(a.metallic)*(1-wear*.085)),alternate:material(new T.Color(paint).lerp(new T.Color('#5b514b'),.31).getHex(),rough,.15),
  trim:material(String(a.secondaryColor),.73),dark:material('#131619',.83),metal:material('#92999f',.34,.69),accent:material(String(a.accentColor),.42,.34),rubber:material(muddy('#1b1c1d'),.93,0),tread:material(muddy('#27292a'),.86,0),
  hub:material(muddy(String(a.rimColor)),.35,.57),glass:glassMaterial(r),seat:material(new T.Color(String(a.seatColor)).lerp(new T.Color('#9b7b65'),Number(a.seatWear)*.4).getHex(),r.components.seat==='Leather'?.52:.86),stitch:material(String(a.stitchColor),.78),dash:material(String(a.dashColor),.68),carpet:material('#252321',.98),engine:material('#55585b',.63,.46)}
}
function lowerBody(parent:T.Object3D,l:Layout,m:Mats,r:Recipe){
 const {w,nose,tail,low,belt,radius}=l
 const arc=radius+.075
 const ends=(tail+nose)/2
 const wheelbase=l.d.wheelbase
 const rocker=Math.min(belt-.17,low+.09)
 const segments=r.quality==='ambient'?8:13
 const limits=[tail+.027,nose-.027]
 const steps=new Set(limits)
 for(const z of [-wheelbase/2,wheelbase/2])for(let i=0;i<=segments;i++){
  steps.add(Math.max(limits[0],Math.min(limits[1],z+Math.cos(Math.PI*i/segments)*arc)))
 }
 for(const side of [-1,1]){
  const tag=side<0?'left':'right'
  const front=l.doors.find(o=>o.id==='door-front-'+tag)
  const rear=l.doors.find(o=>o.id==='door-rear-'+tag)
  const span=l.cabLength*(l.p.doors===2?.73:l.p.doors===3?.33:.51)
  const frontCut=front?.position[2]??l.cabFront
  const rearCut=rear?l.cabRear+.04:frontCut-span
  const outline=new T.Shape()
  const points=[...steps,rearCut,rearCut+.018,frontCut-.018,frontCut].sort((a,b)=>a-b)
  const bottom=(z:number)=>{
   const offset=Math.min(Math.abs(z-wheelbase/2),Math.abs(z+wheelbase/2))
   return offset<arc?Math.max(low,radius*.82+Math.sqrt(arc*arc-offset*offset)):low
  }
  points.forEach((z,i)=>i?outline.lineTo(z,bottom(z)):outline.moveTo(z,bottom(z)))
  for(const z of points.slice().reverse())outline.lineTo(z,z>rearCut&&z<frontCut?Math.max(rocker,bottom(z)+.027):Math.max(belt-.035,bottom(z)+.027))
  outline.closePath()
  const depth=.085
  const geo=new T.ExtrudeGeometry(outline,{depth,bevelEnabled:false,steps:1,curveSegments:1})
  const skin=mesh(parent,geo,m.paint,[side*w*.475+(side===1?0:depth),0,0],'body_side_'+tag)
  skin.rotation.y=-pi/2
 }
 box(parent,[w*.69,.14,l.length*.89],[0,low+.03,ends],m.dark,.048,'chassis_rails')
 for(const [z,tag] of [[nose-.086,'front'],[tail+.080,'rear']] as const){
  box(parent,[w*.91,belt-low-.11,.16],[0,(low+belt)/2+.04,z],m.paint,.061,'body_'+tag)
 }
 const cabinFinish=r.components.sides==='Two-tone'?m.alternate:m.paint
 for(const s of [-1,1]){
  const x=s*w*.479
  box(parent,[.052,.043,Math.max(.17,l.d.wheelbase-arc*2-.08)],[x,low+.112,0],cabinFinish,.012,'rocker_trim')
  const skirt=r.components.skirts==='Step rail'||r.accessories.includes('Side steps')
  if(skirt||r.components.skirts==='Sport sill')box(parent,[skirt?.14:.08,.08,l.d.wheelbase*.61],[s*w*.51,low+.07,0],m.trim,.026,'side_skirt')
  const fender=r.components.fenders!=='Smooth'||r.components.body==='Trail'||l.p.shape==='utility'
  for(const wheel of l.wheels.filter(q=>Math.sign(q.position[0])===s)){
   const flares=group(parent,'wheel_arch')
   const n=r.quality==='ambient'?7:11
   for(let i=0;i<n;i++){
    const a=i*pi/n,b=(i+1)*pi/n,rr=arc+.025
    const pos=(t:number):Vec=>[s*w*(fender?.50:.478),Math.max(low,radius*.82+Math.sin(t)*rr),wheel.position[2]+Math.cos(t)*rr]
    bar(flares,pos(a),pos(b),fender?.083:.037,fender?m.trim:m.paint)
    if(r.components.fenders==='Rivet flare'&&i%2===0)cylinder(flares,.011,.011,[s*w*.534,pos(a)[1],pos(a)[2]],m.metal,'x',8)
   }
   if(r.accessories.includes('Mudguards'))box(parent,[.22,.24,.033],[wheel.position[0],low+.08,wheel.position[2]-arc-.03],m.rubber,.016)
  }
 }
 for(const front of [true,false]){
  const option=r.components[front?'frontBumper':'rearBumper']
  const z=front?nose:tail, sign=front?1:-1
  const mat=option==='Factory'?m.trim:option==='Sport lip'?m.alternate:m.dark
  box(parent,[w*.95,option==='Sport lip'?.13:.24,.19],[0,low+.16,z-sign*.045],mat,.07,front?'bumper_front':'bumper_rear')
  box(parent,[w*.50,.065,.095],[0,low+.12,z+sign*.048],m.metal,.029)
  for(const s of [-1,1])box(parent,[.21,.108,.069],[s*w*.375,low+.20,z+sign*.043],m.dark,.027)
  if(r.components[front?'front':'rear']!=='Standard')box(parent,[w*.57,.14,.09],[0,belt-.24,z+sign*.052],m.alternate,.022)
 }
 const grille=r.components.grille
 const noseY=belt-.102
 box(parent,[w*.59,.204,.07],[0,noseY,nose+.002],m.dark,.046,'grille')
 const count=grille==='Vertical'?11:grille==='Horizontal'?4:7
 for(let i=0;i<count;i++){
  const delta=i/(count-1)-.5
  box(parent,grille==='Vertical'?[.022,.148,.021]:[w*.53,.009,.021],[grille==='Vertical'?delta*w*.49:0,noseY+(grille==='Vertical'?0:delta*.15),nose+.045],m.metal,.004)
 }
 box(parent,[.12,.06,.025],[0,noseY+.006,nose+.062],m.accent,.014,'kala_badge')
 box(parent,[.31,.10,.025],[0,low+.23,tail-.153],m.metal,.01,'registration_plate')
 if(r.accessories.includes('Bull bar')||r.components.frontBumper==='Trail guard'){
  for(const s of [-1,1])bar(parent,[s*w*.34,low+.11,nose+.10],[s*w*.29,belt+.012,nose+.12],.049,m.dark,true)
  for(const y of [low+.28,belt+.012])bar(parent,[-w*.34,y,nose+.13],[w*.34,y,nose+.13],.045,m.dark,true)
 }
}
function cabin(parent:T.Object3D,l:Layout,m:Mats,r:Recipe){
 const {w,roof,belt,cabFront:f,cabRear:b,cabLength:len,low}=l
 const bodyStyle=r.components.body
 const d=r.dimensions
 const rw=Math.min(w*.475,d.cabinWidth*.54)*(bodyStyle==='Street'?.94:1)
 const utility=l.p.shape!=='car'
 const topFront=f-Math.min(utility?.40:.53,len*.24), topRear=b+Math.min(utility?.12:.34,len*.19)
 const topY=Math.min(roof-.10,belt+d.cabinHeight)
 const roofHeight=Math.max(.12,roof-topY)
 const topFrontEdge=Math.max(topRear+.05,topFront), topLen=topFrontEdge-topRear
 const top=group(parent,'roof')
 const sun=r.components.roof!=='Factory'
 if(sun){
  const openingWidth=rw*(r.components.roof==='Panoramic'?1.32:1.03)
  for(const s of [-1,1])box(top,[rw-openingWidth/2,roofHeight,topLen],[s*(rw+openingWidth/2)/2,roof-roofHeight/2,(topFrontEdge+topRear)/2],m.paint,.045)
  box(top,[openingWidth,roofHeight*.42,topLen*.94],[0,roof-roofHeight*.55,(topFrontEdge+topRear)/2],m.glass,.035,'sunroof')
 } else box(top,[rw*2,roofHeight,topLen],[0,roof-roofHeight/2,(topFrontEdge+topRear)/2],bodyStyle==='Touring'?m.alternate:m.paint,.07,'roof_skin')
 if(r.quality!=='ambient')box(top,[rw*1.89,.045,topLen*.92],[0,topY-.015,(topFrontEdge+topRear)/2],m.carpet,.025,'headliner')
 const glazing=group(parent,'windows')
 const glassLow=belt+.025
 quad(glazing,[[-w*.442,glassLow,f], [w*.442,glassLow,f],[rw*.93,topY,topFrontEdge],[-rw*.93,topY,topFrontEdge]],m.glass,'windscreen_front')
 const hatch=['utility','bus'].includes(l.p.shape)||['hatchback','wagon'].includes(l.p.id)
 if(!hatch&&!['van','truck'].includes(l.p.shape))quad(glazing,[[w*.43,glassLow,b],[-w*.43,glassLow,b],[-rw*.93,topY,topRear],[rw*.93,topY,topRear]],m.glass,'windscreen_rear')
 for(const s of [-1,1]){
  bar(glazing,[s*w*.453,belt,f+.006],[s*rw,topY,topFrontEdge],.085,m.paint,false,'pillar_a')
  if(!hatch)bar(glazing,[s*w*.453,belt,b],[s*rw,topY,topRear],.09,m.paint,false,'pillar_c')
  const seam=l.doors.find(o=>o.id==='door-rear-'+(s<0?'left':'right'))
  if(seam)bar(glazing,[s*w*.46,belt,seam.position[2]],[s*rw,topY,seam.position[2]-.055],.065,m.trim)
  if(l.p.doors<4&&l.p.doors!==3)quad(glazing,[[s*w*.465,glassLow,b],[s*w*.465,glassLow,b+len*.26],[s*rw,topY,b+len*.26],[s*rw,topY,topRear]],m.glass,'quarter_window')
  if(['van','truck'].includes(l.p.shape)){
   const rearEdge=l.p.shape==='truck'?b:l.tail+.045
   box(parent,[.085,roof-belt,Math.max(.08,(l.p.shape==='truck'?l.cabFront-l.cabLength*.63:b+len*.55)-rearEdge)],[s*w*.471,(roof+belt)/2,(rearEdge+(l.p.shape==='truck'?l.cabFront-l.cabLength*.63:b+len*.55))/2],m.paint,.045,'cargo_side')
  }
 }
 box(parent,[d.cabinWidth,.095,len],[0,low+.08,(f+b)/2],m.carpet,.035,'cabin_floor')
 if(l.p.shape==='pickup'||l.p.shape==='truck'){
  const far=l.tail+.08,near=b-.02
  box(parent,[w*.93,.12,near-far],[0,low+.17,(far+near)/2],m.trim,.035,'cargo_bed')
  for(const s of [-1,1])box(parent,[.12,.33,near-far],[s*w*.445,belt-.15,(far+near)/2],m.paint,.041,'bed_wall')
  for(let i=0;i<7;i++) box(parent,[.037,.023,near-far-.09],[w*(i-3)*.11,low+.236,(far+near)/2],m.dark,.007)
 }
 if(r.accessories.includes('Roof rails')||r.accessories.includes('Roof rack')){
  for(const s of [-1,1]){
   const x=s*rw*.77
   for(const z of [topRear+.14,topFrontEdge-.16])box(top,[.076,.09,.13],[x,roof+.023,z],m.dark,.025)
   bar(top,[x,roof+.08,topFrontEdge-.13],[x,roof+.08,topRear+.12],.050,m.dark,true)
  }
  if(r.accessories.includes('Roof rack'))for(let i=1;i<5;i++){
   const z=topRear+topLen*i/5;bar(top,[-rw*.78,roof+.10,z],[rw*.78,roof+.10,z],.045,m.metal)
  }
 }
 if(r.accessories.includes('Light bar'))box(top,[rw*1.5,.074,.10],[0,roof+.074,topFrontEdge-.07],m.metal,.024,'roof_lightbar')
 if(r.accessories.includes('Spoiler')||r.components.boot==='Ducktail'){
  for(const s of [-1,1])box(parent,[.085,.13,.14],[s*w*.28, hatch?roof-.04:belt+.11,l.tail+.18],m.trim,.012)
  box(parent,[w*.82,.056,.24],[0,hatch?roof+.034:belt+.20,l.tail+.15],m.trim,.028,'spoiler')
 }
}
function smallVehicle(parent:T.Object3D,l:Layout,m:Mats,r:Recipe){
 const {p,w,low,roof,belt,tail,nose}=l
 if(p.shape==='bike'){
  const front=l.wheels[0],rear=l.wheels[1]
  bar(parent,[0,low+.18,rear.position[2]],[0,.78,.34],.12,m.dark,true,'frame')
  bar(parent,[0,.45,-.37],[0,.43,.42],.13,m.dark,true)
  box(parent,[w*.54,.29,.52],[0,.72,.27],m.paint,.13,'fuel_tank')
  box(parent,[w*.48,.29,.36],[0,.42,.03],m.engine,.095,'engine_block')
  for(let i=0;i<5;i++)box(parent,[w*.49,.021,.28],[0,.35+i*.044,.06],m.metal,.005)
  const fork=group(parent,'fork',front.position)
  for(const s of [-1,1]){
   bar(fork,[s*.11,0,0],[s*.13,.59,-.24],.052,m.metal,true)
   bar(parent,[s*.13,.34,.15],[s*.27,.34,.15],.045,m.dark,true,'footrest')
   box(parent,[.075,.08,.50],[s*.21,.39,-.54],m.metal,.032,'motorcycle_exhaust')
  }
  box(parent,[.24,.095,.34],[0,.50,nose-.22],m.paint,.043,'front_mudguard')
  box(parent,[.29,.085,.42],[0,.54,tail+.18],m.paint,.041,'rear_mudguard')
  if(r.accessories.includes('Cargo carrier'))box(parent,[.43,.095,.31],[0,.73,tail+.14],m.trim,.021,'cargo_carrier')
 } else {
  box(parent,[w*.93,.15,1.27],[0,low+.07,-.4],m.trim,.040,'passenger_floor')
  box(parent,[w*.89,.38,.69],[0,low+.29,tail+.39],m.paint,.11,'rear_passenger_shell')
  box(parent,[w*.58,.52,.41],[0,belt-.08,nose-.20],m.paint,.11,'narrow_front_cowl')
  box(parent,[.26,.091,.37],[0,.56,nose-.20],m.paint,.04,'front_mudguard')
  box(parent,[w*.95,.12,1.67],[0,roof-.06,-.19],m.trim,.051,'canopy')
  for(const s of [-1,1]){
   bar(parent,[s*w*.40,low+.12,tail+.18],[s*w*.42,roof-.09,tail+.32],.055,m.trim,true)
   bar(parent,[s*w*.29,belt-.18,nose-.30],[s*w*.40,roof-.09,.54],.048,m.trim,true)
   if(r.accessories.includes('Side curtains'))box(parent,[.027,.41,.51],[s*w*.466,roof-.26,-.63],m.trim,.014,'side_curtain')
  }
  quad(parent,[[-w*.28,belt-.05,nose-.31],[w*.28,belt-.05,nose-.31],[w*.39,roof-.13,.54],[-w*.39,roof-.13,.54]],m.glass,'tricycle_windscreen')
 }
}
function wheel(parent:T.Object3D,data:Layout['wheels'][number],m:Mats,r:Recipe){
 const steering=group(parent,data.nodeName+'_steer',data.position)
 const pivot=group(steering,data.nodeName)
 const {radius,width}=data
 const density=r.quality==='ambient'?14:r.quality==='hero'?36:20
 const {pattern:tyre,design:option,wearPercent,sidewall}=data
 const remaining=1-wearPercent/100
 pivot.userData={tyre,design:option,wearPercent,sidewall}
 const thick=Number(r.dimensions.tyreThickness)+(tyre==='Mud terrain'?.05:tyre==='Sport'?-.06:0)
 const rim=radius*(1-thick), side=Math.sign(data.position[0])||1
 const coords=[[-width*.49,rim],[-width*.51,radius*.85],[-width*.43,radius*.961],[-width*.24,radius],[width*.27,radius],[width*.45,radius*.96],[width*.52,radius*.84],[width*.50,rim]]
 const geo=new T.LatheGeometry(coords.map(([x,y])=>new T.Vector2(y,x)),density)
 geo.rotateZ(-pi/2);mesh(pivot,geo,m.rubber,[0,0,0],'tyre')
 cylinder(pivot,rim,width*.92,[0,0,0],m.dark,'x',density,'rim_barrel')
 for(const x of data.position[0]===0?[-1,1]:[side]){
  const fx=x*width*.506
  if(sidewall!=='Black'){
   const band=new T.TorusGeometry((rim+radius)*.5,Math.min((radius-rim)*.18,radius*(sidewall==='Ivory band'?.041:.018)),6,density)
   band.rotateY(pi/2)
   mesh(pivot,band,material(sidewall==='Ivory band'?'#f3e8ce':sidewall==='Red line'?'#ca3a2e':'#e2b14e',.8),[x*width*.514,0,0],'sidewall_band')
  }
  const lip=new T.TorusGeometry(rim*.94,radius*.028,r.quality==="hero"?6:4,density);lip.rotateY(pi/2)
  mesh(pivot,lip,m.hub,[fx,0,0],'rim_lip')
  if(option==='Steel'||option==='Disc'||option==='Commercial')cylinder(pivot,rim*.79,.028,[fx,0,0],m.hub,'x',density,'steel_disc')
  const n=({'Factory alloy':6,Steel:8,'Five-spoke':5,Mesh:14,Turbine:10,Luxury:9,Rally:4,Trail:5,Commercial:6,Disc:0,'Split spoke':12,Wire:16} as Record<string,number>)[option]??6
  for(let i=0;i<n;i++){
   const a=i/n*pi*2
   if(['Commercial','Steel'].includes(option))cylinder(pivot,rim*.113,.020,[fx+x*.017,Math.cos(a)*rim*.62,Math.sin(a)*rim*.62],m.dark,'x',8)
   else bar(pivot,[fx,Math.cos(a+.19)*rim*.25,Math.sin(a+.19)*rim*.25],[fx,Math.cos(a)*rim*.91,Math.sin(a)*rim*.91],rim*(n>9?.093:.17),m.hub)
  }
  if(!(Number(r.appearance.condition)>=5&&data.nodeName.endsWith('rear_right')))cylinder(pivot,rim*.295,.037,[fx+x*.015,0,0],m.metal,'x',density,'hubcap')
  for(let i=0;i<5;i++){const a=i*2*pi/5;cylinder(pivot,rim*.034,.018,[fx+x*.035,Math.cos(a)*rim*.17,Math.sin(a)*rim*.17],m.dark,'x',6)}
 }
 if(r.quality!=='ambient'&&tyre!=='Slick'&&remaining>.001){
  const count=['All terrain','Mud terrain','Winter'].includes(tyre)?(r.quality==='hero'?22:16):14
  for(let i=0;i<count;i++){
   const a=i*2*pi/count
   const split=['Winter','All terrain','Mud terrain'].includes(tyre)
   const height=radius*remaining*({Road:.022,Touring:.018,Sport:.013,'Mud terrain':.06,Commercial:.035}[tyre]??.042)
   for(const offset of split?[-1,1]:[0]){
    const t=a+offset*.031,d=radius+height*.4
    const lug=box(pivot,[width*(split?.34:.72),height,radius*(tyre==='Commercial'?.17:.108)],[width*offset*.18,d*Math.cos(t),d*Math.sin(t)],m.tread,0,'tread_block')
    lug.rotation.order='XYZ';lug.rotation.x=t;lug.rotation.y=offset*.38+(tyre==='Sport'?.22:0)
   }
  }
 }
}
export type Motion={node:T.Object3D;axis:Vec;target:number;sliding:boolean;closed:Vec}
function openings(parent:T.Object3D,l:Layout,m:Mats,r:Recipe){
 const {w,belt,low,roof,cabFront:f,cabRear:b,cabLength:len,nose,tail}=l
 const topY=Math.min(roof-.10,belt+l.d.cabinHeight)
 const topFront=f-Math.min(l.p.shape==='car'?.53:.40,len*.24)
 const motions:Record<string,Motion>={}
 for(const door of l.doors){
  const pivot=group(parent,door.nodeName,door.position)
  motions[door.id]={node:pivot,axis:door.rotationAxis,target:door.movementType==='sliding'?door.openDistance:rad(door.openAngleDegrees),sliding:door.movementType==='sliding',closed:door.position}
  if(door.id.startsWith('door-')){
   const s=Math.sign(door.position[0]),isFront=door.id.includes('front')
   const frontLen=len*(l.p.doors===2?.73:l.p.doors===3?.33:.51)
   const depth=isFront?frontLen:Math.max(.24,door.position[2]-b-.045)
   const height=Math.min(.50,belt-low-.095)
   const panel=r.components.sides==='Two-tone'||(Number(r.appearance.condition)>4&&door.id==='door-rear-right')?m.alternate:m.paint
   const outline=new T.Shape()
   const start=-depth+.025,end=-.025
   outline.moveTo(start,-.020);outline.lineTo(end,-.020)
   for(let i=0;i<=12;i++){
    const z=end+(start-end)*i/12
    const offset=Math.min(Math.abs(door.position[2]+z-l.d.wheelbase/2),Math.abs(door.position[2]+z+l.d.wheelbase/2))
    const rr=l.radius+.074
    const arc=offset<rr?l.radius*.82+Math.sqrt(rr*rr-offset*offset)-belt:-height
    outline.lineTo(z,Math.min(-.067,Math.max(-height,arc+.014)))
   }
   outline.closePath()
   const geo=new T.ExtrudeGeometry(outline,{depth:.070,bevelEnabled:true,bevelSize:.007,bevelThickness:.006,bevelSegments:1,steps:1})
   const panelMesh=mesh(pivot,geo,panel,[.034,0,0],'door_panel');panelMesh.rotation.y=-pi/2
   // Stains are door-local so they follow the door through its animation.
   const {rust,scratches}=condition(r)
   const face=s>0?.042:-.044
   for(const [severity,chip] of [[rust,true],[scratches,false]] as const){
    if(!severity)continue
    const stain=material(chip?'#873f21':'#d7cebe',chip?.91:.49)
    const count=Math.ceil(severity/(r.quality==='ambient'?38:14))
    for(let i=0;i<count;i++){
     const q=(Math.sin(i*41.2+s*3.17+(chip?1:0))+1)/2
     const z=-depth*(.22+.55*q)
     const offset=Math.abs(Math.abs(door.position[2]+z)-l.d.wheelbase/2),rr=l.radius+.074
     const clearance=offset<rr?belt-l.radius*.82-Math.sqrt(rr*rr-offset*offset)-.03:height
     if(clearance<.115)continue
     const y=-Math.min(clearance-.044,height*(chip?.64+q*.21:.31+((i%3)*.09)))
     const size=(.4+severity*.006)*(.7+q*.4)
     const node=chip?mesh(pivot,new T.IcosahedronGeometry(.038*size),stain,[face,y,z],'rust_chip'):
       box(pivot,[.002,.005*size,Math.min(.36*size,depth*.3)],[face,y,z],stain,0,'paint_scratch')
     if(chip)node.scale.set(.041,.74,1.62)
     node.rotation.x=(q-.5)*.41
    }
   }
   box(pivot,[.049,height*.43,depth-.087],[-s*.053,-height*.27,-depth*.51],m.dash,.023,'door_card')
   box(pivot,[.038,.035,.157],[s*.047,-.092,-depth+.13],m.dark,.011,'door_handle')
   const sideWindow=group(pivot,'window_'+door.nodeName)
   motions['window-'+door.id]={node:sideWindow,axis:[0,1,0],target:-(topY-belt)*.94,sliding:true,closed:[0,0,0]}
   const taper=Math.max(.043,(f-topFront)-.066)
   const x=-s*Math.max(.027,w*.024)
   if(l.p.shape!=='van'||isFront)quad(sideWindow,[[0,.025,-.024],[0,.025,-depth+.019],[x,topY-belt-.014,-depth+.034],[x,topY-belt-.014,isFront?-taper:-.07]],m.glass,'side_glass')
   bar(pivot,[0,.022,-depth+.025],[x,topY-belt,-depth+.037],.049,m.trim)
   if(isFront){
    bar(pivot,[s*.008,.027,-.05],[s*.15,.092,-.15],.066,m.dark)
    box(pivot,[.21,.107,.12],[s*.17,.10,-.146],m.trim,.034,'mirror')
    box(pivot,[.151,.072,.015],[s*.185,.10,-.209],m.metal,.017,'mirror_glass')
   }
  }else if(door.id==='bonnet'){
   const length=nose-f
   box(pivot,[w*.92,.105,length-.07],[0,.012,length*.51],m.paint,.051,'bonnet_skin')
   if(r.components.bonnet!=='Flat'||r.components.body==='Trail'||l.p.shape==='utility'){
    box(pivot,[w*.64,.054,length*.77],[0,.055,length*.45],r.components.bonnet==='Vented'?m.alternate:m.paint,.043,'bonnet_centre')
    if(r.components.bonnet==='Vented')for(let i=0;i<5;i++)box(pivot,[w*.31,.015,.029],[0,.096,length*(.35+i*.085)],m.dark,.008)
   }
  }else if(door.id==='tailgate'){
   box(pivot,[w*.93,belt-low-.11,.105],[0,(belt-low-.11)*.50,0],m.paint,.033,'tailgate_panel')
  }else if(door.id.startsWith('cargo-')){
   const side=Math.sign(door.position[0]),doorH=roof-low-.18
   box(pivot,[w*.45,doorH,.102],[-side*w*.223,low+.08+doorH*.5-belt,0],m.paint,.043,'cargo_door_panel')
   box(pivot,[.13,.063,.043],[-side*w*.347,-.07,-.07],m.trim,.011,'cargo_handle')
  }else if(door.position[1]>belt+.1){
   const dh=door.position[1]-belt
   const glass=group(pivot,'window_boot')
   motions['window-boot']={node:glass,axis:[0,1,0],target:-dh*.90,sliding:true,closed:[0,0,0]}
   quad(glass,[[-w*.41,-dh,.025],[w*.41,-dh,.025],[w*.405,0,.13],[-w*.405,0,.13]],m.glass,'rear_window')
   for(const s of [-1,1])bar(pivot,[s*w*.444,-dh,.03],[s*w*.433,0,.14],.081,m.paint)
   box(pivot,[w*.91,.115,.17],[0,-dh-.053,.023],m.paint,.034,'boot_latch_panel')
  }else {
   box(pivot,[w*.91,.103,Math.max(.18,b-tail)],[0,.015,Math.max(.18,b-tail)*.48],m.paint,.038,'deck_lid')
   if(r.components.boot==='Utility')box(pivot,[w*.54,.095,.16],[0,.093,.22],m.trim,.025)
  }
 }
 return motions
}
function interior(parent:T.Object3D,l:Layout,m:Mats,r:Recipe){
 const {w,belt,floor,cabFront,small,p,seatY}=l
 const driver=l.seats[0], steer=l.attachments.find(a=>a.id==='steering-wheel')!
 const dashboard=group(parent,'dashboard')
 const dashStyle=r.components.dash
 const dashZ=cabFront-.18
 if(!small){
  box(dashboard,[w*.88,.145,.40],[0,belt-.025,dashZ],m.dash,.066,'dashboard_shell')
  box(dashboard,[w*.81,.039,.057],[0,belt-.032,dashZ-.204],dashStyle==='Luxury'?m.accent:m.metal,.012,'dashboard_inlay')
  box(dashboard,[w*.22,.13,.17],[w*.26*(r.rightHand?-1:1),belt-.12,dashZ-.098],m.trim,.022,'glove_compartment')
  box(dashboard,[.21,.20,Math.min(.70,l.cabLength*.29)],[0,floor+.16,driver.position[2]],m.dash,.045,'centre_console')
  for(const s of [-1,1])for(let i=0;i<4;i++)box(dashboard,[.12,.008,.023],[s*w*.367,belt+.01-i*.022,dashZ-.217],m.dark,.003,'air_vent')
  if(dashStyle==='Digital'||dashStyle==='Luxury'||r.accessories.includes('Radio'))box(dashboard,[.24,.094,.04],[0,belt+.093,dashZ-.15],material('#284a54',.30),.013,'infotainment')
 }
 const names=['speedometer','tachometer','fuel_gauge','temperature_gauge','warning_indicators','gear_indicator']
 const num=r.quality==='ambient'?2:names.length
 for(let i=0;i<names.length;i++){
  const pos:Vec=[driver.position[0]+(i-(names.length-1)/2)*.045,small?belt+.045:belt+.092,small?driver.position[2]+.55:dashZ-.153]
  const gauge=group(dashboard,names[i],pos)
  if(i>=num)continue
  const digital=dashStyle==='Digital'||dashStyle==='Luxury'
  if(digital)box(gauge,[.047,.040,.023],[0,0,0],material('#21505a',.35),.009)
  else {
   cylinder(gauge,i<2?.028:.018,.023,[0,0,0],m.dark,'z',12)
   const needle=group(gauge,names[i]+'_needle',[0,0,-.014])
   const n=box(needle,[.004,.018,.003],[.003,.006,0],m.accent,0);n.rotation.z=-.46
  }
 }
 const steering=group(parent,small?'handlebars':'steering_wheel',small?[0,seatY+.24,driver.position[2]+.46]:steer.position)
 const steeringStyle=r.components.steering, wide=steeringStyle==='Commercial'?1.18:steeringStyle==='Compact'?.84:1
 if(small){
  for(const s of [-1,1]){
   bar(steering,[0,-.028,0],[s*.29*wide,.065,-.035],.039,m.metal,true)
   bar(steering,[s*.25*wide,.056,-.030],[s*.39*wide,.078,-.041],.055,m.rubber,true,'handlebar_grip')
   bar(steering,[s*.27,.062,-.025],[s*.34,.21,.015],.024,m.metal,true)
   box(steering,[.13,.072,.033],[s*.38,.23,.005],m.trim,.020,'rider_mirror')
  }
 }else {
  const size=.163*wide
  mesh(steering,new T.TorusGeometry(size,.021,7,r.quality==='ambient'?14:24),steeringStyle==='Luxury'?m.seat:m.rubber,[0,0,0],'steering_rim')
  const spokes=steeringStyle==='Sport'?3:steeringStyle==='Classic'?2:4
  for(let i=0;i<spokes;i++){
   const a=i/spokes*2*pi;bar(steering,[0,0,0],[Math.cos(a)*size,Math.sin(a)*size,0],.042,m.trim)
  }
  box(steering,[.112,.087,.075],[0,0,-.015],m.dash,.030,'steering_hub')
  const controls=group(parent,'driving_controls')
  const gears=r.components.shift
  for(const [i,n] of ['accelerator','brake',...(gears==='Manual'?['clutch']:[])].entries()){
   const pedal=box(controls,[.053,.088,.021],[driver.position[0]+(.081-i*.078),floor+.17,driver.position[2]+.54],m.metal,.007,n);pedal.rotation.x=-.38
  }
  bar(controls,[0,floor+.21,driver.position[2]+.13],[gears==='Manual'?.024:0,floor+.36,driver.position[2]+.20],.032,m.metal,true,'gear_selector')
  box(controls,[.068,.052,gears==='Manual'?.069:.13],[.025,floor+.36,driver.position[2]+.2],m.dark,.024,'gear_knob')
  bar(controls,[.10,floor+.23,driver.position[2]-.13],[.11,floor+.28,driver.position[2]+.09],.039,m.dark,true,'handbrake')
  box(parent,[.21,.078,.025],[0,l.roof-.19,l.cabFront-.35],m.metal,.016,'rearview_mirror')
 }
 for(const [i,data] of l.seats.entries()){
  const seat=group(parent,data.nodeName,data.position)
  seat.rotation.y=rad(data.occupantRotationDegrees[1])
  const style=data.seatType, bucket=style==='Bucket', bench=style==='Bench'||style==='Passenger bench'
  const width=p.shape==='bike'?.24:p.shape==='trike'?.40:w*(i<2?.252:.231)
  const depth=small?.31:bench?.40:.37
  const up=small?(p.shape==='trike'&&i>0?.27:0):style==='Folding'?.29:.40
  box(seat,[width*.86,.16,depth*.85],[0,-.14,0],m.dark,.027,'seat_rails')
  box(seat,[width,.104,depth],[0,0,0],m.seat,bucket?.032:.046,'seat_cushion')
  if(up){
   const back=box(seat,[width,up,.116],[0,up*.44,-depth*.46],m.seat,.043,'seat_backrest');back.rotation.x=-.12
   if(!bench&&r.appearance.headrest!=='None'&&r.quality!=='ambient')box(seat,[width*(r.appearance.headrest==='Wide'?.77:.60),.106,.089],[0,up+.008,-depth*.49],m.seat,.033,'headrest')
  }
  if(r.quality!=='ambient')for(const side of [-1,1]){
   box(seat,[bucket?.071:.025,bucket?.053:.008,depth*.88],[side*width*.393,.051,0],bucket?m.seat:m.stitch,.005)
   if(up&&style==='Luxury')box(seat,[.010,up*.76,.011],[side*width*.33,up*.49,-depth*.46+.058],m.stitch,.004)
  }
  if(r.accessories.includes('Seat covers'))box(seat,[width*.72,.019,depth*.78],[0,.057,0],m.accent,.009,'seat_cover')
 }
 const ornaments:Record<string,[Vec,Vec,T.Material]> = {
  'Mirror ornament':[[.033,.14,.029],[0,l.roof-.32,l.cabFront-.35],m.accent],
  'Phone holder':[[.095,.147,.035],[.15,belt+.125,dashZ],m.dark],
  'Dash decoration':[[.096,.075,.092],[-.16,belt+.08,dashZ+.11],m.accent],
  'Air freshener':[[.077,.105,.017],[.095,l.roof-.34,l.cabFront-.36],m.accent],
  'Floor mats':[[w*.65,.023,.30],[0,floor+.028,driver.position[2]+.39],m.rubber],
  'Speakers':[[.135,.12,.043],[.33,belt-.20,dashZ-.18],m.metal],
  'Radio':[[.165,.081,.041],[0,belt-.085,dashZ-.228],m.dark],
  'Charging cable':[[.018,.047,.23],[.075,floor+.25,driver.position[2]+.17],m.accent],
  'Passenger handles':[[w*.60,.046,.048],[0,l.roof-.17,l.cabRear+.52],m.metal],
  'Luggage rack':[[w*.67,.049,.42],[0,l.roof-.29,l.cabRear+.35],m.metal],
  'Bottle':[[.061,.12,.063],[.078,floor+.27,driver.position[2]-.03],m.glass]
 }
 for(const [key,[size,pos,mat]] of Object.entries(ornaments))if(r.accessories.includes(key)&&(!small||['Bottle','Passenger handles'].includes(key)))box(parent,size,pos,mat,.016,key.toLowerCase().replaceAll(' ','_'))
 return steering
}
function lighting(parent:T.Object3D,l:Layout,m:Mats,r:Recipe){
 const dims:Record<string,[number,number,number]>={headlights:[.24,.136,.09],'high-beams':[.08,.059,.094],drl:[.21,.020,.092],fog:[.09,.071,.07],'front-indicators':[.061,.046,.095],taillights:[.24,.117,.09],brake:[.132,.038,.097],reverse:[.067,.039,.098],'rear-indicators':[.071,.030,.098],cabin:[.13,.024,.09],dashboard:[.17,.013,.032]}
 const signatures:Record<string,number>={headlights:0xf3e5c8,'high-beams':0xe3edff,drl:0xedf8ff,fog:0xffe1ae,'front-indicators':0xffa62e,taillights:0xad2924,brake:0xfa3128,reverse:0xf7f4d9,'rear-indicators':0xff9e34,cabin:0xeaceaa,dashboard:0x5384b4}
 const materials:Record<string,T.MeshStandardMaterial[]>={}
 for(const d of l.lights){
  const {side,kind}=d
  const base=['headlights','taillights'].includes(kind)
  const position=[...d.position] as Vec, shape=r.components.lights
  if(kind==='drl')position[1]+=.052
  if(kind==='front-indicators'){position[0]+=side*.092;position[1]-=.022}
  if(kind==='rear-indicators'){position[0]+=side*.088;position[1]+=.025}
  if(kind==='brake')position[1]+=.027
  if(kind==='reverse'){position[0]-=side*.074;position[1]-=.027}
  if(kind==='high-beams')position[0]-=side*.064
  const node=group(parent,d.nodeName,position)
  const mat=new T.MeshStandardMaterial({color:signatures[kind],emissive:signatures[kind],emissiveIntensity:base?.21:0,metalness:.19,roughness:.28})
  ;(materials[kind]??=[]).push(mat)
  if(base){
   const size=dims[kind]
   box(node,[size[0]+.072,size[1]+.054,.082],[0,0,-Math.sign(position[2])*.026],m.dark,.031,'light_housing')
   if(shape==='Round'||shape==='Twin round'||l.p.shape==='bike'){
    cylinder(node,shape==='Twin round'?.052:.069,.081,[shape==='Twin round'?.064:0,0,.017*Math.sign(position[2])],mat,'z',20,'lens')
    if(shape==='Twin round')cylinder(node,.052,.081,[-.064,0,.017*Math.sign(position[2])],mat,'z',20,'secondary_lens')
   }else {
    box(node,shape==='LED bar'?[.264,.057,.090]:shape==='Vertical'?[.115,.151,.09]:size,[0,0,0],mat,.028,'lens')
    if(shape==='Split LED')box(node,[.23,.012,.098],[0,0,0],m.dark,.003,'lens_divider')
   }
   if(Number(r.appearance.condition)>=5&&side===1&&r.quality!=='ambient'){
    const z=Math.sign(position[2])*.049;bar(node,[-.071,.047,z],[.042,-.049,z],.008,m.dark)
   }
  }else box(node,dims[kind],[0,0,Math.sign(position[2])*.052],mat,.012,'light_element')
 }
 return materials
}
function markings(parent:T.Object3D,l:Layout,r:Recipe){
 if(typeof document==='undefined')return
 for(const d of r.decals){
  if(!d.text.trim())continue
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=128
  const ctx=canvas.getContext('2d')!
  ctx.font='bold 76px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle=d.colour;ctx.fillText(d.text.slice(0,60),256,65,490)
  const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace
  const mat=new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,alphaTest:.07,polygonOffset:true,polygonOffsetFactor:-2,side:T.DoubleSide})
  const pivot=group(parent,'decal_'+d.id)
  const z=d.x*l.length*.35, y=l.belt-.15+d.y*.43
  if(d.surface==='left'||d.surface==='right'){
   const sign=d.surface==='left'?-1:1;pivot.position.set(sign*l.w*.507,y,z);pivot.rotation.y=sign*pi/2
  }else if(d.surface==='bonnet'){
   pivot.position.set(d.x*l.w*.35,l.belt+.116,(l.nose+l.cabFront)/2+d.y*.22);pivot.rotation.x=-pi/2
  }else {
   pivot.position.set(d.x*l.w*.35,y,d.surface==='front'?l.nose+.103:l.tail-.163);pivot.rotation.y=d.surface==='rear'?pi:0
  }
  const node=mesh(pivot,new T.PlaneGeometry(d.scale,d.scale/4),mat,[0,0,0],'marking');node.rotation.z=rad(d.rotation)
 }
}
function accents(parent:T.Object3D,l:Layout,m:Mats,r:Recipe){
 const wear=condition(r).dust*.066
 if(wear>0&&!l.small){
  const dust=material(wear>4?'#725440':'#8e754f',.98,0)
  for(const s of [-1,1])for(let i=0;i<wear*3;i++){
   const z=(Math.sin(i*17.193+s)*.5)*(l.d.wheelbase*.56)
   const y=l.low+.10+(Math.cos(i*14.36)*.5+.5)*.15
   const n=box(parent,[.014,.012+(i%4)*.008,.038+(i%3)*.030],[s*l.w*.478,y,z],i%3===0?m.alternate:dust,0,'weathering');n.rotation.x=Math.sin(i)*.34
  }
 }
 if(r.accessories.includes('Spare wheel')&&!l.small&&l.p.shape!=='truck'){
  const data={...l.wheels[0],nodeName:'spare_wheel',position:[0,l.belt+.16,l.tail-.164] as Vec,radius:l.radius*.83}
  const mount=group(parent,'spare_mount',data.position)
  mount.rotation.y=pi/2;wheel(mount,{...data,position:[0,0,0]},m,r)
 }
 if(r.accessories.includes('Cargo carrier')&&!l.small)box(parent,[l.w*.69,.105,.42],[0,l.roof+.079,l.cabRear+.46],m.dark,.021,'cargo_carrier')
 if(r.accessories.includes('Mechanical geometry')){
  if(!l.small){
   box(parent,[l.w*.49,.24,.41],[0,l.belt-.17,l.cabFront+.24],m.engine,.052,'engine_block')
   for(let i=0;i<6;i++)box(parent,[.048,.034,.34],[(i-2.5)*.095,l.belt-.035,l.cabFront+.24],m.dark,.014,'engine_rib')
   box(parent,[l.w*.65,.25,.075],[0,l.belt-.175,l.nose-.19],m.metal,.025,'radiator')
   box(parent,[.21,.14,.17],[l.w*.33,l.belt-.14,l.cabFront+.12],m.dark,.017,'battery')
  }
  for(const q of l.wheels)cylinder(parent,q.radius*.48,.041,q.position,m.metal,'x',14,'brake_disc')
  for(const z of [-l.d.wheelbase/2,l.d.wheelbase/2])bar(parent,[-l.w*.29,l.low,z],[l.w*.29,l.low,z],.057,m.metal,true,'axle')
  box(parent,[l.w*.35,.14,.39],[0,l.low,l.tail+.45],m.engine,.031,'fuel_tank')
  bar(parent,[l.w*.22,l.low,l.center],[l.w*.24,l.low,l.tail+.03],.06,m.metal,true,'exhaust')
 }
}
export type Assembly=ReturnType<typeof assemble>
const materialSection=(root:T.Object3D,name:string,draw:(part:T.Group)=>void)=>{const node=group(root,name);draw(node);return node}
export function assemble(r:Recipe){
 const l=layout(r),m=palette(r),root=new T.Group();root.name='kok_vehicle'
 root.userData={format:r.format,version:r.version,vehicleId:r.vehicleId,platform:r.platform,units:'meters',upAxis:'Y',forwardAxis:'+Z'}
 const chassis=materialSection(root,'exterior_body',n=>l.small?smallVehicle(n,l,m,r):lowerBody(n,l,m,r))
 const shell=materialSection(root,'cabin_shell',n=>{if(!l.small)cabin(n,l,m,r)})
 const wheels=materialSection(root,'wheel_assembly',n=>l.wheels.forEach(q=>wheel(n,q,m,r)))
 const doors=group(root,'openings'), motions=openings(doors,l,m,r)
 const cabinGroup=group(root,'interior'),steering=interior(cabinGroup,l,m,r)
 const lights=group(root,'lighting'), lightMaterials=lighting(lights,l,m,r)
 const details=materialSection(root,'details',n=>accents(n,l,m,r))
 const decals=materialSection(root,'decals',n=>markings(n,l,r))
 const markerRoot=group(root,'markers')
 for(const n of [...l.attachments,...l.interactionPoints,...l.cameras]){
  const point=group(markerRoot,n.nodeName,n.position);point.rotation.set(...(n.rotation.map(rad) as Vec));point.userData={id:n.id}
 }
 const imports=group(root,'imports')
 const wipers:T.Object3D[]=[]
 if(!l.small){
  const visibleGlass=shell.getObjectByName('windows')!
  for(const s of [-1,1]){
   const node=group(visibleGlass,s<0?'wiper_left':'wiper_right',[s*l.w*.23,l.belt+.062,l.cabFront-.013])
   bar(node,[0,0,0],[l.w*.27,.082,-.10],.025,m.dark);wipers.push(node)
  }
 }
 // Palette entries unused by this platform have never been uploaded to the GPU.
 return {root,l,m,chassis,shell,wheels,doors,motions,cabinGroup,steering,lights,lightMaterials,details,decals,markerRoot,imports,wipers}
}
export function patchAssembly(a:Assembly,previous:Recipe,next:Recipe){
 const changed=(key:keyof Recipe)=>JSON.stringify(previous[key])!==JSON.stringify(next[key])
 if(['platform','dimensions','rightHand','seatCount','accessories','quality','imports','markers'].some(k=>changed(k as keyof Recipe)))return false
 if([...wheelKeys,...finishKeys].some(k=>previous.appearance[k]!==next.appearance[k]))return false
 const componentKeys=Object.keys(next.components).filter(k=>previous.components[k]!==next.components[k])
 const appearances=Object.keys(next.appearance).filter(k=>previous.appearance[k]!==next.appearance[k])
 if(componentKeys.some(k=>!['finish','glass','wheel','tyre','lights'].includes(k)))return false
 if(appearances.some(k=>['condition','seatSlide','seatAngle','headrest'].includes(k)))return false
 const changePalette=appearances.length||componentKeys.some(k=>['finish','glass'].includes(k))
 if(changePalette){
  const update=palette(next)
  for(const k of Object.keys(a.m) as (keyof Mats)[]){a.m[k].copy(update[k]);update[k].dispose()}
 }
 if(componentKeys.some(k=>k==='wheel'||k==='tyre')){
  if(next.imports.some(x=>x.attachment.startsWith('attach-wheel')))return false
  a.l.wheels=layout(next).wheels
  dispose(a.wheels,new Set(Object.values(a.m)));a.wheels.clear()
  a.l.wheels.forEach(q=>wheel(a.wheels,q,a.m,next))
 }
 if(componentKeys.includes('lights')){
  dispose(a.lights,new Set(Object.values(a.m)));a.lights.clear()
  a.lightMaterials=lighting(a.lights,a.l,a.m,next)
 }
 if(changed('decals')){
  dispose(a.decals);a.decals.clear();markings(a.decals,a.l,next)
 }
 a.root.userData.vehicleId=next.vehicleId
 return true
}
export async function loadGlb(data:ArrayBuffer){
 if(data.byteLength<20||new DataView(data).getUint32(0,true)!==0x46546c67)throw new Error('Choose a binary glTF (.glb) file.')
 const header=new DataView(data)
 if(header.getUint32(4,true)!==2||header.getUint32(8,true)!==data.byteLength||header.getUint32(16,true)!==0x4e4f534a)throw new Error('The file is not a valid glTF 2.0 binary.')
 const jsonLength=header.getUint32(12,true)
 if(jsonLength>data.byteLength-20)throw new Error('The GLB JSON chunk is incomplete.')
 const manifest=JSON.parse(new TextDecoder().decode(new Uint8Array(data,20,jsonLength)))
 const external=[...(manifest.buffers??[]),...(manifest.images??[])].some((resource:{uri?:string})=>resource.uri&&!resource.uri.startsWith('data:'))
 if(external)throw new Error('Embed every GLB buffer and texture before importing.')
 const gltf=await new GLTFLoader().parseAsync(data,'')
 let meshes=0
 gltf.scene.traverse(n=>{if((n as T.Mesh).isMesh&&(n as T.Mesh).geometry.getAttribute('position')?.count)meshes++})
 if(!meshes)throw new Error('The GLB contains no visible meshes.')
 gltf.scene.updateWorldMatrix(true,true)
 return gltf
}
export function addImported(a:Assembly,asset:Recipe['imports'][number],model:T.Object3D){
 const attach=a.l.attachments.find(n=>n.id===asset.attachment)
 const functional=({door:'openings',body:'exterior_body',wheel:'wheel_assembly',seat:'interior',dashboard:'dashboard',steering:'steering_wheel',light:'lighting',platform:'kok_vehicle'} as Record<string,string>)[asset.category]
 const target=attach&&asset.attachment.startsWith('attach-')?a.root.getObjectByName(asset.attachment.slice(7).replaceAll('-','_')):undefined
 const active=group(target??a.imports,'asset_'+asset.id,asset.position.map((v,i)=>v+(target?0:attach?.position[i]??0)) as Vec)
 active.rotation.set(...(asset.rotation.map(rad) as Vec));active.scale.setScalar(asset.scale);active.add(model)
 active.userData={id:asset.id,category:asset.category,attachment:asset.attachment,compatiblePlatforms:[asset.platform],targetCategory:functional??'accessory'}
 return active
}
export function dispose(root:T.Object3D,retain:Set<T.Material>=new Set()){
 const geometries=new Set<T.BufferGeometry>(), materials=new Set<T.Material>(),textures=new Set<T.Texture>()
 root.traverse(n=>{const mesh=n as T.Mesh;if(!mesh.isMesh)return;geometries.add(mesh.geometry);for(const m of Array.isArray(mesh.material)?mesh.material:[mesh.material]){if(retain.has(m))continue;materials.add(m);for(const v of Object.values(m))if(v instanceof T.Texture)textures.add(v)}})
 for(const x of [...geometries,...materials,...textures])x.dispose()
}
export function stats(root:T.Object3D){
 let triangles=0,meshes=0,bytes=0
 const m=new Set<T.Material>(),tx=new Set<T.Texture>(),g=new Set<T.BufferGeometry>()
 root.traverse(n=>{const node=n as T.Mesh;if(!node.isMesh)return;meshes++;const geo=node.geometry
  triangles+=(geo.index?.count??geo.attributes.position?.count??0)/3
  if(!g.has(geo)){g.add(geo);bytes+=geo.index?.array.byteLength??0;for(const a of Object.values(geo.attributes))bytes+=a.array.byteLength}
  for(const mat of Array.isArray(node.material)?node.material:[node.material]){
   m.add(mat);for(const v of Object.values(mat))if(v instanceof T.Texture&&!tx.has(v)){tx.add(v);bytes+=(v.image?.width??0)*(v.image?.height??0)*4}
  }
 })
 return {triangles:Math.round(triangles),meshes,materials:m.size,textures:tx.size,bytes}
}
