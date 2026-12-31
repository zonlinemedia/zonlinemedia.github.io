{
const $=i=>document.getElementById(i),D=window.DILLA,calm=matchMedia("(prefers-reduced-motion: reduce)").matches;
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),ease=x=>{x=clamp(x);return x*x*(3-2*x);},mix=(a,b,k)=>a+(b-a)*k;
const store={get(k){try{return JSON.parse(localStorage.getItem(k));}catch{return null;}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v));}catch{}}};

/* ---- الشقق: سجل واحد لكل شقة ---- */
const flats=[];
for(let f=1;f<=D.floors;f++)D.units.forEach((u,i)=>{const t=D.types[u.type],id=`${f}0${i+1}`;
  flats.push({...u,id,f,i,t,img:"u"+i,price:Math.round(t.area*t.meter*(1+D.floorStep*(f-1))/1e4)*1e4,sold:D.sold.includes(id)});});
const flat=(f,i)=>flats[(f-1)*4+i],byId=id=>flats.find(a=>a.id===id);
const million=n=>(n/1e6).toFixed(2)+" مليون جنيه",money=n=>Math.round(n).toLocaleString("en-US")+" جنيه";
const ORD=["","الأول","التاني","التالت","الرابع","الخامس","السادس","السابع"];

/* ---- الشمس: نفس معادلة native.py، يوم اعتدال على خط عرض 30 ---- */
function sunAt(h){const a=(h-6)/12*Math.PI,s=Math.sin(a),y=s*Math.cos(Math.PI/6),low=1-clamp(y/.6);
  return {dir:[Math.cos(a),Math.max(.09,y),s*.5],sun:[1.08+.12*low,1.02-.2*low,.93-.45*low],sky:[.96+.06*low,1-.05*low,1.05-.07*low]};}
const reach=(u,h)=>{const d=sunAt(h).dir;return Math.max(0,d[0]*u.x,d[2]*u.z)*clamp(Math.sin((h-6)/12*Math.PI)*3.5);};   // أقوى واجهة في الشقة
const cells=u=>Array.from({length:24},(_,k)=>{const v=reach(u,6.25+k/2);return `<i style="background:rgb(255 ${Math.round(150+70*v)} 49/${v<.06?0:(.35+.65*clamp(v*1.3)).toFixed(2)})"></i>`;}).join("");
const sunText=u=>u.z>0?(u.x>0?"شمس طول اليوم، وأقواها الصبح.":"شمس طول اليوم، وأقواها بعد الضهر."):(u.x>0?"شمس الصبح بس، وبعد الضهر ضِلّة.":"ضِلّة لحد الضهر، وبعدها شمس من الغربي.");
const clock=h=>{const m=Math.round(h*2)*30,H=Math.floor(m/60),x=H%12||12;return `${x}:${String(m%60).padStart(2,"0")} ${H<12?"ص":"م"}`;};
const SKY=[[6.5,246,190,163],[8.5,190,217,233],[11,162,212,238],[15.2,164,211,235],[16.3,238,217,190],[17.5,240,163,128]];
function sky(h){let i=1;while(i<SKY.length-1&&SKY[i][0]<h)i++;const a=SKY[i-1],b=SKY[i],k=clamp((h-a[0])/(b[0]-a[0]));return `rgb(${[1,2,3].map(j=>Math.round(mix(a[j],b[j],k))).join(" ")})`;}

/* ---- الحالة ---- */
const S={floor:null,unit:null,hour:15,dir:"all",beds:"all",list:(store.get("dilla")||[]).filter(id=>byId(id)&&!byId(id).sold)};
const fits=a=>!a.sold&&(S.dir==="all"||(S.dir==="n")===(a.z<0))&&(S.beds==="all"||a.t.beds===+S.beds);
const open=()=>typeof S.floor==="number";
let wake=()=>{},home=()=>{};

