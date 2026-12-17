import { defineConfig } from 'vite'
import { readFileSync } from 'node:fs'

// A preview set at regular intervals, then twelve short runs of adjacent poses.
// Keep the original Blender WebPs byte-for-byte, grouped to reduce round trips.
function orbitPacks(){
  const files=new Map()
  // Stream the first pass in travel order, then fill the gaps by region.
  const groups=Array.from({length:13},()=>[])
  for(let i=1;i<144;i++){
    const group=i%6===1?0:1+Math.floor((i-1)/12)
    groups[group].push(i)
  }
  groups[0].sort((a,b)=>a%12-b%12 || a-b)
  for(const [group,indices] of groups.entries()){
    const chunks=[]
    for(const i of indices){
      const bytes=readFileSync(new URL('./frames/'+String(i).padStart(2,'0')+'.webp',import.meta.url))
      const header=Buffer.alloc(5)
      header.writeUInt8(i)
      header.writeUInt32LE(bytes.length,1)
      chunks.push(header,bytes)
    }
    files.set('orbita/native-'+group+'.bin',Buffer.concat(chunks))
  }
  return {
    name:'openm2-orbit',
    configureServer(server){
      server.middlewares.use((req,res,next)=>{
        const data=files.get(req.url.split('?')[0].slice(1))
        if(!data)return next()
        res.writeHead(200,{'Content-Type':'application/octet-stream','Content-Length':data.length})
        res.end(data)
      })
    },
    generateBundle(){
      for(const [fileName,source] of files)this.emitFile({type:'asset',fileName,source})
    }
  }
}

export default defineConfig({
  plugins:[orbitPacks()],
  base: './',
  build: { target: 'es2022', assetsInlineLimit: 0 },
})
