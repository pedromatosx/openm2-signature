import './signature.css'
import { orbit } from './orbit.js'

const $ = (s, root = document) => root.querySelector(s)
const all = (s, root = document) => [...root.querySelectorAll(s)]
const reduce = matchMedia('(prefers-reduced-motion: reduce)')
const asset = file => import.meta.env.BASE_URL + file
const clamp = n => Math.max(0, Math.min(1, n))
const ease = t => t*t*(3 - 2*t)
const ramp = (t, a, b) => ease(clamp((t-a)/(b-a)))
const bar = $('#topbar')
const menu = $('.menu')
function toggleMenu(open) {
  bar.classList.toggle('expanded',open)
  menu.setAttribute('aria-expanded',String(open))
}
menu.onclick = () => toggleMenu(!bar.classList.contains('expanded'))
document.addEventListener('click',e => {if (!e.target.closest('.menu')) toggleMenu(false)})
document.addEventListener('keydown',e => {
  if(e.key==='Escape' && bar.classList.contains('expanded')) {toggleMenu(false);menu.focus()}
})
for (const link of all('a[href^="#"]')) {
  link.onclick = ev => {
    if (ev.ctrlKey || ev.altKey || ev.metaKey || ev.shiftKey) return
    ev.preventDefault()
    const target = $(link.hash)
    if (!target) return
    if(location.hash!==link.hash) history.pushState(null,'',link.hash)
    target.scrollIntoView({behavior:reduce.matches?'instant':'smooth'})
    if (link.classList.contains('skip')) {
      target.tabIndex = -1
      target.focus({preventScroll:true})
    }
  }
}
const film=$('.film'), stage=$('.stage'), pedal=$('.pedal'), frame=$('#frame')
const intro=$('.hero-copy'), set=$('.scenery'), dual=$('.dual-copy'), hotspot=$('#lcd')
const links=all('#links a')
const scenes=links.map(a=>$(a.hash))
const gallery=$('.gallery')
const renderFrame=orbit(frame,asset,reduce)
let geom, queued=false, last='', scrollProgress=0, speed=0, previous=0
function measure(){
  const mobile=innerWidth<=820 && !(innerHeight<=555 && innerWidth>innerHeight)
  const h=stage.offsetHeight,w=stage.offsetWidth,size=pedal.offsetWidth
  const scale=mobile ? Math.min(w*1.04,h*.91)/size : Math.min(w*.615,h*1.20,1020)/size
  const changed=!geom||geom.w!==w||geom.h!==h
  geom={h,w,size,scale,mobile,range:Math.max(1,film.offsetHeight-h),
    dx:mobile?0:Math.min(w*.208,358),dy:h*(mobile?.734:.523)-pedal.offsetTop,
    gallery:gallery.getBoundingClientRect().top+scrollY,
    stops:scenes.map(s=>s.getBoundingClientRect().top+scrollY)}
  if(changed){scrollProgress=clamp(scrollY/geom.range);speed=previous=0}
  draw()
}
function update(time){
  queued=false
  const {range,scale,dx,dy,stops,h,mobile}=geom
  const destination=clamp(scrollY/range)
  const dt=previous?Math.min(.08,(time-previous)/1000):1/60
  const gap=scrollProgress-destination
  // Dampen wheel notches on the product stage without taking over native scrolling.
  const settle=reduce.matches || scrollY>range+h*.2 || (Math.abs(gap)<.0003 && Math.abs(speed)<.009)
  if(settle){
    previous=speed=0
    scrollProgress=destination
  }else{
    const rate=15, decay=Math.exp(-rate*dt)
    const step=(speed+rate*gap)*dt
    scrollProgress=clamp(destination+(gap+step)*decay)
    speed=(speed-rate*step)*decay
    previous=time
    draw()
  }
  const p=scrollProgress
  const pitch = 1-ramp((innerHeight+scrollY-geom.gallery)/innerHeight,.015,.62)
  gallery.style.setProperty('--pitch',(pitch*13)+'deg')
  gallery.style.setProperty('--ratio',1-.076*pitch)
  const compact=scrollY>55
  bar.classList.toggle('float',compact)
  const active=stops.findLastIndex((v,i)=>v<=scrollY+Math.max(innerHeight*.35,100) || (i===1 && !reduce.matches && p>.53))
  if(last!==active){
    last=active
    links.forEach((el,i)=>{if(i===active)el.setAttribute('aria-current','location');else el.removeAttribute('aria-current')})
  }
  const reduced=reduce.matches
  const t=reduced?0:ramp(p,0,.84)
  const title=reduced?0:ramp(p,0,.235)
  const fade=reduced?1:ramp(p,.59,.84)
  const move=reduced?0:ramp(p,.20,.84)
  const lift=Math.sin(t*Math.PI)
  renderFrame(t,time)
  pedal.style.transform='translate3d('+dx*move+'px,'+(dy*move-lift*h*.017)+'px,0) scale('+(1+(scale-1)*move+.038*lift)+')'
  intro.style.opacity=1-title
  intro.style.transform='translateY('+title*54+'px)'
  intro.inert=title>.8
  set.style.opacity=1-title
  set.style.transform='translateY('+(-title*58)+'px) scale('+(1-.04*title)+')'
  dual.style.opacity=fade
  dual.style.transform='translateY('+((1-fade)*38)+'px)'
  dual.inert=fade<.8
  const visible=!reduced && p>.832
  hotspot.style.opacity=visible?1:0
  hotspot.style.pointerEvents=visible?'auto':'none'
  hotspot.inert=!visible
  $('.hero-model').setAttribute('aria-hidden', String(!visible))
}
function draw(){if(!queued){queued=true;requestAnimationFrame(update)}}
window.addEventListener('resize',measure)
window.addEventListener('scroll',draw,{passive:true})
reduce.addEventListener('change',measure)
new ResizeObserver(measure).observe(stage)
measure()
document.fonts.ready.then(measure)