/* ---- اللوحة ---- */
const panel=$("panel");
function chip(k,v,t){return `<button type="button" data-k="${k}" data-v="${v}" aria-pressed="${String(S[k])===v}">${t}</button>`;}
function paint(focus){
  panel.classList.toggle("open",S.floor!==null);
  const n=flats.filter(fits).length;
  if(S.floor===null)panel.innerHTML=`<h1>شقتك بحري ولا قبلي؟</h1><p>افتح العمارة دور دور، وحرّك الشمس تشوفها بتدخل أنهي أوضة. البلكونات البرتقالي لسه متاحة.</p>
    <div class="chips" role="group" aria-label="فلتر الشقق">${chip("dir","n","بحري")}${chip("dir","s","قبلي")}${chip("beds","3","3 أوض")}${chip("beds","2","أوضتين")}</div>
    <p><b>${n?n+" شقة متاحة":"مفيش شقة بالمواصفات دي"}</b>${n?"، من "+million(Math.min(...flats.filter(fits).map(a=>a.price))):"، شيل اختيار من فوق."}</p>
    ${n?`<button type="button" class="btn dark" data-open>افتح الدور ${ORD[best().f]}</button>`:""}`;
  else if(S.floor==="roof")panel.innerHTML=`<div class="card"><div class="top"><h2>السطح</h2><button type="button" class="x" data-close>العمارة كلها</button></div><p>برجولة وقعدة ناحية القبلي، وزرع على الأطراف، وألواح شمسية لإضاءة السلم والمدخل. مفتوح لكل السكان.</p></div>`;
  else if(S.floor==="gate")panel.innerHTML=`<div class="card"><div class="top"><h2>المدخل</h2><button type="button" class="x" data-close>العمارة كلها</button></div><p>باب العمارة على الشارع القبلي، ومحلات على النواصي، وأسانسير وسلم في النص بين الشقق.</p></div>`;
  else{
    const map=`<div class="map" role="group" aria-label="شقق الدور. البحري فوق.">${D.units.map((u,i)=>{const a=flat(S.floor,i);return `<button type="button" data-unit="${i}" class="${a.sold?"gone":""}" aria-pressed="${S.unit===i}"><b>${u.name}</b><small>${a.sold?"اتباعت":(a.price/1e6).toFixed(2)+" مليون"}</small></button>`;}).join("")}</div>`;
    let more=`<p>اختار شقة من المربعات أو من على المجسّم.</p>`;
    if(S.unit!==null){const a=flat(S.floor,S.unit),on=S.list.includes(a.id);
      more=(a.sold?`<p class="price">الشقة دي اتباعت</p>`:`<p class="price">${million(a.price)}</p>`)+
      `<dl class="facts"><div><dt>شقة</dt><dd>${a.id}</dd></div><div><dt>المساحة</dt><dd>${a.t.area} م²</dd></div><div><dt>النوم</dt><dd>${a.t.beds===3?"3 أوض":"أوضتين"}</dd></div></dl>
      <div class="mini" aria-hidden="true">${cells(a)}</div><p style="margin-top:6px">${sunText(a)}</p>`+
      (a.sold?`<div class="acts"><button type="button" class="btn dark" data-like>شوف زيها في دور تاني</button></div>`:`<div class="acts"><button type="button" class="btn" data-add>${on?"شيلها من المعاينة":"ضيفها للمعاينة"}</button>${on?`<a class="btn line" href="#book">احجز الميعاد</a>`:`<a class="btn line" href="#pay">القسط</a>`}</div>`);}
    panel.innerHTML=`<div class="card"><div class="top"><h2>الدور ${ORD[S.floor]}</h2><button type="button" class="x" data-close>العمارة كلها</button></div>${map}${more}</div>`;
  }
  document.querySelectorAll("#lift button").forEach(b=>b.setAttribute("aria-pressed",String(S.floor)===b.dataset.f));
  if(focus)panel.querySelector(focus)?.focus({preventScroll:true});
  pay();tags();wake();
}
const best=()=>flats.filter(fits).find(a=>a.f>=3)||flats.find(fits);
function go(floor,unit=null,focus){S.floor=floor;S.unit=unit;home();paint(focus);}
panel.addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;const d=b.dataset;
  if(d.k){S[d.k]=String(S[d.k])===d.v?"all":d.v;paint(`[data-k="${d.k}"][data-v="${d.v}"]`);}
  else if("open" in d)go(best().f,null,".x");
  else if("close" in d)go(null,null,"[data-open]");
  else if(d.unit){const i=+d.unit;go(S.floor,S.unit===i?null:i,`[data-unit="${i}"]`);}
  else if("like" in d){const a=flats.filter(x=>x.i===S.unit&&!x.sold).sort((p,q)=>Math.abs(p.f-S.floor)-Math.abs(q.f-S.floor))[0];go(a.f,a.i,"[data-add]");}
  else if("add" in d){toggle(flat(S.floor,S.unit).id);paint("[data-add]");}});
