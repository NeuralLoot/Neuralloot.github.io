import * as THREE from "./kit/vendor/three/three.module.js";
import {makeAgentFigure} from "./kit/mascot/agent.js";

const $=id=>document.getElementById(id);
const NLA=window.NLAudio||{sfx(){},play(){},feedback(){},outcome(){}};
const params=new URLSearchParams(location.search);
const CAPTURE=params.get("capture")==="1";
const SPEED=Math.max(.5,Math.min(3,Number(params.get("speed"))||1));
const reduced=matchMedia("(prefers-reduced-motion: reduce)").matches;
if(CAPTURE)document.body.classList.add("capture");
let low=params.get("q")==="low";
let seed=params.has("seed")?(Number(params.get("seed"))>>>0):((Date.now()^Math.random()*1e9)>>>0);
function rnd(){seed=(seed+0x6D2B79F5)>>>0;let t=seed;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^(t>>>14))>>>0)/4294967296;}
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const ease=x=>1-Math.pow(1-clamp(x),3);
const back=x=>{x=clamp(x);return 1+2.7*Math.pow(x-1,3)+1.7*Math.pow(x-1,2);};

const LEVELS=[
 {card:"MTT S180",cap:96,goal:3,lives:2,ratio:1.38,keep:.70,duration:5.2,color:0x168c83,width:4.5},
 {card:"RTX 5090",cap:32,goal:3,lives:2,ratio:1.72,keep:.74,duration:4.3,color:0x386f9e,width:3.85},
 {card:"RTX 5080",cap:16,goal:4,lives:2,ratio:2.08,keep:.77,duration:3.8,color:0xc97838,width:3.25}
];

const canvas=$("c"),stage=$("stage");
const renderer=new THREE.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true,powerPreference:"high-performance"});
renderer.setPixelRatio(Math.min(devicePixelRatio||1,low?1:2));
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.1;
const scene=new THREE.Scene();
scene.background=new THREE.Color(0xc7eadb);
scene.fog=new THREE.Fog(0xc7eadb,30,65);
const camera=new THREE.PerspectiveCamera(35,1,.1,120);
scene.add(new THREE.HemisphereLight(0xfffbea,0x568d80,2.15));
const sun=new THREE.DirectionalLight(0xfff0d2,2.8);
sun.position.set(-6,13,10);sun.castShadow=true;
sun.shadow.mapSize.set(low?512:1024,low?512:1024);
Object.assign(sun.shadow.camera,{left:-11,right:11,top:11,bottom:-11,near:1,far:45});
sun.shadow.bias=-.0005;sun.shadow.normalBias=.025;scene.add(sun);
const rim=new THREE.DirectionalLight(0xc4f7ff,1.5);rim.position.set(7,6,-6);scene.add(rim);

const mats=new Map(),geos=new Map();
function M(c,extra={}){
 const k=c+JSON.stringify(extra);
 if(!mats.has(k))mats.set(k,new THREE.MeshStandardMaterial({color:c,roughness:.62,flatShading:true,...extra}));
 return mats.get(k);
}
function mesh(g,c,p,x=0,y=0,z=0){
 const o=new THREE.Mesh(g,typeof c==="number"?M(c):c);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;p.add(o);return o;
}
function box(p,w,h,d,c,x=0,y=0,z=0){
 const k="b"+[w,h,d].join(",");
 if(!geos.has(k))geos.set(k,new THREE.BoxGeometry(w,h,d));
 return mesh(geos.get(k),c,p,x,y,z);
}
function cyl(p,rt,rb,h,c,x=0,y=0,z=0,n=32){
 const k="c"+[rt,rb,h,n].join(",");
 if(!geos.has(k))geos.set(k,new THREE.CylinderGeometry(rt,rb,h,n));
 return mesh(geos.get(k),c,p,x,y,z);
}
function label(p,w,h,x,y,z,lines,bg="#fff9e9",fg="#163d40"){
 const c=document.createElement("canvas");c.width=512;c.height=Math.max(64,Math.round(512*h/w));
 const g=c.getContext("2d"),t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;
 const mat=new THREE.MeshBasicMaterial({map:t,transparent:true,side:THREE.DoubleSide,toneMapped:false});
 const o=mesh(new THREE.PlaneGeometry(w,h),mat,p,x,y,z);o.castShadow=false;
 let prev="";
 function set(ls,b=bg,f=fg){
   const key=JSON.stringify([ls,b,f]);if(key===prev)return;prev=key;
   g.clearRect(0,0,c.width,c.height);
   if(b){g.fillStyle=b;g.beginPath();g.roundRect(0,0,c.width,c.height,Math.min(28,c.height*.2));g.fill();}
   g.fillStyle=f;g.textAlign="center";g.textBaseline="middle";
   ls.forEach((s,i)=>{
     let size=c.height/(ls.length+.35)*(ls.length>1&&i>0?.72:1);
     g.font="700 "+size+'px "Space Grotesk", sans-serif';
     while(g.measureText(s).width>c.width-28&&size>8){size-=1;g.font="700 "+size+'px "Space Grotesk", sans-serif';}
     g.fillText(s,c.width/2,c.height*(i+.5)/ls.length+1);
   });
   t.needsUpdate=true;
 }
 set(lines);return {o,set};
}

