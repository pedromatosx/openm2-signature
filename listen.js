const chorus=[
  ['Multi',54,100,'Ouça as vozes se movendo em velocidades diferentes. Passe para Detune e compare a largura dos acordes.'],
  ['Detune',94,98,'Duas cópias com pequenas diferenças de afinação dão corpo à guitarra. Compare com a oscilação do Multi.'],
  ['Bucket',44,100,'Repare no movimento lento e no brilho mais fechado. Passe para Digital para ouvir as notas com mais definição.'],
  ['Digital',65,96,'O brilho e a modulação rápida destacam cada nota. Compare com o som mais escuro do Bucket.'],
  ['Vibrato',85,52,'Ouça a afinação oscilar nas notas longas. Reduza o Mix para trazer a guitarra original de volta.']
]
const banks=[
  [chorus.map(c=>c[0]),'Mix',[35,85]],
  [['2-4-1-3','Pulso','Tercinas'],'Depth',[35,90],'Troque o padrão e acompanhe os acentos. Aumente Depth para aprofundar os cortes de volume.'],
  [['Série','Paralelo','Ping-pong'],'Feedback 1',[18,55],'Use fones e compare os ecos em paralelo com o ping-pong entre os lados. Aumente Feedback 1 para repetir mais vezes o primeiro eco.'],
]
const scenes=[
  ['Ambiente',760,58,40,'Deixe os ecos longos sustentarem a introdução.'],
  ['Base',120,12,16,'Um eco curto deixa espaço para a voz.'],
  ['Refrão',349,40,35,'As repetições entre as batidas dão impulso ao refrão.'],
  ['Solo',465,32,30,'O eco acompanha a frase sem cobrir o ataque.'],
  ['Dobra',24,0,52,'Uma cópia quase simultânea engrossa a guitarra.'],
  ['Final',540,50,38,'Deixe a última nota se repetir enquanto a banda para.']
]
export function choices(host,labels,choose){
  const row=document.createElement('div')
  row.className='choices'
  host.append(row)
  labels.forEach((label,i)=>{
    const button=document.createElement('button')
    button.textContent=label
    button.onclick=()=>{
      for(const item of row.children)item.setAttribute('aria-pressed',String(item===button))
      choose(i)
    }
    row.append(button)
  })
  return row
}

