import * as THREE from "three";
import { makeAgentFigure } from "./kit/mascot/agent.js";

const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
const CAPTURE = params.get("capture") === "1";
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
let low = params.get("q") === "low";
const speed = Math.max(.1, Math.min(4, Number(params.get("speed")) || 1));
if (CAPTURE) document.body.classList.add("capture");
let seed = params.has("seed") ? (Number(params.get("seed")) >>> 0) : (Date.now() >>> 0);
function rnd(){seed=(seed+0x6D2B79F5)>>>0;let t=seed;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;}
function shuffle(a){for(let i=a.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const ease=x=>{x=clamp(x);return 1-Math.pow(1-x,3);};
const back=x=>{x=clamp(x);const c=1.7;return 1+(c+1)*Math.pow(x-1,3)+c*Math.pow(x-1,2);};

const A=window.NLAudio;
if(A){A.init({pack:"retro",button:false,autoUI:false});}
function sound(ok){if(A&&!CAPTURE)A.feedback(ok?"good":"bad");}
function sfx(n){if(A&&!CAPTURE)A.play(n);}
function syncSound(){
 const m=!!(A&&A.state().muted);
 $("soundBtn").innerHTML=(m?"🔇 ":"🔊 ")+'<span class="soundword">'+(m?"Muted":"Sound")+"</span>";
 $("soundBtn").setAttribute("aria-pressed",String(m));
 $("soundBtn").setAttribute("aria-label",m?"Unmute sound":"Mute sound");
}
syncSound();

const icons={
 parcel:'<path d="M12 3 21 7.5v9L12 21l-9-4.5v-9L12 3Z"/><path d="m3 7.5 9 4.5 9-4.5M12 12v9M7.5 5.3l9 4.5"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 3"/>',
 key:'<circle cx="8" cy="9" r="5"/><path d="m12 12 9 9m-4-4 3-3m-6 0 3-3"/>',
 human:'<circle cx="12" cy="6.5" r="3.5"/><path d="M4 21v-3a8 8 0 0 1 16 0v3H4Z"/>',
 ai:'<rect x="4" y="7" width="16" height="13" rx="3"/><path d="M12 3v4M8 12v1m8-1v1M8 16h8M1 12v4m22-4v4"/>',
 fake:'<path d="M3 5c5-2 13-2 18 0v8c0 5-9 8-9 8s-9-3-9-8V5Z"/><path d="m6 10 4 1m4 0 4-1M8 16q4-3 8 0"/>',
 stuck:'<path d="M5 8c0-7 15-7 14 1 0 5-12 1-13 6-1 6 13 7 14 0"/><path d="m17 13 3 3 3-3"/>'
};
const svg=n=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[n]+'</svg>';

const levels=[
 {time:12,calls:["human","parcel","human","clock"]},
 {time:9,calls:["stuck","key","human","parcel"]},
 {time:7,calls:["stuck","clock","human","key","parcel"]}
];
const isHuman=t=>t==="human"||t==="stuck";
const colors={ai:"#197d76",human:"#c95735",fake:"#80509b"};

const canvas=$("c"),stage=$("stage");
const renderer=new THREE.WebGLRenderer({canvas,antialias:!low,preserveDrawingBuffer:true});
renderer.setPixelRatio(Math.min(devicePixelRatio||1,low?1:2));
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;
const scene=new THREE.Scene();
scene.background=new THREE.Color(0xf3cfaa);
scene.fog=new THREE.Fog(0xf3cfaa,30,65);
const camera=new THREE.PerspectiveCamera(40,1,.1,120);
const hemi=new THREE.HemisphereLight(0xfff5df,0x9b6d75,2.05);scene.add(hemi);
const sun=new THREE.DirectionalLight(0xffefd0,2.8);sun.position.set(-6,13,9);sun.castShadow=true;
sun.shadow.mapSize.set(low?512:2048,low?512:2048);
Object.assign(sun.shadow.camera,{left:-10,right:10,top:10,bottom:-10,near:1,far:40});
sun.shadow.bias=-.0005;sun.shadow.normalBias=.035;scene.add(sun);
const faceLight=new THREE.PointLight(0xfff1db,18,12,1.5);faceLight.position.set(-2,4,5);scene.add(faceLight);
const rim=new THREE.DirectionalLight(0xbce9ef,1.3);rim.position.set(7,7,-7);scene.add(rim);

const mats=new Map();
function mat(c,em=0){
 const k=c+":"+em;
 if(!mats.has(k))mats.set(k,new THREE.MeshStandardMaterial({color:c,roughness:.72,flatShading:true,emissive:em?c:0,emissiveIntensity:em}));
 return mats.get(k);
}
function add(parent,geo,c,x=0,y=0,z=0,em=0){
 const m=new THREE.Mesh(geo,typeof c==="object"?c:mat(c,em));m.position.set(x,y,z);
 m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;
}
const box=(p,w,h,d,c,x=0,y=0,z=0,em=0)=>add(p,new THREE.BoxGeometry(w,h,d),c,x,y,z,em);
const cyl=(p,rt,rb,h,c,x=0,y=0,z=0,n=12)=>add(p,new THREE.CylinderGeometry(rt,rb,h,n),c,x,y,z);
const ball=(p,r,c,x=0,y=0,z=0)=>add(p,new THREE.SphereGeometry(r,12,8),c,x,y,z);
const torus=(p,r,t,c,x=0,y=0,z=0)=>{const o=add(p,new THREE.TorusGeometry(r,t,8,32),c,x,y,z);return o;};

// A giant rotary telephone forms the floating town.
const ground=new THREE.Group();scene.add(ground);
cyl(ground,5.8,5.2,.55,0xa94d43,0,-.42,0,32).scale.z=.79;
cyl(ground,5.95,5.8,.25,0xffedca,0,-.06,0,32).scale.z=.79;
cyl(ground,5.65,5.65,.08,0x9fc4a0,0,.10,0,32).scale.z=.78;
const outer=cyl(ground,6.5,6.5,.12,0xe8b991,0,-.88,0,48);outer.scale.z=.8;outer.receiveShadow=true;
for(let i=0;i<10;i++){
 const a=Math.PI*.08+i*Math.PI*.84/9;
 const x=Math.cos(a)*5.05,z=Math.sin(a)*3.85;
 const h=cyl(ground,.25,.25,.07,0xfff2d6,x,.17,z,16);
 cyl(ground,.12,.12,.08,0x9e5147,x,.19,z,12);
}
// Winding paths
const plaza=cyl(ground,2.1,2.1,.06,0xf7e3b7,.8,.16,1.6,32);plaza.scale.z=.65;
for(let i=0;i<3;i++){
 const end=new THREE.Vector3((i-1)*3.45,.17,-2.25);
 const curve=new THREE.CatmullRomCurve3([new THREE.Vector3(1,.16,1.5),new THREE.Vector3((end.x+1)/2,.17,.3),end]);
 for(let j=0;j<7;j++){
  const p=curve.getPoint(j/6);const tile=cyl(ground,.34,.36,.05,0xf5dfb5,p.x,.16,p.z,6);tile.scale.z=.75;
 }
}

function tree(x,z,s=1){
 const g=new THREE.Group();g.position.set(x,0,z);g.scale.setScalar(s);scene.add(g);
 cyl(g,.13,.2,1,0x966344,0,.6,0,6);
 const f=add(g,new THREE.IcosahedronGeometry(.72,0),0x5f9677,0,1.55,0);f.scale.y=1.2;
 add(g,new THREE.IcosahedronGeometry(.48,0),0x79aa7c,.25,2.05,.05);return g;
}
tree(-5.05,1.05,.85);tree(5.1,1.0,.95);tree(-4.8,-1.5,.7);tree(4.9,-1.6,.75);
for(let i=0;i<24;i++){
 const a=rnd()*Math.PI*2,r=3.9+rnd()*1.35;
 const x=Math.cos(a)*r,z=Math.sin(a)*r*.75;
 if(z< -1.5)continue;
 cyl(ground,.025,.025,.18,0x4d8060,x,.23,z,5);
 ball(ground,.09,i%2?0xfff1c9:0xe9806b,x,.34,z);
}

// Decorative giant handset at the back.
const handset=new THREE.Group();handset.position.set(0,4.65,-4.65);scene.add(handset);
const handCurve=new THREE.CatmullRomCurve3([new THREE.Vector3(-3.2,-.25,0),new THREE.Vector3(-2.5,.45,0),new THREE.Vector3(0,.65,0),new THREE.Vector3(2.5,.45,0),new THREE.Vector3(3.2,-.25,0)]);
add(handset,new THREE.TubeGeometry(handCurve,32,.28,8,false),0xc65d4b);
for(const sx of [-1,1]){
 const ear=ball(handset,.65,0xd96c51,sx*3.15,-.3,0);ear.scale.set(.8,1.05,.65);
 cyl(handset,.12,.12,3.8,0xb77d60,sx*2.5,-1.85,-.15,8);
}
const lights=[];
for(let i=0;i<=12;i++){
 const x=-5+i*10/12,y=3.25-.55*(1-Math.pow(x/5,2));
 const b=ball(scene,.10,i%2?0xfff0ab:0xffa77e,x,y,-3.65);lights.push(b);
}
const bunting=new THREE.CatmullRomCurve3(Array.from({length:13},(_,i)=>new THREE.Vector3(-5+i*10/12,3.34-.55*(1-Math.pow((-5+i*10/12)/5,2)),-3.65)));
add(scene,new THREE.TubeGeometry(bunting,40,.025,4,false),0x805848);

function sprite(text,bg,fg="#fff8e8",w=2.4,h=.65){
 const cv=document.createElement("canvas");cv.width=512;cv.height=144;
 const ctx=cv.getContext("2d");
 ctx.fillStyle=bg;ctx.beginPath();ctx.roundRect(4,4,504,136,36);ctx.fill();
 ctx.strokeStyle="#fff5db";ctx.lineWidth=7;ctx.stroke();
 ctx.fillStyle=fg;ctx.font="900 72px Trebuchet MS, Arial";ctx.textAlign="center";ctx.textBaseline="middle";ctx.fillText(text,256,76,470);
 const tx=new THREE.CanvasTexture(cv);tx.colorSpace=THREE.SRGBColorSpace;
 const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:tx,transparent:true,depthTest:false}));
 sp.scale.set(w,h,1);sp.renderOrder=10;return sp;
}
function iconSprite(name,bg){
 const cv=document.createElement("canvas");cv.width=cv.height=256;
 const ctx=cv.getContext("2d");
 ctx.fillStyle=bg;ctx.beginPath();ctx.arc(128,116,103,0,Math.PI*2);ctx.fill();
 ctx.beginPath();ctx.moveTo(100,202);ctx.lineTo(128,248);ctx.lineTo(151,202);ctx.fill();
 ctx.strokeStyle="#fff8e8";ctx.lineWidth=10;ctx.beginPath();ctx.arc(128,116,99,0,Math.PI*2);ctx.stroke();
 ctx.save();ctx.translate(56,43);ctx.scale(6,6);ctx.strokeStyle="#fff8e8";ctx.lineWidth=1.9;ctx.lineCap="round";ctx.lineJoin="round";
 const re=/<path d="([^"]+)"|<circle cx="([^"]+)" cy="([^"]+)" r="([^"]+)"|<rect[^>]+>/g;
 let m;while((m=re.exec(icons[name]))){
  if(m[1])ctx.stroke(new Path2D(m[1]));
  else if(m[2]){ctx.beginPath();ctx.arc(+m[2],+m[3],+m[4],0,Math.PI*2);ctx.stroke();}
 }
 ctx.restore();
 const tx=new THREE.CanvasTexture(cv);tx.colorSpace=THREE.SRGBColorSpace;
 const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:tx,transparent:true,depthTest:false}));
 sp.scale.set(1.45,1.45,1);sp.renderOrder=12;return sp;
}

