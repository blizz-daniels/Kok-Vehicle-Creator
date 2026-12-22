export type Vec = [number, number, number]
export type Shape = 'car' | 'utility' | 'pickup' | 'bus' | 'trike' | 'bike' | 'van' | 'truck'
type Platform = { id:string; label:string; shape:Shape; size:Vec; base:number; radius:number; clearance:number; axles:[number,number]; rows:number; doors:number; hood:number; roof:number; colour:string }
export const platforms: Platform[] = [
  {id:'hatchback',label:'Compact hatchback',shape:'car',size:[1.70,1.47,3.81],base:2.44,radius:.30,clearance:.15,axles:[2,2],rows:2,doors:4,hood:.69,roof:-.12,colour:'#42a596'},
  {id:'sedan',label:'Sedan',shape:'car',size:[1.80,1.49,4.55],base:2.73,radius:.32,clearance:.16,axles:[2,2],rows:2,doors:4,hood:.91,roof:0,colour:'#597d91'},
  {id:'luxury-sedan',label:'Luxury sedan',shape:'car',size:[1.92,1.52,5.06],base:3.05,radius:.35,clearance:.15,axles:[2,2],rows:2,doors:4,hood:1.14,roof:-.16,colour:'#796b87'},
  {id:'suv',label:'SUV',shape:'utility',size:[2.03,1.94,4.63],base:2.84,radius:.43,clearance:.25,axles:[2,2],rows:2,doors:4,hood:.84,roof:-.12,colour:'#d98a3b'},
  {id:'pickup',label:'Pickup truck',shape:'pickup',size:[1.93,1.84,5.16],base:3.12,radius:.39,clearance:.25,axles:[2,2],rows:2,doors:4,hood:1.03,roof:.17,colour:'#b75b4d'},
  {id:'coupe',label:'Sports coupe',shape:'car',size:[1.95,1.29,4.41],base:2.61,radius:.34,clearance:.13,axles:[2,2],rows:2,doors:2,hood:1.04,roof:-.13,colour:'#cb443b'},
  {id:'wagon',label:'Station wagon',shape:'car',size:[1.84,1.54,4.76],base:2.79,radius:.33,clearance:.18,axles:[2,2],rows:2,doors:4,hood:.87,roof:-.25,colour:'#806f55'},
  {id:'minibus',label:'Commercial minibus',shape:'bus',size:[1.91,2.30,4.82],base:2.65,radius:.34,clearance:.22,axles:[2,2],rows:4,doors:3,hood:.32,roof:-.15,colour:'#e7ad35'},
  {id:'tricycle',label:'Commercial tricycle',shape:'trike',size:[1.38,1.75,2.64],base:1.77,radius:.26,clearance:.19,axles:[1,2],rows:2,doors:0,hood:.26,roof:-.24,colour:'#e9bc34'},
  {id:'motorcycle',label:'Motorcycle',shape:'bike',size:[.79,1.16,2.11],base:1.43,radius:.32,clearance:.17,axles:[1,1],rows:2,doors:0,hood:.25,roof:0,colour:'#497861'},
  {id:'van',label:'Cargo van',shape:'van',size:[2.01,2.19,5.01],base:3.09,radius:.36,clearance:.21,axles:[2,2],rows:1,doors:3,hood:.62,roof:-.15,colour:'#b7b7ac'},
  {id:'truck',label:'Light-duty truck',shape:'truck',size:[2.03,2.41,5.78],base:3.35,radius:.42,clearance:.27,axles:[2,2],rows:1,doors:2,hood:.31,roof:1.37,colour:'#628abc'},
]
export const variantOptions:Record<string,string[]> = {
  body:['Factory','Trail','Street','Touring'], front:['Standard','Recessed','Split'], rear:['Standard','Flush','Reinforced'], sides:['Painted','Cladding','Two-tone'], bonnet:['Flat','Power bulge','Vented'], grille:['Mesh','Horizontal','Vertical'], frontBumper:['Factory','Trail guard','Sport lip'], rearBumper:['Factory','Utility step','Sport lip'], fenders:['Smooth','Wide flare','Rivet flare'], skirts:['Standard','Step rail','Sport sill'], roof:['Factory','Sunroof','Panoramic'], boot:['Factory','Ducktail','Utility'],
  glass:['Clear','Light tint','Dark tint','Frosted'], lights:['Rectangular','Round','LED bar','Twin round','Split LED','Vertical'], wheel:['Factory alloy','Steel','Five-spoke','Mesh','Turbine','Luxury','Rally','Trail','Commercial','Disc','Split spoke','Wire'], tyre:['Road','Touring','Sport','All terrain','Mud terrain','Winter','Commercial','Slick'],
  seat:['Fabric','Leather','Bucket','Luxury','Bench','Folding','Saddle','Passenger bench'], dash:['Analogue','Digital','Commercial','Sport','Luxury','Classic'], steering:['Standard','Sport','Luxury','Commercial','Classic','Compact'], shift:['Manual','Automatic'], finish:['Metallic','Gloss','Matte','Satin']
}
export const conditions=['Brand new','Well maintained','Average condition','Old but functional','Heavily used','Poorly maintained','Abandoned']
export const exteriorAccessories=['Roof rails','Roof rack','Bull bar','Mudguards','Spoiler','Cargo carrier','Side steps','Light bar','Spare wheel','Side curtains']
export const interiorAccessories=['Mirror ornament','Phone holder','Dash decoration','Air freshener','Seat covers','Floor mats','Speakers','Radio','Charging cable','Passenger handles','Luggage rack','Bottle']
export const collections=['Civilian vehicles','Kalagun commercial transport','Luxury vehicles','Police vehicles','Industrial vehicles','Racing vehicles','Experimental vehicles','Story-specific vehicles']
export type Decal={id:string;text:string;surface:string;colour:string;x:number;y:number;scale:number;rotation:number}
export type Marker={id:string;position:Vec;rotation:Vec}
export type Collider={id:string;shape:string;target:string;center:Vec;size:Vec}
export type Imported={id:string;name:string;category:string;platform:string;attachment:string;position:Vec;rotation:Vec;scale:number;dimensions?:Vec;channels?:string[]}
export const mechanicalLimits:Record<string,[string,number,number,number]> = {
  massKg:['Mass · kg',50,12000,10],enginePowerKw:['Engine power · kW',1,1500,1],maxTorqueNm:['Maximum torque · Nm',1,4000,1],gearCount:['Gears',1,12,1],maxSpeedKmh:['Maximum speed · km/h',10,460,1],fuelCapacityLitres:['Fuel capacity · L',0,500,1],acceleration:['Acceleration · 0–100 s',1,90,.1],braking:['Braking strength',.1,5,.1],steeringLimit:['Steering limit · °',5,70,1],suspension:['Suspension stiffness',.1,5,.1],tyreGrip:['Tyre grip',.1,5,.1],durability:['Durability',0,100,1],cargoCapacity:['Cargo capacity · kg',0,8000,5]
}
export type Recipe = {
 format:'kok-vehicle';version:'1.0.0';vehicleId:string;name:string;platform:string;collection:string;
 dimensions:Record<string,number>; appearance:Record<string,string|number>; components:Record<string,string>;
 mechanical:Record<string,string|number>; seatCount:number; rightHand:boolean; accessories:string[]; decals:Decal[];
 markers:Marker[]; collisionProxies:Collider[]; imports:Imported[]; quality:'ambient'|'standard'|'hero'; seed:string;
}
export const uid = () => globalThis.crypto.randomUUID()
export const getPlatform=(id:string)=>platforms.find(p=>p.id===id) ?? platforms[3]
export function maxSeats(p:Platform){return p.shape==='bus'?11:p.shape==='trike'?3:p.shape==='bike'||p.rows===1?2:p.id==='coupe'?4:5}
export function dimensionDefaults(p:Platform){
 const [width,height,length]=p.size
 return {length,width,height,wheelbase:p.base,groundClearance:p.clearance,rideHeight:0,frontTrack:width*.83,rearTrack:width*.83,frontOverhang:(length-p.base)/2,rearOverhang:(length-p.base)/2,wheelSize:p.radius*2,wheelWidth:p.radius*.61,tyreThickness:.30,wheelOffset:0,cabinWidth:width*.84,cabinHeight:height*.43}
}
export function dimensionRange(p:Platform,key:string):[number,number,number]{
 const n=dimensionDefaults(p)[key as keyof ReturnType<typeof dimensionDefaults>]
 if(key==='rideHeight'||key==='wheelOffset')return [-.045,.09,.005]
 if(key==='tyreThickness')return [.18,.44,.01]
 const wiggle=key==='wheelSize'?.10:key.includes('Overhang')?.14:.12
 return [Math.round(n*(1-wiggle)*1000)/1000,Math.round(n*(1+wiggle)*1000)/1000,.005]
}
export function createRecipe(id='suv'):Recipe{
 const p=getPlatform(id)
 const small=p.shape==='bike'||p.shape==='trike'
 return {format:'kok-vehicle',version:'1.0.0',vehicleId:uid(),name:id==='suv'?'Kala Trailmaster':p.label,platform:p.id,collection:small||p.shape==='bus'?collections[1]:collections[0],
 dimensions:dimensionDefaults(p), appearance:{primaryColor:p.colour,secondaryColor:'#272a2c',accentColor:'#d9aa62',rimColor:'#697178',seatColor:'#393330',stitchColor:'#ae885a',dashColor:'#252626',glassColor:'#526776',glassOpacity:.38,roughness:.37,metallic:.40,condition:1,seatWear:0,seatSlide:0,seatAngle:0,headrest:'Standard'},
 components:Object.fromEntries(Object.entries(variantOptions).map(([k,v])=>[k,v[0]])), mechanical:{massKg:small?240:p.shape==='truck'?3200:1450,engineType:'Kala inline-four',enginePowerKw:small?15:105,maxTorqueNm:small?25:210,drivetrain:small?'RWD':p.shape==='utility'?'4WD':'FWD',transmission:'manual',gearCount:5,maxSpeedKmh:small?95:170,fuelCapacityLitres:small?12:55,acceleration:10,braking:1,steeringLimit:35,suspension:1,tyreGrip:1,durability:85,cargoCapacity:['truck','van','pickup'].includes(p.shape)?650:100,vehicleClass:'civilian'},seatCount:maxSeats(p),rightHand:false,accessories:id==='suv'?['Roof rails']:[],decals:[],markers:[],collisionProxies:[],imports:[],quality:'standard',seed:'kalagun-01'}
}
export function setDimension(r:Recipe,key:string,value:number){
 const [min,max]=dimensionRange(getPlatform(r.platform),key)
 r.dimensions[key]=Math.max(min,Math.min(max,value))
 const d=r.dimensions
 if(key==='wheelbase'||key==='frontOverhang'||key==='rearOverhang')d.length=d.wheelbase+d.frontOverhang+d.rearOverhang
 if(key==='length'){
   const ratio=d.frontOverhang/(d.frontOverhang+d.rearOverhang)
   d.frontOverhang=(d.length-d.wheelbase)*ratio
   d.rearOverhang=d.length-d.wheelbase-d.frontOverhang
 }
}
export function compatible(r:Recipe,key:string,value:string){
 if(!variantOptions[key]?.includes(value))return false
 const p=getPlatform(r.platform)
 if(key==='seat'&&p.shape==='bike')return value==='Saddle'||value==='Fabric'
 if(key==='seat'&&value==='Saddle')return false
 if(key==='seat'&&value==='Passenger bench')return ['trike','bus'].includes(p.shape)
 if(key==='seat'&&value==='Bench')return ['trike','bus','van','truck','pickup'].includes(p.shape)
 if((key==='roof'||key==='glass')&&p.shape==='bike')return value===variantOptions[key][0]
 return true
}
export function randomize(r:Recipe,seed:string,profile:string,locks:Set<string>){
 let state=2166136261
 for(const c of seed)state=Math.imul(state^c.charCodeAt(0),16777619)
 const sample=<T>(a:T[])=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return a[state%a.length]}
 const pools:Record<string,string[]>={commercial:['minibus','tricycle','motorcycle'],delivery:['van','pickup','truck'],executive:['luxury-sedan','suv'],street:['coupe','hatchback','sedan'],construction:['pickup','truck','suv'],government:['sedan','suv','van'],'old family':['wagon','sedan','hatchback']}
 const selected=sample(pools[profile]??['hatchback','sedan','suv','wagon','motorcycle'])
 const next=structuredClone(r)
 if(!locks.has('platform')&&selected!==r.platform){
  const defaults=createRecipe(selected)
  Object.assign(next,{platform:selected,dimensions:defaults.dimensions,seatCount:defaults.seatCount,markers:[],collisionProxies:[],imports:[]})
 }
 if(!locks.has('exterior')){
  clearOverrides(next,[...finishKeys,...wheelKeys])
  for(const key of ['body','front','rear','bonnet','fenders','grille','frontBumper','wheel','tyre','lights','finish'])next.components[key]=sample(variantOptions[key].filter(v=>compatible(next,key,v)))
  next.appearance.primaryColor=sample(['#d98a3b','#8d514c','#617876','#45646d','#767366','#c7bb9f','#60774c'])
  next.appearance.condition=profile==='old family'?5:sample([0,1,2,3,4])
  next.decals=profile==='commercial'?[{id:'route',text:'KALA TRANSIT',surface:'left',x:0,y:0,rotation:0,scale:.55,colour:'#181a1a'}]:[]
  next.accessories=[...next.accessories.filter(a=>interiorAccessories.includes(a)),...(next.platform==='suv'?['Roof rails']:[])]
 }
 if(!locks.has('interior')){
  for(const key of ['seat','dash','steering'])next.components[key]=sample(variantOptions[key].filter(v=>compatible(next,key,v)))
  next.appearance.seatColor=sample(['#332b25','#6f5140','#24282a','#71452e'])
  next.accessories=[...next.accessories.filter(a=>exteriorAccessories.includes(a)),sample(interiorAccessories)]
 }
 if(!locks.has('mechanical')){
  next.mechanical={...createRecipe(next.platform).mechanical,enginePowerKw:sample(next.platform==='motorcycle'||next.platform==='tricycle'?[9,12,16,22]:[65,80,92,110,125,143])}
 }
 for(const [key,value] of Object.entries(next.components))if(!compatible(next,key,value))next.components[key]=variantOptions[key][0]
 next.seed=seed
 return next
}
export const sampleRecipes=[
 ['District commuter','sedan',5],['Kalagun route 07','minibus',4],['Market keke','tricycle',3],['Okada courier','motorcycle',3],
 ['Kala executive','suv',0],['Workshop runner','pickup',4],['Ketu delivery','van',2],['Night circuit','coupe',1]
] as const

