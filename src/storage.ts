import type { Imported, Recipe } from './recipe'
export type SavedVehicle={id:string;recipe:Recipe;thumbnail:string;updated:number}
export type SavedAsset={id:string;config:Imported;data:ArrayBuffer;thumbnail?:string}
const database=new Promise<IDBDatabase>((resolve,reject)=>{
 if(typeof indexedDB==='undefined'){reject(new Error('Local database unavailable.'));return}
 const request=indexedDB.open('kok-vehicle-studio',1)
 request.onupgradeneeded=()=>{
  request.result.createObjectStore('vehicles',{keyPath:'id'})
  request.result.createObjectStore('assets',{keyPath:'id'})
 }
 request.onsuccess=()=>resolve(request.result)
 request.onerror=()=>reject(request.error)
})
database.catch(()=>{})
async function transact<T>(store:string,type:IDBTransactionMode,action:(store:IDBObjectStore)=>IDBRequest<T>){
 const db=await database
 return new Promise<T>((resolve,reject)=>{
  const transaction=db.transaction(store,type)
  const request=action(transaction.objectStore(store))
  transaction.oncomplete=()=>resolve(request.result)
  transaction.onabort=()=>reject(transaction.error??request.error)
  transaction.onerror=()=>reject(transaction.error??request.error)
 })
}
export const storeVehicle=(recipe:Recipe,thumbnail:string)=>transact('vehicles','readwrite',s=>s.put({id:recipe.vehicleId,recipe,thumbnail,updated:Date.now()} satisfies SavedVehicle))
export const getVehicles=()=>transact<SavedVehicle[]>('vehicles','readonly',s=>s.getAll())
export const removeVehicle=(id:string)=>transact('vehicles','readwrite',s=>s.delete(id))
export const storeAsset=(asset:SavedAsset)=>transact('assets','readwrite',s=>s.put(asset))
export const getAsset=(id:string)=>transact<SavedAsset|undefined>('assets','readonly',s=>s.get(id))
export const getAssets=()=>transact<SavedAsset[]>('assets','readonly',s=>s.getAll())