// A bright island workshop built around a single compression machine.
const floor=mesh(new THREE.CircleGeometry(65,64),0xc7eadb,scene,0,-.65,0);floor.rotation.x=-Math.PI/2;
const island=cyl(scene,7.4,6.9,.6,0x6da99a,0,-.32,0,64);island.scale.z=.64;
const islandTop=cyl(scene,7.35,7.4,.12,0xf4e8c6,0,.0,0,64);islandTop.scale.z=.64;
const inner=cyl(scene,4.6,4.6,.025,0xe7dbb7,0,.075,0,64);inner.scale.z=.72;

for(let i=0;i<18;i++){
 const a=Math.PI+(i/17)*Math.PI;
 const x=Math.cos(a)*(6.3+(i%2)*.45),z=Math.sin(a)*3.8-.5;
 const tr=new THREE.Group();scene.add(tr);tr.position.set(x,0,z);
 cyl(tr,.10,.15,.65,0xa78559,0,.32,0,6);
 const colors=[0x70b49a,0x4f9d89,0x91c6a5];
 const tree=mesh(new THREE.ConeGeometry(.48+(i%3)*.12,1.25+(i%4)*.3,6),colors[i%3],tr,0,1.15,0);
 tree.rotation.y=i;
}
const hills=[];
for(let i=0;i<12;i++){
 const hill=mesh(new THREE.IcosahedronGeometry(1,1),i%2?0xb5dfcd:0xd5f0df,scene,-18+i*3.3,-.5,-10-(i%3)*2);
 hill.scale.set(2.8+(i%3),2+(i%4)*.65,2);hills.push(hill);
}
const clouds=[];
for(let i=0;i<5;i++){
 const c=new THREE.Group();scene.add(c);c.position.set(-10+i*5,5.8+(i%2)*1.7,-8);
 for(let j=0;j<3;j++){const s=mesh(new THREE.IcosahedronGeometry(.65,1),0xeaf7e9,c,j*.65,(j%2)*.22,0);s.scale.y=.55;s.castShadow=false;}
 clouds.push(c);
}

// Graphics card: fans face the player, with the model loaded on its top edge.
const BASE=1.64,MAXH=4.05;
const gpu=new THREE.Group();scene.add(gpu);
const gpuBody=new THREE.Group();gpu.add(gpuBody);
const gpuMat=new THREE.MeshStandardMaterial({color:0x168c83,roughness:.48,flatShading:true});
box(gpuBody,4.5,1.30,2.35,0x183e42,0,.86,0);
box(gpuBody,4.62,.18,2.46,gpuMat,0,1.51,0);
box(gpuBody,4.62,.16,2.46,gpuMat,0,.22,0);
box(gpuBody,4.25,.90,.08,gpuMat,0,.86,1.19);
const fans=[];
for(const x of [-1.38,1.38]){
 const f=new THREE.Group();gpu.add(f);f.position.set(x,.86,1.26);
 const outer=cyl(f,.51,.51,.08,0x112f33,0,0,0,32);outer.rotation.x=Math.PI/2;
 const rotor=new THREE.Group();f.add(rotor);rotor.position.z=.06;
 for(let j=0;j<7;j++){
   const pivot=new THREE.Group();pivot.rotation.z=j*Math.PI*2/7;rotor.add(pivot);
   const blade=box(pivot,.19,.36,.035,0x6f9992,0,.25,0);blade.rotation.z=.45;
 }
 const hub=cyl(rotor,.13,.13,.06,0xe8dfc3,0,0,.03,16);hub.rotation.x=Math.PI/2;
 fans.push({f,rotor,x});
}
const cardLabel=label(gpu,1.65,.79,0,.87,1.32,[ "96 GB","MTT S180"],"#fff9e9");
for(let i=0;i<14;i++)box(gpu,.13,.15,.1,0xd4b76e,-1.5+i*.23,.12,1.12);
const gpuGlow=new THREE.MeshStandardMaterial({color:0xffb36b,emissive:0xff8a45,emissiveIntensity:.45,roughness:.4});
box(gpu,2.9,.07,1.8,gpuGlow,0,BASE-.035,0);