function person(color,skin=0xe9b58e,robot=false){
 const g=new THREE.Group();
 cyl(g,.30,.43,.85,color,0,.72,0,8);
 for(const s of [-1,1])box(g,.23,.38,.3,0x514652,s*.18,.23,0);
 const head=new THREE.Group();head.position.y=1.48;g.add(head);
 if(robot)box(head,.86,.68,.64,0xe6f1df);else ball(head,.36,skin);
 const arms=[];
 for(const s of [-1,1]){
  const a=new THREE.Group();a.position.set(s*.4,1.06,0);g.add(a);
  const limb=cyl(a,.11,.12,.58,color,0,-.25,0,8);
  ball(a,.13,robot?0xe6f1df:skin,0,-.56,0);arms.push(a);
 }
 if(robot){
  box(head,.66,.34,.05,0x263e43,0,.02,.34,0);
  for(const s of [-1,1])ball(head,.065,new THREE.MeshBasicMaterial({color:0x8ff5df}),s*.16,.04,.38);
  cyl(head,.035,.035,.3,0x455c58,0,.48,0,6);ball(head,.1,0xf3bb55,0,.67,0);
 }else{
  const hair=add(head,new THREE.SphereGeometry(.37,10,6,0,Math.PI*2,0,Math.PI/2),0x594038,0,.06,-.02);
  for(const s of [-1,1])ball(head,.043,0x392d30,s*.13,.02,.335);
 }
 g.userData={arms,head};return g;
}

