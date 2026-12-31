{
const $=i=>document.getElementById(i),all=(q,r=document)=>[...r.querySelectorAll(q)],D=window.ZAD;
const calm=matchMedia("(prefers-reduced-motion: reduce)").matches;
const wa=t=>`https://wa.me/${D.phone}?text=${encodeURIComponent(t)}`;
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),ease=x=>{x=clamp(x);return x*x*(3-2*x);},pop=x=>{x=clamp(x);return 1+2.2*(x-1)**3+1.2*(x-1)**2;};
const store={get(k){try{return JSON.parse(localStorage.getItem(k));}catch{return null;}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v));}catch{}}};
all("[data-wa]").forEach(a=>{a.href=wa(a.dataset.wa);a.target="_blank";a.rel="noopener";});

/* سحب وإمالة: بيشتغلوا بالماوس واللمس والأسهم */
function orbit(canvas,home,change){
  const s={yaw:0,pitch:0,tx:0,ty:0,x:0,y:0};let from=null;
  canvas.addEventListener("pointerdown",e=>{from=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId);});
  canvas.addEventListener("pointermove",e=>{
    if(from){s.yaw+=(e.clientX-from[0])/170;if(e.pointerType==="mouse")s.pitch+=(e.clientY-from[1])/260;from=[e.clientX,e.clientY];}
    else if(e.pointerType==="mouse"&&!calm){const r=canvas.getBoundingClientRect();s.tx=((e.clientX-r.left)/r.width-.5)*.22;s.ty=((e.clientY-r.top)/r.height-.5)*.12;}
    s.pitch=clamp(s.pitch,-home.pitch+.03,.7);change();});
  const end=()=>{from=null;};canvas.addEventListener("pointerup",end);canvas.addEventListener("pointercancel",end);
  canvas.addEventListener("pointerleave",()=>{s.tx=s.ty=0;change();});
  canvas.addEventListener("dblclick",()=>{s.yaw=s.pitch=0;change();});
  canvas.addEventListener("keydown",e=>{const k={ArrowLeft:[-.15,0],ArrowRight:[.15,0],ArrowUp:[0,-.08],ArrowDown:[0,.08]}[e.key];
    if(k){s.yaw+=k[0];s.pitch=clamp(s.pitch+k[1],-home.pitch+.03,.7);}else if(e.key==="Home")s.yaw=s.pitch=0;else return;e.preventDefault();change();});
  // بيرجّع true طول ما الإمالة لسه بتهدى
  s.step=dt=>{const k=1-Math.exp(-dt*7);s.x+=(s.tx-s.x)*k;s.y+=(s.ty-s.y)*k;return Math.abs(s.tx-s.x)+Math.abs(s.ty-s.y)>.001;};
  s.view=()=>({yaw:home.yaw+s.yaw+s.x,pitch:home.pitch+s.pitch+s.y});return s;
}
/* حلقة رسم بتقف لما المشهد يسكن أو يخرج من الشاشة */
function loop(canvas,frame){
  let on=false,seen=true,last=0;
  const tick=n=>{const dt=Math.min(.05,(n-last)/1000||0);last=n;if(seen&&!document.hidden&&frame(dt))requestAnimationFrame(tick);else on=false;};
  const wake=()=>{if(!on){on=true;last=performance.now();requestAnimationFrame(tick);}};
  const see=new IntersectionObserver(e=>{seen=e[0].isIntersecting;if(seen)wake();});see.observe(canvas);
  const fit=new ResizeObserver(wake);fit.observe(canvas);document.addEventListener("visibilitychange",wake);return wake;
}