// Press frame.
const frame=new THREE.Group();scene.add(frame);
const TOP=6.95;
for(const x of [-2.35,2.35]){
 cyl(frame,.16,.19,5.95,0x28575a,x,3.05,-.65,16);
 cyl(frame,.08,.08,5.7,0xd9d5b9,x,3.1,-.46,12);
 box(frame,.65,.25,.85,0xf17c5c,x,.19,-.65);
 cyl(frame,.28,.28,.18,0xffd36d,x,TOP-.30,-.65,16);
}
box(frame,5.4,.48,1.0,0xff7658,0,TOP,-.65);
box(frame,5.5,.13,1.08,0x28575a,0,TOP+.28,-.65);
const topLabel=label(frame,2.8,.44,0,TOP,-.135,["AI MEMORY PRESS"],"#fff9e9");
cyl(frame,.40,.40,.40,0x28575a,0,TOP-.4,-.65,24);
for(const x of [-2.35,2.35]){
 cyl(frame,.16,.16,.9,0x28575a,x,6.4,-.65,16);
}

const press=new THREE.Group();scene.add(press);
box(press,2.95,.27,1.95,0xffd36d,0,.135,0);
box(press,3.02,.09,2.0,0x28575a,0,.02,0);
for(let i=0;i<5;i++){const stripe=box(press,.20,.18,.025,0x28575a,-1.15+i*.57,.14,.99);stripe.rotation.z=-.35;}
const piston=cyl(scene,.20,.20,1,0x78938c,0,5,-.65,16);
box(press,.65,.18,1.0,0x28575a,0,.30,-.45);

// Neural model: stacked layers joined by small nodes.
const model=new THREE.Group();scene.add(model);
const modelShape=new THREE.Group();model.add(modelShape);
const modelMat=new THREE.MeshStandardMaterial({color:0xff966c,roughness:.48,flatShading:true,emissive:0x000000});
const nodeMat=new THREE.MeshStandardMaterial({color:0xfff4d6,roughness:.4,emissive:0xffe5a0,emissiveIntensity:.12});
const darkLink=M(0x315b59);
const LAYERS=6;
for(let i=0;i<LAYERS;i++){
 const y=(i+.5)/LAYERS;
 const slab=box(modelShape,2.55,.135,1.63,modelMat,0,y,0);
 box(modelShape,2.35,.025,1.43,0x315b59,0,i/LAYERS+.012,0);
 for(let j=0;j<3;j++){
   const x=-.83+j*.83;
   const n=mesh(new THREE.OctahedronGeometry(.105,0),nodeMat,modelShape,x,y,.86);
   n.scale.set(1,.55,.5);
 }
}
const face=new THREE.Group();scene.add(face);
const eyeMat=M(0x163d40);
for(const x of [-.30,.30]){
 const eye=mesh(new THREE.SphereGeometry(.13,16,12),0xfff9e9,face,x,.10,0);eye.scale.z=.4;
 mesh(new THREE.SphereGeometry(.065,12,10),eyeMat,face,x,.10,.05);
}
const smile=mesh(new THREE.TorusGeometry(.16,.035,8,20,Math.PI),eyeMat,face,0,-.10,.02);smile.rotation.z=Math.PI;

const modelLabel=label(scene,1.65,.57,0,3,.91,["AI","130 GB"],"#fff9e9");

// The gauge is aligned with the moving top of the model.
const gauge=new THREE.Group();scene.add(gauge);gauge.position.set(2.0,0,.65);
gauge.position.x=2.95;
const zones={};
function zone(name,color){
 const o=box(gauge,.40,1,.22,color,0,0,0);zones[name]=o;return o;
}
zone("big",0xff8a65);
zone("fit",new THREE.MeshStandardMaterial({color:0x79d94d,emissive:0x418f20,emissiveIntensity:.35}));
zone("crush",0x705b78);
const gaugeBack=box(gauge,.62,MAXH+.22,.16,0xfff9e9,0,BASE+MAXH/2,-.12);
const marker=new THREE.Group();scene.add(marker);
const markerCone=mesh(new THREE.ConeGeometry(.19,.36,3),0x163d40,marker,0,0,0);
markerCone.rotation.z=-Math.PI/2;
const fitLabel=label(gauge,1.25,.48,.95,3,.05,["FITS"],"#b9ed62");
const bigLabel=label(gauge,1.45,.46,.95,4,.05,["TOO BIG"],"#fff9e9");
const crushLabel=label(gauge,1.45,.46,.95,1,.05,["CRUSHED"],"#fff9e9");

// Limit outlines make the target visible in the world.
function outline(color){
 const g=new THREE.Group();scene.add(g);
 const mat=new THREE.MeshBasicMaterial({color,transparent:true,opacity:.85});
 box(g,2.85,.045,.045,mat,0,0,.98);
 box(g,.045,.045,1.98,mat,1.425,0,0);
 box(g,.045,.045,1.98,mat,-1.425,0,0);
 return g;
}
const upper=outline(0x247d37),lower=outline(0x705b78);