const stations={};
function station(type){
 const g=new THREE.Group();scene.add(g);
 const base=type==="ai"?0x197d76:type==="human"?0xc95735:0x80509b;
 const light=type==="ai"?0x8ed0bb:type==="human"?0xffc17b:0xc5a1d4;
 cyl(g,1.45,1.55,.3,0xffedca,0,.28,0,8);
 cyl(g,1.32,1.4,.12,base,0,.49,0,8);
 box(g,2.35,2.65,.22,light,0,1.8,-.85);
 for(const s of [-1,1]){
  cyl(g,.12,.14,2.9,base,s*1.15,1.85,-.62,8);
  cyl(g,.1,.12,2.65,0xfff0d0,s*1.15,1.72,.65,8);
 }
 box(g,2.25,.85,.65,base,0,.88,.65);
 box(g,2.45,.13,.85,0xfff0d0,0,1.35,.65);
 const roof=add(g,new THREE.ConeGeometry(1.95,1.05,4),base,0,3.55,-.05);roof.rotation.y=Math.PI/4;roof.scale.z=.72;
 box(g,2.75,.18,1.95,0xffedca,0,3.05,-.03);
 for(let i=0;i<6;i++){
  box(g,.43,.32,.12,i%2?0xfff0d0:base,-1.08+i*.43,2.87,.94);
 }
 const helper=person(base,type==="human"?0xb97e5d:0xe9b58e,type!=="human");
 helper.position.set(0,.53,-.05);helper.scale.setScalar(1.12);g.add(helper);
 if(type==="human"){
  // Headset identifies the human support worker.
  const hs=add(helper,new THREE.TorusGeometry(.40,.045,6,20,Math.PI),0x453840,0,1.52,0);
  for(const s of [-1,1])box(helper,.12,.25,.2,0x453840,s*.39,1.48,0);
 }else if(type==="ai"){
  box(g,.55,.36,.08,0x294b4c,-.55,1.57,.65);
  for(let j=0;j<3;j++)ball(g,.07,j===0?0xffe09a:0xc9f3dc,.35+j*.23,1.46,.7);
 }else{
  // A robot holding a face mask, with unmistakable antenna and square head.
  const mask=ball(g,.34,0xffe4c4,.05,1.92,.48);mask.scale.set(1,.9,.25);
  for(const s of [-1,1])box(g,.13,.07,.05,0x53375f,.05+s*.13,1.96,.57);
 }
 const label=sprite(type==="ai"?"AI":type==="human"?"HUMAN":"FAKE",colors[type],"#fff8e8",2.05,.57);
 label.position.set(0,4.35,.05);g.add(label);
 const ring=torus(g,1.52,.07,base,0,.18,0);ring.rotation.x=-Math.PI/2;
 const arrow=add(g,new THREE.ConeGeometry(.27,.5,4),0xffb52e,1.35,4.35,.5,.5);arrow.rotation.z=Math.PI/2;
 g.traverse(o=>o.userData.station=type);
 stations[type]={g,helper,label,arrow,ring,target:new THREE.Vector3()};
 return g;
}
station("ai");station("human");station("fake");