/* ---- الزلّاقة: الطلب بيمشي لوحده ---- */
const heroCanvas=$("zay");
try{
  const view=saql(heroCanvas,SAQL_SCENE),R=.2;
  // نفس منحنى الزاي اللي في product.cpp
  const A=[[1.42,.72],[1.40,-.42],[.52,-.98],[-1.62,-.80]];
  const at=t=>{const s=1-t,b=[s*s*s,3*s*s*t,3*s*t*t,t*t*t];return [0,1].map(k=>A.reduce((n,p,i)=>n+p[k]*b[i],0));};
  const path=[];let len=0;
  for(let i=0;i<=240;i++){const t=i/240,p=at(t),a=at(Math.max(0,t-.002)),b=at(Math.min(1,t+.002));let dx=b[0]-a[0],dy=b[1]-a[1];const l=Math.hypot(dx,dy);dx/=l;dy/=l;
    let ux=-dy,uy=dx;if(uy-ux<0){ux=-ux;uy=-uy;}const q=[p[0]+ux*.13,p[1]+uy*.13];if(i)len+=Math.hypot(q[0]-path[i-1].q[0],q[1]-path[i-1].q[1]);path.push({q,len});}
  const on=s=>{let i=1;while(i<240&&path[i].len<s)i++;const a=path[i-1],b=path[i],k=clamp((s-a.len)/(b.len-a.len));return [a.q[0]+(b.q[0]-a.q[0])*k,a.q[1]+(b.q[1]-a.q[1])*k];};
  // نزول بالجاذبية مع احتكاك، محسوب مرة واحدة
  const roll=[];{let s=0,v=.7;const stop=len-.3,h=1/120;while(s<stop&&roll.length<1200){const a=on(s),b=on(s+.01),slope=(a[1]-b[1])/.01;v+=(slope*2.6-v*.95+.42)*h;const left=stop-s;v=Math.min(v,Math.max(.05,Math.sqrt(2*.55*left)));s=Math.min(stop,s+v*h);roll.push(s);}}
  const when=x=>roll.findIndex(s=>on(s)[0]<=x)/120;
  const DOT=[.98,1.32],T={msg:.25,dot:.55,drop:1.5,land:2.05};
  T.end=T.land+roll.length/120;T.stock=T.land+when(-.02);T.bill=T.land+when(-.82);T.ring=T.end-.35;T.hold=T.ring+2.9;T.out=T.hold+.7;
  const marks=[T.msg,T.stock,T.bill,T.ring],steps=all(".run li");
  let time=calm?T.hold-.01:0,play=!calm;
  const cam=orbit(heroCanvas,{yaw:0,pitch:.3},()=>wake());
  function frame(dt){
    const settle=cam.step(dt);
    if(play){time+=dt;if(time>T.out+.35)time=0;}
    const t=time,back=1-ease((t-T.hold)/.6);
    let p=[...DOT],spin=0,size=pop((t-T.dot)/.5);
    if(t>T.drop&&t<=T.land){const k=(t-T.drop)/(T.land-T.drop),e=on(0);p=[DOT[0]+(e[0]-DOT[0])*k,DOT[1]+(e[1]-DOT[1])*k*k+.35*k*(1-k)];}
    else if(t>T.land){const s=roll[Math.min(roll.length-1,Math.floor((t-T.land)*120))];p=on(s);spin=s/R;}
    if(t<T.dot)size=0;if(t>T.hold)size=back;
    // في الوضع الساكن الكرة ترجع نقطة فوق الزاي
    if(calm){p=[...DOT];spin=0;size=1;}
    const ball={move:[p[0],p[1],0],spin,size:size<.02?0:size};
    const msg=pop((t-T.msg)/.45)*back,crate=ease((t-T.stock)/.7)*back,bill=ease((t-T.bill)/.9)*back;
    const q=t-T.ring,ring=q>0?Math.sin(q*13)*Math.exp(-q*1.5):0;
    const w=heroCanvas.clientWidth/heroCanvas.clientHeight;
    view.draw({...cam.view(),only:"z_",target:[-.2,.06,-.3],distance:Math.max(4.7,.95+2.6*2.0/w),
      parts:{z_ppop:msg,z_ppopt:msg,z_sc:crate,z_sct:crate,z_ipaper:bill,z_iph:bill,z_ipl:bill,z_ipt:bill,z_bbell:ring,z_bclap:-ring},
      pose:{z_ball:ball,z_band:ball,z_sc:{size:1-.999*ease((t-T.stock-.45)/.45)*back},z_sct:{size:1-.999*ease((t-T.stock-.45)/.45)*back}}});
    steps.forEach((li,i)=>{const p=calm?1:clamp((t-marks[i])/.6)*(t>T.hold?back:1);li.style.setProperty("--p",p.toFixed(3));li.classList.toggle("on",!calm&&p>0&&t<(marks[i+1]??T.hold));});
    return play||settle;
  }
  const wake=loop(heroCanvas,frame);
  document.documentElement.classList.add("live");
  const hold=$("hold"),label=()=>hold.textContent=play?"وقّف الحركة":"شغّل الحركة";
  hold.onclick=()=>{play=!play;label();wake();};
  $("again").onclick=()=>{time=0;if(!calm){play=true;label();}else time=T.hold-.01;cam.yaw=cam.pitch=0;wake();};
  if(calm)$("again").parentElement.hidden=true;label();
}catch(e){console.warn("3D view is off:",e.message);}