// Overflow storage beside the press.
const overflow=new THREE.Group();scene.add(overflow);overflow.position.set(4.05,.06,1.65);
box(overflow,1.35,.8,1.05,0x6e8190,0,.4,0);
box(overflow,1.45,.13,1.15,0xa8b6b5,0,.84,0);
label(overflow,1.25,.43,0,.43,.535,["SLOW RAM"],"#e6e1d5");

const guide=new THREE.Group();scene.add(guide);
const mascot=makeAgentFigure();guide.add(mascot.root);
const mb=new THREE.Box3().setFromObject(mascot.root);
const mh=Math.max(.1,mb.max.y-mb.min.y);
mascot.root.scale.setScalar(2.85/mh);
const mb2=new THREE.Box3().setFromObject(mascot.root);
mascot.root.position.y-=mb2.min.y;
const pedestal=new THREE.Group();scene.add(pedestal);
cyl(pedestal,1.02,1.13,.18,0xff7658,0,.09,0,40);
cyl(pedestal,.98,.98,.06,0xfff3d5,0,.20,0,40);

// Conveyor with waiting model tokens adds ambient movement.
const conveyor=new THREE.Group();scene.add(conveyor);conveyor.position.set(-4.65,.08,-2.0);
box(conveyor,2.2,.35,1.1,0x365f5d,0,.3,0);
const waiting=[];
for(let i=0;i<3;i++){const w=box(conveyor,.48,.48,.48,[0xff966c,0xffd36d,0x8cc9b1][i],-.7+i*.7,.72,0);waiting.push(w);}

let S=null,elapsed=0,acts=[],unlocked=0,pending=null;
let activePointer=null,activeKey=null;
let lastZone="",tickClock=0;
function act(name,dur=1.1){acts=name==="hop"?[{name:"hop",t0:elapsed,dur,from:[0,0,0],to:[0,0,0],h:.42}]:[{name,t0:elapsed,dur}];}

const effects=[],sparkGeo=new THREE.OctahedronGeometry(1,0);
function burst(pos,good=true){
 const colors=good?[0xb9ed62,0xffd36d,0xfff9e9,0x159c88]:[0xff7658,0x705b78,0xfff9e9];
 for(let i=0;i<(low?12:32);i++){
   const m=new THREE.MeshBasicMaterial({color:colors[i%colors.length],transparent:true,depthWrite:false});
   const o=new THREE.Mesh(sparkGeo,m);o.position.copy(pos);o.scale.setScalar(.06+Math.random()*.09);scene.add(o);
   const a=Math.random()*Math.PI*2,sp=1.5+Math.random()*2.8;
   effects.push({o,v:new THREE.Vector3(Math.cos(a)*sp,1.5+Math.random()*2.8,Math.sin(a)*sp+1),life:0,max:.7+Math.random()*.55});
 }
 const ringMat=new THREE.MeshBasicMaterial({color:good?0x4fba55:0xe96648,transparent:true,side:THREE.DoubleSide,depthWrite:false});
 const ring=new THREE.Mesh(new THREE.RingGeometry(.7,.83,40),ringMat);ring.rotation.x=-Math.PI/2;ring.position.set(0,BASE+.04,0);scene.add(ring);
 effects.push({o:ring,life:0,max:.65,ring:true});
}
function clearEffects(){for(const e of effects){scene.remove(e.o);e.o.material.dispose();if(e.ring)e.o.geometry.dispose();}effects.length=0;}

let feedbackKind="";
function feedback(text,tone="neutral"){
 if(feedbackKind===text+tone)return;
 feedbackKind=text+tone;
 $("feedbackText").textContent=text;
 const f=$("feedback");f.className="feedback "+tone;
 if(!reduced){void f.offsetWidth;f.classList.add("pop");}
}
function zoneOf(size=S.size){return size>S.cap?"big":size>=S.min?"fit":"crush";}
function height(size=S.size){return MAXH*size/S.start;}

function hud(){
 const L=LEVELS[S.level];
 $("level").textContent="Level "+(S.level+1)+"/3";
 $("found").textContent="Fit "+S.found+"/"+L.goal;
 $("lives").textContent="♥".repeat(S.lives)+"♡".repeat(L.lives-S.lives);
 $("lives").setAttribute("aria-label",S.lives+" lives left");
 $("score").textContent=S.total+" pts";
 document.querySelectorAll("[data-level]").forEach(b=>{
   const i=Number(b.dataset.level);b.disabled=i>unlocked;b.classList.toggle("active",i===S.level);
   if(i===S.level)b.setAttribute("aria-current","step");else b.removeAttribute("aria-current");
 });
}
function closeDialogs(){document.querySelectorAll("dialog[open]").forEach(d=>d.close());}