const mascotAnchor=new THREE.Group();mascotAnchor.position.set(-3.05,.18,1.85);mascotAnchor.rotation.y=.22;scene.add(mascotAnchor);
cyl(scene,1.02,1.12,.22,0xffedca,-3.05,.16,1.85,20);
const mascot=makeAgentFigure();mascotAnchor.add(mascot.root);
let mb=new THREE.Box3().setFromObject(mascot.root);
mascot.root.scale.setScalar(3.0/Math.max(.01,mb.max.y-mb.min.y));
mb=new THREE.Box3().setFromObject(mascot.root);mascot.root.position.y-=mb.min.y;
const mascotBaseY=mascot.root.position.y;

const callerHome=new THREE.Vector3(.85,.2,1.85);
const callerPad=cyl(scene,1.02,1.12,.16,0xffedca,.85,.15,1.85,24);
const callerRing=torus(scene,1.04,.055,0xc95735,.85,.25,1.85);callerRing.rotation.x=-Math.PI/2;
let caller=null,bubble=null;

// Ambient balloons and birds.
const balloons=[];
for(let i=0;i<4;i++){
 const g=new THREE.Group();
 const b=add(g,new THREE.SphereGeometry(.55,10,8),i%2?0xd97b63:0x6caaa0);b.scale.y=1.15;
 for(const s of [-1,1])cyl(g,.015,.015,.65,0x846353,s*.22,-.85,0,4);
 box(g,.4,.28,.35,0x9b6c4c,0,-1.2,0);
 g.position.set(i%2?7:-7,2.5+(i*.65),-4-i*.5);scene.add(g);balloons.push(g);
}
const birds=[];
for(let i=0;i<3;i++){
 const g=new THREE.Group();
 for(const s of [-1,1]){const w=box(g,.4,.045,.15,0x80616a,s*.19,0,0);w.rotation.z=s*.25;}
 scene.add(g);birds.push(g);
}

// A string of glowing beads carries the call from the mascot to the caller.
const beads=[];
for(let i=0;i<30;i++){
 const b=add(scene,new THREE.SphereGeometry(.055,6,4),new THREE.MeshBasicMaterial({color:0xfff8d9}));
 b.castShadow=false;b.receiveShadow=false;beads.push(b);
}
const particles=[];
for(let i=0;i<70;i++){
 const m=box(scene,.12,.12,.12,0xffffff);m.visible=false;m.castShadow=false;
 particles.push({m,life:0,v:new THREE.Vector3()});
}
let particleIndex=0;
function burst(pos,ok){
 for(let i=0;i<(low?12:28);i++){
  const p=particles[particleIndex++%particles.length];
  p.m.position.copy(pos);p.m.visible=true;p.life=.7+rnd()*.5;
  p.m.material=mat(ok?[0xffd45c,0x54b79b,0xfff4d5,0xf58b66][i%4]:[0xd94d50,0x8e405b,0xf09a78][i%3],.25);
  p.v.set((rnd()-.5)*4,2+rnd()*3,(rnd()-.5)*4);
 }
}

let level=0,index=0,score=0,lives=3,streak=0,correct=0,total=0;
let phase="ready",timer=0,callTime=0,resolveTime=0,elapsed=0;
let queue=[],order=[],choice=null,lastOK=false,history=[],started=false,mood=0,moodStart=0;
let transitions=0,firstResult=null,cameraCut=0,drag=null;
let currentType="human";

