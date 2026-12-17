import { defineConfig } from 'vite'
import { readFileSync } from 'node:fs'

// A preview set at regular intervals, then twelve short runs of adjacent poses.
// Keep the original Blender WebPs byte-for-byte, grouped to reduce round trips.
function orbitPacks(){
  const files=new Map()
  for(let group=0;group<=12;group++){
    const chunks=[]
    for(let j=1;j<12;j++){
      const i=group===0?j*12:(group-1)*12+j
      const bytes=readFileSync(new URL('./frames/'+String(i).padStart(2,'0')+'.webp',import.meta.url))
      const header=Buffer.alloc(5)
      header.writeUInt8(i)
      header.writeUInt32LE(bytes.length,1)
      chunks.push(header,bytes)
    }
    files.set('orbita/hd-'+group+'.bin',Buffer.concat(chunks))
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