function setupLevelScene(){
 const L=LEVELS[S.level],k=L.width/4.5;
 gpuBody.scale.x=k;gpuMat.color.setHex(L.color);
 fans.forEach(f=>f.f.position.x=f.x*k);
 cardLabel.set([L.cap+" GB",L.card]);
}
function newModel(){
 const L=LEVELS[S.level];
 const first=S.level===0&&S.found===0&&S.attempts===0;
 const variation=first?0:(rnd()-.5)*(S.level===0?.12:.24);
 S.start=Math.round(L.cap*(L.ratio+variation));
 S.size=S.start;S.cap=L.cap;S.min=Math.round(L.cap*(L.keep+(first?0:(rnd()-.5)*.06)));
 S.end=Math.max(2,S.min-L.cap*.22);
 S.duration=L.duration*(first?1:(.92+rnd()*.16));
 S.hold=0;S.phase="ready";S.result=null;
 lastZone="big";model.visible=true;
 const a=height(S.cap),b=height(S.min);
 zones.big.scale.y=MAXH-a;zones.big.position.y=BASE+(MAXH+a)/2;
 zones.fit.scale.y=a-b;zones.fit.position.y=BASE+(a+b)/2;
 zones.crush.scale.y=b;zones.crush.position.y=BASE+b/2;
 upper.position.y=BASE+a;lower.position.y=BASE+b;
 fitLabel.o.position.y=BASE+(a+b)/2;
 bigLabel.o.position.y=Math.max(fitLabel.o.position.y+.65,BASE+(MAXH+a)/2);
 crushLabel.o.position.y=Math.min(fitLabel.o.position.y-.65,BASE+b/2);
 roundBorn=elapsed;
 hud();controls();
}
let roundBorn=0;
function startLevel(i,keep=false){
 closeDialogs();pending=null;clearEffects();
 if(CAPTURE){$("captureEnd").classList.remove("show");document.body.classList.remove("ending");}
 i=clamp(i,0,LEVELS.length-1);
 unlocked=Math.max(unlocked,i);
 const carry=keep&&S?S.total:0;
 S={level:i,found:0,lives:LEVELS[i].lives,total:carry,baseScore:carry,attempts:0,combo:0,preserved:[],phase:"ready"};
 activePointer=null;activeKey=null;
 setupLevelScene();newModel();
 const L=LEVELS[i];
 feedback(i===0?"Hold the orange button to squeeze the AI until it turns green.":"This card holds "+L.cap+" GB. Squeeze this new AI only as much as it needs.");
}
function controls(){
 if(!S)return;
 const b=$("press"),z=zoneOf();
 let cls="",txt="Hold to squeeze";
 if(S.phase==="ready"){cls=S.level===0&&S.found===0?"idle":"";txt="Hold to squeeze";}
 else if(S.phase==="hold"){cls=z==="fit"?"green":"squeeze";txt=z==="fit"?"LET GO NOW!":"Keep holding…";}
 else if(S.phase==="result"){txt=S.result==="good"?"It fits!":"Try another squeeze";}
 else txt=S.phase==="won"?"Level complete!":"Round over";
 const want=cls;
 if(b.className!==want)b.className=want;
 if($("pressText").textContent!==txt)$("pressText").textContent=txt;
}
function begin(){
 if(!S||S.phase!=="ready"||document.querySelector("dialog[open]"))return false;
 S.phase="hold";S.attempts++;tickClock=0;
 NLA.sfx("drop");act("carry",3);
 feedback("Squeezing stores AI numbers with fewer bits. This is called quantization.");
 controls();return true;
}
function release(){
 if(!S||S.phase!=="hold")return;
 resolve();
}
function resolve(){
 const z=zoneOf(),L=LEVELS[S.level];
 const ok=z==="fit";
 S.phase="result";S.resultAt=elapsed;S.result=ok?"good":z;
 S.finalSize=S.size;
 if(S.firstResult==null&&firstResult==null)firstResult=elapsed;
 NLA.feedback(ok?"good":"bad");
 if(ok){
   S.found++;S.combo++;
   const preserved=(S.size-S.min)/Math.max(1,S.cap-S.min);
   const pts=100+Math.round(preserved*50)+Math.min(3,S.combo-1)*10;
   S.total+=pts;S.preserved.push(Math.round(S.size));
   feedback("It fits! +"+pts+" points. Your AI kept enough detail to answer.","good");
   act("hop",1.0);burst(new THREE.Vector3(0,BASE+height(),.5),true);
 }else{
   S.lives--;S.combo=0;
   feedback(z==="big"?"Too big! The AI spilled into slower computer memory. You lose a life.":"Too small! You crushed the AI and lost its details. You lose a life.","bad");
   act("point",.8);burst(new THREE.Vector3(0,BASE+Math.max(.3,height()),.6),false);
 }
 hud();controls();
 pending={at:elapsed+(ok?1.20:1.35),fn:()=>{
   if(S.found>=L.goal){showResult(true);}
   else if(S.lives<=0){showResult(false);}
   else{
     newModel();
     feedback(ok?"Next AI model! Let go early in the green to keep more detail.":"New AI model. Watch the marker and let go inside the green band.");
   }
 }};
}
let firstResult=null;
function showResult(won,reason=""){
 S.phase=won?"won":"lost";
 const L=LEVELS[S.level];
 NLA.outcome(won?"win":"lose");
 if(won){unlocked=Math.min(LEVELS.length-1,Math.max(unlocked,S.level+1));act("wave",2);}
 hud();controls();
 if(won&&S.level<LEVELS.length-1)unlocked=Math.max(unlocked,S.level+1);
 hud();
 if(CAPTURE)return;
 const final=won&&S.level===LEVELS.length-1;
 $("resultKicker").textContent=final?"All three cards complete":"Level "+(S.level+1)+" · "+L.card;
 $("resultTitle").textContent=final?"You squeezed just right!":won?"Every AI fits!":"The press needs another try";
 $("resultBody").textContent=won?(final?"You fitted AI models onto all three cards. A bigger memory card saves you from squeezing as hard.":"You fitted "+S.found+" AI models on the "+L.cap+" GB card. Next up: a smaller card with a narrower green window."):(reason||"You ran out of lives. Let go while the marker is in the green band.");
 $("rFound").textContent=S.found+"/"+L.goal;$("rScore").textContent=S.total;
 $("rStars").textContent=won?String(S.lives===L.lives?3:S.lives===L.lives-1?2:1):"0";
 $("resultTie").textContent=S.preserved.length?"Your fitted toy models used "+S.preserved.join(", ")+" GB. Each one fit within this card's "+L.cap+" GB.":"No toy model fit this time. The green band shows where this model's size works.";
 const actions=$("resultActions");actions.replaceChildren();
 function add(text,fn,secondary=false){const b=document.createElement("button");b.type="button";b.textContent=text;if(secondary)b.className="secondary";b.addEventListener("click",fn);actions.appendChild(b);}
 if(won&&!final)add("Next card →",()=>{NLA.sfx("whoosh");startLevel(S.level+1,true);});
 if(final)add("Play again",()=>startLevel(0));
 if(!won){add("Retry this card",()=>{const base=S.baseScore;startLevel(S.level);S.total=base;S.baseScore=base;hud();});add("Start over",()=>startLevel(0),true);}
 $("result").showModal();
}

