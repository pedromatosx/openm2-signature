import { panel } from './panel.js'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'

function reflections(renderer) {
  const studio = new T.Scene()
  studio.background = new T.Color(.012,.014,.018)
  const plane = new T.PlaneGeometry()
  function strip(x,y,z,w,h,power,r=1,g=1,b=1) {
    const panel = new T.Mesh(plane,new T.MeshBasicMaterial({color:new T.Color(r*power,g*power,b*power),side:T.DoubleSide}))
    panel.position.set(x,y,z)
    panel.scale.set(w,h,1)
    panel.lookAt(0,0,0)
    studio.add(panel)
  }
  strip(-4,4,2,3,4,2.4)
  strip(-5,.4,-1,.6,5,6,1,.56,.25)
  strip(2,4,-5,7,1.2,4,.82,.91,1)
  strip(5,2,0,1,4,3.6,.84,.92,1)
  strip(-2,0,5,1,3,1.6)
  strip(1,5,.7,4,.6,2.2)
  strip(0,-4,2,5,2,.6)
  strip(0,1,-5,7,.27,4)
  strip(1.8,1,5,.25,4,5)
  strip(-1.3,.5,5,.3,4,2)
  const pmrem=new T.PMREMGenerator(renderer)
  const map=pmrem.fromScene(studio,.025,.1,20,{size:128}).texture
  pmrem.dispose()
  plane.dispose()
  for(const item of studio.children)item.material.dispose()
  return map
}

