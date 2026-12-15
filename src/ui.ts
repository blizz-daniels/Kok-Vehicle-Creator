import * as icons from 'lucide'
import type { Recipe } from './recipe'

export function esc(value:unknown){
 return String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!))
}
const iconSet={
 Box:icons.Box,CarFront:icons.CarFront,FolderOpen:icons.FolderOpen,Plus:icons.Plus,Save:icons.Save,
 Undo2:icons.Undo2,Redo2:icons.Redo2,Dices:icons.Dices,Settings2:icons.Settings2,Download:icons.Download,
 ChevronDown:icons.ChevronDown,ChevronRight:icons.ChevronRight,Layers3:icons.Layers3,Frame:icons.Frame,
 PanelTop:icons.PanelTop,DoorOpen:icons.DoorOpen,Scan:icons.Scan,Lightbulb:icons.Lightbulb,
 CircleDot:icons.CircleDot,Palette:icons.Palette,Sticker:icons.Sticker,Paintbrush:icons.Paintbrush,
 Armchair:icons.Armchair,Gauge:icons.Gauge,Joystick:icons.Joystick,Package:icons.Package,
 Wrench:icons.Wrench,MapPin:icons.MapPin,Boxes:icons.Boxes,Grid2X2:icons.Grid2X2,
 RotateCcw:icons.RotateCcw,Maximize:icons.Maximize,Focus:icons.Focus,Orbit:icons.Orbit,Move:icons.Move,
 ZoomIn:icons.ZoomIn,Check:icons.Check,CheckCircle2:icons.CheckCircle2,Ellipsis:icons.Ellipsis,
 X:icons.X,Upload:icons.Upload,Copy:icons.Copy,Trash2:icons.Trash2,Search:icons.Search,Eye:icons.Eye,
 FileJson:icons.FileJson,SlidersHorizontal:icons.SlidersHorizontal,Truck:icons.Truck,Bike:icons.Bike,
 BusFront:icons.BusFront,ArrowRight:icons.ArrowRight,Info:icons.Info,TriangleAlert:icons.TriangleAlert,
 Pencil:icons.Pencil,Keyboard:icons.Keyboard,Sun:icons.Sun
}
export type Icon=keyof typeof iconSet
export const ico=(name:Icon,size=17)=>{
 const node=iconSet[name] as unknown as [string,Record<string,string>][]
 return '<svg aria-hidden="true" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">'+(node??[]).map(([tag,attrs])=>'<'+tag+' '+Object.entries(attrs).filter(([k])=>k!=='key').map(([k,v])=>k+'="'+esc(v)+'"').join(' ')+'/>').join('')+'</svg>'
}
export const btn=(action:string,label:string,icon?:Icon,style='',title=label)=>'<button type="button" class="'+style+'" data-action="'+esc(action)+'" title="'+esc(title)+'"'+(label?'':' aria-label="'+esc(title)+'"')+'>'+(icon?ico(icon):'')+(label?'<span>'+esc(label)+'</span>':'')+'</button>'
export const options=(values:string[],current:string)=>values.map(v=>'<option '+(v===current?'selected ':'')+'value="'+esc(v)+'">'+esc(v)+'</option>').join('')
export const modes=['Exterior','Interior','Mechanical'] as const
export type Mode=typeof modes[number]
export type Category={id:string;name:string;icon:Icon;mode:Mode}
export const categories:Category[]=[
 {id:'platform',name:'Vehicle platform',icon:'CarFront',mode:'Exterior'},{id:'chassis',name:'Chassis',icon:'Frame',mode:'Exterior'},
 {id:'bodywork',name:'Bodywork',icon:'Layers3',mode:'Exterior'},{id:'doors',name:'Doors',icon:'DoorOpen',mode:'Exterior'},
 {id:'windows',name:'Windows',icon:'PanelTop',mode:'Exterior'},{id:'lights',name:'Lights',icon:'Lightbulb',mode:'Exterior'},
 {id:'wheels',name:'Wheels & tyres',icon:'CircleDot',mode:'Exterior'},{id:'paint',name:'Paint & materials',icon:'Palette',mode:'Exterior'},
 {id:'decals',name:'Decals & markings',icon:'Sticker',mode:'Exterior'},{id:'condition',name:'Vehicle condition',icon:'Paintbrush',mode:'Exterior'},
 {id:'interior',name:'Cabin overview',icon:'PanelTop',mode:'Interior'},{id:'seats',name:'Seats',icon:'Armchair',mode:'Interior'},
 {id:'dashboard',name:'Dashboard',icon:'Gauge',mode:'Interior'},{id:'controls',name:'Driving controls',icon:'Joystick',mode:'Interior'},
 {id:'accessories',name:'Accessories',icon:'Package',mode:'Interior'},{id:'mechanical',name:'Mechanical properties',icon:'Wrench',mode:'Mechanical'},
 {id:'markers',name:'Gameplay markers',icon:'MapPin',mode:'Mechanical'},{id:'collision',name:'Collision geometry',icon:'Boxes',mode:'Mechanical'},
]
export const select=(label:string,path:string,values:string[],current:string)=>'<label class="field"><span>'+esc(label)+'</span><select data-field="'+esc(path)+'">'+options(values,current)+'</select></label>'
export const input=(label:string,path:string,value:unknown,type='text',extra='')=>'<label class="field"><span>'+esc(label)+'</span><input type="'+type+'" data-field="'+esc(path)+'" value="'+esc(value)+'" '+extra+'></label>'
export const range=(label:string,path:string,value:number,min:number,max:number,step:number,units='')=>'<label class="range"><span>'+esc(label)+'</span><output>'+Number(value.toFixed(3))+esc(units)+'</output><input type="range" aria-label="'+esc(label)+'" data-field="'+esc(path)+'" min="'+min+'" max="'+max+'" step="'+step+'" value="'+value+'" data-unit="'+esc(units)+'" style="--fill:'+Math.max(0,Math.min(100,(value-min)/(max-min)*100))+'%"></label>'
export const toggle=(label:string,path:string,checked:boolean)=>'<label class="toggle"><span>'+esc(label)+'</span><input type="checkbox" data-field="'+esc(path)+'"'+(checked?' checked':'')+'><i></i></label>'
export const chips=(path:string,values:string[],current:string)=>'<div class="chips">'+values.map(v=>btn('choose|'+path+'|'+v,v,undefined,v===current?'is-active':'')).join('')+'</div>'
export const fieldset=(title:string,body:string,note='')=>'<section class="fieldset"><h3>'+esc(title)+'</h3>'+(note?'<p>'+esc(note)+'</p>':'')+body+'</section>'
export const three=(label:string,path:string,value:number[],step=.01)=>'<div class="vector"><span>'+esc(label)+'</span><div>'+value.map((n,i)=>input('XYZ'[i],path+'.'+i,Number(n.toFixed(3)),'number','step="'+step+'"')).join('')+'</div></div>'
export const color=(label:string,path:string,value:string)=>'<label class="color-control"><span>'+esc(label)+'</span><span class="color-value"><input aria-label="'+esc(label)+'" type="color" data-field="'+esc(path)+'" value="'+esc(value)+'"><span>'+esc(value.toUpperCase())+'</span></span></label>'
export const appShell=()=>`
<header class="toolbar">
 <a class="brand" href="./" aria-label="KoK Vehicle Creator"><img src="./icon.svg" alt=""><span><b>KoK</b> Vehicle Creator<small>KINGS OF KALA</small></span></a>
 <div class="file-actions">${btn('new','New','Plus')}${btn('open','Open','FolderOpen')}${btn('save','Save','Save')}</div>
 <div class="toolbar-divider"></div>
 <div class="history-actions">${btn('undo','','Undo2','icon-button','Undo (Ctrl+Z)')}${btn('redo','','Redo2','icon-button','Redo (Ctrl+Shift+Z)')}</div>
 <div class="toolbar-divider"></div>
 <div class="file-actions secondary-actions">${btn('random','Randomize','Dices')}${btn('import','Import','Upload')}</div>
 <div class="toolbar-end">${btn('more','','Ellipsis','icon-button','Project tools')}${btn('settings','','Settings2','icon-button','Settings')}${btn('export','Export','Download','primary export-button')}</div>
</header>
<div class="projectbar">
 <div class="project-title"><span class="project-icon">${ico('Box',17)}</span><div><button id="project-name" data-action="rename" title="Rename vehicle"></button><div id="project-subtitle"></div></div></div>
 <div id="mode-tabs" class="mode-tabs" aria-label="Editing mode"></div>
 <div id="project-state" class="project-state"></div>
</div>
<div class="editor-grid">
 <aside class="sidebar" id="sidebar"></aside>
 <main class="workspace">
  <div class="stage">
   <div id="viewport"></div>
   <div class="stage-top">
    <div class="viewport-select"><div class="view-select-icon">${ico('Orbit',16)}</div><select id="view-select" aria-label="Camera view"></select>${ico('ChevronDown',13)}</div>
    <div class="stage-tools">
     ${btn('grid','','Grid2X2','icon-button active','Toggle grid')}${btn('cutaway','','Eye','icon-button','Cutaway')}${btn('explode','','Boxes','icon-button','Exploded view')}${btn('fit','','Focus','icon-button','Fit vehicle')}${btn('fullscreen','','Maximize','icon-button','Fullscreen viewport')}
    </div>
   </div>
   <div id="stage-message"></div>
   <div class="stage-bottom">
    <div class="controls-hint"><span>${ico('Orbit',14)} Drag to orbit</span><span>${ico('ZoomIn',14)} Scroll to zoom</span><span>${ico('Move',14)} Right drag to pan</span></div>
    <div class="axes" aria-label="X Y Z coordinate axes"><i class="axis-y">Y</i><i class="axis-x">X</i><i class="axis-z">Z</i><u></u></div>
   </div>
  </div>
  <section class="platform-tray"><header><h2>Starter platforms</h2>${btn('platforms','View all','ChevronRight','tray-link')}</header><div id="platform-strip" class="platform-strip"></div></section>
 </main>
 <aside class="inspector" id="inspector"></aside>
</div>
<footer class="statusbar" id="statusbar"></footer>
<div class="toast" id="toast" role="status" hidden></div>
<dialog id="modal"></dialog>
<input id="asset-input" type="file" accept=".glb,model/gltf-binary" hidden>
<input id="recipe-input" type="file" accept=".json,application/json" hidden>
`
export function assetLabel(r:Recipe){return r.quality==='ambient'?'Ambient traffic':r.quality==='hero'?'Hero vehicle':'Standard playable'}