const button=$("press");
function pointerDown(e){
 if(e.pointerType==="mouse"&&e.button!==0)return;
 if(activePointer!==null||activeKey!==null)return;
 if(!begin())return;
 e.preventDefault();activePointer=e.pointerId;
 try{e.currentTarget.setPointerCapture(e.pointerId);}catch(_){}
}
function pointerUp(e){
 if(activePointer===null||e.pointerId!==activePointer)return;
 activePointer=null;release();
}
button.addEventListener("pointerdown",pointerDown);canvas.addEventListener("pointerdown",pointerDown);
window.addEventListener("pointerup",pointerUp);
window.addEventListener("pointercancel",pointerUp);
window.addEventListener("keydown",e=>{
 if(e.code!=="Space"&&e.code!=="Enter")return;
 if(document.querySelector("dialog[open]"))return;
 const t=e.target;
 if(t instanceof HTMLElement&&t!==button&&t!==document.body&&t!==document.documentElement&&t!==canvas)return;
 e.preventDefault();
 if(e.repeat||activeKey!==null||activePointer!==null)return;
 if(begin())activeKey=e.code;
});
window.addEventListener("keyup",e=>{if(activeKey===e.code){e.preventDefault();activeKey=null;release();}});
function cancelHold(){
 if(S&&S.phase==="hold"){S.phase="ready";S.hold=0;S.size=S.start;lastZone="big";feedback("Squeeze cancelled. Hold to try again.");}
 activePointer=null;activeKey=null;controls();
}
window.addEventListener("blur",cancelHold);
$("restart").addEventListener("click",()=>startLevel(0));
document.querySelectorAll("[data-level]").forEach(b=>b.addEventListener("click",()=>startLevel(Number(b.dataset.level),false)));
$("notesBtn").addEventListener("click",()=>{cancelHold();$("notes").showModal();});
$("closeNotes").addEventListener("click",()=>$("notes").close());