function buildQueues(){return levels.map((l,i)=>i===0?l.calls.slice():shuffle(l.calls.slice()));}
function feedback(text,kind=""){
 $("feedback").textContent=text;$("feedback").className=kind;
 $("capFeedback").textContent=text;
 $("capFeedback").style.color=kind==="bad"?"#a12632":kind==="good"?"#12664e":"#432b38";
}
function hud(){
 $("level").textContent="Level "+(level+1)+"/3";
 $("score").textContent=score;
 $("hearts").textContent=Array.from({length:3},(_,i)=>i<lives?"♥":"♡").join(" ");
 $("hearts").setAttribute("aria-label",lives+" lives");
}
function removeCaller(){
 if(caller)scene.remove(caller);
 if(bubble){scene.remove(bubble);bubble.material.map.dispose();bubble.material.dispose();}
 caller=null;bubble=null;
}
function setPositions(){
 const types=level===2?["ai","human","fake"]:["ai","human"];
 if(level===0&&index===0)order=["ai","human"];
 else if(level===0&&index===1)order=["human","ai"];
 else{
   // Rotate through arrangements while varying the exact layout.
   const want=isHuman(currentType)?"human":"ai";
   const wrong=types.filter(t=>t!==want);
   const n=types.length;
   let candidates=[];
   for(let k=0;k<n;k++){
     const arr=new Array(n);arr[k]=want;
     const rest=shuffle(wrong.slice());
     let j=0;for(let p=0;p<n;p++)if(p!==k)arr[p]=rest[j++];
     candidates.push(arr);
   }
   // Favor a position different from the previous correct position.
   const prev=order.findIndex(t=>t===previousWant);
   const different=candidates.filter((_,k)=>k!==prev);
   order=different[Math.floor(rnd()*different.length)];
 }
 previousWant=isHuman(currentType)?"human":"ai";
 for(const t of Object.keys(stations)){
   const s=stations[t],p=order.indexOf(t);
   s.g.visible=p>=0;
   if(p>=0){
     const wide=viewW/viewH>1.45&&!CAPTURE;
     const x=order.length===2?(p===0?-1:1)*(wide?3.15:2.65):(p-1)*3.45;
     s.target.set(x,.05,order.length===3&&p===1?-3.0:-2.35);
     if(!s.initialized){s.g.position.copy(s.target);s.initialized=true;}
   }
 }
 renderControls();
}
let previousWant="human";
function renderControls(){
 const c=$("controls");c.innerHTML="";c.className=order.length===3?"three":"";
 // Keep the end panel usable by replacing buttons only during play.
 order.forEach((t,i)=>{
   const b=document.createElement("button");b.type="button";b.className="send "+t;b.dataset.station=t;
   const hint=started===false||(level===0&&index===0);
   if(hint&&t===(isHuman(currentType)?"human":"ai"))b.classList.add("hint");
   b.innerHTML=svg(t)+"<span>"+(t==="ai"?"AI helper":t==="human"?"Human":"Fake person")+"</span>";
   b.setAttribute("aria-label",t==="ai"?"Send to AI helper":t==="human"?"Send to human":"Send to fake person");
   b.title="Key "+(i+1);
   b.addEventListener("click",()=>decide(t));
   c.appendChild(b);
 });
}
function loadCall(){
 dragStart=null;
 removeCaller();drag=null;
 currentType=queue[level][index];
 phase="ready";callTime=0;timer=levels[level].time;choice=null;
 const skin=[0xe9b58e,0xb97e5d,0x8c5c46,0xf0c9a6][Math.floor(rnd()*4)];
 caller=person(currentType==="human"?0xd77b45:currentType==="stuck"?0xb95670:0x378e88,skin);
 caller.position.copy(callerHome);caller.scale.setScalar(1.13);scene.add(caller);
 caller.traverse(o=>o.userData.caller=true);
 bubble=iconSprite(currentType,currentType==="human"?colors.human:currentType==="stuck"?"#a94765":colors.ai);
 scene.add(bubble);
 const title=currentType==="human"?"This caller wants a person":currentType==="stuck"?"The AI is stuck in a loop":currentType==="parcel"?"Where is this caller's box?":currentType==="clock"?"What time does the shop open?":"How do I reset a password?";
 const sub=currentType==="human"?"They raised a hand to ask for a human":currentType==="stuck"?"The AI keeps repeating itself. Needs a human":"An easy job for the AI helper";
 $("callerTitle").textContent=title;$("callerSub").textContent=sub;
 $("callerIcon").style.background=currentType==="human"?colors.human:currentType==="stuck"?"#a94765":colors.ai;
 $("callerIcon").innerHTML=svg(currentType);
 $("capIcon").innerHTML=svg(currentType);
 $("capCall").textContent=title;
 if(total===0)feedback("Tap the helper who can help, or drag the caller there.");
 setPositions();hud();updateTimer();
}
function restart(){
 level=0;index=0;score=0;lives=3;streak=0;correct=0;total=0;history=[];
 started=false;firstResult=null;mood=0;transitions=0;cameraCut=0;
 queue=buildQueues();$("gameEnd").hidden=true;$("controls").hidden=false;
 previousWant="human";loadCall();
 for(const s of Object.values(stations))s.g.position.copy(s.target);
}
function updateTimer(){
 const f=clamp(timer/levels[level].time);
 $("timeFill").style.transform="scaleX("+f+")";
 $("timeFill").style.background=f<.3?"#c64c45":"#318d7b";
 $("timeText").textContent=!started?"Ready":Math.ceil(Math.max(0,timer))+"s left";
}
function decide(t){
 if(phase!=="ready"|| (t!==null&&!order.includes(t)))return false;
 started=true;choice=t;
 const want=isHuman(currentType)?"human":"ai";
 const ok=t===want;
 lastOK=ok;total++;
 let msg;
 if(ok){
   streak++;correct++;const pts=100+Math.min(streak-1,5)*20+Math.ceil(clamp(timer/levels[level].time)*30);
   score+=pts;
   msg=currentType==="human"?"Connected to a real person!":currentType==="stuck"?"A real person fixed the stuck call!":"The AI solved this easy job!";
   msg+=" +"+pts;
 }else{
   lives--;streak=0;
   msg=t===null?"Too late! The caller got stuck waiting.":t==="fake"?"That robot only pretends to be a person!":want==="human"?(currentType==="human"?"They asked for a person. Send them to a human!":"The AI was stuck. This caller needed a human!"):"The AI could do that. Keep humans free for hard calls!";
 }
 history.push(ok?"🟩":"🟥");
 if(firstResult===null)firstResult=elapsed;
 feedback(msg,ok?"good":"bad");sound(ok);
 phase="resolve";resolveTime=0;mood=ok?1:-1;moodStart=elapsed;
 drag=null;
 if(t!==null)sfx("whoosh");
 hud();return ok;
}
function finish(won){
 phase="ended";
 if(A&&!CAPTURE)A.outcome(won?"win":"lose");
 $("endTitle").textContent=won?"You did it! Every caller got help.":"Oh no! Too many callers got lost.";
 $("endDesc").textContent="You helped "+correct+" of 13 callers. Score: "+score+".";
 $("share").textContent=history.join("");
 $("endTie").textContent=correct+" callers reached the right helper.";
 if(!CAPTURE)$("gameEnd").hidden=false;
 if(won){mood=1;moodStart=elapsed;}
}
function next(){
 if(lives<=0){finish(false);return;}
 if(index+1>=queue[level].length){
   if(level===2){finish(true);return;}
   level++;index=0;transitions++;
   if(A&&!CAPTURE)A.outcome("win");
   feedback(level===1?"Level 2: save callers the AI cannot help!":"Level 3: skip the robot pretending to be a person!");
   cameraCut=1;
 }else index++;
 loadCall();
}