$("lift").innerHTML=`<button type="button" class="w" data-f="roof">سطح</button>`+Array.from({length:D.floors},(_,i)=>D.floors-i).map(f=>`<button type="button" data-f="${f}" aria-label="الدور ${ORD[f]}">${f}</button>`).join("")+`<button type="button" class="w" data-f="gate">مدخل</button>`;
$("lift").addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;const f=isNaN(b.dataset.f)?b.dataset.f:+b.dataset.f;go(S.floor===f?null:f,typeof f==="number"&&S.floor!==f&&open()?S.unit:null);});
$("goroof").onclick=()=>{go("roof");$("stage").scrollIntoView();};

/* ---- المجسّم ---- */
const wideView=()=>innerWidth>760;
const canvas=$("view"),model=$("model"),box=$("tags"),tip=$("tip");
const Y=f=>.38+.3*(f-1),PALE=0xEFE9DF,LIT=0xFF6A2B;
let project=null;
function tags(){
  if(!project||!open()){box.innerHTML="";return;}
  const y=Y(S.floor)+.3;let t;
  if(S.unit===null)t=[["بحري",0,y,-1.32,"side"],["قبلي",0,y,1.32,"side"],["شرقي",1.52,y,0,"side"],["غربي",-1.52,y,0,"side"],...D.units.map((u,i)=>[flat(S.floor,i).sold?"اتباعت":"شقة "+flat(S.floor,i).id,u.x*.72,y,u.z*.56,""])];
  else{const u=D.units[S.unit];t=D.types[u.type].rooms.filter(r=>wideView()||r[0]!=="حمام").map(r=>[r[0],u.x*(1.2-r[1]),y-.12,u.z*(1-r[2]),""]);}
  box.innerHTML=t.map(a=>`<span class="${a[4]}">${a[0]}</span>`).join("");[...box.children].forEach((s,i)=>s.at=t[i].slice(1,4));
}
try{
  const view=saql(canvas,window.SAQL_SCENE),all=Object.values(view.parts),pre=k=>all.filter(p=>p.id.startsWith(k));
  const M={site:pre("st_"),gate:pre("gf_"),roof:pre("rf_"),
    out:pre("fl_").filter(p=>!/^fl_(\d_|core|stair|lift|xcap|ccap|par)/.test(p.id)),
    inn:pre("fl_").filter(p=>/^fl_(\d_|core|stair|lift|xcap|ccap)/.test(p.id)),
    par:[0,1,2,3].map(i=>pre("fl_par"+i))};
  const blend=(a,b,k)=>{let c=0;for(const s of [16,8,0])c|=Math.round(mix(a>>s&255,b>>s&255,k))<<s;return c;};
  const up=Array(9).fill(0),dim=[0,0,0,0],glow=flats.map(a=>a.sold?0:1);   // up[f]: قد إيه الدور اترفع
  const cam={yaw:calm?.55:1.15,pitch:.28,dist:calm?7.9:8.9,tx:0,ty:.98,tz:0,hour:calm?15:7,shift:null};
  let goal={yaw:.55,pitch:.28,dist:7.9,tx:0,ty:.98,tz:0},tilt=[0,0,0,0],drag=null,moved=0,playing=false,hover=null,age=0;
  home=()=>{const u=S.unit===null?null:D.units[S.unit];
    goal=S.floor===null?{yaw:.55,pitch:.28,dist:7.9,tx:0,ty:.98,tz:0}
      :S.floor==="roof"?{yaw:.42,pitch:.55,dist:4.6,tx:0,ty:2.55,tz:0}
      :S.floor==="gate"?{yaw:-.35,pitch:.13,dist:3.7,tx:0,ty:.42,tz:.9}
      :u?{yaw:.35*-u.x,pitch:1.0,dist:wideView()?3.25:2.95,tx:u.x*(wideView()?.6:.78),ty:Y(S.floor)+(wideView()?.12:.04),tz:u.z*.5}
      :{yaw:.3,pitch:.92,dist:4.4,tx:0,ty:Y(S.floor)+.05,tz:0};
    // أقصر لفّة
    goal.yaw+=Math.round((cam.yaw-goal.yaw)/(2*Math.PI))*2*Math.PI;};
  const fit=()=>{const a=canvas.clientWidth/canvas.clientHeight,w=a*(wideView()?.62:1);return Math.max(1,(wideView()?1.0:.98)/w);};
  function frame(dt){
    let busy=false;const go=(o,k,to,r)=>{const d=to-o[k];if(Math.abs(d)<.0006){o[k]=to;return;}o[k]+=d*(calm?1:1-Math.exp(-dt*r));busy=true;};
    age+=dt;
    const top=open()?S.floor:99;
    for(let f=2;f<=8;f++){const to=f>top?1:0,rate=dt/.75;if(up[f]!==to){up[f]=calm?to:clamp(up[f]+Math.sign(to-up[f])*rate);busy=true;}}
    // الكاميرا تستنى لحد ما الأدوار اللي فوق تبدأ تطلع
    const lag=open()&&up[8]<.45?.6:4.2;
    for(const k of ["pitch","dist","tx","ty","tz"])go(cam,k,goal[k],lag);if(!drag)go(cam,"yaw",goal.yaw,Math.min(4.2,lag*2));
    if(cam.hour!==S.hour)go(cam,"hour",S.hour,age<3?1.8:9);
    for(let i=0;i<4;i++)go(dim,i,open()&&S.unit!==null&&S.unit!==i?1:0,6);
    flats.forEach((a,i)=>go(glow,i,fits(a)?1:0,7));
    go(tilt,2,tilt[0],7);go(tilt,3,tilt[1],7);
    if(playing){S.hour+=dt*1.5;if(S.hour>17.5)S.hour=6.5,cam.hour=6.5;setHour();busy=true;}
    const items=[],put=(ps,y,paint)=>{for(const p of ps)items.push({part:p,y,color:paint?paint(p):p.color,alpha:1});};
    put(M.site,0);put(M.gate,0);
    for(let f=1;f<=7;f++){if(up[f]>=1)continue;const y=Y(f)+ease(up[f])*(2.6+.12*f)*ease(up[f]),bare=open()&&f===S.floor||up[Math.min(8,f+1)]>0&&!(up[f]>0);
      for(const p of M.out)items.push({part:p,y,color:p.color,alpha:bare&&p.id.startsWith("fl_glass")?.16:1});
      M.par.forEach((ps,i)=>{const k=glow[(f-1)*4+i],h=hover&&hover.f===f&&(hover.i===i||hover.i===null)?.35:0;put(ps,y,()=>blend(blend(PALE,LIT,k),0xFFC531,h*(k>.5?1:.4)));});
      if(bare)put(M.inn,y,p=>{const m=/^fl_(\d)_/.exec(p.id);return m?blend(p.color,PALE,dim[m[1]]*.94):p.color;});}
    if(up[8]<1)put(M.roof,Y(8)+ease(up[8])*ease(up[8])*3.5);
    const s=sunAt(cam.hour),l=Math.hypot(...s.dir),key=s.dir.map(x=>x/l),near=open()&&up[8]>=1;
    const c={yaw:cam.yaw+tilt[2],pitch:clamp(cam.pitch+tilt[3],.04,1.35),distance:cam.dist*fit(),target:[cam.tx,cam.ty,cam.tz],shift:wideView()?-.34:0};
    view.draw({items,...c,key,sun:s.sun,sky:s.sky,focus:near?[0,Y(S.floor),0]:[0,1.1,0],reach:near?1.75:3.1,
      stamp:[near,S.floor,cam.hour.toFixed(3),up.map(x=>x.toFixed(3))].join(),maxDpr:busy||drag?1.5:2});
    model.parentElement.style.setProperty("--sky",sky(cam.hour));
    // مكان نقطة من المجسّم على الشاشة
    const W=canvas.clientWidth,H=canvas.clientHeight,cy=Math.cos(c.yaw),sy=Math.sin(c.yaw),cp=Math.cos(c.pitch),sp=Math.sin(c.pitch);
    project=([x,y,z])=>{x-=c.target[0];y-=c.target[1];z-=c.target[2];const X=x*cy+z*sy,Z=z*cy-x*sy,V=y*cp-Z*sp,q=c.distance-(y*sp+Z*cp);
      return [W*(.5+.5*(2.6*X*H/W/q+c.shift)),H*(.5-1.3*V/q)];};
    project.ray=(px,py)=>{const nx=(2*px/W-1-c.shift)*W/H/2.6,ny=(1-2*py/H)/2.6,back=([x,y,z])=>{const Y1=y*cp+z*sp,Z1=z*cp-y*sp;return [x*cy-Z1*sy,Y1,Z1*cy+x*sy];};
      return [back([0,0,c.distance]).map((v,i)=>v+c.target[i]),back([nx,ny,-1])];};
    const show=up[8]>=1&&Math.abs(cam.dist-goal.dist)<.5;
    if(open()&&!box.children.length)tags();
    for(const t of box.children){const [x,y]=project(t.at);t.style.transform=`translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%)`;t.style.opacity=show?1:0;}
    return busy||!!drag;
  }
  // حلقة رسم بتقف لما المشهد يسكن أو يخرج من الشاشة
  let on=false,seen=true,last=0,settle=false;
  const tick=n=>{const dt=Math.min(.05,(n-last)/1000||0);last=n;if(!seen||document.hidden){on=false;return;}
    if(frame(dt)){settle=true;requestAnimationFrame(tick);}else if(settle){settle=false;requestAnimationFrame(tick);}else on=false;};
  wake=()=>{if(!on){on=true;last=performance.now();requestAnimationFrame(tick);}};
  new IntersectionObserver(e=>{seen=e[0].isIntersecting;if(seen)wake();}).observe(canvas);
  new ResizeObserver(wake).observe(canvas);document.addEventListener("visibilitychange",wake);

  function hit(px,py){
    if(!project)return null;const [o,d]=project.ray(px,py);
    if(open()){const t=(Y(S.floor)+.12-o[1])/d[1],x=o[0]+d[0]*t,z=o[2]+d[2]*t;
      if(t>0&&Math.abs(x)<1.35&&Math.abs(z)<1.15)return {f:S.floor,i:(x>0?1:0)+(z>.1?2:0)};}
    const top=open()?S.floor-1:D.floors,lo=[-1.32,.38,-1.12],hi=[1.32,.38+.3*top,1.12];let a=0,b=1e9;
    for(let k=0;k<3;k++){const p=(lo[k]-o[k])/d[k],q=(hi[k]-o[k])/d[k];a=Math.max(a,Math.min(p,q));b=Math.min(b,Math.max(p,q));}
    if(a>=b)return null;const p=o.map((v,k)=>v+d[k]*a);
    return {f:clamp(Math.floor((p[1]-.38)/.3+1e-4)+1,1,top),i:(p[0]>0?1:0)+(p[2]>.1?2:0)};}
  const at=e=>{const r=canvas.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top];};
  const over=(h,x,y)=>{if(JSON.stringify(h)!==JSON.stringify(hover)){hover=h;wake();}
    canvas.style.cursor=h?"pointer":"";tip.hidden=!h||(open()&&h.f===S.floor);
    if(h){const a=flat(h.f,h.i);tip.textContent=`الدور ${ORD[h.f]}، ${a.name}${a.sold?" (اتباعت)":""}`;tip.style.transform=`translate(${x+16}px,${y-42}px)`;}};
  canvas.addEventListener("pointerdown",e=>{drag=[e.clientX,e.clientY];moved=0;canvas.setPointerCapture(e.pointerId);});
  canvas.addEventListener("pointermove",e=>{
    if(drag){const dx=e.clientX-drag[0],dy=e.clientY-drag[1];moved+=Math.hypot(dx,dy);if(moved>5){cam.yaw+=dx/180;goal.yaw=cam.yaw;if(e.pointerType==="mouse"){goal.pitch=cam.pitch=clamp(cam.pitch+dy/260,.06,1.3);}over(null);}drag=[e.clientX,e.clientY];wake();}
    else if(e.pointerType==="mouse"){const p=at(e);over(hit(...p),...p);if(!calm){tilt[0]=(p[0]/canvas.clientWidth-.5)*.12;tilt[1]=(p[1]/canvas.clientHeight-.5)*.05;wake();}}});
  canvas.addEventListener("pointerup",e=>{const tap=drag&&moved<=5;drag=null;wake();if(!tap)return;const h=hit(...at(e));over(null);if(h)go2(h);});
  const go2=h=>go(h.f,open()&&h.f===S.floor&&S.unit===h.i?null:h.i);
  canvas.addEventListener("pointercancel",()=>{drag=null;});canvas.addEventListener("pointerleave",()=>{tilt[0]=tilt[1]=0;over(null);wake();});
  canvas.addEventListener("keydown",e=>{const k=e.key;
    if(k==="ArrowLeft"||k==="ArrowRight")goal.yaw+=k==="ArrowRight"?.25:-.25;
    else if(k==="ArrowUp"||k==="ArrowDown"){const f=open()?S.floor:0;go(clamp(f+(k==="ArrowUp"?1:-1),1,D.floors),S.unit);}
    else if(k==="Escape"||k==="Home")go(null);else return;e.preventDefault();wake();});
  const icon=()=>{$("playicon").setAttribute("d",playing?"M7 5h4v14H7zM13 5h4v14h-4z":"M8 5v14l11-7z");$("play").setAttribute("aria-label",playing?"وقّف حركة الشمس":"شغّل حركة الشمس");};
  $("play").onclick=()=>{playing=!playing;age=9;icon();wake();};
  $("hour").addEventListener("input",()=>{if(playing){playing=false;icon();}age=9;S.hour=+$("hour").value;setHour(true);wake();});
  canvas.hidden=false;frame(0);document.documentElement.classList.add("live");wake();
}catch(e){console.warn("3D view is off:",e.message);canvas.hidden=true;document.querySelector(".day").hidden=true;}
function setHour(own){$("clock").textContent=clock(S.hour);if(!own)$("hour").value=S.hour;$("hour").setAttribute("aria-valuetext",clock(S.hour));}

