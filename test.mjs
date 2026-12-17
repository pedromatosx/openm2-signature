import { chromium, webkit } from 'playwright'
import { mkdirSync, existsSync } from 'node:fs'
import assert from 'node:assert/strict'

const base=process.env.URL || 'http://127.0.0.1:4173/'
const folder=process.env.EVIDENCE || 'test-results'
mkdirSync(folder,{recursive:true})
const mode=process.argv[2] || 'desktop'
const small=mode==='mobile'
const options=small ? {viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2}:{viewport:{width:1440,height:900}}
const errors=[]
const pw=small?webkit:chromium
const executablePath=small?undefined:process.env.CHROME
if (executablePath)assert.ok(existsSync(executablePath))
const browser=await pw.launch({executablePath,args:small?[]:['--enable-unsafe-swiftshader']})
try {
  const p=await browser.newPage(options)
  const shot=async name=>p.screenshot({path:folder+'/'+mode+'-'+name+'.jpg',quality:93})
  const $=sel=>p.locator(sel)
  p.setDefaultTimeout(30000)
  p.on('pageerror',e=>errors.push(e.message))
  p.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
  if(mode==='fallback'){
    await p.emulateMedia({reducedMotion:'reduce'})
    await p.addInitScript(()=>{const orig=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...args){return t==='webgl2'?null:orig.call(this,t,...args)}})
  }
  await p.goto(base,{waitUntil:'load',timeout:60000})
  await p.evaluate(async()=>{await document.fonts.ready;await document.querySelector('#frame').decode()})
  assert.equal(await p.title(),'OpenM2 Signature — Firmware e Studio para a Matribox II')
  await shot('inicio')
  if(mode==='layout'){
    for(const [w,h] of [[320,568],[360,640],[375,667],[390,844],[412,915],[500,730],[560,680],[680,740],[700,720],[720,600],[768,1024],[820,1180],[821,768],[852,393],[915,412],[1024,768],[1200,600],[1280,720],[1366,768],[1440,900],[1680,1050],[1920,1080],[2560,1440]]){
      await p.setViewportSize({width:w,height:h})
      await p.waitForTimeout(130)
      const metrics=await p.evaluate(()=>{
        const b=s=>document.querySelector(s).getBoundingClientRect()
        return {bottom:Math.round(innerHeight-b('.actions').bottom),gap:Math.round(b('.lettering').top-b('.navigation').bottom),overflow:document.documentElement.scrollWidth-innerWidth}
      })
      console.log(w,h,JSON.stringify(metrics))
      if(metrics.bottom<0||metrics.gap<-10||metrics.overflow)errors.push([w,h,metrics])
    }
  }else if (mode==='fallback'){
    assert.equal(await $('.stage').evaluate(e=>getComputedStyle(e).position),'relative')
    await $('.primary').click()
    await $('#viewer[data-static]').waitFor()
    await $('.views button').nth(3).click()
    await $('.backup').evaluate(el=>el.decode())
    assert.match(await $('.backup').getAttribute('src'),/traseira.webp/)
    for(let i=0;i<5;i++){
      await $('.displays button').nth(i).click()
      await $('.backup').evaluate(el=>el.decode())
    }
    await shot('estatico')
    await $('#viewer .close').click()
    await $('a[href="#firmware"].text-link').click()
    await p.waitForTimeout(350)
    await shot('movimento-reduzido')
    assert.equal(await p.evaluate(()=>performance.getEntriesByType('resource').filter(e=>e.name.includes('/orbita/')).length),0)
  }else{
    assert.equal(await p.evaluate(()=>performance.getEntriesByType('resource').some(e=>e.name.endsWith('.glb'))),false)
    await p.evaluate(()=>scrollTo(0,innerHeight*.72))
    await p.waitForFunction(()=>!document.querySelector('canvas.orbit').hidden && +document.querySelector('canvas.orbit').dataset.frame>1)
    await p.waitForTimeout(650)
    assert.ok(await $('canvas.orbit').isVisible())
    assert.ok(await $('canvas.orbit').evaluate(el=>Math.abs(el.getBoundingClientRect().x-el.parentElement.getBoundingClientRect().x)<1))
    await shot('giro')
    if(small)await $('.menu').click()
    await $('#links a[href="#firmware"]').click()
    await p.waitForFunction(()=>!document.querySelector('img.orbit').hidden && document.querySelector('img.orbit').naturalWidth>=2500)
    await p.waitForTimeout(750)
    await shot('firmware')
    assert.equal(await $('#lcd').evaluate(e=>e.inert),false)
    if(!small){
      await $('#lcd').click()
      await $('#viewport canvas').waitFor({timeout:60000})
      await p.waitForFunction(()=>document.querySelector('.backup').hidden)
      const sizes=await p.evaluate(async()=>Promise.all(performance.getEntriesByType('resource')
        .filter(r=>/tela-[1-5]\.webp/.test(r.name)).map(async r=>{
          const img=new Image()
          img.src=r.name
          await img.decode()
          return [img.naturalWidth,img.naturalHeight]
        })))
      assert.deepEqual(sizes,Array(5).fill([2880,1632]))
      await shot('ampliado')
      for(let i=0;i<5;i++){
        await $('.displays button').nth(i).click()
        await p.waitForFunction(i=>document.querySelectorAll('.displays button')[i].getAttribute('aria-pressed')==='true',i)
        if(i===1){await p.waitForTimeout(800);await shot('dual')}
      }
      await $('.views button').nth(0).click()
      await p.waitForTimeout(1800)
      await shot('frente')
      await p.mouse.move(530,332)
      await p.mouse.down()
      await p.mouse.move(762,351,{steps:6})
      await p.mouse.up()
      assert.equal(await $('.views [aria-pressed=true]').count(),0)
      await $('.zoom-buttons button').nth(1).click()
      await $('#viewport').press('ArrowRight')
      await $('.views button').nth(3).click()
      await p.waitForTimeout(2300)
      await shot('traseira')
      await p.keyboard.press('Escape')
      await $('#viewer').waitFor({state:'hidden'})
    }
    await p.evaluate(()=>document.getElementById('recursos').scrollIntoView())
    await p.waitForTimeout(450)
    await shot('recursos')
    for(const el of await $('[data-feature]').all()){
      await el.click()
      await $('#detail[open]').waitFor()
      assert.ok((await $('#detail-title').innerText()).length)
      await $('#detail .close').click()
    }
    if(small)await $('.menu').click()
    await $('#links a[href="#studio"]').click()
    await p.waitForTimeout(1200)
    await $('#studio-shot').evaluate(e=>e.decode())
    await shot('studio')
    const tabs=$('.gallery .tabs button')
    for(const i of [0,1,2,0]){
      await tabs.nth(i).click()
      const dims=await $('#studio-shot').evaluate(async e=>{await e.decode();return [e.naturalWidth,e.naturalHeight]})
      assert.deepEqual(dims,[1920,1080])
      await $('.screen').click()
      await $('#lightbox[open]').waitFor()
      await $('.zoom-image').click()
      assert.ok(await $('.zoom-image.zoomed').isVisible())
      await $('#lightbox .close').click()
    }
    await $('.cards').evaluate(el=>el.scrollIntoView({block:'center'}))
    await p.waitForTimeout(350)
    await shot('mais')
    await $('summary').first().click()
    assert.equal(await $('details[open]').count(),1)
    await $('footer a[href="#inicio"]').first().click()
    await p.waitForFunction(()=>window.scrollY===0)
    const frames=await p.evaluate(()=>performance.getEntriesByType('resource').filter(e=>e.name.includes('/orbita/')).length)
    console.log('frames',frames)
    assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
  }
  assert.deepEqual(errors,[])
  console.log('PASS',mode,base,browser.version())
}catch(e){console.error(errors.slice(0,6));throw e}
finally{await browser.close()}
