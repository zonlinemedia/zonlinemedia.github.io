// WebGL 2 runtime. Same camera, light and shadow model as engine/render.cpp.
// draw() takes a list of instances, so one floor mesh builds the whole tower.
// The shadow map lives in world space and is redrawn only when the scene or the sun changes.
window.saql = function(canvas, scene=window.SAQL_SCENE) {
  const gl=canvas.getContext("webgl2",{alpha:true,antialias:true,premultipliedAlpha:true});
  if(!gl||!scene?.parts?.length) throw Error("SAQL needs WebGL 2 and a built scene");
  const S=Math.min(2048,gl.getParameter(gl.MAX_TEXTURE_SIZE));
  const VS=`#version 300 es
precision highp float;
layout(location=0) in vec3 position; layout(location=1) in vec4 normal;
uniform vec3 offset,target,key,focus; uniform float yaw,pitch,distanceZ,aspect,reach,shift; uniform bool depthPass;
out vec3 N,P,Q; out float ao;
vec3 orbit(vec3 v){float c=cos(yaw),s=sin(yaw);v=vec3(v.x*c+v.z*s,v.y,v.z*c-v.x*s);c=cos(pitch);s=sin(pitch);return vec3(v.x,v.y*c-v.z*s,v.y*s+v.z*c);}
void main(){
 vec3 w=position*4.+offset,n=normal.xyz; P=orbit(w-target); N=orbit(n); ao=normal.w;
 vec3 ax=normalize(cross(vec3(0,1,0),key)),up=cross(key,ax),d=w-focus+(depthPass?vec3(0):n*(3.2*reach/${S}.));
 Q=vec3(dot(d,ax),dot(d,up),dot(d,key))/reach;
 if(depthPass) gl_Position=vec4(Q.xy,-Q.z*.4,1.);
 else {float z=distanceZ-P.z; gl_Position=vec4(2.6*P.x/aspect+shift*z,2.6*P.y,1.002*z-.2002,z);}
}`;
  const FS=`#version 300 es
precision highp float; precision highp sampler2DShadow;
in vec3 N,P,Q; in float ao; out vec4 frag;
uniform vec3 base,keyV,upV,sunC,skyC; uniform float rough,metal,distanceZ,reach,alpha; uniform sampler2DShadow shade;
float vis(float k){
 if(max(abs(Q.x),abs(Q.y))>.99) return 1.;
 vec3 q=vec3(Q.xy*.5+.5,.5-Q.z*.2-(.0011+.0018*(1.-k))); float s=0.;
 for(int i=-1;i<=2;i++)for(int j=-1;j<=2;j++)s+=texture(shade,vec3(q.xy+(vec2(i,j)-.5)*1.2/${S}.,q.z));
 return s/16.;}
void main(){
 vec3 v=normalize(vec3(0,0,distanceZ)-P),n=normalize(N);
 vec3 albedo=pow(base,vec3(2.2));
 if(metal<0.){float a=clamp(.97-ao,0.,1.)*.75; frag=vec4(base*a,a); return;}
 if(dot(n,v)<0.)n=-n;
 vec3 r=reflect(-v,n); float nv=clamp(dot(n,v),0.,1.),k=dot(n,keyV),s=k>0.?vis(k):0.,gap=1.-rough;
 float soft=.47+.13*dot(n,upV)+.05*n.z,direct=max(k,0.)*s,dim=.5+.5*ao;
 float gloss=pow(clamp(dot(r,keyV),0.,1.),4.+112.*gap*gap)*s,edge=pow(clamp(dot(r,normalize(vec3(.8,.46,-.39))),0.,1.),3.+46.*gap*gap);
 float shine=(.2+.16*dot(r,upV)+.8*edge)*(1.-.78*rough),hot=4.*gloss*(1.-.78*rough);
 vec3 f0=mix(vec3(.036),albedo,metal);
 vec3 c=albedo*(1.-metal)*(soft*dim*skyC+.92*direct*(.75+.25*ao)*sunC)+(f0+(1.-f0)*pow(1.-nv,5.))*.85*dim*(shine*skyC+hot*sunC);
 c=mix(c,1.-.24*exp(-4.166667*(c-.76)),step(.76,c));
 frag=vec4(pow(clamp(c,0.,1.),vec3(1./2.2))*alpha,alpha);
}`;
  function program(fs){
    const p=gl.createProgram();
    for(const [type,src] of [[gl.VERTEX_SHADER,VS],[gl.FRAGMENT_SHADER,fs]]){
      const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
      gl.attachShader(p,s);gl.deleteShader(s);
    }
    gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
    const u={};for(const k of "offset target key focus yaw pitch distanceZ aspect reach shift depthPass base keyV upV sunC skyC rough metal alpha shade".split(" "))u[k]=gl.getUniformLocation(p,k);
    return {p,u};
  }
  const main=program(FS),dark=program("#version 300 es\nprecision highp float;out vec4 c;void main(){c=vec4(1.);}");
  const bytes=s=>{const b=atob(s),a=new Uint8Array(b.length);for(let i=0;i<b.length;i++)a[i]=b.charCodeAt(i);return a;};
  const wide=(b,at,n,out,step,o)=>{let v=0;for(let i=0;i<n;i++){v=(v+b[at+i]+b[at+n+i]*256)&65535;out[i*step+o]=v;}};
  const parts={};
  for(const p of scene.parts){
    const vao=gl.createVertexArray();gl.bindVertexArray(vao);
    const P=bytes(p.p),A=bytes(p.a),I=bytes(p.i),count=I.length/2,pos=new Uint16Array(p.n*4),nor=new Uint8Array(p.n*4),idx=new Uint16Array(count);
    for(let k=0;k<3;k++)wide(P,k*2*p.n,p.n,pos,4,k);
    for(let k=0;k<4;k++){let v=0;for(let i=0;i<p.n;i++){v=(v+A[k*p.n+i])&255;nor[i*4+k]=v;}}
    wide(I,0,count,idx,1,0);
    const buf=(t,d)=>{const b=gl.createBuffer();gl.bindBuffer(t,b);gl.bufferData(t,d,gl.STATIC_DRAW);};
    buf(gl.ARRAY_BUFFER,pos);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.SHORT,true,8,0);
    buf(gl.ARRAY_BUFFER,nor);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,4,gl.BYTE,true,4,0);
    buf(gl.ELEMENT_ARRAY_BUFFER,idx);
    parts[p.id]={id:p.id,color:p.color,rough:p.rough,metal:p.metal,vao,count};
    delete p.p;delete p.a;delete p.i;
  }
  const map=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,map);
  gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,S,S);
  for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE],[gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL]])gl.texParameteri(gl.TEXTURE_2D,k,v);
  const fbo=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,map,0);gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
  let frames=0,last="";
  // items: {part, y, color, alpha}. stamp changes whenever geometry or sun changes.
  function draw({items,yaw,pitch,distance,target,shift=0,key,sun,sky,focus,reach,stamp,maxDpr=2}){
    const dpr=Math.min(maxDpr,window.devicePixelRatio||1);
    const w=Math.max(1,Math.round(canvas.clientWidth*dpr)),h=Math.max(1,Math.round(canvas.clientHeight*dpr));
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
    gl.enable(gl.DEPTH_TEST);const offset=[0,0,0];
    const cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
    const orbit=([x,y,z])=>{const X=x*cy+z*sy,Z=z*cy-x*sy;return [X,y*cp-Z*sp,y*sp+Z*cp];};
    const bind=(k,it)=>{offset[1]=it.y;gl.uniform3fv(k.offset,offset);gl.bindVertexArray(it.part.vao);};
    const common=u=>{gl.uniform3fv(u.key,key);gl.uniform3fv(u.focus,focus);gl.uniform1f(u.reach,reach);};
    if(stamp!==last){last=stamp;
      const u=dark.u;gl.useProgram(dark.p);common(u);gl.uniform1i(u.depthPass,1);
      gl.bindTexture(gl.TEXTURE_2D,null);gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.viewport(0,0,S,S);gl.disable(gl.BLEND);gl.depthMask(true);gl.clear(gl.DEPTH_BUFFER_BIT);
      for(const it of items)if(it.part.metal>=0&&it.alpha===1){bind(u,it);gl.drawElements(gl.TRIANGLES,it.part.count,gl.UNSIGNED_SHORT,0);}
    }
    const u=main.u;gl.useProgram(main.p);common(u);gl.uniform1i(u.depthPass,0);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,w,h);gl.clearColor(0,0,0,0);gl.depthMask(true);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.bindTexture(gl.TEXTURE_2D,map);
    gl.uniform1i(u.shade,0);gl.uniform1f(u.aspect,w/h);gl.uniform1f(u.distanceZ,distance);gl.uniform1f(u.yaw,yaw);gl.uniform1f(u.pitch,pitch);gl.uniform1f(u.shift,shift);
    gl.uniform3fv(u.target,target);gl.uniform3fv(u.keyV,orbit(key));gl.uniform3fv(u.upV,orbit([0,1,0]));gl.uniform3fv(u.sunC,sun);gl.uniform3fv(u.skyC,sky);
    for(const clear of [false,true])for(const it of items){
      const p=it.part;if((it.alpha<1||p.metal<0)!==clear)continue;
      gl.depthMask(!clear);bind(u,it);const c=it.color;
      gl.uniform3f(u.base,(c>>16&255)/255,(c>>8&255)/255,(c&255)/255);gl.uniform1f(u.rough,p.rough);gl.uniform1f(u.metal,p.metal);gl.uniform1f(u.alpha,it.alpha);
      gl.drawElements(gl.TRIANGLES,p.count,gl.UNSIGNED_SHORT,0);
    }
    gl.depthMask(true);
    if(!frames&&gl.getError()!==gl.NO_ERROR)throw Error("SAQL draw failed");
    canvas.dataset.saqlBuild=scene.build;canvas.dataset.saqlFrames=String(++frames);
  }
  return {draw,parts};
};