// Fit the entire play area to both portrait and landscape screens.
let viewW=1,viewH=1;
function resize(){
 viewW=Math.max(1,stage.clientWidth);viewH=Math.max(1,stage.clientHeight);
 renderer.setSize(viewW,viewH,false);
 camera.aspect=viewW/viewH;
 camera.fov=40;camera.updateProjectionMatrix();
 updateCamera(0,true);
}
const target=new THREE.Vector3(0,1.65,-.25);
const corners=[
 new THREE.Vector3(-5.15,1.0,0),new THREE.Vector3(5.15,1.0,0),
 new THREE.Vector3(-4.8,2.5,-2.35),new THREE.Vector3(4.8,2.5,-2.35),
 new THREE.Vector3(-3.5,4.65,-2.35),new THREE.Vector3(3.5,4.65,-2.35),
 new THREE.Vector3(0,4.8,-3),new THREE.Vector3(0,-.25,3.95),
 new THREE.Vector3(-3.8,0,3.2),new THREE.Vector3(3.8,0,3.2)
];
let camDist=20;
function placeCamera(d,orbit=0,elev=0){
 const dir=new THREE.Vector3(Math.sin(orbit),(camera.aspect>1.35?.58:.65)+elev,Math.cos(orbit)).normalize();
 camera.position.copy(target).addScaledVector(dir,d);camera.lookAt(target);camera.updateMatrixWorld(true);
}
function fit(orbit=0,elev=0){
 let lo=4,hi=100;
 for(let i=0;i<18;i++){
   const d=(lo+hi)/2;placeCamera(d,orbit,elev);
   const fits=corners.every(p=>{const v=p.clone().project(camera);return Math.abs(v.x)<.97&&Math.abs(v.y)<.96&&v.z<1;});
   if(fits)hi=d;else lo=d;
 }
 return hi;
}
function updateCamera(dt,force=false){
 let orbit=0,elev=0;
 if(CAPTURE){
   const shot=Math.floor(elapsed/5);
   const angles=[-.10,.08,-.04,.12,-.08,.03,.0];
   orbit=angles[shot%angles.length]+Math.sin(elapsed*.5)*.025;
   elev=shot%3===1?-.10:shot%3===2?.10:0;
 }else if(!reduced){
   orbit=Math.sin(elapsed*.22)*.035;
 }
 if(force||Math.floor(elapsed*2)!==Math.floor((elapsed-dt)*2))camDist=fit(orbit,elev);
 const punch=CAPTURE&&phase==="resolve"&&!reduced?Math.sin(clamp(resolveTime/1.3)*Math.PI)*.035:0;
 placeCamera(camDist*(1-punch),orbit,elev);
}
new ResizeObserver(resize).observe(stage);