export async function createViewer(dialog,asset,reduce){
  const el=dialog.querySelector('#viewport')
  const status=dialog.querySelector('#status')
  const viewButtons=[...dialog.querySelectorAll('.views button')]
  const zoomButtons=[...dialog.querySelectorAll('.zoom-buttons button')]
  const renderer=new T.WebGLRenderer({alpha:true,antialias:true,powerPreference:'high-performance'})
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const textures=new T.TextureLoader()
  const [model,ao,...screens]=await Promise.all([loader.loadAsync(asset('qme-100.glb')),textures.loadAsync(asset('oclusao.webp')),...[5,4,3,1,2].map(i=>textures.loadAsync(asset('tela-'+i+'.webp?v=6x')))])
  const scene=new T.Scene()
  const group=model.scene
  const camera=new T.PerspectiveCamera(28,1,.15,12)
  scene.environment=reflections(renderer)
  scene.environmentIntensity=.72
  const original=new T.Box3().setFromObject(group,true)
  const scale=3/original.getSize(new T.Vector3()).x
  const radius=original.getSize(new T.Vector3()).length()*scale*.5+.02
  group.scale.multiplyScalar(scale)
  group.position.copy(original.getCenter(new T.Vector3())).multiplyScalar(-scale)
  group.updateMatrixWorld(true)
  scene.add(group)
  const display=new T.MeshBasicMaterial({map:screens[0],toneMapped:false,
    polygonOffset:true,polygonOffsetFactor:0,polygonOffsetUnits:-2})
  const anisotropy=renderer.capabilities.getMaxAnisotropy()
  for(const tex of screens){
    tex.colorSpace=T.SRGBColorSpace
    tex.anisotropy=Math.min(16,anisotropy)
    tex.minFilter=T.LinearMipmapLinearFilter
  }
  let lcd
  const lcdBounds=new T.Box3()
  const vertex=new T.Vector3()
  const rendererSize=new T.Vector2()
  group.traverse(item=>{
    if(!item.isMesh)return
    item.castShadow=item.receiveShadow=true
    const m=item.material
    if(m.name==='lcd_pixels'){
      lcd=item
      lcdBounds.setFromObject(item,true)
    } else if(m.name.startsWith('lamp_')){
      m.emissive.copy(m.color)
      m.emissiveIntensity=1.35
    } else if(m.name==='graphite'){
      m.color.multiply(new T.Color(.48,.51,.55))
      m.roughness=.48
      const attr=item.geometry.attributes.position
      const uv=new Float32Array(attr.count*2)
      for(let i=0;i<attr.count;i++){
        vertex.fromBufferAttribute(attr,i).applyMatrix4(item.matrixWorld)
        uv[2*i]=T.MathUtils.clamp(.5+vertex.x/3,.003,.997)
        uv[2*i+1]=T.MathUtils.clamp((82-vertex.z*92)/159,.003,.997)
      }
      item.geometry.setAttribute('uv',new T.BufferAttribute(uv,2))
      m.aoMap=ao
      m.aoMapIntensity=1.1
      const grain=new Uint8Array(256*256*4)
      let seed=763
      for(let i=0;i<grain.length;i+=4){
        seed=(1664525*seed+1013904223)>>>0
        const n=198+(seed>>26)
        grain.set([n,n,n,255],i)
      }
      m.map=new T.DataTexture(grain,256,256)
      m.map.wrapT=m.map.wrapS=T.RepeatWrapping
      m.map.generateMipmaps=true
      m.map.magFilter=T.LinearFilter
      m.map.minFilter=T.LinearMipmapLinearFilter
      m.map.anisotropy=Math.min(4,anisotropy)
      m.map.repeat.set(8,5)
      m.map.needsUpdate=true
    } else if(m.name==='white_ink'){
      m.color.multiplyScalar(.66)
      m.polygonOffset=true
      m.polygonOffsetFactor=-2
      m.polygonOffsetUnits=-2
    }
  })
  if(!lcd)throw Error('LCD')
  // The GLB's closed LCD shell overlaps the recess by 0.001 mm.
  // Keep only the emitting face. Leave occlusion by the real bezel and knobs enabled.
  lcd.removeFromParent()
  lcd.geometry.dispose()
  lcd.material.dispose()
  const center=lcdBounds.getCenter(new T.Vector3())
  const span=lcdBounds.getSize(new T.Vector3())
  center.y=lcdBounds.max.y+.0001
  lcd=new T.Mesh(new T.PlaneGeometry(span.x,span.z),display)
  lcd.rotation.x=-Math.PI/2
  lcd.position.copy(center)
  scene.add(lcd)
  const key=new T.DirectionalLight(0xfff7ed,1.58)
  key.position.set(-2,5,1)
  key.castShadow=true
  key.shadow.mapSize.set(2048,2048)
  Object.assign(key.shadow.camera,{near:.2,far:10,left:-2,right:2,top:2,bottom:-2})
  key.shadow.camera.updateProjectionMatrix()
  key.shadow.bias=-.00012
  key.shadow.normalBias=.002
  key.shadow.radius=3
  scene.add(key)
  const rim=new T.DirectionalLight(0xffc287,.56)
  rim.position.set(-3,1,-5)
  scene.add(rim)
  const fill=new T.DirectionalLight(0xd8e8ff,1.4)
  fill.position.set(3,2,-1)
  scene.add(fill)
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  renderer.shadowMap.autoUpdate=false
  renderer.shadowMap.needsUpdate=true
  el.append(renderer.domElement)
  const poses=[
    {az:.20,el:.59,zoom:.97,lcd:0},
    {az:0,el:Math.PI/2-.002,zoom:2.78,lcd:1},
    {az:0,el:Math.PI/2-.002,zoom:.91,lcd:0},
    {az:Math.PI,el:.09,zoom:1.04,lcd:0}
  ]
  const clamp=(x,a,b)=>Math.min(b,Math.max(a,x))
  let active=0, current={...poses[0]}, target={...current}, raf=0, last=0
  const focal=new T.Vector3()
  const velocity={az:0,el:0,zoom:0,lcd:0}
  let response=14
  function paint(time){
    raf=0
    if(!dialog.open || !el.clientHeight)return
    const dt=last ? clamp(time-last,1,80)/1000 : 1/60
    const decay=Math.exp(-response*dt)
    last=time
    let needsFrame=false
    // Exact critically damped spring, with the same timing on 60 and 120 Hz panels.
    for(const k in target){
      const error=current[k]-target[k]
      const step=(velocity[k]+response*error)*dt
      if(!reduce.matches && (Math.abs(error)>.0001 || Math.abs(velocity[k])>.002)){
        current[k]=target[k]+(error+step)*decay
        velocity[k]=(velocity[k]-response*step)*decay
        needsFrame=true
      }else{
        current[k]=target[k]
        velocity[k]=0
      }
    }
    const {az,el:tilt,zoom,lcd:factor}=current
    const full=Math.max(5.2,7.28/camera.aspect)
    const close=poses[1].zoom*Math.max(1.48,2.32/camera.aspect)
    const distance=T.MathUtils.lerp(full,close,factor)/zoom
    focal.copy(center).multiplyScalar(factor)
    // Bound depth by the actual model even when zoomed out on a portrait screen.
    const reach=radius+focal.length()
    camera.near=Math.max(.15,distance-reach)
    camera.far=distance+reach
    camera.updateProjectionMatrix()
    camera.position.set(Math.sin(az)*Math.cos(tilt),Math.sin(tilt),Math.cos(az)*Math.cos(tilt)).multiplyScalar(distance).add(focal)
    camera.lookAt(focal)
    renderer.render(scene,camera)
    controls.project(rendererSize.x,rendererSize.y)
    el.querySelector('.backup').hidden=true
    if(needsFrame)draw()
    else last=0
  }
  function draw(){
    if(!raf && dialog.open)raf=requestAnimationFrame(paint)
  }
  function resize(){
    if(!dialog.open)return
    rendererSize.set(el.clientWidth,el.clientHeight)
    if(!rendererSize.x || !rendererSize.y)return
    const ratio=Math.min(2.5,Math.max(1.25,devicePixelRatio),Math.sqrt(3200000/(rendererSize.x*rendererSize.y)))
    renderer.setDrawingBufferSize(rendererSize.x,rendererSize.y,ratio)
    camera.aspect=rendererSize.x/rendererSize.y
    draw()
  }
  new ResizeObserver(resize).observe(el)
  const pressed=(buttons,i)=>buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)))
  function chooseView(i){
    active=i
    response=14
    for(const k in velocity)velocity[k]=0
    target={...poses[i]}
    target.az+=Math.round((current.az-target.az)/(2*Math.PI))*2*Math.PI
    pressed(viewButtons,active)
    status.textContent=i===1?'Clique no visor para voltar ao painel.':'Clique para acionar. Use a roda sobre os knobs. Arraste o chassi para girar.'
    draw()
  }
  function rotate(dx,dy){
    response=pointers.size?52:25
    target.az-=dx
    target.el=clamp(target.el+dy,.017,Math.PI/2-.002)
    pressed(viewButtons,-1)
    draw()
  }
  function zoom(f){
    response=pointers.size?52:28
    target.zoom=clamp(target.zoom*f,.68,3.8)
    if(target.zoom<1.2)target.lcd=0
    draw()
  }
  viewButtons.forEach((btn,i)=>btn.onclick=()=>chooseView(i))
  const rocker=new T.Group()
  const moving=[]
  group.traverse(node=>{
    if(['rocker','raised'].includes(node.material?.name))moving.push(node)
  })
  const bounds=new T.Box3()
  for(const node of moving)bounds.expandByObject(node,true)
  bounds.getCenter(rocker.position)
  scene.add(rocker)
  for(const node of moving)rocker.attach(node)
  const controls=panel(dialog,el,camera,display,draw,chooseView,screens,value=>{
    rocker.rotation.x=(1-value)*.135
    draw()
  })
  zoomButtons.forEach((btn,i)=>btn.onclick=()=>zoom(i?1.22:1/1.22))
  const pointers=new Map()
  const spacing=()=>{const [a,b]=[...pointers.values()];return Math.hypot(a.x-b.x,a.y-b.y)}
  let motion=0
  el.onpointerdown=e=>{
    if(e.button!==0)return
    el.setPointerCapture(e.pointerId)
    if(!pointers.size)motion=0
    const p={x:e.clientX,y:e.clientY,key:controls.hit(e),time:performance.now(),steps:0}
    pointers.set(e.pointerId,p)
    if(p.key==='FS_C')setTimeout(()=>{
      if(pointers.size===1 && pointers.get(e.pointerId)===p && motion<=9 && dialog.open){
        p.held=true
        controls.trigger('FS_C',1600)
      }
    },510)
  }
  el.onpointermove=e=>{
    const p=pointers.get(e.pointerId)
    if(!p)return
    const d=pointers.size===2?spacing():0
    const dx=e.clientX-p.x,dy=e.clientY-p.y
    motion=Math.max(motion,Math.hypot(e.clientX-(p.startX??=p.x),e.clientY-(p.startY??=p.y)))
    p.x=e.clientX;p.y=e.clientY
    if(d>0){zoom(spacing()/d);motion=20}
    else if(motion>4 && controls.rotary.includes(p.key)){
      p.steps+=(dx-dy)/10
      const delta=Math.trunc(p.steps)
      if(delta){controls.turn(p.key,delta);p.steps-=delta}
    }else if(motion>4 && !p.key)rotate(dx*.008,dy*.007)
  }
  const ray=new T.Raycaster()
  el.onpointerup=e=>{
    if(!pointers.has(e.pointerId))return
    const p=pointers.get(e.pointerId)
    pointers.delete(e.pointerId)
    if(p.held || motion>(p.key&&!controls.rotary.includes(p.key)?9:4) || pointers.size)return
    if(p.key){
      const held=performance.now()-p.time
      controls.trigger(p.key,held>500?Math.max(1600,Math.round(held)):80,e.shiftKey)
      return
    }
    const r=el.getBoundingClientRect()
    ray.setFromCamera({x:2*(e.clientX-r.x)/r.width-1,y:1-2*(e.clientY-r.y)/r.height},camera)
    const first=ray.intersectObjects([lcd,group],true)[0]
    if(first?.object===lcd){
      if(controls.touchLCD(first.uv.x,1-first.uv.y))return
      chooseView(active===1?2:1)
    }
  }
  el.onlostpointercapture=el.onpointercancel=e=>pointers.delete(e.pointerId)
  el.onwheel=e=>{e.preventDefault();const k=controls.hit(e);if(controls.rotary.includes(k))return controls.wheel(k,e);zoom(Math.exp(clamp(-e.deltaY*.0015,-.25,.25)))}
  el.onkeydown=e=>{
    if(e.target!==el)return
    if(e.key==='Enter'){e.preventDefault();controls.trigger('PARA');return}
    const keys={ArrowLeft:()=>rotate(.22,0),ArrowRight:()=>rotate(-.22,0),ArrowUp:()=>rotate(0,.18),ArrowDown:()=>rotate(0,-.18),'+':()=>zoom(1.2),'=':()=>zoom(1.2),'-':()=>zoom(1/1.2),Home:()=>chooseView(0)}
    if(keys[e.key]){e.preventDefault();keys[e.key]()}
  }
  return {show(i){
    last=0
    controls.open(i)
    current={...target}
    resize()
    if(dialog.querySelector('.close').matches(':focus-visible') && !matchMedia('(pointer:coarse)').matches)el.focus({preventScroll:true})
  }}
}
