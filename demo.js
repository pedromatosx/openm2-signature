// A guided tour of captured P-013H states. No firmware or device transport.
export function demo(){
  const chain=['','NR','FX1','FX2','FX3','','','CAB','EQ','MOD','DLY','RVB','']
  const pages={2:'Cadeia',3:'Módulo',4:'Global',5:'Footswitch',6:'Salvar',7:'Bateria',9:'Afinador',10:'Looper',11:'EQ global',12:'CTRL',13:'EXP',14:'Calibração',15:'Tempo',16:'Restaurar',17:'Bancos',20:'Ajustes'}
  const modes=[[0,2,1],[0,1],[2,1],[0,2]]
  const wrap=(i,n)=>(i%n+n)%n
  const initial=()=>({mode:0,scene:1,screen:1,cycle:0,block:0,model:0,fx:'FX1',preset:'01-A'})
  let s=initial()
  return (key,value)=>{
    let file,notice
    const selectScene=i=>{s.screen=1;s.mode=2;s.scene=i}
    const openFx=k=>{s.fx=k;s.model=0;s.screen=3;s.block=chain.indexOf(k)}
    const page=n=>{s.screen=n;if(n===2)s.block=0}
    const nextMode=()=>{
      const list=modes[s.cycle]
      s.mode=list[(list.indexOf(s.mode)+1)%list.length]
      s.screen=1
    }
    if(key==='reset')s=initial()
    else if(key==='mode'){s.mode=value;s.screen=1}
    else if(key==='scene')selectScene(value)
    else if(key==='screen')page(value)
    else if(key==='AC'){
      s.cycle=wrap(s.cycle+1,4)
      if(!modes[s.cycle].includes(s.mode))s.mode=modes[s.cycle][0]
      s.screen=1
      file='cycle'+s.cycle
      notice=['Preset, Cenas e Stomp','Preset e Stomp','Cenas e Stomp','Preset e Cenas'][s.cycle]+' · Segure C para trocar.'
    }else if(key.startsWith('FS_')){
      const i='ABC'.indexOf(key.at(-1))
      if(value>=500 && i===2)nextMode()
      else if(s.mode===2)selectScene(i+1+(value>=500?3:0))
      else if(s.mode===0)page(17)
      else notice='Stomp · Prévia dos grupos CTRL.'
    }else if(key==='EXIT')s.screen=s.screen===3?2:1
    else if(key==='PARA'){
      if(s.screen===1)page(2)
      else if(s.screen===2){
        const fx=chain[s.block]
        if(fx)openFx(fx)
        else if(!s.block)page(20)
        else notice='Selecione um bloco de efeito com as setas.'
      }else if(s.screen===4)page(5)
      else if(s.screen===3)notice='Prévia do efeito · EXIT para voltar à cadeia.'
      else page(1)
    }else if(key==='ENC'){
      if(s.screen===1 && s.mode===2)selectScene(wrap(s.scene-1+value,6)+1)
      else if(s.screen===3)s.model=wrap(s.model+value,5)
      else if(s.screen===2)s.block=wrap(s.block+value,13)
      else if(s.screen===1)page(17)
      else{
        const ids=Object.keys(pages).map(Number)
        page(ids[wrap(ids.indexOf(s.screen)+value,ids.length)])
      }
    }else if(chain.includes(key))openFx(key)
    else if(['GLOBAL','SAVE','DRUM','AB','BC'].includes(key))page(({GLOBAL:4,SAVE:6,DRUM:value>=500?7:20,AB:9,BC:10})[key])
    else if(key==='EXP1'){
      notice='Pedal de expressão · Volume '+value+'% · Arraste ou use as setas.'
    }
    else if(['K1','K2','K3','MASTER'].includes(key)){
      if(s.screen===1 && s.mode===0){
        file=key+(key.startsWith('K')?Math.sign(value)||1:Math.min(255,64*Math.round(value/64)))
        notice='Amostra do ajuste · Valores ilustrativos do preset inicial.'
      }else notice='Ajustes disponíveis na prévia Preset.'
    }
    const title=pages[s.screen]||['Preset','Stomp','Cenas'][s.mode]
    if(!file){
      if(s.screen===1 && s.mode===2)return {...s,title,url:'cena-'+s.scene+'.png',notice}
      if(s.screen===1)file=s.mode===1?'mode1':'preset'
      else if(s.screen===2)file='chain'+s.block
      else if(s.screen===3)file=s.fx+(s.model||'')
      else file='page'+s.screen
    }
    return {...s,title,url:'lcd/'+file+'.png',notice}
  }
}
