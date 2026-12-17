import {demo} from './demo.js'
import * as T from 'three'

// Centres in millimetres from the QME-100 drawing. The GLB origin is the bounds centre.
const targets=[
 ['MASTER',23.5,126.4,50.5,14],['PARA',165.5,126.4,50.6,14],
 ...['GLOBAL','DRUM','EXIT','SAVE'].map((id,i)=>[id,[15,32,157,174][i],102.6,37.4,7]),
 ...[1,2,3].map(i=>['K'+i,24.5+i*35,72.9,47.7,10]),
 ...'FX1 FX2 FX3 NR CAB EQ MOD DLY RVB'.split(' ').map((id,i)=>[id,31.7+i*15.7,53.9,37.5,7.6]),
 ...['A','B','C'].map((id,i)=>['FS_'+id,29.5+65*i,19.9,53,13]),
 ['EXP1',232,79.5,49,31]
]
const names={FX3:'AMP',K1:'Knob 1',K2:'Knob 2',K3:'Knob 3',EXP1:'Expressão',FS_A:'A',FS_B:'B',FS_C:'C',AB:'A+B',BC:'B+C',AC:'A+C',ENC:'PARA'}
const label=id=>names[id]||id
const rotary=['PARA','K1','K2','K3','EXP1','MASTER']
export function panel(dialog,el,camera,display,draw,chooseView,screens,tilt){
  const status=dialog.querySelector('#status'), tools=dialog.querySelector('.hardware')
  const marker=document.createElement('span')
  marker.className='pointer-tag'
  marker.hidden=true
  el.append(marker)
  const navigate=demo()
  const scenes=[...dialog.querySelectorAll('[data-scene]')]
  const captures=scenes.map(btn=>{
    const img=new Image()
    img.src=import.meta.env.BASE_URL+'cena-'+btn.dataset.scene+'.png'
    btn.onclick=()=>scene(Number(btn.dataset.scene))
    return img
  })
  const colors=['#6bd98b','#67b6ff','#ffd458','#f6eee5','#fa7775','#60d4de']
  scenes.forEach((btn,i)=>btn.style.setProperty('--scene',colors[i]))
  let showingScenes=false,revision=0,requested=0,pristine=true
  function paintLCD(img){
    ctx.drawImage(img,0,0,canvas.width,canvas.height)
    texture.needsUpdate=true
    display.map=texture
    preview.src=img.src
    draw()
  }
  function indicate(value){
    dialog.dataset.scene=String(value)
    dialog.style.setProperty('--active-scene',colors[value-1]||'#efb66b')
    scenes.forEach(btn=>btn.setAttribute('aria-pressed',String(Number(btn.dataset.scene)===value)))
  }
  function scene(value){
    requested=value
    revision++
    showingScenes=true
    mark(2)
    const img=captures[value-1]
    if(pristine && values.EXP1===100 && img.naturalWidth)paintLCD(img)
    indicate(value)
    send('scene',value)
  }
  function touchLCD(u,v){
    if(!showingScenes || u<.01 || u>.99 || v<112/272 || v>209/272)return false
    scene(1+Math.floor(u*3)+(v>160/272?3:0))
    return true
  }
  const monitor=dialog.querySelector('.monitor')
  const preview=monitor.querySelector('img')
  monitor.addEventListener('click',e=>{
    const box=preview.getBoundingClientRect()
    if(touchLCD((e.clientX-box.x)/box.width,(e.clientY-box.y)/box.height))e.stopImmediatePropagation()
  })
  const v=new T.Vector3(),cam=new T.Vector3()
  const spots=new Map(), pairs=new Map()
  const layer=document.createElement('div')
  layer.className='dial-layer'
  el.append(layer)
  for(const key of rotary){
    const group=document.createElement('div')
    group.className='dial'
    group.dataset.knob=key
    group.setAttribute('role','group')
    group.setAttribute('aria-label',label(key))
    for(const direction of [-1,1]){
      const arrow=document.createElement('button')
      arrow.type='button'
      arrow.dataset.step=direction
      arrow.setAttribute('aria-label',label(key)+(direction<0?' · Anterior':' · Próximo'))
      arrow.innerHTML='<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M7 4l5 5-5 5"/></svg>'
      arrow.onclick=e=>{e.stopPropagation();turn(key,direction)}
      group.append(arrow)
    }
    if(key==='PARA'){
      const ok=document.createElement('button')
      ok.className='confirm'
      ok.textContent='OK'
      ok.setAttribute('aria-label','PARA · OK')
      // Pointer gestures pass through to the knob for drag and long press.
      ok.onclick=()=>trigger('PARA')
      group.append(ok)
    }
    pairs.set(key,group)
    layer.append(group)
  }
  for(const type of ['pointerdown','pointermove','pointerup','contextmenu','dblclick']){
    layer.addEventListener(type,e=>{e.stopPropagation();if(type==='contextmenu')e.preventDefault()})
  }
  layer.onwheel=e=>{
    e.preventDefault();e.stopPropagation()
    const key=e.target.closest('.dial')?.dataset.knob
    if(key)wheel(key,e)
  }
  const ring=document.createElement('span')
  ring.className='control-ring'
  layer.append(ring)
  let highlight,flashTimer
  function flash(key){
    const pt=spots.get(key)
    if(!pt)return
    clearTimeout(flashTimer)
    highlight=key
    place(ring,pt)
    ring.classList.add('lit')
    flashTimer=setTimeout(()=>{highlight=null;ring.classList.remove('lit')},220)
  }
  function place(node,{x,y,r}){
    node.style.left=x+'px'
    node.style.top=y+'px'
    node.style.setProperty('--radius',r+'px')
  }
  function project(width,height){
    spots.clear()
    camera.getWorldDirection(cam)
    layer.hidden=cam.y>-.27
    if(layer.hidden)return
    for(const [key,x,y,z,r] of targets){
      const group=pairs.get(key)
      v.set(x-138,z-25.9,82-y).multiplyScalar(3/276)
      const depth=v.clone().sub(camera.position).dot(cam)
      const factor=height*3/276/(2*depth*Math.tan(camera.fov*Math.PI/360))
      v.project(camera)
      const point={x:(1+v.x)*width/2,y:(1-v.y)*height/2,r:Math.max(7,r*factor)}
      if(group){
        const size=Math.max(17,Math.min(29,factor*8.6))
        const offset=key==='EXP1'?Math.min(18*factor,34):Math.max(size*.62+7,(key.startsWith('K')?7:11)*factor+size*.5)
        group.hidden=depth<camera.near || point.x<offset+size/2 || point.x>width-offset-size/2 ||
          point.y<size/2 || point.y>height-size/2 || (key!=='PARA' && -cam.y<.43)
        if(!group.hidden){
          place(group,point)
          group.style.setProperty('--offset',offset+'px')
          group.style.setProperty('--diameter',size+'px')
        }
      }
      if(depth>=camera.near)spots.set(key,point)
      if(highlight===key)place(ring,point)
    }
  }
  function hit(e){
    const rect=el.getBoundingClientRect()
    let best=1,found
    for(const [key,{x,y,r}] of spots){
      const dx=e.clientX-rect.left-x,dy=e.clientY-rect.top-y
      const distance=Math.hypot(dx,dy*(key==='EXP1'?.48:1))/r
      if(distance<best){best=distance;found=key}
    }
    return found
  }
  const canvas=document.createElement('canvas')
  canvas.width=1920;canvas.height=1088
  const ctx=canvas.getContext('2d',{alpha:false})
  ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high'
  const texture=new T.CanvasTexture(canvas)
  texture.colorSpace=T.SRGBColorSpace
  texture.anisotropy=screens[0].anisotropy
  const select=tools.querySelector('select')
  const shortcuts=[['mode',0],['screen',2],['mode',2],['mode',1],['screen',4]]
  let busy=false,live=false,queue=[],last='',timer,values={MASTER:0,EXP1:100}
  const listen=tools.querySelector('[data-listen]')
  const track=new Audio()
  track.loop=true
  listen.onclick=async()=>{
    if(!track.paused){track.pause();return}
    if(!track.src)track.src=import.meta.env.BASE_URL+'listen/dry.mp3'
    try{await track.play()}catch{listen.textContent='Tentar ouvir'}
  }
  track.onplay=()=>{listen.textContent='Parar guitarra'}
  track.onpause=()=>{listen.textContent='Ouvir guitarra'}
  dialog.addEventListener('close',()=>track.pause())
  function volume(value){
    values.EXP1=Math.max(0,Math.min(100,value))
    const level=values.EXP1/100
    track.volume=level
    tilt(level)
    dialog.dataset.volume=values.EXP1
    status.textContent='Pedal de expressão · Volume '+values.EXP1+'%'
    send('EXP1',values.EXP1)
  }
  const tabs=[...dialog.querySelectorAll('.displays button')]
  function mark(i){tabs.forEach((t,j)=>t.setAttribute('aria-pressed',String(i===j)))}
  async function run(){
    if(busy || !queue.length)return
    clearTimeout(timer)
    busy=true
    const {key,value,version}=queue.shift()
    dialog.dataset.pending=key
    if(key!=='WAIT')status.textContent=key==='init'?'Iniciando a Signature…':label(key)+' · Aguarde…'
    try{
      const data=navigate(key,value)
      const img=new Image()
      img.src=import.meta.env.BASE_URL+data.url
      await img.decode()
      live=true
      if(version!==revision)return
      paintLCD(img)
      if(data.screen===1 && (values.EXP1!==100 || key==='EXP1')){
        ctx.save()
        ctx.scale(canvas.width/480,canvas.height/272)
        ctx.fillStyle='#714e2c'
        ctx.fillRect(112,29,39,18)
        ctx.fillStyle='white'
        ctx.textAlign='right'
        ctx.font='600 12px Arial'
        ctx.fillText(values.EXP1+'%',149,43)
        ctx.restore()
        if(!monitor.hidden)preview.src=canvas.toDataURL('image/jpeg',.92)
      }
      preview.alt=data.title
      mark(data.screen===1?[0,3,2][data.mode]:data.screen===2?1:data.screen===4?4:-1)
      showingScenes=data.mode===2 && data.screen===1
      requested=showingScenes?data.scene:0
      last=showingScenes ? 'Cena '+data.scene+' · Clique nos quadros do visor ou use A, B e C. Segure C para mudar de modo.' : data.preset+' · '+data.title+' · Use ‹ › para girar e clique no centro do PARA para confirmar.'
      status.textContent=data.notice||last
      dialog.dataset.screen=data.screen
      indicate(data.mode===2?data.scene:0)
      dialog.dataset.applied=String(data.scene)
      if(['AC','MASTER','EXP1','K1','K2','K3'].includes(key) && dialog.open)timer=setTimeout(()=>send('WAIT'),1300)
    }catch{
      status.textContent='A captura não carregou. Tente de novo ou selecione Reiniciar.'
      live=false
      queue=[]
    }finally{busy=false;delete dialog.dataset.pending;run()}
  }
  function send(key,value=1){
    if(!key)return
    if(key==='reset'){pristine=true;queue=[];revision++}
    else if(!['init','WAIT','scene','mode','screen'].includes(key))pristine=false
    if(key==='scene' && queue.at(-1)?.key==='scene')queue.pop()
    const tail=queue.at(-1)
    if(tail?.key===key && ['ENC','K1','K2','K3'].includes(key) && Math.sign(value)===Math.sign(tail.value) && Math.abs(tail.value+value)<=12)tail.value+=value
    else if(tail?.key===key && key in values)tail.value=value
    else if(queue.length<32 || key==='scene')queue.push({key,value,version:revision})
    else{status.textContent='Aguarde o visor atualizar.';return}
    if(busy)status.textContent=(live?'Processando':'Iniciando')+' · '+label(key)+' · '+queue.length+' na fila'
    run()
  }
  let wheelTime=0,wheelKey='',pixels=0
  function wheel(key,e){
    if(!e.deltaY)return
    const now=performance.now()
    if(key!==wheelKey || now-wheelTime>160 || pixels*e.deltaY<0)pixels=0
    wheelTime=now;wheelKey=key
    pixels+=e.deltaMode?Math.sign(e.deltaY)*40:e.deltaY
    if(Math.abs(pixels)>=36){turn(key,-Math.sign(pixels));pixels=0}
  }
  function turn(key,delta){
    flash(key)
    if(key==='EXP1')return volume(values.EXP1+delta*5)
    if(key in values){
      values[key]=Math.max(0,Math.min(255,values[key]+delta*12))
      send(key,values[key])
    }else send(key==='PARA'?'ENC':key,delta)
  }
  function trigger(key,ms=80,reverse=false){
    flash(key)
    if(key==='EXP1')return volume(reverse?values.EXP1+10:values.EXP1>0?values.EXP1-10:100)
    if(rotary.includes(key) && key!=='PARA')turn(key,reverse?-1:1)
    else send(key,ms)
  }
  function tab(i){
    if(i===2)return scene(requested||1)
    if(!live){display.map=screens[i];mark(i);draw()}
    send(...shortcuts[i])
  }
  tabs.forEach((btn,i)=>btn.onclick=()=>tab(i))
  for(const btn of tools.querySelectorAll('[data-key]'))btn.onclick=()=>{
    if(btn.dataset.key==='reset'){
      values={MASTER:0,EXP1:100}
      track.volume=1;tilt(1);dialog.dataset.volume=100
    }
    if(btn.dataset.key==='FS_C')return trigger('FS_C',1600)
    send(btn.dataset.key)
  }
  tools.querySelector('[data-monitor]').onclick=()=>{monitor.hidden=!monitor.hidden;if(!monitor.hidden && values.EXP1!==100)preview.src=canvas.toDataURL()}
  monitor.onclick=()=>{monitor.hidden=true}
  select.onchange=()=>{
    const [key,val]=select.value.split(':')
    select.selectedIndex=0
    if(key==='screen')send(key,Number(val))
    else if(key==='ENC')turn('PARA',Number(val))
    else if(key)trigger(key,Number(val)||80)
  }
  select.add(new Option('PARA · Anterior','ENC:-1'))
  select.add(new Option('PARA · Próximo','ENC:1'))
  for(const [key] of targets){
    select.add(new Option(label(key),key))
    if(!rotary.includes(key)||key==='PARA')select.add(new Option('Segurar '+label(key),key+':1600'))
  }
  for(const [i,name] of Object.entries({2:'Cadeia',3:'Módulo',4:'Global',5:'Footswitch',6:'Salvar',7:'Bateria',9:'Afinador',10:'Looper',11:'EQ global',12:'CTRL',13:'EXP',14:'Calibração',15:'Tempo',16:'Restaurar',17:'Bancos',20:'Ajustes do preset'}))
    select.add(new Option('Tela · '+name,'screen:'+i))
  el.addEventListener('pointermove',e=>{
    const key=e.buttons?null:hit(e)
    el.style.cursor=key?'pointer':''
    if(rotary.includes(key)){marker.hidden=true;return}
    marker.hidden=!key
    if(!key)return
    const r=el.getBoundingClientRect()
    marker.textContent=label(key)
    marker.style.left=Math.min(e.clientX-r.left+12,r.width-90)+'px'
    marker.style.top=Math.max(1,e.clientY-r.top-34)+'px'
  })
  el.addEventListener('pointerleave',()=>marker.hidden=true)
  el.oncontextmenu=e=>{e.preventDefault();const key=hit(e);if(key)trigger(key,1600,true)}
  dialog.addEventListener('close',()=>{clearTimeout(timer);monitor.hidden=true})
  return {hit,turn,wheel,trigger,rotary,project,tab,touchLCD,open(i){
    if(!live && !busy && i===undefined)send('init')
    if(i!==undefined){chooseView(1);tab(i)}
    else{chooseView(2);if(live)status.textContent=last}
  }}
}
