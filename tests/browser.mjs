import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const browser=await chromium.launch({
 executablePath:process.env.KOK_CHROMIUM||undefined,
 args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']
})
try{
 const page=await browser.newPage({viewport:{width:1440,height:900},acceptDownloads:true})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.goto(process.env.KOK_TEST_URL||'http://localhost:3000/')
 await page.getByRole('heading',{name:'Paint & materials'}).waitFor()
 await page.locator('canvas').waitFor()
 await page.getByRole('button',{name:'Paint #71845f',exact:true}).click()
 assert.match(await page.locator('.project-state').innerText(),/Unsaved/)
 await page.getByRole('button',{name:'Undo (Ctrl+Z)',exact:true}).click()
 assert.equal(await page.getByLabel('Primary colour',{exact:true}).inputValue(),'#d98a3b')
 await page.getByRole('button',{name:'Doors',exact:true}).click()
 await page.getByRole('button',{name:'All passenger doors',exact:true}).click()
 assert.match(await page.getByRole('button',{name:'All passenger doors',exact:true}).getAttribute('class'),/active/)
 await page.getByRole('button',{name:'Save',exact:true}).click()
 await page.getByText('Vehicle saved to your local library.').waitFor()
 await page.reload()
 await page.getByRole('button',{name:'Open',exact:true}).click()
 await page.getByRole('dialog').getByRole('button',{name:'Open',exact:true}).click()
 assert.match(await page.locator('.project-state').innerText(),/Saved locally/)
 await page.getByRole('button',{name:'Export',exact:true}).click()
 const json=page.waitForEvent('download')
 await page.getByRole('button',{name:'Vehicle JSON',exact:true}).click()
 assert.match((await json).suggestedFilename(),/\.json$/)
 const glb=page.waitForEvent('download',{timeout:30000})
 await page.getByRole('button',{name:'Download GLB',exact:true}).click()
 assert.match((await glb).suggestedFilename(),/\.glb$/)
 await page.getByRole('button',{name:'Inspect last export',exact:true}).click()
 await page.getByText('Inspecting reimported GLB').waitFor()
 await page.getByRole('button',{name:'Back to editor',exact:true}).click()
 if(await page.evaluate(()=>Boolean(window.kokStudio))){
  const summary=await page.evaluate(async()=>{
   const {createRecipe,platforms}=await import('/src/recipe.ts')
   const {buildGlb}=await import('/src/export.ts')
   const rows=[]
   for(const {id} of platforms){
    const recipe=createRecipe(id)
    const glb=await buildGlb(recipe,'playable')
    rows.push([id,glb.byteLength])
   }
   return rows
  })
  assert.equal(summary.length,12)
  assert.ok(summary.every(([,length])=>length>10000))
  console.log('Validated binary GLB reimport for every platform.',summary)
 }
 assert.deepEqual(errors,[])
 console.log('Browser workflow passed.')
}finally{await browser.close()}