import { illustrate } from './details.js'
import './details.css'
import { highlights } from './highlights.js'
highlights($('.features'),reduce)

const features={
 cenas:['Um preset. Seis cenas.','No original, você escolhe entre Preset e Stomp. Com o modo Cenas, um preset ganha seis versões. Dê o play e compare os ecos do mesmo DIG em Ambiente e Base.'],
 cadeia:['O mesmo efeito, duas vezes.','Escolha uma modulação, um delay ou um reverb. Veja como repetir o mesmo efeito em FX1 e FX2 e ajustar cada um separadamente.'],
 sons:['Ouça os novos efeitos.'],
 cores:['Sua cor no palco.','Compare o visor original com a Signature. Veja a cadeia na ordem do sinal e identifique cada efeito pelo nome. Escolha um dos oito temas ou crie uma cor nos ajustes globais.'],
 controle:['A+C escolhe os modos.','Aperte A e C juntos para escolher quais modos usar. Segure C para passar de um para outro. Experimente deixar só Preset e Cenas.'],
 global:['Dois bancos de EQ Global.','A Matribox II já tem EQ Global. Na Signature, você guarda duas curvas e alterna entre elas sem mexer nos presets.','Em Troca, escolha EXP. Pressione a ponta do pedal de expressão integrado (EXP 1) para mudar de banco.'],
 timbres:['64 timbres prontos.','Os cinco novos efeitos vêm com regulagens prontas. Escolha um efeito e veja no visor um exemplo do banco. Depois, ajuste ao seu gosto.'],
 variacoes:['Dois sons do mesmo delay.','Experimente outra regulagem do DIG só na Cena 2. O som do preset continua igual nas cenas que seguem a base.'],
 copiar:['Da base para o solo.','No menu Cenas, copie o som da Cena 1 para a Cena 2. Depois, aumente o volume e o delay só na segunda.'],
 recall:['Ao voltar à cena.','Imagine que você aumentou o delay durante o solo. O Recall define o que acontece com essa mudança quando você sai da cena sem salvar.'],
 biblioteca:['Explore o catálogo.','Escolha um bloco no Studio e procure o modelo que combina com o seu som.','O catálogo desta edição reúne 401 modelos. As opções variam conforme o bloco.'],
 equalizacao:['Dois bancos de EQ Global.','Prepare uma curva para tocar em casa e outra para o palco. Ao trocar de banco, você ajusta a saída da pedaleira sem editar cada preset.','No Studio, abra Dispositivo e escolha EQ Global. Dê o play aqui e compare os dois exemplos.'],
 presets:['198 posições para seus presets.','Organize seus sons em 66 bancos de três posições.','No Studio, selecione um banco e escolha A, B ou C para começar.']
}
const info=$('#detail'), box=$('#lightbox'), viewer=$('#viewer')
$('#compare-firmware').onclick=()=>{
  const dialog=$('#comparison')
  dialog.showModal()
  dialog.scrollTop=0
}
all('dialog').forEach(d=>{
  $('.close',d).onclick=()=>d.close()
  d.addEventListener('click',e=>{if(e.target===d) {
    const r=d.getBoundingClientRect()
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close()
  }})
})
all('[data-feature]').forEach(btn=>{
  btn.insertAdjacentHTML('beforeend','<span class="plus"><svg><use href="#add"/></svg></span>')
  btn.onclick=()=>{
    const key=btn.dataset.feature
    const [heading,...paragraphs]=features[key]
    const app=btn.classList.contains('card')
    info.dataset.topic=key
    const action=app||key==='global'?'Ver no Studio':key==='timbres'?'Ouvir os efeitos':'Explorar o visor'
    $('.detail-body').innerHTML='<div class="detail-copy"><p class="eyebrow">OpenM2 '+(app?'Studio':'Firmware')+'</p><h2 id="detail-title">'+heading+'</h2>'+paragraphs.map(t=>'<p>'+t+'</p>').join('')+'</div>'+
      '<div class="illustration"></div><button class="text-link">'+action+'<svg><use href="#next"/></svg></button>'
    illustrate($('.detail-body'),key)
    $('.detail-body > button').hidden=key==='sons'
    $('.detail-body > button').onclick=()=>{
      if(key==='timbres'){
        const effect=Number($('.illustration').dataset.effect)
        $('[data-feature="sons"]').click()
        const selected=all('.effect-picker button')[effect]
        selected.click()
        selected.focus({preventScroll:true})
        return
      }
      info.close()
      if(app||key==='global'){
        showStudio(key==='equalizacao'||key==='global'?2:0,$('.illustration').dataset.bank)
        $('.gallery').scrollIntoView({block:'center',behavior:reduce.matches?'instant':'smooth'})
      }else showModel(['cenas','cores','controle','variacoes','copiar','recall'].includes(key)?2:1)
    }
    if(!info.open)info.showModal()
    info.scrollTop=0
  }
})
all('[data-open]').forEach(btn=>btn.onclick=()=>$('[data-feature="'+btn.dataset.open+'"]').click())
const studioViews=[
 ['studio-fx2.png','Editor.','Veja as seis cenas e ajuste o Skreamer em FX2.'],
 ['studio-warm.png','Delay.','Ajuste o tempo, o volume e as repetições do Warm.'],
 ['eq-global-b.png','EQ Global.','Compare as curvas A e B sobre o espectro da guitarra.']
]
let current=0
const photo=$('#studio-shot'), tabs=all('.gallery .tabs button')
function showStudio(index,bank){
  const [name,title,text]=studioViews[index]
  current=index
  photo.src=asset(index===2&&bank==='a'?'eq-global-a.png':name)
  photo.classList.toggle('studio-window',index===0)
  photo.alt='OpenM2 Studio · '+title+' '+text
  $('.caption').innerHTML='<strong>'+title+'</strong> '+text
  tabs.forEach((e,i)=>e.setAttribute('aria-pressed',String(index===i)))
  $('.prev').disabled=index===0
  $('.next').disabled=index===tabs.length-1
}
tabs.forEach((e,i)=>e.onclick=()=>showStudio(i))
$('.prev').onclick=()=>showStudio(current-1)
$('.next').onclick=()=>showStudio(current+1)
showStudio(0)
new IntersectionObserver((entries,observer)=>{
  if(!entries.some(e=>e.isIntersecting))return
  observer.disconnect()
  for(const [name] of studioViews.slice(1)){
    const img=new Image()
    img.src=asset(name)
    img.decode().catch(()=>{})
  }
},{rootMargin:'400px'}).observe(gallery)
const zoom=$('.zoom-image'), scrollArea=$('.zoom-scroll')
$('.screen').onclick=()=>{
  $('img',zoom).classList.toggle('studio-window',current===0)
  $('img',zoom).src=photo.src
  $('img',zoom).alt=photo.alt
  zoom.classList.remove('zoomed')
  box.showModal()
}
zoom.onclick=e=>{
  const rect=zoom.getBoundingClientRect()
  const x=e.detail?(e.clientX-rect.x)/rect.width:.5,y=e.detail?(e.clientY-rect.y)/rect.height:.5
  if(zoom.classList.toggle('zoomed'))scrollArea.scrollTo(zoom.offsetWidth*x-scrollArea.clientWidth/2,zoom.offsetHeight*y-scrollArea.clientHeight/2)
}
const curves=Array.from({length:29},(_,i)=>{
 const amp=29+Math.sin(i*.13)*89
 return '<path d="M-30 '+(102+i*.8)+' C 88 '+(120-amp*2.1)+', 114 '+(138+amp*1.55)+', 213 '+(105-i*1.1)+' S 374 '+(128+amp*1.82)+', 450 '+(110-i*3)+'" stroke="hsl('+(22+i*.6)+' 83% '+(40+i*1.05)+'%)" stroke-width="1.35"/>'
}).join('')
$('.waves').innerHTML='<svg viewBox="0 0 400 230" preserveAspectRatio="none">'+curves+'</svg>'
$('.spectrum').innerHTML='<svg viewBox="0 0 400 230" preserveAspectRatio="none">'+Array.from({length:54},(_,i)=>{
 const level=(Math.sin(i*.62)*25+88+Math.sin(i*.321)*38+Math.cos(i*1.13)*17)*Math.sin(i*.058)
 return '<rect x="'+(i*7.5)+'" y="'+(113-level/2)+'" width="5.2" height="'+level+'" rx="2.6" stroke="none" fill="hsl('+(26+i*.2)+' 82% '+(52+10*Math.cos(i*.21))+'%)"/>'
}).join('')+'</svg>'
let model, loadingModel, request=0
async function showModel(screen){
  const id=++request
  viewer.showModal()
  if(!model){
    viewer.querySelector('.backup').src=asset(screen===undefined?'matribox.webp':'visor-'+[5,4,3,1,2][screen]+'.webp')
    viewer.querySelector('.viewer-bar').inert=true
  }
  try{
    if(!model){
      loadingModel??=import('./model.js').then(m=>m.createViewer(viewer,asset,reduce))
      model=await loadingModel
    }
    if(request!==id)return
    if(viewer.open) model.show(screen)
    viewer.querySelector('.viewer-bar').inert=false
  }catch(err){
    if(request!==id)return
    console.warn('Modelo indisponível',err.message)
    viewer.querySelector('.viewer-bar').inert=false
    viewer.dataset.static=''
    $('#status').textContent='Escolha um ângulo ou uma tela da pedaleira.'
    $('.zoom-buttons').hidden=true
    let selected=0
    const still=i=>{
      $('.backup').classList.toggle('detail',i===1)
      $('.backup').src=asset(['matribox','visor-'+[5,4,3,1,2][selected],'vista','traseira'][i]+'.webp')
      $('.backup').alt='Matribox II · '+all('.views button')[i].textContent
      all('.views button').forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)))
      all('.displays button').forEach((b,j)=>b.setAttribute('aria-pressed',String(i===1&&selected===j)))
    }
    all('.views button').forEach((b,i)=>b.onclick=()=>still(i))
    all('.displays button').forEach((b,i)=>b.onclick=()=>{selected=i;still(1)})
    model={show(i){selected=i??0;still(i===undefined?0:1)}}
    model.show(screen)
  }
}
all('[data-model]').forEach(el=>el.onclick=()=>showModel())
all('[data-lcd]').forEach(el=>el.onclick=()=>showModel(2))