/* ---- جدول الشمس والنماذج ---- */
$("bars").innerHTML=D.units.map((u,i)=>`<div class="bar"><b>${u.name}</b><div class="cells" aria-hidden="true">${cells(u)}</div><span>${sunText(u)}</span></div>`).join("")+
  `<div class="bar axis" aria-hidden="true"><span></span><div class="hours"><span>6 ص</span><span>9 ص</span><span>12 م</span><span>3 م</span><span>6 م</span></div><span></span></div>`;
$("types").innerHTML=Object.entries(D.types).map(([k,t])=>{const a=flats.filter(x=>x.type===k&&!x.sold);return `<article><img src="generated/${t.img}.webp" data-saql-view="${t.img}" alt="${t.name} من فوق بالعفش" width="880" height="720" loading="lazy"><div><h3>${t.name}، ${t.area} م²</h3><p>${t.text}</p><strong>${a.length} شقة متاحة، من ${million(Math.min(...a.map(x=>x.price)))}</strong><button type="button" class="btn dark" data-type="${k}">افتح واحدة منهم</button></div></article>`;}).join("");
$("types").addEventListener("click",e=>{const k=e.target.dataset.type;if(!k)return;const a=flats.find(x=>x.type===k&&!x.sold&&x.f>=3);go(a.f,a.i);$("stage").scrollIntoView();});