// Both clips follow one loop clock. Fade the previous clip out only after decoding its successor.
export function player(host,sceneImage,globalEq=false){
  const box=document.createElement('div')
  box.className='listen'
  host.prepend(box)
  box.innerHTML='<div class="transport"><button class="play">▶ Ouvir</button><button class="dry" aria-pressed="false">Som original</button><div class="meter"><i></i></div></div><div class="variants"></div><div class="values" aria-live="polite"></div><div class="hint"></div><small><a href="https://freesound.org/people/harrisonlace/sounds/697731/" target="_blank" rel="noopener noreferrer">Heatwave · harrisonlace</a> · 129 BPM<br>Loop processado no emulador Signature</small>'
  const find=s=>box.querySelector(s)
  const play=find('.play'),dry=find('.dry'),variants=find('.variants')
  const cache=new Map()
  let ctx,current,start,version=0,file,clean=false,media,reverb=false
  function stop(){
    version++
    ctx?.close()
    media?.pause()
    media=null
    ctx=current=null
    cache.clear()
    play.textContent='▶ Ouvir'
    find('.meter i').style.transform=''
  }
  host.closest('dialog').addEventListener('close',stop,{once:true})
  function progress(){
    if(!ctx&&!media)return
    const fraction=media?media.currentTime/media.duration:current?(ctx.currentTime-start)%current.source.buffer.duration/current.source.buffer.duration:0
    find('.meter i').style.transform='scaleX('+fraction+')'
    requestAnimationFrame(progress)
  }
  async function sync(){
    if(!ctx&&!media)return
    const token=++version, key=clean?(reverb?'tail-dry':'dry'):file, audio=ctx
    play.textContent='Carregando…'
    try{
      if(media){
        const seconds=media.currentTime
        // WebKit can stall play() when seeking a new source before playback starts.
        media.muted=seconds>0
        media.src=import.meta.env.BASE_URL+'listen/'+key+'.mp3'
        await media.play()
        if(token!==version)return
        if(seconds>0)media.currentTime=seconds%media.duration
        media.muted=false
        play.textContent='■ Parar'
        return
      }
      if(!cache.has(key))cache.set(key,fetch(import.meta.env.BASE_URL+'listen/'+key+'.mp3')
        .then(r=>r.arrayBuffer()).then(bytes=>audio.decodeAudioData(bytes)))
      const buffer=await cache.get(key)
      if(token!==version)return
      const source=audio.createBufferSource(),gain=audio.createGain(),now=audio.currentTime
      source.buffer=buffer
      source.loop=true
      source.connect(gain).connect(audio.destination)
      if(current){
        current.gain.gain.cancelScheduledValues(now)
        current.gain.gain.setTargetAtTime(0,now,.009)
        current.source.stop(now+.06)
        if(current.tail!==reverb)start=now-(now-start)%Math.min(buffer.duration,current.source.buffer.duration)
      }else start=now
      gain.gain.setValueAtTime(0,now)
      gain.gain.linearRampToValueAtTime(1,now+.035)
      source.start(now,(now-start)%buffer.duration)
      current={source,gain,tail:reverb}
      play.textContent='■ Parar'
    }catch{
      if(token===version){stop();play.textContent='Tentar de novo'}
    }
  }
  play.onclick=()=>{
    if(ctx||media){stop();return}
    if(window.AudioContext){
      ctx=new AudioContext()
      ctx.resume()
    }else{
      media=new Audio()
      media.loop=true
    }
    progress()
    sync()
  }
  dry.onclick=()=>{
    clean=!clean
    dry.setAttribute('aria-pressed',String(clean))
    dry.textContent=clean?'Voltar ao efeito':'Som original'
    sync()
  }
  function select(id,text){
    file=id
    clean=false
    dry.setAttribute('aria-pressed','false')
    dry.textContent='Som original'
    find('.values').textContent=text
    sync()
  }
  if(globalEq){
    find('small').lastChild.textContent='Prévia do EQ Global no Studio Signature'
    choices(variants,['A · Casa','B · Palco'],i=>{
      const bank=i?'b':'a'
      host.dataset.bank=bank
      select('eq-global-'+bank,i?'Banco B · Mais presença':'Banco A · Mais corpo')
      find('.hint').textContent=i?'Com menos graves e mais médios, o ataque da palheta ganha destaque.':'Os graves reforçados dão peso à guitarra. Passe para B e ouça o ataque das notas.'
      sceneImage.src=import.meta.env.BASE_URL+'eq-global-'+bank+'.png'
      sceneImage.alt='EQ Global do Studio Signature com o banco '+bank.toUpperCase()+' em uso'
    }).firstChild.click()
    return
  }
  if(sceneImage){
    choices(variants,scenes.map(([name],i)=>(i+1)+' · '+name),i=>{
      const [name,time,fb,mix,hint]=scenes[i]
      select('s'+i,'DIG · '+time+' ms · Feedback '+fb+'% · Mix '+mix+'%')
      find('.hint').textContent=hint
      sceneImage.src=import.meta.env.BASE_URL+'cena-'+(i+1)+'.png'
      sceneImage.alt='Visor da Signature com a cena '+(i+1)+' ativa'
    }).firstChild.click()
    return
  }
  function reverbs(cloud){
    const times=cloud?[26,75,190,300]:[10,80,300]
    const sizes=[4,46,86]
    const mixes=cloud?[15,49,74]:[15,55]
    let decay=300,size=86,mix=mixes.at(-1)
    function row(label,labels,apply){
      const buttons=choices(variants,labels,i=>{apply(i);update()})
      buttons.setAttribute('role','group')
      buttons.setAttribute('aria-label',label)
      for(const btn of buttons.children)btn.setAttribute('aria-pressed',String(btn===buttons.lastChild))
    }
    function update(){
      const id=cloud?'sustain-'+decay+'-'+mix:'room-'+size+'-'+decay+'-'+mix
      find('.hint').textContent=cloud?'Quando a guitarra parar, ouça o acorde ficar no ar. Alterne entre 2,6 s e 30 s para comparar a cauda.':'Ouça a pausa depois da guitarra. Troque o Decay para comparar quanto tempo o som permanece no ar.'
      select(id,(cloud?'Cauda suspensa · Variação':'Room4 · Size '+size+'%')+' · Decay '+seconds(decay))
    }
    const seconds=v=>String(v/10).replace('.',',')+' s'
    if(!cloud)row('Tamanho da sala',['Pequena','Média','Grande'],i=>size=sizes[i])
    row('Decay',times.map(v=>'Decay '+seconds(v)),i=>decay=times[i])
    row('Mix',mixes.map(v=>'Mix '+v+'%'),i=>mix=mixes[i])
    update()
  }
  return bank=>{
    variants.replaceChildren()
    reverb=bank===3||bank===4
    if(reverb)return reverbs(bank===3)
    const [labels,param,values,hint]=banks[bank]
    let mode=0,level=bank===0?1:0
    const update=()=>{
      if(bank===0){
        const [,rate,depth,guide]=chorus[mode]
        find('.hint').textContent=guide
        select('chorus-'+mode+'-'+values[level],'Rate '+rate+'% · Depth '+depth+'%')
      }else{
        find('.hint').textContent=hint
        select([bank,mode,level].join('-'),bank===1?'129 BPM':'465 ms + 349 ms')
      }
    }
    const modes=choices(variants,labels,i=>{mode=i;update()})
    const levels=choices(variants,values.map(v=>param+' '+v+'%'),i=>{level=i;update()})
    for(const row of [modes,levels]){
      for(const button of row.children)button.setAttribute('aria-pressed',String(button===row.children[row===modes?mode:level]))
    }
    update()
  }
}