function step(dt){
 elapsed+=dt;
 if(phase==="ready"){
   callTime+=dt;
   if(!CAPTURE&&started&&params.get("autoplay")!=="0"){
     timer-=dt;
     if(timer<=0){timer=0;decide(null);}
   }
   updateTimer();
 }else if(phase==="resolve"){
   const before=resolveTime;resolveTime+=dt;
   const u=clamp(resolveTime/.85);
   const dest=choice?stations[choice].g.position.clone().add(new THREE.Vector3(0,.55,1.25)):callerHome.clone();
   const start=dragStart || callerHome;
   caller.position.lerpVectors(start,dest,ease(u));
   caller.position.y+=Math.sin(u*Math.PI)*2.0;
   if(!lastOK&&u>.55)caller.position.x+=Math.sin(resolveTime*25)*.15;
   if(before<.85&&resolveTime>=.85){
     burst(dest.clone().add(new THREE.Vector3(0,1.2,0)),lastOK);
   }
   if(resolveTime>.85){
     const q=clamp((resolveTime-.85)/.4);
     caller.scale.setScalar(1.13*Math.max(.001,1-q));
   }
   if(resolveTime>=(CAPTURE?1.35:1.15))next();
 }
 for(const s of Object.values(stations)){
   if(!s.g.visible)continue;
   s.g.position.lerp(s.target,1-Math.exp(-dt*12));
   const h=s.helper.userData;
   if(!reduced){
     h.arms[1].rotation.z=2.3+Math.sin(elapsed*3)*.25;
     h.arms[0].rotation.z=-.15;
     s.helper.position.y=.53+Math.abs(Math.sin(elapsed*2))*.035;
   }
   const hint=phase==="ready"&&level===0&&index===0;
   const wants=isHuman(currentType)?"human":"ai";
   s.arrow.visible=hint&&s===stations[wants];
   s.arrow.position.y=4.35+(reduced?0:Math.sin(elapsed*5)*.12);
 }
 if(caller){
   const a=caller.userData.arms;
   if(phase==="ready"){
     if(!drag){
       caller.position.copy(callerHome);
       caller.position.y+=reduced?0:Math.abs(Math.sin(elapsed*3))*.08;
     }
     const pop=total===0?1:back(callTime/.3);
     caller.scale.setScalar(1.13*Math.max(.05,pop));
   }
   if(isHuman(currentType)){
     a[0].rotation.z=-2.55+Math.sin(elapsed*6)*.2;
     a[1].rotation.z=2.55-Math.sin(elapsed*6)*.2;
   }else{
     a[0].rotation.z=-.25;a[1].rotation.z=.4+Math.sin(elapsed*3)*.2;
   }
   if(currentType==="stuck"&&phase==="ready"&&!reduced)caller.rotation.y=Math.sin(elapsed*4)*.35;
   bubble.position.copy(caller.position).add(new THREE.Vector3(0,2.85,0));
   bubble.visible=!(phase==="resolve"&&resolveTime>.85);
   const p0=mascotAnchor.position.clone().add(new THREE.Vector3(.5,1.5,.2));
   const p1=caller.position.clone().add(new THREE.Vector3(0,1,0));
   beads.forEach((b,i)=>{
     const u=i/(beads.length-1);
     b.position.lerpVectors(p0,p1,u);b.position.y+=Math.sin(u*Math.PI)*.65-.2;
     b.visible=phase!=="ended"&&!(phase==="resolve"&&resolveTime>.85);
     b.scale.setScalar(.65+.55*Math.pow(Math.sin((u*3-elapsed*1.5)*Math.PI),2));
   });
 }
 for(const p of particles){
   if(p.life<=0)continue;
   p.life-=dt;p.v.y-=8*dt;p.m.position.addScaledVector(p.v,dt);
   p.m.rotation.x+=dt*6;p.m.rotation.y+=dt*4;
   p.m.scale.setScalar(Math.max(.01,clamp(p.life*2)));
   if(p.life<=0)p.m.visible=false;
 }
 const mt=reduced&&!CAPTURE?0:elapsed;
 const acts=[];
 if(mood&&elapsed-moodStart<1.2){
   acts.push({name:mood>0?"hop":"point",t0:moodStart,dur:1.0,h:.65});
 }else if(CAPTURE||(!started&&!reduced)){
   const cycle=Math.floor(elapsed/3)*3;
   acts.push({name:CAPTURE&&elapsed<1.5?"carry":"wave",t0:cycle,dur:1.5});
 }
 mascot.pose(mt,reduced&&!CAPTURE?[]:acts);
 mascot.root.position.y+=mascotBaseY;
 if(!reduced||CAPTURE){
   balloons.forEach((b,i)=>{b.position.y=2.5+i*.65+Math.sin(elapsed*.7+i)*.35;b.position.x=(i%2?1:-1)*(6.7+Math.sin(elapsed*.3+i)*.4);});
   birds.forEach((b,i)=>{const a=elapsed*.25+i*2.1;b.position.set(Math.cos(a)*6.4,4.3+i*.25,Math.sin(a)*3.8-1);b.rotation.y=-a;});
 }
 updateCamera(dt);
}
let dragStart=null;

const ray=new THREE.Raycaster(),ndc=new THREE.Vector2();
function pick(e){
 const r=canvas.getBoundingClientRect();
 ndc.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);
 ray.setFromCamera(ndc,camera);
 camera.updateMatrixWorld(true);
 scene.updateMatrixWorld(true);

 // The caller's body starts a drag. Helpers use generous screen-space areas
 // matching their visible booths and labels.
 if(caller){
   const hits=ray.intersectObject(caller,true);
   if(hits.length)return {caller:true};
 }
 let best=null,bestScore=Infinity;
 for(const t of order){
   const s=stations[t];
   const top=project(s.g.position.clone().add(new THREE.Vector3(0,4.65,0)));
   const bottom=project(s.g.position.clone().add(new THREE.Vector3(0,0,1.0)));
   const left=project(s.g.position.clone().add(new THREE.Vector3(-1.5,1.5,.5)));
   const right=project(s.g.position.clone().add(new THREE.Vector3(1.5,1.5,.5)));
   const center=project(s.g.position.clone().add(new THREE.Vector3(0,1.8,.3)));
   const x0=Math.min(left.x,right.x),x1=Math.max(left.x,right.x);
   const y0=Math.min(top.y,bottom.y),y1=Math.max(top.y,bottom.y);
   if(e.clientX>=x0&&e.clientX<=x1&&e.clientY>=y0&&e.clientY<=y1){
     const dx=(e.clientX-center.x)/Math.max(1,(x1-x0)/2);
     const dy=(e.clientY-center.y)/Math.max(1,(y1-y0)/2);
     const score=dx*dx+dy*dy;
     if(score<bestScore){best=t;bestScore=score;}
   }
 }
 if(best)return {station:best};
 if(bubble){
   const hits=ray.intersectObject(bubble,true);
   if(hits.length)return {caller:true};
 }
 return {};
}
canvas.addEventListener("pointerdown",e=>{
 if(phase!=="ready")return;
 started=true;
 const p=pick(e);
 drag={...p,x:e.clientX,y:e.clientY,moved:false};
 try{canvas.setPointerCapture(e.pointerId);}catch(_){}
 if(p.caller)sfx("tick");
});
canvas.addEventListener("pointermove",e=>{
 if(!drag||phase!=="ready")return;
 if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>8)drag.moved=true;
 if(drag.caller&&drag.moved){
   const r=canvas.getBoundingClientRect();
   ndc.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);
   ray.setFromCamera(ndc,camera);
   const hit=new THREE.Vector3();
   if(ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0,1,0),-1),hit)){
     caller.position.set(clamp(hit.x,-4.5,4.5),.7,clamp(hit.z,-3,3));
   }
 }
});
function endDrag(e,cancel=false){
 if(!drag)return;
 const d=drag;drag=null;
 if(cancel||phase!=="ready"){if(caller&&phase==="ready")caller.position.copy(callerHome);return;}
 const p=pick(e);
 const dest=d.caller?(d.moved?p.station:null):(d.station&&p.station===d.station?d.station:null);
 if(dest){
   dragStart=caller.position.clone();decide(dest);
 }else if(caller)caller.position.copy(callerHome);
}
canvas.addEventListener("pointerup",e=>endDrag(e));
canvas.addEventListener("pointercancel",e=>endDrag(e,true));