/* ---- القسط: بيتبع الشقة المختارة ---- */
function pay(){
  const a=open()&&S.unit!==null&&!flat(S.floor,S.unit).sold?flat(S.floor,S.unit):byId(S.list[S.list.length-1])||best()||flats.find(x=>!x.sold);
  const d=+$("down").value,y=+$("years").value,down=a.price*d/100,rest=a.price-down;
  $("payfor").textContent=`على شقة ${a.id}، ${a.name}، سعرها ${million(a.price)}.`;
  $("downo").textContent=d+"%";$("yearso").textContent=y===1?"سنة":y===2?"سنتين":y+" سنين";
  $("month").textContent=money(rest/y/12);$("downv").textContent=money(down);$("restv").textContent=money(rest);$("splitd").style.width=d+"%";
}
$("down").oninput=$("years").oninput=pay;

/* ---- المعاينة ---- */
function toggle(id){S.list=S.list.includes(id)?S.list.filter(x=>x!==id):[...S.list,id];store.set("dilla",S.list);list();}
function list(){
  $("count").hidden=!S.list.length;$("count").textContent=S.list.length;
  $("booklead").textContent=S.list.length?"هتتفرج على الشقق دي في نفس الزيارة:":"لسه ما اخترتش شقة. افتح دور من فوق وضيف اللي عاجبك، أو احجز وتختار وإنت هناك.";
  $("list").innerHTML=S.list.map(byId).map(a=>`<li><img src="generated/${a.img}.webp" data-saql-view="${a.img}" alt="" width="104" height="80"><div><b>شقة ${a.id}، ${a.name}</b>${million(a.price)}</div><button type="button" class="x" data-del="${a.id}" aria-label="شيل شقة ${a.id}">شيلها</button></li>`).join("");
  hint();
}
$("list").addEventListener("click",e=>{const id=e.target.dataset.del;if(id){toggle(id);paint();}});
const days=[];for(let d=new Date(),i=1;days.length<6;i++){const x=new Date(d.getFullYear(),d.getMonth(),d.getDate()+i);if(x.getDay()!==5)days.push(x.toLocaleDateString("ar-EG-u-nu-latn",{weekday:"long",day:"numeric",month:"long"}));}
const radio=(n,v,t,c)=>`<label><input type="radio" name="${n}" value="${v}"${c?" checked":""}><span>${t}</span></label>`;
$("days").innerHTML=days.map((d,i)=>radio("day",d,d,!i)).join("");
$("times").innerHTML=D.times.map(h=>radio("time",h,clock(h),h===15)).join("");
function hint(){const h=+$("form").elements.time.value,a=S.list.map(byId),n=a.filter(u=>reach(u,h)>.15).length;
  $("hint").textContent=!a.length?"":n===a.length?"(الشمس هتبقى داخلة)":n?"(الشمس هتبقى في "+(n===1?"واحدة":n)+" منهم)":"(هتبقى ضِلّة)";}