/* ---- المشكلة والحل ---- */
{const box=$("probs");
 box.innerHTML=D.problems.map((p,i)=>`<button type="button" aria-pressed="${!i}">${p.q}</button>`).join("");
 const set=i=>{const p=D.problems[i];all("button",box).forEach((b,j)=>b.setAttribute("aria-pressed",i===j));
  $("fixt").textContent=p.h;$("fixp").textContent=p.p;$("fixi").src=`generated/${p.img}.png`;$("fixi").dataset.saqlView=p.img;
  $("fixs").innerHTML=p.s.map(x=>`<li>${x}</li>`).join("");
  $("fixa").href=wa(i===7?"أهلًا، فيه حاجة بتاخد وقتي وعايز أعرف تتعمل إزاي: ":`أهلًا، أكتر حاجة واخدة وقتي: ${p.q}. عايز أعرف تتعمل إزاي. نوع شغلي: `);};
 all("button",box).forEach((b,i)=>b.onclick=()=>set(i));set(0);}

/* ---- كل الخدمات ---- */
{const byId={},cats=$("cats"),list=$("svc"),find=$("find"),bizBox=$("biz"),saved=store.get("zad-picks");
 D.groups.forEach(g=>g.items.forEach(([id,name])=>byId[id]=name));
 const picks=new Set((Array.isArray(saved?.ids)?saved.ids:[]).filter(i=>byId[i]));
 let cat=0,biz=D.biz.some(b=>b[0]===saved?.biz)?saved.biz:null,scene=null;
 const count=n=>n===1?"خدمة واحدة":n===2?"خدمتين":n<11?`${n} خدمات`:`${n} خدمة`;
 // بحث بيتجاهل الهمزات والتشكيل
 const plain=s=>s.toLowerCase().replace(/[\u064B-\u0652ـ]/g,"").replace(/[أإآ]/g,"ا").replace(/ى/g,"ي").replace(/ة/g,"ه");
 cats.innerHTML=D.groups.map(g=>`<button type="button"><img data-saql-view="${g.id}" src="generated/${g.id}.png" alt="" width="140" height="140" loading="lazy">${g.name}<small>${count(g.items.length)}</small></button>`).join("");
 D.biz.forEach(([n])=>{const b=document.createElement("button");b.type="button";b.textContent=n;bizBox.append(b);});
 const row=([id,name,note])=>`<label for="s-${id}"><input type="checkbox" id="s-${id}" value="${id}"${picks.has(id)?" checked":""}><span><b>${name}</b><small>${note}</small></span></label>`;
 function render(){
  const q=plain(find.value.trim()),g=D.groups[cat];let html;
  if(q){html=D.groups.map(g=>{const hit=g.items.filter(i=>plain(i[1]+" "+i[2]).includes(q));return hit.length?`<h3>${g.name}</h3>`+hit.map(row).join(""):"";}).join("")||'<p class="none">مفيش خدمة بالاسم ده. اكتبلنا على واتساب ونقولك ينفع تتعمل إزاي.</p>';}
  else if(biz){const ids=D.biz.find(b=>b[0]===biz)[1];html=`<h3>اللي بنقترحه لـ${biz}</h3>`+D.groups.flatMap(g=>g.items).filter(i=>ids.includes(i[0])).map(row).join("")+`<h3>${g.name}</h3>`+g.items.filter(i=>!ids.includes(i[0])).map(row).join("");}
  else html=g.items.map(row).join("");
  list.innerHTML=html;$("gname").textContent=g.name;$("gnote").textContent=g.note;
  all("button",cats).forEach((b,i)=>b.setAttribute("aria-pressed",!q&&i===cat));
  all("button",bizBox).forEach(b=>b.setAttribute("aria-pressed",b.textContent===biz));bar();}
 function bar(){const n=picks.size,names=[...picks].map(i=>byId[i]);$("pick").hidden=!n;document.body.classList.toggle("has",!!n);
  $("count").textContent=`اخترت ${count(n)}`;$("names").textContent=names.join("، ");
  $("send").href=wa(`أهلًا، ${biz?`نوع شغلي: ${biz}.\n`:""}عايز أسأل عن:\n${names.map(x=>"- "+x).join("\n")}`);store.set("zad-picks",{ids:[...picks],biz});}
 list.onchange=e=>{e.target.checked?picks.add(e.target.value):picks.delete(e.target.value);bar();};
 find.oninput=render;
 all("button",cats).forEach((b,i)=>b.onclick=()=>{cat=i;find.value="";render();scene?.(i);});
 all("button",bizBox).forEach((b,i)=>b.onclick=()=>{const [n,ids]=D.biz[i],off=biz===n,old=D.biz.find(x=>x[0]===biz)?.[1]||[];old.forEach(x=>picks.delete(x));biz=off?null:n;if(!off)ids.forEach(x=>picks.add(x));find.value="";render();});
 $("clear").onclick=()=>{picks.clear();biz=null;render();};
 render();

 // المجسّم الحي للقسم المختار، بيتحمّل لما الزائر يقرّب منه
 const canvas=$("obj"),still=$("objimg");let asked=false;
 scene=i=>{still.src=`generated/${D.groups[i].id}.png`;still.dataset.saqlView=D.groups[i].id;};scene(0);
 const near=new IntersectionObserver(e=>{if(!e[0].isIntersecting||asked)return;asked=true;near.disconnect();
  const s=document.createElement("script");s.src="generated/objects.js";s.onload=start;document.head.append(s);},{rootMargin:"900px"});near.observe($("show"));
 function start(){try{
  const view=saql(canvas,window.SAQL_OBJECTS),dist={ai:3.6,auto:3.5,sys:3.8,shop:3.8,web:3.8,mkt:4,adv:3.4},full={adv:.2,web:1};let t=calm?1:0,id=D.groups[cat].id;
  still.hidden=true;canvas.hidden=false;
  const cam=orbit(canvas,{yaw:.4,pitch:.22},()=>wake());
  const wake=loop(canvas,dt=>{const settle=cam.step(dt);t=Math.min(1,t+dt/(id==="auto"?3.2:1.3));const e=ease(t),turn=id==="auto"?e*.75:0,parts={};
   if(id==="auto")for(const k of ["","h","p"]){parts["auto_a"+k]=turn;parts["auto_b"+k]=-turn*12/7;parts["auto_c"+k]=-turn*2;}
   if(id==="adv"){const n=.2+Math.sin(t*16)*.35*(1-t)**1.4;parts.adv_n=parts.adv_s=n;}
   const blink=id==="ai"&&t>.55&&t<.72?.15:1;
   const {yaw,pitch}=cam.view();view.draw({yaw:yaw-(1-e)*.9,pitch,only:id+"_",distance:dist[id],target:id==="mkt"?[-.15,0,0]:[0,0,0],progress:e*(full[id]??1),parts,pose:blink<1?{ai_eyel:{size:blink},ai_eyer:{size:blink}}:{}});
   return t<1||settle;});
  scene=i=>{id=D.groups[i].id;t=calm?1:0;cam.yaw=cam.pitch=0;canvas.setAttribute("aria-label","مجسّم "+D.groups[i].name+". اسحب للف.");wake();};
 }catch(e){canvas.hidden=true;still.hidden=false;}}
}
}
