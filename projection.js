// View-dependent texture mapping. Camera and model units match the Blender shoot.
// Project both light samples onto the same moving surface before mixing them.
const vertex=`#version 300 es
layout(location=0) in vec3 position;
uniform mat3 view, leftView, rightView;
out vec3 uvA,uvB;
vec3 project(mat3 camera,vec3 p){
  vec3 q=camera*p;
  return vec3(q.xy,800.-q.z);
}
void main(){
  vec3 p=position/200.;
  vec3 eye=project(view,p);
  gl_Position=vec4(eye.xy,3.8*eye.z-3000.,eye.z);
  uvA=project(leftView,p);
  uvB=project(rightView,p);
}`
const fragment=`#version 300 es
precision highp float;
in vec3 uvA,uvB;
uniform sampler2D a,b;
uniform float weight;
out vec4 color;
void main(){
  vec4 x=texture(a,vec2(.5)+uvA.xy/uvA.z*vec2(.5,-.5));
  vec4 y=texture(b,vec2(.5)+uvB.xy/uvB.z*vec2(.5,-.5));
  color=mix(x,y,weight);

}`

function camera(frame,aspect=1.25){
  const t=frame/144,arc=Math.sin(Math.PI*t)
  const az=arc*24*Math.PI/180,el=(24+66*t)*Math.PI/180
  const c=Math.cos(az),s=Math.sin(az),u=Math.cos(el),v=Math.sin(el)
  const x=2*(86-7*arc)/36,y=x*aspect
  return new Float32Array([x*c,-y*s*v,s*u, x*s,y*c*v,-c*u, 0,y*u,v])
}

export function project(canvas,bytes){
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:false,powerPreference:'high-performance'})
  if(!gl)throw Error('WebGL2')
  const program=gl.createProgram()
  for(const [kind,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
    const shader=gl.createShader(kind)
    gl.shaderSource(shader,source)
    gl.compileShader(shader)
    gl.attachShader(program,shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
  gl.useProgram(program)
  const uniform=name=>gl.getUniformLocation(program,name)
  const view=uniform('view'),left=uniform('leftView'),right=uniform('rightView'),weight=uniform('weight')
  gl.uniform1i(uniform('a'),0)
  gl.uniform1i(uniform('b'),1)
  const count=new Uint32Array(bytes,0,1)[0]
  const indices=new Uint16Array(bytes,4+6*count)
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER,new Int16Array(bytes,4,count*3),gl.STATIC_DRAW)
  gl.enableVertexAttribArray(0)
  gl.vertexAttribPointer(0,3,gl.SHORT,false,0,0)
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW)
  gl.enable(gl.DEPTH_TEST)
  gl.enable(gl.CULL_FACE)
  gl.viewport(0,0,canvas.width,canvas.height)
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true)

  const textures=new Map()
  function bind(unit,key,img){
    gl.activeTexture(gl.TEXTURE0+unit)
    let tex=textures.get(key)
    if(!tex){
      tex=gl.createTexture()
      gl.bindTexture(gl.TEXTURE_2D,tex)
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE)
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img)
    }else{
      textures.delete(key)
      gl.bindTexture(gl.TEXTURE_2D,tex)
    }
    textures.set(key,tex)
  }
  return (pos,lo,hi,images)=>{
    bind(0,lo,images.get(lo))
    bind(1,hi,images.get(hi))
    while(textures.size>9){
      const oldest=textures.keys().next().value
      gl.deleteTexture(textures.get(oldest))
      textures.delete(oldest)
    }
    gl.uniformMatrix3fv(view,false,camera(pos))
    gl.uniformMatrix3fv(left,false,camera(lo,images.get(lo).width/images.get(lo).height))
    gl.uniformMatrix3fv(right,false,camera(hi,images.get(hi).width/images.get(hi).height))
    gl.uniform1f(weight,hi===lo?0:(pos-lo)/(hi-lo))
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
    gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0)
  }
}
