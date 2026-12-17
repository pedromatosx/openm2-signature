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
  canvas.width=1440
  canvas.height=canvas.width*.8
  end.alt=''
  end.decoding='async'
  const saver=Boolean(navigator.connection?.saveData)
  const packs=new Map(),raw=new Map(),ready=new Map(),pending=new Set()
  const forward=small?7:11,back=small?3:5
  let pos=0,dir=1,visible=poster,painted=0,loading=0,scheduled=0,started=false,topReady=false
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
    // Always draw one native pose. Never upscale a proxy or crossfade two silhouettes.
    let best=painted
    for(const k of ready.keys())if(Math.abs(k-pos)<Math.abs(best-pos))best=k
    if(topReady && last-pos<Math.abs(best-pos))best=last
    if(pos<Math.abs(best-pos))best=0
    if(best===painted)return
    if(!best)show(poster,0)
    else if(best===last)show(end,last)
    else{
      ctx.clearRect(0,0,canvas.width,canvas.height)
      ctx.drawImage(ready.get(best),0,0,canvas.width,canvas.height)
      show(canvas,best)
    }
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
      if(loading>=3 || (id && packs.get(0)==='loading'))break
      if(id>=0 && id<=12 && !packs.has(id))load(id)
    }
    const first=Math.round(pos)
    const near=[first,Math.floor(pos),Math.ceil(pos)]
    for(let i=1;i<=forward;i++){
      near.push(first+dir*i)
      if(i<=back)near.push(first-dir*i)
    }
    // Keep adjacent full-resolution key poses ready while the local run streams.
    if(!raw.has(first)){
      for(const stride of [6,12]){
        const anchor=1+stride*Math.floor((first-1)/stride)
        near.push(anchor,anchor+stride,anchor+stride*2,anchor-stride)
      }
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
    end.fetchPriority='low'
    end.src=asset('vista.webp?v=6x')
    end.decode().then(()=>{topReady=true;queue()}).catch(()=>{})
    pump()
  }
  function warm(){
    if(!saver && !reduce.matches)start()
  }
  warm()
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){warm();pump()}})
  reduce.addEventListener('change',()=>{
    if(reduce.matches){
      for(const image of ready.values())image.close?.()
      ready.clear()
    }else{warm();pump()}
  })
  return progress=>{
    const next=Math.round(progress*last)
    if(next===pos)return
    dir=next>pos?1:-1
    pos=next
    if(pos>0)start()
    pump()
    if(scheduled)cancelAnimationFrame(scheduled)
    draw()
  }
}
