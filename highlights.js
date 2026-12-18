// Each desktop page keeps its two-row layout. On phones each tile is a snap point.
export function highlights(section,reduce){
  const track=section.querySelector('.feature-track')
  const dots=section.querySelector('.feature-dots')
  const [back,next]=section.querySelectorAll('.feature-arrows button')
  const compact=matchMedia('(max-width:700px)')
  let pages=[],step=1,index=0,drag=null,suppressClick=false
  const go=(i,instant=false)=>{
    const dest=Math.max(0,Math.min(pages.length-1,i))
    track.scrollTo({left:dest*step,behavior:instant||reduce.matches?'instant':'smooth'})
  }
  function sync(){
    const current=Math.max(0,Math.min(pages.length-1,Math.round(track.scrollLeft/step)))
    if(index===current)return
    index=current
    back.disabled=index===0
    next.disabled=index===pages.length-1
    Array.from(dots.children).forEach((el,i)=>el.setAttribute('aria-current',String(i===index)))
  }
  function layout(){
    const anchor=pages[index]?.closest('.grid')
    const items=[...track.querySelectorAll(compact.matches?'.tile':'.grid')]
    const dest=items.length===pages.length?index:Math.max(0,items.findIndex(item=>item.closest('.grid')===anchor))
    pages=items
    step=(track.scrollWidth-track.clientWidth)/(pages.length-1)
    if(dots.childElementCount!==pages.length){
      dots.replaceChildren(...pages.map((page,i)=>{
        const dot=document.createElement('button')
        const label=page.querySelector('.stat').textContent
        dot.setAttribute('aria-label',compact.matches?label:'Destaques '+(i+1)+' de '+pages.length)
        dot.onclick=()=>go(i)
        return dot
      }))
    }
    index=-1
    go(dest,true)
    sync()
  }
  back.onclick=()=>go(index-1)
  next.onclick=()=>go(index+1)
  track.addEventListener('scroll',sync,{passive:true})
  track.addEventListener('focusin',e=>{
    if(drag||!e.target.matches(':focus-visible'))return
    const i=pages.findIndex(el=>el.contains(e.target))
    if(i>=0)go(i,true)
  })
  track.addEventListener('keydown',e=>{
    const dest={ArrowLeft:index-1,ArrowRight:index+1,Home:0,End:pages.length-1}[e.key]
    if(dest===undefined||e.ctrlKey||e.altKey||e.metaKey)return
    e.preventDefault()
    if(!pages[dest])return
    const focus=compact.matches?pages[dest]:pages[dest].querySelector('.tile')
    focus.focus({preventScroll:true})
    go(dest)
  })
  // Keep touch and trackpad scrolling native. Only capture a mouse after a horizontal drag.
  track.addEventListener('dragstart',e=>e.preventDefault())
  track.addEventListener('pointerdown',e=>{
    suppressClick=false
    if(e.pointerType!=='mouse'||e.button!==0)return
    drag={id:e.pointerId,x:e.clientX,start:track.scrollLeft,from:index}
  })
  track.addEventListener('pointermove',e=>{
    if(drag?.id!==e.pointerId)return
    const dx=drag.x-e.clientX
    if(!suppressClick){
      if(Math.abs(dx)<6)return
      suppressClick=true
      track.setPointerCapture(e.pointerId)
      track.classList.add('dragging')
    }
    track.scrollLeft=drag.start+dx
  })
  function finish(e){
    if(drag?.id!==e.pointerId)return
    const {start,from}=drag
    drag=null
    if(!suppressClick)return
    const dx=track.scrollLeft-start
    track.classList.remove('dragging')
    const jump=Math.abs(dx)>Math.min(65,step*.16)?Math.sign(dx)*Math.max(1,Math.round(Math.abs(dx)/step)):0
    go(from+jump)
  }
  track.addEventListener('pointerup',finish)
  track.addEventListener('pointercancel',finish)
  track.addEventListener('lostpointercapture',finish)
  track.addEventListener('pointerleave',e=>{if(!track.hasPointerCapture(e.pointerId))finish(e)})
  track.addEventListener('click',e=>{
    if(suppressClick&&e.detail){e.preventDefault();e.stopPropagation()}
  },true)
  layout()
  new ResizeObserver(layout).observe(track)
}
