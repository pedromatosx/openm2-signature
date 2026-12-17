import { project } from './projection.js'
const last=144
const run=12

// Only retain a short window of decoded frames. A complete decoded orbit
// would need almost 1 GB. The compressed runs take about 8 MB in total.
export function orbit(poster,asset,reduce){
  const container=poster.parentElement
  const canvas=document.createElement('canvas')
  const surface=document.createElement('canvas')
  const ctx=canvas.getContext('2d')
  let render=null,geometry=null,prevLo,prevHi
  const end=new Image()
  for(const layer of [canvas,end,surface]){
    layer.setAttribute('aria-hidden','true')
    layer.className='orbit'
    layer.hidden=true
    container.append(layer)
  }
  const small=matchMedia('(max-width: 820px)').matches
  surface.width=canvas.width=1440
  surface.height=canvas.height=canvas.width*.8
  end.alt=''
  end.decoding='async'
  const saver=Boolean(navigator.connection?.saveData)
  const packs=new Map(),raw=new Map(),ready=new Map(),pending=new Set()
  const forward=small?7:11,back=small?3:5
  let target=0,previous=0,usingFallback=false
  let pos=0,dir=1,visible=poster,painted=0,loading=0,scheduled=0,started=false,topReady=false
  canvas.dataset.frame='0'
  function setup(){
    render=null
    try{render=project(surface,geometry)}catch{usingFallback=true}
    pump();queue()
  }
  surface.addEventListener('webglcontextlost',e=>{e.preventDefault();render=null;usingFallback=true;pump();queue()})
  surface.addEventListener('webglcontextrestored',setup)
  function show(layer,index){
    if(visible!==layer){
      layer.hidden=false
      visible.hidden=true
      visible=layer
    }
    painted=index
    canvas.dataset.frame=String(index)
  }
  function queue(){
    if(!scheduled)scheduled=requestAnimationFrame(draw)
  }
  function draw(now){
    scheduled=0
    if(reduce.matches){show(poster,0);return}
    // Advance by elapsed time even after a late download or an abrupt scrollbar drag.
    const dt=previous?Math.min(1/40,(now-previous)/1000):1/60
    previous=now
    const limit=Math.max(.01,dt*174)
    pos=painted+Math.max(-limit,Math.min(limit,target-painted))
    if(Math.abs(pos-target)<.00001)pos=target
    if(!pos){show(poster,0);return}
    pump()
    if(!render&&!usingFallback)return
    if(pos===last && topReady){show(end,last);return}
    let lo=-1,hi=last+1
    const stride=render && packs.get(0)!=='failed'?6:1
    for(const k of ready.keys()){
      if(stride>1 && k!==0 && k!==last && k%stride!==1)continue
      if(!render && (k===0||k===last))continue
      if(k<=pos && k>lo)lo=k
      if(k>=pos && k<hi)hi=k
    }
    if(lo<0 && hi>last)return
    if(lo<0)lo=hi
    if(hi>last)hi=lo
    // Avoid projecting unseen faces from a distant view on a cold connection.
    const distance=Math.min(Math.abs(pos-lo),Math.abs(hi-pos))
    if(painted===pos && prevLo===lo && prevHi===hi && visible===(render?surface:canvas))return
    if(distance>12)return
    if(hi-lo>18){
      if(pos-lo<hi-pos)hi=lo
      else lo=hi
    }
    if(pos!==target)queue()
    if(render){
      render(pos,lo,hi,ready)
      show(surface,pos)
    }else{
      ctx.clearRect(0,0,canvas.width,canvas.height)
      const f=lo===hi?0:(pos-lo)/(hi-lo)
      ctx.globalAlpha=1-f
      ctx.drawImage(ready.get(lo),0,0)
      if(f){
        ctx.globalCompositeOperation='lighter'
        ctx.globalAlpha=f
        ctx.drawImage(ready.get(hi),0,0)
        ctx.globalCompositeOperation='source-over'
      }
      ctx.globalAlpha=1
      show(canvas,pos)
    }
    prevLo=lo;prevHi=hi
  }
  async function receive(res){
    if(!res.ok)throw Error(res.status)
    const reader=res.body?.getReader()
    let tail=new Uint8Array()
    do{
      const {value,done}=reader?await reader.read():{value:new Uint8Array(await res.arrayBuffer()),done:false}
      if(done)break
      const bytes=new Uint8Array(tail.length+value.length)
      bytes.set(tail)
      bytes.set(value,tail.length)
      const view=new DataView(bytes.buffer)
      let i=0
      while(i+5<=bytes.length){
        const k=view.getUint8(i),size=view.getUint32(i+1,true)
        if(!k||k>=last||!size||size>2000000)throw Error('Invalid orbit data')
        if(i+5+size>bytes.length)break
        i+=5
        raw.set(k,new Blob([bytes.subarray(i,i+size)],{type:'image/webp'}))
        i+=size
      }
      tail=bytes.slice(i)
      if(i)pump()
    }while(reader)
    if(tail.length)throw Error('Truncated orbit data')
  }
  function load(key){
    packs.set(key,'loading')
    loading++
    fetch(asset('orbita/native-'+key+'.bin'),{priority:key===0?'high':'low'})
      .then(receive)
      .then(()=>packs.set(key,'ready'))
      .catch(()=>packs.set(key,'failed'))
      .finally(()=>{loading--;pump()})
  }
  async function decode(k){
    const blob=raw.get(k)
    pending.add(k)
    let image
    try{
      if(window.createImageBitmap){
        try{image=await createImageBitmap(blob,{premultiplyAlpha:"premultiply"})}catch{/* WebKit can decode via HTMLImageElement. */}
      }
      if(!image){
        const url=URL.createObjectURL(blob)
        try{image=new Image();image.src=url;await image.decode()}
        finally{URL.revokeObjectURL(url)}
      }
      ready.set(k,image)
    }catch{raw.delete(k)}
    finally{
      pending.delete(k)
      queue()
      pump()
    }
  }
  function pump(){
    if(!started || reduce.matches || document.hidden)return
    const region=Math.min(12,1+Math.floor(pos/run))
    // Fetch the coarser path first so a quick scroll can always skip ahead.
    const order=[0,region]
    if(!saver)for(let i=1;i<12;i++)order.push(region+dir*i,region-dir*i)
    for(const id of order){
      if(loading>=3 || (id && (packs.get(0)==='loading' || (render && packs.get(0)==='ready'))))break
      if(id>=0 && id<=12 && !packs.has(id))load(id)
    }
    const first=Math.round(pos)
    const dense=!render || packs.get(0)==='failed'
    const near=dense?[first,Math.floor(pos),Math.ceil(pos),0,last]:[0,last]
    // Find the closest available textures on both sides, even during download.
    for(const side of [dir,-dir]){
      for(let i=1;dense && i<=18;i++){
        const k=first+i*side
        if(raw.has(k)){near.push(k);break}
      }
    }
    for(let i=1;dense && i<=forward;i++){
      near.push(first+dir*i)
      if(i<=back)near.push(first-dir*i)
    }
    for(const stride of [6,12]){
      const anchor=1+stride*Math.floor((first-1)/stride)
      near.push(anchor,anchor+stride,anchor+stride*2,anchor-stride,anchor+stride*3,anchor-stride*2)
    }
    for(const [k,image] of ready)if(!near.includes(k)){
      image.close?.()
      ready.delete(k)
    }
    for(const k of near){
      if(pending.size>=3)break
      if(raw.has(k) && !ready.has(k) && !pending.has(k))decode(k)
    }
  }
  function start(){
    if(started || reduce.matches || document.hidden)return
    started=true
    fetch(asset('camera.bin'),{priority:'high'}).then(res=>{
      if(!res.ok)throw Error(res.status)
      return res.arrayBuffer()
    }).then(bytes=>{geometry=bytes;setup()}).catch(()=>{usingFallback=true;queue()})
    poster.decode().then(()=>{ready.set(0,poster);queue()}).catch(()=>{})
    end.fetchPriority='low'
    end.src=asset('vista.webp?v=6x')
    end.decode().then(()=>{topReady=true;ready.set(last,end);queue()}).catch(()=>{})
    pump()
  }
  function warm(){
    if(!saver && !reduce.matches)start()
  }
  warm()
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){warm();pump()}})
  reduce.addEventListener('change',()=>{
    if(reduce.matches){
      for(const [k,image] of ready)if(k!==0&&k!==last){image.close?.();ready.delete(k)}
    }else{warm();pump()}
  })
  return (progress,time)=>{
    const next=progress*last
    if(next===target && painted===target)return
    dir=next>painted?1:-1
    target=next
    if(target>0)start()
    if(scheduled)cancelAnimationFrame(scheduled)
    draw(time)
  }
}