// Additive fields keep v1 recipes editable. Old files inherit their condition preset.
export const finishKeys = ['fade','dust','rust','scratches'] as const
export const wheelKeys = ['frontTread','rearTread','frontTyre','rearTyre','frontRim','rearRim','sidewall','wheelDirt'] as const
export const stripes = ['Black','Ivory band','Red line','Gold line']
export const inherit = 'Match set'
export function condition(r:Recipe) {
 const level = Number(r.appearance.condition)
 const read = (key:string, fallback:number) => Math.max(0,Math.min(100,Number(r.appearance[key] ?? fallback)))
 return {fade:read('fade',Math.max(0,level-1)*19),dust:read('dust',Math.max(0,level-1)*17),
  rust:read('rust',Math.max(0,level-3)*27),scratches:read('scratches',Math.max(0,level-2)*21)}
}
export function tyreSpec(r:Recipe,front:boolean){
 const axle=front?'front':'rear'
 const choose = (key:string,base:string) => {
  const v=r.appearance[axle+key]
  return !v||v===inherit?r.components[base]:String(v)
 }
 return {pattern:choose('Tyre','tyre'),design:choose('Rim','wheel'),wearPercent:Number(r.appearance[axle+'Tread']??0),
  sidewall:String(r.appearance.sidewall??stripes[0])}
}
export function clearOverrides(r:Recipe,keys:readonly string[]){
 for(const key of keys) delete r.appearance[key]
}
export const builds = [
 ['Road 8 taxi','sedan','#e9ac2c','Steel','Commercial',4,'KALA TAXI'],
 ['Island executive','luxury-sedan','#1c2938','Luxury','Touring',0,''],
 ['Market delivery','van','#e6dfc8','Commercial','Road',3,'MARKET EXPRESS'],
 ['Laterite patrol','pickup','#646f48','Trail','Mud terrain',4,''],
 ['Night sprint','coupe','#aa2633','Split spoke','Sport',1,''],
 ['Staff shuttle','minibus','#2a978c','Steel','Commercial',2,'STAFF ONLY']
] as const
export function fromBuild(index:number){
 const [name,id,colour,rim,tyre,level,mark]=builds[index]
 const r=createRecipe(id)
 r.name=name
 Object.assign(r.components,{wheel:rim,tyre})
 Object.assign(r.appearance,{condition:level,primaryColor:colour,frontTread:level*9,rearTread:level*13,seatWear:level*.14,wheelDirt:level*12})
 if(mark)for(const surface of ['left','right'])r.decals.push({id:uid(),text:mark,surface,colour:'#182728',x:0,y:0,scale:.58,rotation:0})
 switch(id){
 case 'sedan':r.components.sides='Two-tone';r.accessories.push('Mirror ornament');break
 case 'pickup':Object.assign(r.components,{fenders:'Rivet flare',frontBumper:'Trail guard'});r.accessories.push('Mudguards','Light bar');r.appearance.dust=93;break
 case 'coupe':r.accessories.push('Spoiler');r.appearance.sidewall='Red line';r.components.body='Street';r.components.seat='Bucket';break
 case 'luxury-sedan':r.components.seat='Luxury';r.components.roof='Panoramic';r.appearance.seatColor='#a56c43';r.appearance.sidewall='Ivory band';break
 case 'minibus':r.accessories.push('Passenger handles','Luggage rack');break
 case 'van':r.accessories.push('Roof rack');break
 }
 return r
}