// Button and keyboard actions always launch from the caller's current position.
function launch(t){if(phase!=="ready")return false;dragStart=caller.position.clone();return decide(t);}
$("controls").addEventListener("click",e=>{
 // Position is captured before the target button handles the click.
 if(phase==="ready"&&caller)dragStart=caller.position.clone();
},true);
window.addEventListener("pointerdown",e=>{
 if(!CAPTURE&&phase==="ready"&&!e.target.closest("#notesBtn,#notes,dialog"))started=true;
},true);
window.addEventListener("keydown",e=>{
 if($("notes").open)return;
 const n=Number(e.key);
 if(n>=1&&n<=order.length){e.preventDefault();launch(order[n-1]);}
});
$("soundBtn").addEventListener("click",()=>{if(A)A.mute(!A.state().muted);syncSound();});
$("notesBtn").addEventListener("click",()=>$("notes").showModal());
$("closeNotes").addEventListener("click",()=>$("notes").close());
$("replay").addEventListener("click",restart);

// Reset stale drag origin when a fresh call begins.
const originalLoad=loadCall;
let last=performance.now(),raf=0,slowFrames=0,frameCount=0;
function render(){renderer.render(scene,camera);}
function loop(now){
 raf=0;
 if(document.hidden)return;
 const raw=Math.max(0,(now-last)/1000);last=now;
 if(!CAPTURE){
   if(!$("notes").open){
     const totalDt=Math.min(raw,.25)*speed;
     const n=Math.max(1,Math.ceil(totalDt/.05));
     for(let i=0;i<n;i++)step(totalDt/n);
   }
   render();
   if(!low&&raw>0&&raw<1){
     frameCount++;if(raw>1/32)slowFrames++;
     if(frameCount>=90){
       if(slowFrames>65){low=true;renderer.setPixelRatio(1);sun.shadow.mapSize.set(512,512);if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null;}resize();}
       frameCount=0;slowFrames=0;
     }
   }
 } 
 raf=requestAnimationFrame(loop);
}
document.addEventListener("visibilitychange",()=>{
 if(document.hidden){cancelAnimationFrame(raf);raf=0;}
 else if(!raf){last=performance.now();raf=requestAnimationFrame(loop);}
});

function project(v){const p=v.clone().project(camera);const r=canvas.getBoundingClientRect();return {x:r.left+(p.x+1)*r.width/2,y:r.top+(1-p.y)*r.height/2,nx:p.x,ny:p.y,visible:Math.abs(p.x)<1&&Math.abs(p.y)<1&&p.z<1};}
window.__hh={
 state:()=>({phase,level,index,score,lives,correct,total,currentType,order:order.slice(),timer,started,firstResult,elapsed}),
 decide:t=>launch(t),
 advance:dt=>{const n=Math.max(1,Math.ceil(dt/(1/60)));for(let i=0;i<n;i++)step(dt/n);render();},
 restart:()=>{restart();render();},
 jumpLevel:i=>{level=clamp(i,0,2);index=0;started=true;loadCall();for(const s of Object.values(stations))s.g.position.copy(s.target);render();},
 mascotScreen:()=>{const p=project(mascotAnchor.position.clone().add(new THREE.Vector3(0,1.4,0)));return {...p,x:p.nx,y:p.ny};},
 target:t=>project(stations[t].g.position.clone().add(new THREE.Vector3(0,1.1,.8))),
 callerScreen:()=>project(caller.position.clone().add(new THREE.Vector3(0,1,0))),
 setCaption:(a,b="")=>{$("capTitle").textContent=a;$("capSub").textContent=b;}
};
if(params.get("autoplay")==="0"){/* Timer is disabled; the player can still make moves. */}
restart();resize();
if(reduced||params.get("autoplay")==="0")started=false;
step(0);render();
raf=requestAnimationFrame(loop);