let camDist=20,camYaw=0,viewW=1,viewH=1;
const look=new THREE.Vector3(.25,3.15,0);
function resize(){
 const r=stage.getBoundingClientRect();viewW=Math.max(1,r.width);viewH=Math.max(1,r.height);
 renderer.setSize(viewW,viewH,false);camera.aspect=viewW/viewH;
 const portrait=camera.aspect<.85;
 if(portrait){
   guide.position.set(-2.85,.24,1.85);guide.scale.setScalar(.88);
   overflow.visible=false;conveyor.visible=false;
   gauge.position.x=2.65;
   fitLabel.o.visible=false;bigLabel.o.visible=false;crushLabel.o.visible=false;
   look.set(-.15,3.50,0);
 }else{
   guide.position.set(-3.85,.24,1.05);guide.scale.setScalar(1.08);
   overflow.visible=true;conveyor.visible=true;
   gauge.position.x=2.95;
   fitLabel.o.visible=true;bigLabel.o.visible=true;crushLabel.o.visible=true;
   look.set(.25,3.50,0);
 }
 pedestal.position.set(guide.position.x,.06,guide.position.z);pedestal.scale.copy(guide.scale);
 // Keep the overflow bin useful in portrait by moving it behind the right rail.
 if(portrait){overflow.visible=true;overflow.position.set(2.9,.06,1.8);overflow.scale.setScalar(.8);}
 else{overflow.position.set(4.05,.06,1.65);overflow.scale.setScalar(1);}
 const bw=portrait?7.35:11.5,bh=portrait?8.05:8.25;
 const vfov=THREE.MathUtils.degToRad(camera.fov),hfov=2*Math.atan(Math.tan(vfov/2)*camera.aspect);
 camDist=Math.max((bh/2)/Math.tan(vfov/2),(bw/2)/Math.tan(hfov/2))*1.03+1.0;
 camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(stage);window.addEventListener("resize",resize);

const colorBig=new THREE.Color(0xff966c),colorFit=new THREE.Color(0x8bd957),colorCrush=new THREE.Color(0x796583);
function update(dt){
 elapsed+=dt;
 if(pending&&elapsed>=pending.at){const p=pending;pending=null;p.fn();}
 if(S.phase==="hold"){
   let speed=1;
   const tutorial=S.level===0&&S.found===0;
   if(tutorial&&zoneOf()==="fit")speed=.72;
   S.hold+=dt*SPEED*speed;
   S.size=S.start-(S.start-S.end)*S.hold/S.duration;
   tickClock+=dt;
   if(tickClock>.32){tickClock=0;NLA.play&&NLA.play("tick");}
   const z=zoneOf();
   if(z!==lastZone){
     lastZone=z;
     if(z==="fit")feedback("Green means it fits! Let go now to keep the most detail.","ready");
   }
   if(z==="crush")resolve();
   controls();
 }
 const ambient=reduced?0:1;
 let h=height(),x=0,y=BASE,zpos=0;
 let scaleX=1;
 const age=elapsed-(S.resultAt||0);
 if(S.phase==="result"||S.phase==="won"||S.phase==="lost"){
   if(S.result==="good"){
     const u=clamp(age/.75);
     // Lift slightly, then settle into the graphics card with a small squash.
     y=BASE+Math.sin(u*Math.PI)*.65*ambient;
     scaleX=1+Math.sin(u*Math.PI*2)*.045*ambient;
   }else if(S.result==="big"){
     const u=ease(age/.65);
     x=overflow.position.x*u;y=BASE+(1.0-BASE)*u+Math.sin(u*Math.PI)*1.3;
     zpos=overflow.position.z*u;scaleX=1-.62*u;h*=1-.55*u;
   }else if(S.result==="crush"){
     h=Math.max(.25,h*(1-.6*ease(age/.2)));scaleX=1+.25*ease(age/.2);
   }
   if(S.phase==="result"&&age>1.0){const u=clamp((age-1)/.2);scaleX*=Math.max(.02,1-u);}
 }else{
   const enter=CAPTURE&&elapsed<.15?1:back((elapsed-roundBorn)/.4);
   scaleX=Math.max(.05,enter);
 }
 model.position.set(x,y,zpos);
 if(S.phase==="hold"&&!reduced)model.position.x+=Math.sin(elapsed*65)*.018;
 modelShape.scale.set(Math.max(.01,scaleX),Math.max(.01,h),1);
 const z=zoneOf();
 const c=z==="big"?colorBig:z==="fit"?colorFit:colorCrush;
 modelMat.color.copy(c);gpuGlow.color.copy(c);gpuGlow.emissive.copy(c);
 gpuGlow.emissiveIntensity=S.result==="good"?.9:.25;
 modelLabel.o.position.set(x,y+Math.max(.25,h*.25),zpos+.96);
 face.position.set(x,y+Math.max(.45,h*.64),zpos+.88);
 face.visible=!(S.phase==="result"&&age>1);
 smile.rotation.z=z==="crush"?0:Math.PI;
 face.scale.setScalar(Math.max(.45,Math.min(1,scaleX))*Math.min(1,.55+h/3));
 modelLabel.set(["AI · "+Math.round(S.size)+" GB"],z==="fit"?"#d7f8a2":z==="crush"?"#eee0ed":"#fff9e9");
 modelLabel.o.visible=!(S.phase==="result"&&age>1);

 let py=BASE+height()+.03;
 if(S.phase==="result"||S.phase==="won"||S.phase==="lost"){
   py=THREE.MathUtils.lerp(py,BASE+MAXH+.30,ease(age/.45));
 }
 press.position.y=py;
 const top=TOP-.35,bottom=py+.27;
 piston.position.y=(top+bottom)/2;piston.scale.y=Math.max(.05,top-bottom);
 marker.position.set(gauge.position.x-.48,BASE+height(),gauge.position.z+.15);

 mascot.pose(elapsed,acts);
 guide.rotation.y=.28+Math.sin(elapsed*.9)*.06*ambient;
 const fanSpeed=S.result==="good"?16:S.phase==="hold"?9:3;
 fans.forEach(f=>f.rotor.rotation.z-=dt*fanSpeed*ambient);
 clouds.forEach((c,i)=>{c.position.x+=dt*.16*ambient;if(c.position.x>15)c.position.x=-15;});
 waiting.forEach((w,i)=>{w.rotation.y=elapsed*.6*ambient+i;w.position.y=.72+Math.sin(elapsed*2+i)*.06*ambient;});
 upper.visible=lower.visible=true;

 for(let i=effects.length-1;i>=0;i--){
   const e=effects[i];e.life+=dt;
   if(e.life>=e.max){scene.remove(e.o);e.o.material.dispose();if(e.ring)e.o.geometry.dispose();effects.splice(i,1);continue;}
   e.o.material.opacity=1-e.life/e.max;
   if(e.ring)e.o.scale.setScalar(1+ease(e.life/e.max)*2.4);
   else{e.v.y-=7*dt;e.o.position.addScaledVector(e.v,dt);e.o.rotation.x+=dt*4;e.o.rotation.y+=dt*3;}
 }
 const push=(S.phase==="result"&&S.result==="good"&&!reduced)?Math.sin(clamp(age/1.2)*Math.PI):0;
 let targetYaw=.035*Math.sin(elapsed*.3)*ambient;
 if(CAPTURE&&!reduced){
   const baseYaw=[0,-.15,.15][S.level];
   targetYaw=baseYaw+Math.sin(elapsed*.45)*.055;
 }
 camYaw+=(targetYaw-camYaw)*(1-Math.exp(-dt*3));
 const dist=camDist*(1-push*.045);
 const target=new THREE.Vector3(look.x+Math.sin(camYaw)*dist,look.y+dist*.20-push*.25,Math.cos(camYaw)*dist);
 if(!camera.userData.ready){camera.position.copy(target);camera.userData.ready=true;}
 else camera.position.lerp(target,1-Math.exp(-dt*5));
 camera.lookAt(look);
}
let last=performance.now(),raf=0,manual=false,frameSamples=0,frameTime=0,fps=60;
function loop(now){
 raf=0;if(document.hidden)return;
 const raw=Math.max(0,(now-last)/1000);last=now;
 // Substeps keep a slow frame from changing the order of game events.
 if(!manual){
   let remain=Math.min(raw,.25);
   do{const dt=Math.min(remain,1/60);update(dt);remain-=dt;}while(remain>1e-6);
   renderer.render(scene,camera);
 }
 if(raw>0&&raw<1){
   frameSamples++;frameTime+=raw;
   if(frameSamples>=90){
     fps=frameSamples/frameTime;frameSamples=0;frameTime=0;
     if(fps<32&&!low){low=true;renderer.setPixelRatio(1);sun.shadow.mapSize.set(512,512);if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null;}resize();}
   }
 }
 raf=requestAnimationFrame(loop);
}
document.addEventListener("visibilitychange",()=>{
 if(document.hidden){cancelHold();if(raf)cancelAnimationFrame(raf);raf=0;}
 else{last=performance.now();if(!raf)raf=requestAnimationFrame(loop);}
});
resize();startLevel(0);act("wave",1.8);
window.__lf={
 state:()=>({...S,zone:zoneOf(),elapsed,fps:Math.round(fps),low,firstResult}),
 startLevel:(i,keep=false)=>startLevel(i,keep),
 begin,release,
 caption:t=>{$("goal").textContent=t;},
 end:()=>{closeDialogs();pending=null;S.phase="won";$("captureEnd").classList.add("show");document.body.classList.add("ending");act("hop",1.3);controls();},
 mascot:()=>({screen:guide.position.clone().add(new THREE.Vector3(0,1.5,0)).project(camera).toArray()}),
 step:dt=>{manual=true;update(dt);renderer.render(scene,camera);},
 advance:dt=>{manual=true;let n=Math.ceil(dt/(1/60));for(let i=0;i<n;i++)update(dt/n);},
 render:()=>renderer.render(scene,camera)
};
raf=requestAnimationFrame(loop);
