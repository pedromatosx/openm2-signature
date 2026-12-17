const last=144
const run=12

// Only retain a short window of decoded frames. A complete decoded orbit
// would need almost 1 GB. The compressed runs take about 8 MB in total.
export function orbit(poster,asset,reduce){
  const container=poster.parentElement
  const canvas=document.createElement('canvas')
  const ctx=canvas.getContext('2d')
  const end=new Image()
  for(const layer of [canvas,end]){
    layer.setAttribute('aria-hidden','true')
    layer.className='orbit'
    layer.hidden=true
    container.append(layer)
  }
  const small=matchMedia('(max-width: 820px)').matches
  canvas.width=small?1000:1440
  canvas.height=canvas.width*.8
  end.alt=''
  end.decoding='async'
  const saver=Boolean(navigator.connection?.saveData)
  const packs=new Map(),raw=new Map(),ready=new Map(),pending=new Set()
  const previews=new Map()
  const forward=small?7:11,back=small?3:5
  let pos=0,dir=1,visible=poster,painted=0,loading=0,scheduled=0,started=false,topReady=false
  let lastMix=0,quality=false
  canvas.dataset.frame='0'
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
  function draw(){
    scheduled=0
    if(!pos || reduce.matches){show(poster,0);return}
    if(pos===last && topReady){show(end,last);return}
    let lo=Math.floor(pos),hi=Math.ceil(pos)
    let frames=ready
    if(!ready.has(lo)||!ready.has(hi)){
      frames=previews
      lo=Math.min(142,Math.max(1,1+3*Math.floor((pos-1)/3)))
      hi=Math.min(142,lo+3)
    }
    const mix=hi===lo?0:Math.max(0,(pos-lo)/(hi-lo))
    if(frames.has(lo) && frames.has(hi)){
      if(painted===pos && mix===lastMix && quality===(frames===ready))return
      quality=frames===ready
      // Add the two premultiplied layers, preserving transparency at the silhouette.
      ctx.clearRect(0,0,canvas.width,canvas.height)
      ctx.globalAlpha=1-mix
      ctx.drawImage(frames.get(lo),0,0,canvas.width,canvas.height)
      ctx.globalCompositeOperation='lighter'
      ctx.globalAlpha=mix
      ctx.drawImage(frames.get(hi),0,0,canvas.width,canvas.height)
      ctx.globalCompositeOperation='source-over'
      ctx.globalAlpha=1
      lastMix=mix
      show(canvas,pos)
      return
    }
    // When a download is late, retain the last painted pose until a nearer one exists.
    let best=painted
    for(const k of previews.keys())if(Math.abs(k-pos)<Math.abs(best-pos))best=k
    for(const k of ready.keys())if(Math.abs(k-pos)<Math.abs(best-pos))best=k
    if(topReady && last-pos<Math.abs(best-pos))best=last
    if(pos<Math.abs(best-pos))best=0
    if(best===painted)return
    if(!best)show(poster,0)
    else if(best===last)show(end,last)
    else{
      ctx.clearRect(0,0,canvas.width,canvas.height)
      ctx.drawImage(ready.get(best)||previews.get(best),0,0,canvas.width,canvas.height)
      show(canvas,best)
    }
  }
  function parse(bytes,store=raw){
    const view=new DataView(bytes)
    for(let i=0;i<bytes.byteLength;){
      const k=view.getUint8(i),size=view.getUint32(i+1,true)
      i+=5
      if(k<=0 || k>=last || !size || i+size>bytes.byteLength)throw Error('Invalid orbit data')
      store.set(k,new Blob([new Uint8Array(bytes,i,size)],{type:'image/webp'}))
      i+=size
    }
  }
  function load(key){
    packs.set(key,'loading')
    loading++
    fetch(asset('orbita/hd-'+key+'.bin'),{priority:key===0?'auto':'low'})
      .then(res=>{if(!res.ok)throw Error(res.status);return res.arrayBuffer()})
      .then(bytes=>{parse(bytes);packs.set(key,'ready')})
      .catch(()=>packs.set(key,'failed'))
      .finally(()=>{loading--;pump()})
  }
  async function decode(k){
    const blob=raw.get(k)
    pending.add(k)
    let image
    try{
      if(window.createImageBitmap){
        try{image=await createImageBitmap(blob)}catch{/* WebKit can decode via HTMLImageElement. */}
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
      if(loading>=3)break
      if(id>=0 && id<=12 && !packs.has(id))load(id)
    }
    const first=Math.round(pos)
    const near=[first,Math.floor(pos),Math.ceil(pos)]
    for(let i=1;i<=forward;i++){
      near.push(first+dir*i)
      if(i<=back)near.push(first-dir*i)
    }
    // Include nearby coarse poses when the corresponding run hasn't arrived.
    if(!raw.has(first) && first>0 && first<last){
      near.push(run*Math.round(pos/run),run*Math.ceil(pos/run),run*Math.floor(pos/run))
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
  async function preview(){
    if(reduce.matches || !window.createImageBitmap)return
    try{
      const response=await fetch(asset('motion.bin'),{priority:'high'})
      if(!response.ok)return
      const tiny=new Map()
      parse(await response.arrayBuffer(),tiny)
      const entries=[...tiny]
      async function worker(){
        while(entries.length && !reduce.matches){
          const [k,blob]=entries.shift()
          previews.set(k,await createImageBitmap(blob))
          queue()
        }
      }
      await Promise.all([worker(),worker(),worker()])
    }catch{/* The full-resolution path works independently. */}
  }
  preview()
  function start(){
    if(started || reduce.matches || document.hidden)return
    started=true
    end.fetchPriority='low'
    end.src=asset('vista.webp?v=6x')
    end.decode().then(()=>{topReady=true;queue()}).catch(()=>{})
    pump()
  }
  function warm(){
    if(!saver && !reduce.matches)start()
  }
  setTimeout(warm,160)
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){warm();pump()}})
  reduce.addEventListener('change',()=>{
    if(reduce.matches){
      for(const image of ready.values())image.close?.()
      ready.clear()
    }else{warm();pump()}
  })
  return (progress,settled)=>{
    let next=progress*last
    if(settled)next=Math.round(next)
    if(next===pos)return
    dir=next>pos?1:-1
    pos=next
    if(pos>0)start()
    pump()
    if(scheduled)cancelAnimationFrame(scheduled)
    draw()
  }
}
