const cacheName='kok-studio-v1:'+new URL(self.location.href).searchParams.get('v')
self.addEventListener('install',event=>{
 event.waitUntil((async()=>{
  const cache=await caches.open(cacheName)
  const url=new URL('./',self.registration.scope)
  const page=await fetch(url,{cache:'reload'})
  if(!page.ok)throw new Error('Studio shell unavailable')
  const markup=await page.clone().text()
  const assets=[...markup.matchAll(/(?:href|src)="([^"]+\.(?:js|css|svg))"/g)].map(match=>new URL(match[1],url).href)
  const gallery=['suv','sedan','hatchback','pickup','coupe','minibus','tricycle','motorcycle','van','wagon','truck','luxury-sedan'].map(id=>new URL('platforms/'+id+'.webp',url).href)
  await cache.put(url,page)
  await cache.addAll([...new Set([...assets,...gallery])])
  for(const asset of assets.filter(asset=>asset.endsWith('.css'))){
   const css=await (await cache.match(asset)).text()
   const fonts=[...css.matchAll(/url\(([^)]+\.woff2)\)/g)].map(match=>new URL(match[1].replace(/['"]/g,''),asset).href)
   await cache.addAll([...new Set(fonts)])
  }
  await self.skipWaiting()
 })())
})
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const name of await caches.keys())if(name.startsWith('kok-studio-v1:')&&name!==cacheName)await caches.delete(name)
 await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
 const request=event.request
 if(request.method!=='GET'||new URL(request.url).origin!==location.origin)return
 event.respondWith((async()=>{
  const cache=await caches.open(cacheName)
  if(request.mode==='navigate'){
   try{return await fetch(request)}catch{return await cache.match(new URL('./',self.registration.scope))}
  }
  const cached=await cache.match(request,{ignoreVary:true})
  if(cached)return cached
  const response=await fetch(request)
  if(response.ok)await cache.put(request,response.clone())
  return response
 })())
})