$("times").addEventListener("change",hint);
$("form").addEventListener("submit",e=>{e.preventDefault();const f=e.target,digits=$("phone").value.replace(/[٠-٩]/g,c=>c.charCodeAt(0)-1632).replace(/\D/g,"");
  const n=$("name").value.trim(),badN=n.length<2,badP=!/^(20|0020)?0?1[0125]\d{8}$/.test(digits);
  $("name").setAttribute("aria-invalid",badN);$("phone").setAttribute("aria-invalid",badP);
  $("err").textContent=badN?"اكتب اسمك.":badP?"رقم الموبايل ناقص أو مش مظبوط. مثال: 01000000000":"";
  if(badN||badP){$(badN?"name":"phone").focus();return;}
  const h=document.createElement("h3"),p=document.createElement("p"),q=document.createElement("p"),b=document.createElement("button");
  h.textContent=`تمام يا ${n}، معاينتك ${f.elements.day.value} الساعة ${clock(+f.elements.time.value)}`;
  p.textContent=S.list.length?"الشقق: "+S.list.join("، "):"هتختار الشقق وإنت هناك.";
  q.textContent="ده موقع نموذج، فالحجز ما اتبعتش لحد. في موقع شركتك بيوصلك على الواتساب أو على النظام بتاعك.";
  b.type="button";b.className="btn dark";b.textContent="غيّر الميعاد";b.onclick=()=>{$("done").hidden=true;f.hidden=false;f.querySelector("input").focus();};
  $("done").replaceChildren(h,p,q,b);f.hidden=true;$("done").hidden=false;$("done").focus();});
setHour();list();paint();
}
