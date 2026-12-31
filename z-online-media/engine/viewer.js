// WebGL 2 runtime. Same camera, light and shadow model as engine/render.cpp.
// Part groups are drawn as copies: groups:[{id:"p",at:[x,y,z],yaw,size,tex}]. Parts p_front and p_back show texture tex.
window.saql = function(canvas, scene=window.SAQL_SCENE) {
  const gl=canvas.getContext("webgl2",{alpha:true,antialias:true,premultipliedAlpha:true});
  if(!gl||!scene?.parts?.length) throw Error("SAQL needs WebGL 2 and a built scene");
  const S=1024;
  const VS=`#version 300 es
precision highp float;
layout(location=0) in vec3 position; layout(location=1) in vec4 normal;
uniform vec3 at,target; uniform float turn,size,yaw,pitch,distanceZ,aspect,lscale; uniform bool depthPass;
out vec3 N,P,Q,L; out float ao;
const vec3 key=normalize(vec3(-.72,1.,.75));
vec3 rot(vec3 v,vec3 a,float r){return v*cos(r)+cross(a,v)*sin(r)+a*dot(a,v)*(1.-cos(r));}
vec3 orbit(vec3 v){return rot(rot(v,vec3(0,1,0),yaw),vec3(1,0,0),pitch);}
void main(){
 vec3 x=position*4.;
 L=x; P=orbit(rot(x*size,vec3(0,1,0),turn)+at-target);
 N=orbit(rot(normal.xyz,vec3(0,1,0),turn)); ao=normal.w;
 vec3 ax=normalize(cross(vec3(0,1,0),key)),up=cross(key,ax);
 Q=vec3(dot(P,ax),dot(P,up),dot(P,key))*lscale;
 if(depthPass) gl_Position=vec4(Q.xy,-Q.z*.5,1.);
 else {float z=distanceZ-P.z; gl_Position=vec4(2.6*P.x/aspect,2.6*P.y,1.002*z-.2002,z);}
}`;
  const FS=`#version 300 es
precision highp float; precision highp sampler2DShadow;
in vec3 N,P,Q,L; in float ao; out vec4 frag;
uniform vec3 base; uniform float rough,metal,distanceZ,lscale; uniform int kind; uniform sampler2D pic; uniform sampler2DShadow shade;
const vec3 key=normalize(vec3(-.72,1.,.75));
float vis(float k){
 vec3 q=vec3(Q.xy*.5+.5,.5-Q.z*.25-(.009+.022*(1.-abs(k)))*lscale*.5); float s=0.;
 for(int i=-2;i<=2;i++)for(int j=-2;j<=2;j++)s+=texture(shade,vec3(q.xy+vec2(i,j)*1.15/${S}.,q.z));
 return s/25.;}
void main(){
 vec3 v=normalize(vec3(0,0,distanceZ)-P),n=normalize(N);
 vec3 albedo=pow(base,vec3(2.2));
 if(metal<0.){float a=clamp(1.-(.25+.75*ao)*(.62+.38*vis(.8)),0.,1.)*.92; frag=vec4(base*a,a); return;}
 if(kind>0){vec2 q=vec2((kind==2?-L.x:L.x)/.594+.5,.5-(L.y-.605)/1.056);
  frag=vec4(texture(pic,q).rgb+.05*pow(1.-clamp(abs(dot(n,v)),0.,1.),3.),1.); return;}
 if(kind<0)albedo=mix(albedo,vec3(.246,.117,.0024),clamp((L.y-1.84)*.62-L.x*.42+.02,0.,1.));
 if(dot(n,v)<0.)n=-n;
 vec3 r=reflect(-v,n); float nv=clamp(dot(n,v),0.,1.),k=dot(n,key),s=vis(k);
 float soft=.425+.115*n.y+.14*n.z+.075*n.x,wrap=.22*rough*(1.-metal);
 float diff=(soft+wrap+.76*clamp(k*.75+.25,0.,1.)*(.38+.62*s))*(.61+.39*ao);
 float m=(1.-rough)*(1.-rough);
 float gloss=pow(clamp(dot(r,key),0.,1.),4.+112.*m),edge=pow(clamp(dot(r,normalize(vec3(.8,.46,-.39))),0.,1.),3.+46.*m);
 float spec=(.26+.15*r.y+(5.*gloss*s+2.25*edge)*(1.-.78*rough))*(.4+.6*ao);
 vec3 f0=mix(vec3(.036),albedo,metal);
 vec3 c=albedo*diff*(1.-metal)*vec3(1.03,1.,.986)+(f0+(1.-f0)*pow(1.-nv,5.))*.85*spec;
 c=mix(c,1.-.24*exp(-4.166667*(c-.76)),step(.76,c));
 frag=vec4(pow(clamp(c,0.,1.),vec3(1./2.2)),1.);
}`;
  function program(fs){
    const p=gl.createProgram();
    for(const [type,src] of [[gl.VERTEX_SHADER,VS],[gl.FRAGMENT_SHADER,fs]]){
      const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
      gl.attachShader(p,s);gl.deleteShader(s);
    }
    gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
    const u={};for(const k of "at target turn yaw pitch distanceZ aspect size lscale depthPass base rough metal shade kind pic".split(" "))u[k]=gl.getUniformLocation(p,k);
    return {p,u};
  }
  const main=program(FS),dark=program("#version 300 es\nprecision highp float;out vec4 c;void main(){c=vec4(1.);}");
  const bytes=s=>{const b=atob(s),a=new Uint8Array(b.length);for(let i=0;i<b.length;i++)a[i]=b.charCodeAt(i);return a;};
  const meshes=scene.parts.map(p=>{
    const vao=gl.createVertexArray();gl.bindVertexArray(vao);
    const pos=bytes(p.p),nor=bytes(p.a),idx=bytes(p.i);
    const buf=(t,d)=>{const b=gl.createBuffer();gl.bindBuffer(t,b);gl.bufferData(t,d,gl.STATIC_DRAW);return b;};
    const q=new Int16Array(pos.buffer),d4=new Int16Array(p.n*4);let far=0;
    for(let i=0;i<p.n;i++){for(let k=0;k<3;k++)d4[i*4+k]=q[i*3+k];far=Math.max(far,Math.hypot(q[i*3],q[i*3+1],q[i*3+2])/8192);}
    buf(gl.ARRAY_BUFFER,d4);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.SHORT,true,8,0);
    buf(gl.ARRAY_BUFFER,nor);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,4,gl.BYTE,true,4,0);
    buf(gl.ELEMENT_ARRAY_BUFFER,idx);
    return {p,vao,far,count:idx.length/2};
  }).sort((a,b)=>(a.p.metal<0)-(b.p.metal<0));
  const map=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,map);
  gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,S,S);
  for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE],[gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL]])gl.texParameteri(gl.TEXTURE_2D,k,v);
  const fbo=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,map,0);gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
  let frames=0;const texs={};
  // An image, canvas or playing video. Screens are drawn small, so mipmaps keep the still ones clean.
  function texture(key,src,live=false){
    const t=texs[key]??=gl.createTexture();gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,t);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,src);
    if(!live)gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,live?gl.LINEAR:gl.LINEAR_MIPMAP_LINEAR);
    for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);
    gl.activeTexture(gl.TEXTURE0);
  }
  const kinds={p_front:1,p_back:2,z_face:-1};
  function draw({yaw=0,pitch=0,distance=4,target=[0,0,0],groups=[],reach=2.6,maxDpr=2}={}){
    const dpr=Math.min(maxDpr,window.devicePixelRatio||1);
    const w=Math.max(1,Math.round(canvas.clientWidth*dpr)),h=Math.max(1,Math.round(canvas.clientHeight*dpr));
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
    for(const pass of [0,1]){
      const {p:prog,u}=pass?main:dark;
      gl.useProgram(prog);gl.enable(gl.DEPTH_TEST);
      if(pass){gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,w,h);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.bindTexture(gl.TEXTURE_2D,map);}
      else{gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.viewport(0,0,S,S);gl.clear(gl.DEPTH_BUFFER_BIT);gl.disable(gl.BLEND);gl.bindTexture(gl.TEXTURE_2D,null);}
      gl.uniform1i(u.depthPass,pass?0:1);gl.uniform1i(u.shade,0);gl.uniform1i(u.pic,1);
      gl.uniform1f(u.aspect,w/h);gl.uniform1f(u.distanceZ,distance);gl.uniform1f(u.lscale,.95/reach);
      gl.uniform1f(u.yaw,yaw);gl.uniform1f(u.pitch,pitch);gl.uniform3fv(u.target,target);
      for(const {p,vao,count} of meshes){
        if(!pass&&p.metal<0)continue;
        const kind=kinds[p.id]||0;gl.bindVertexArray(vao);
        if(pass){const c=p.color;gl.uniform3f(u.base,((c>>16)&255)/255,((c>>8)&255)/255,(c&255)/255);gl.uniform1f(u.rough,p.rough);gl.uniform1f(u.metal,p.metal);gl.uniform1i(u.kind,kind);}
        for(const g of groups){
          if(!(p.id===g.id||p.id.startsWith(g.id+"_"))||(g.not&&g.not===p.id))continue;
          gl.uniform3fv(u.at,g.at||[0,0,0]);gl.uniform1f(u.turn,g.yaw||0);gl.uniform1f(u.size,g.size??1);
          if(pass&&kind>0){gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,texs[g.tex]||null);gl.activeTexture(gl.TEXTURE0);}
          gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_SHORT,0);
        }
      }
    }
    if(!frames&&gl.getError()!==gl.NO_ERROR)throw Error("SAQL draw failed");
    canvas.dataset.saqlFrames=String(++frames);
  }
  return {draw,texture};
};
