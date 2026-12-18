import {player,choices} from './listen.js'
const effects=[
  ['Multi Chorus','mobius','Chorus do Strymon Mobius','16 timbres','Do brilho sutil ao som de várias guitarras tocando juntas.','07-multi-chorus-ultimo-timbre'],
  ['Pattern Trem','mobius','Pattern Trem do Strymon Mobius','16 timbres','Faça o volume pulsar no ritmo da música, com acentos diferentes a cada tempo.','07-pattern-trem-ultimo-timbre'],
  ['DIG','dig','Strymon DIG','12 timbres','Combine dois delays para criar repetições que se encaixam entre as notas.','01-preset-timbre-dig'],
  ['BigSky','bigsky','modo Cloud do Strymon BigSky','12 timbres','Deixe os acordes se espalharem em uma ambiência longa e suave.','suspensa'],
  ['Room4',null,'reverb de sala da OpenM2','8 timbres','Dê à guitarra a sensação de estar em uma sala. Ajuste o tamanho do ambiente e o tempo que o som leva para desaparecer.','07-room4-ultimo-timbre']
]
const pictures={
  cenas:['cena-1.png','Cena 1 ativa no visor, com destaque em verde'],
  cadeia:['cards/mod.png','Chorus-E em FX1 e FX2'],
  cores:['cards/tema3.png','Tela principal no tema violeta'],
  controle:['lcd/cycle3.png','Atalho A+C com a sequência Preset e Cenas no visor'],
  biblioteca:['cards/catalogo.png','Escolha de modelos de amplificador no Studio'],
  equalizacao:['eq-global-a.png','EQ Global do Studio Signature com o banco A em uso'],
  presets:['studio-fx2.png','Bancos de presets na barra lateral do Studio']
}
const base=import.meta.env.BASE_URL
const tours={
  global:[
    ['Banco A','global-a','Em casa, realce um pouco os graves para tocar com mais corpo.'],
    ['Banco B','global-b','No palco, corte o excesso de graves e dê mais presença à guitarra.']
  ],
  timbres:effects.map(([name,,,count,,screen])=>[name,screen,name+' · '+count]),
  variacoes:[
    ['Do preset','02-cena-herda-o-base','A Cena 2 começa com o delay do preset. O primeiro eco vem em 420 ms.'],
    ['Da cena','03-cena-com-timbre-proprio','Campo aberto leva o primeiro eco para 760 ms e o segundo para 1.140 ms.'],
    ['Personalizado','04-cena-com-valor-por-cima','A mensagem em âmbar indica que a cena também guarda um ajuste seu sobre esse timbre.']
  ],
  copiar:[
    ['Copiar','12-acoes','Escolha a cena de destino e pressione PARA. A cena copiada mantém o nome e a cor do destino.'],
    ['Resetar','13-acoes-reset','Para recomeçar, volte a cena selecionada ao som do preset. As outras continuam como estão.']
  ],
  recall:[
    ['Keep','keep','Voltou ao solo? O delay continua como você deixou. Use SAVE para guardar a mudança no preset.'],
    ['Reset','reset','A mudança é descartada ao sair da cena. Na próxima passagem, o solo volta ao ajuste salvo.']
  ]
}
export function illustrate(root,key){
  const host=root.querySelector('.illustration')
  if(key!=='sons'){
    const visual=document.createElement('figure')
    visual.className='detail-visual'
    const image=new Image()
    visual.append(image)
    host.append(visual)
    const tour=tours[key]
    if(tour){
      const note=document.createElement('p')
      note.setAttribute('aria-live','polite')
      const row=choices(host,tour.map(item=>item[0]),i=>{
        const [name,screen,tip]=tour[i]
        image.src=base+'cards/'+screen+'.png'
        image.alt='Visor da Signature · '+name
        note.textContent=tip
        if(key==='global')host.dataset.bank=i?'b':'a'
        if(key==='timbres')host.dataset.effect=String(i)
      })
      host.append(note)
      row.firstChild.click()
      return
    }
    const [src,alt]=pictures[key]
    image.src=base+src
    image.alt=alt
    if(key==='presets')image.classList.add('studio-window')
    if(key==='cadeia'){
      const options=[
        ['mod','Chorus-E','Combine um chorus lento com outro mais rápido para dar movimento aos acordes.'],
        ['delay','Slapback','Use um eco curto para dobrar o ataque e outro mais longo para preencher os espaços.'],
        ['room','Room','Crie uma sala pequena para dar presença e uma maior para prolongar o som.']
      ]
      const note=document.createElement('p')
      const row=choices(host,['Modulação','Delay','Reverb'],i=>{
        const [file,effect,tip]=options[i]
        image.src=base+'cards/'+file+'.png'
        image.alt=effect+' em FX1 e FX2'
        note.textContent=tip
      })
      host.prepend(row)
      host.append(note)
      row.firstChild.click()
    }
    if(key==='equalizacao'){
      player(host,image,true)
      return
    }
    if(key==='cenas'){
      player(host,image)
      visual.insertAdjacentHTML('beforeend','<figcaption>Visor da cena selecionada. Os seis exemplos usam a mesma guitarra.</figcaption>')
    }
    if(key==='controle'){
      const sets=[['Preset','Cenas','Stomp'],['Preset','Stomp'],['Cenas','Stomp'],['Preset','Cenas']]
      let group=0,mode=0
      const panel=document.createElement('div')
      panel.className='listen'
      panel.innerHTML='<div class="choices"><button>A+C · Escolher modos</button><button>Segurar C · Alternar</button></div><div class="values" aria-live="polite"></div><div class="hint"></div>'
      host.prepend(panel)
      function refresh(cycle=false){
        const names=sets[group],name=names[mode]
        image.src=base+(cycle?'lcd/cycle'+group+'.png':{Preset:'lcd/preset.png',Cenas:'cena-1.png',Stomp:'lcd/mode1.png'}[name])
        image.alt=cycle?'Seleção de modos · '+names.join(', '):name
        panel.querySelector('.values').textContent=names.join(' → ')
        panel.querySelector('.hint').textContent=name+' · '+{Preset:'Troque o som completo.',Cenas:'Varie os ajustes dentro do preset.',Stomp:'Ligue e desligue efeitos com os pés.'}[name]
      }
      panel.querySelector('button').onclick=()=>{group=(group+1)%4;mode=0;refresh(true)}
      panel.querySelector('button:last-child').onclick=()=>{mode=(mode+1)%sets[group].length;refresh()}
      refresh()
    }
    if(key!=='cores')return
    const palette=[['Original','cards/original'],['Âmbar','lcd/preset'],['Azul','cards/tema1'],['Violeta','cards/tema3'],['Rosa','cards/tema6']]
    const row=document.createElement('div')
    row.className='color-samples'
    for(const [name,file] of palette){
      const btn=document.createElement('button')
      btn.textContent=name
      btn.setAttribute('aria-pressed',String(name==='Violeta'))
      btn.onclick=()=>{
        image.src=base+file+'.png'
        image.alt='Tema da interface · '+name
        for(const child of row.children)child.setAttribute('aria-pressed',String(btn===child))
      }
      row.append(btn)
    }
    host.prepend(row)
    return
  }
  host.innerHTML='<div class="effect-picker" role="group" aria-label="Escolher efeito"></div><section class="effect-demo" aria-live="polite"></section><nav class="effect-nav" aria-label="Navegar entre efeitos"><button aria-label="Efeito anterior">‹</button><span></span><button aria-label="Próximo efeito">›</button></nav>'
  const picker=host.querySelector('.effect-picker')
  const demo=host.querySelector('.effect-demo')
  const nav=host.querySelector('nav')
  const sound=document.createElement('div')
  sound.className='effect-audio'
  host.insertBefore(sound,nav)
  const compare=player(sound)
  let active=0
  function show(index){
    active=(index+effects.length)%effects.length
    const [name,pedal,source,count,copy,screen]=effects[active]
    Array.from(picker.children).forEach((button,i)=>button.setAttribute('aria-pressed',String(i===active)))
    const link=pedal?'<a href="https://www.strymon.net/product/'+pedal+'/" target="_blank" rel="noopener noreferrer">'+source+' ↗</a>':source
    demo.innerHTML='<div class="effect-intro">'+(pedal?'<img class="reference" src="'+base+'cards/'+pedal+'.jpg" alt="Pedal de referência · '+source+'">':'')+
      '<div><small>'+count+'</small><h3>'+name+'</h3><div class="based">'+(pedal?'Baseado no '+link:'Reverb de sala original da OpenM2')+'</div><p>'+copy+'</p></div></div>'+
      '<figure class="detail-visual"><img src="'+base+'cards/'+screen+'.png" alt="'+name+' selecionado no visor da Signature"><figcaption>'+name+' no visor · Exemplo de timbre da Signature'+(pedal?' · Foto de referência da Strymon':'')+'</figcaption></figure>'
    host.querySelector(':scope > figure')?.remove()
    sound.after(demo.querySelector('figure'))

    compare(active)
    nav.querySelector('span').textContent=(active+1)+' de '+effects.length
  }
  effects.forEach(([name],i)=>{
    const btn=document.createElement('button')
    btn.textContent=name
    btn.onclick=()=>show(i)
    picker.append(btn)
  })
  nav.firstElementChild.onclick=()=>show(active-1)
  nav.lastElementChild.onclick=()=>show(active+1)
  host.onkeydown=e=>{
    if(!picker.contains(e.target))return
    if(!['ArrowRight','ArrowLeft'].includes(e.key))return
    e.preventDefault()
    show(active+(e.key==='ArrowRight'?1:-1))
    if(picker.contains(e.target))picker.children[active].focus()
  }
  show(0)
}
