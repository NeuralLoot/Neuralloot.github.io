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
const smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
const back=x=>{x=clamp(x);return 1+2.7*Math.pow(x-1,3)+1.7*Math.pow(x-1,2);};
const V=(x,y,z)=>new THREE.Vector3(x,y,z);

const LEVELS=[
 {name:"Living room",chore:"Laundry",goal:"DROP OFF",wall:0xf2b8a2,wall2:0xe9a48f,floor:0xd9a66f,lives:2,time:10,legs:[2,2,2]},
 {name:"Kitchen",chore:"Dishes",goal:"SINK",wall:0x9fc9b5,wall2:0x8bbba6,floor:0xe8d6b0,lives:2,time:7.5,legs:[2,2,2]},
 {name:"Bedroom",chore:"Toys",goal:"TOY BOX",wall:0x8d83b8,wall2:0x8076ac,floor:0xb98b70,lives:2,time:6.2,legs:[2,2,2]}
];
const LANES=[-2.65,0,2.65],NAMES=["Left","Middle","Right"];
const START=V(0,0,3.35),GOAL=V(0,0,-3.45);

const canvas=$("c"),stage=$("stage");
const renderer=new THREE.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true,powerPreference:"high-performance"});
renderer.setPixelRatio(Math.min(devicePixelRatio||1,low?1:2));
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;
const scene=new THREE.Scene();
scene.background=new THREE.Color(0x3e3154);
scene.fog=new THREE.Fog(0x3e3154,38,80);
const camera=new THREE.PerspectiveCamera(34,1,.1,150);
const hemi=new THREE.HemisphereLight(0xfff4df,0x80658e,2.2);scene.add(hemi);
const sun=new THREE.DirectionalLight(0xffe7bf,3.0);
sun.position.set(-6,14,9);sun.castShadow=true;
sun.shadow.mapSize.set(low?512:2048,low?512:2048);
Object.assign(sun.shadow.camera,{left:-10,right:10,top:10,bottom:-10,near:1,far:45});
sun.shadow.bias=-.0005;sun.shadow.normalBias=.025;scene.add(sun);
const rim=new THREE.DirectionalLight(0xc9c4ff,1.4);rim.position.set(8,7,-7);scene.add(rim);
const lamp=new THREE.PointLight(0xffbf73,10,12,1.5);lamp.position.set(3.8,3,-2);scene.add(lamp);

const mats=new Map(),geos=new Map();
function M(c,extra={}){
 const k=c+JSON.stringify(extra);
 if(!mats.has(k))mats.set(k,new THREE.MeshStandardMaterial({color:c,roughness:.7,...extra}));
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
function cyl(p,rt,rb,h,c,x=0,y=0,z=0,n=24){
 const k="c"+[rt,rb,h,n].join(",");
 if(!geos.has(k))geos.set(k,new THREE.CylinderGeometry(rt,rb,h,n));
 return mesh(geos.get(k),c,p,x,y,z);
}
function ball(p,r,c,x=0,y=0,z=0,sx=1,sy=1,sz=1){
 const k="s"+r;
 if(!geos.has(k))geos.set(k,new THREE.SphereGeometry(r,20,14));
 const o=mesh(geos.get(k),c,p,x,y,z);o.scale.set(sx,sy,sz);return o;
}
function group(p,x=0,y=0,z=0){const g=new THREE.Group();g.position.set(x,y,z);p.add(g);return g;}
function label(p,w,h,x,y,z,lines,bg="#fff4dc",fg="#392749"){
 const c=document.createElement("canvas");c.width=512;c.height=Math.max(64,Math.round(512*h/w));
 const g=c.getContext("2d"),t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;
 const mat=new THREE.MeshBasicMaterial({map:t,transparent:true,side:THREE.DoubleSide,toneMapped:false});
 const o=mesh(new THREE.PlaneGeometry(w,h),mat,p,x,y,z);o.castShadow=false;
 let prev="";
 function set(ls,b=bg,f=fg){
   const key=JSON.stringify([ls,b,f]);if(key===prev)return;prev=key;
   g.clearRect(0,0,c.width,c.height);
   if(b){g.fillStyle=b;g.beginPath();g.roundRect(0,0,c.width,c.height,Math.min(35,c.height*.25));g.fill();}
   g.fillStyle=f;g.textAlign="center";g.textBaseline="middle";
   ls.forEach((s,i)=>{
     let size=c.height/(ls.length+.25);
     g.font="800 "+size+'px "Space Grotesk", sans-serif';
     while(g.measureText(s).width>c.width-28&&size>8){size-=1;g.font="800 "+size+'px "Space Grotesk", sans-serif';}
     g.fillText(s,c.width/2,c.height*(i+.5)/ls.length+1);
   });
   t.needsUpdate=true;
 }
 set(lines);return {o,set};
}
function sprite(p,w,h,x,y,z,lines,bg,fg){
 const l=label(p,w,h,x,y,z,lines,bg,fg);
 const s=new THREE.Sprite(new THREE.SpriteMaterial({map:l.o.material.map,transparent:true,depthWrite:false,depthTest:false,toneMapped:false}));
 s.position.set(x,y,z);s.scale.set(w,h,1);s.renderOrder=10;
 p.remove(l.o);p.add(s);
 return {o:s,set:(...a)=>l.set(...a)};
}

// A cutaway dollhouse, rebuilt in mood for each room.
const house=group(scene);
box(house,11.5,.48,10.1,0x6f4560,0,-.30,-.05);
box(house,11.7,.16,10.3,0xffe9c4,0,-.08,-.05);
box(house,11.2,.40,9.8,0x4c304f,0,-.70,-.05);
const floorMat=new THREE.MeshStandardMaterial({color:0xd9a66f,roughness:.8});
const floorMat2=new THREE.MeshStandardMaterial({color:0xc99560,roughness:.8});
for(let row=0;row<10;row++){
 for(let col=0;col<4;col++){
   const w=11.4/4;
   box(house,w-.025,.10,.95,(row+col)%3===0?floorMat2:floorMat,-5.7+w*(col+.5),0,-4.75+row*.98);
 }
}
const wallMat=new THREE.MeshStandardMaterial({color:0xf2b8a2,roughness:.9});
const stripeMat=new THREE.MeshStandardMaterial({color:0xe9a48f,roughness:.9});
box(house,11.5,3.7,.25,wallMat,0,1.85,-5.02);
for(let i=0;i<19;i++)box(house,.20,3.25,.025,stripeMat,-5.4+i*.6,2.02,-4.88);
box(house,11.7,.16,.42,0xffe9c4,0,3.72,-5.02);
box(house,11.5,.62,.30,0xffe9c4,0,.34,-4.87);
const sideWalls=[];
for(const side of [-1,1]){
 const sw=box(house,.24,1.25,10,wallMat,side*5.75,.62,-.05);sideWalls.push(sw);
 box(house,.38,.13,10.1,0xffe9c4,side*5.75,1.29,-.05);
}

// Window with a moving outdoor scene.
const windowG=group(house,0,2.15,-4.82);
box(windowG,3.65,2.35,.12,0xfff0d2,0,0,0);
const skyMat=new THREE.MeshBasicMaterial({color:0x8fd3df});
box(windowG,3.35,2.05,.08,skyMat,0,0,.07);
const sunWindow=ball(windowG,.30,new THREE.MeshBasicMaterial({color:0xffe58b}),.95,.52,.13,1,1,.15);
const clouds=[];
for(let i=0;i<3;i++){
 const c=group(windowG,-1.5+i*1.3,-.15+(i%2)*.55,.13);
 for(let j=0;j<3;j++){const b=ball(c,.18+j%2*.08,new THREE.MeshBasicMaterial({color:0xfff8e8}),j*.19,j%2*.07,0,1,.65,.15);b.castShadow=false;}
 clouds.push(c);
}
box(windowG,.10,2.12,.12,0xfff0d2,0,0,.20);
box(windowG,3.4,.10,.12,0xfff0d2,0,0,.20);
box(windowG,3.95,.14,.45,0xfff0d2,0,-1.2,.14);
for(const side of [-1,1]){
 for(let j=0;j<3;j++)box(windowG,.19,2.55,.18,0xb85d72,side*(1.95+j*.13),0,.25);
}
box(windowG,4.8,.08,.12,0x6f4560,0,1.3,.28);

function plant(p,x,z,s=1){
 const g=group(p,x,.05,z);g.scale.setScalar(s);
 cyl(g,.32,.23,.55,0xc96e50,0,.28,0,12);
 cyl(g,.36,.35,.10,0xe59a70,0,.56,0,12);
 for(let i=0;i<8;i++){
   const a=i*2.4;
   const leaf=ball(g,.32,i%2?0x417f62:0x6ca66c,Math.cos(a)*.27,.85+(i%3)*.19,Math.sin(a)*.27,.55,1.65,.38);
   leaf.rotation.set(Math.sin(a)*.65,0,-Math.cos(a)*.65);
 }
 return g;
}
plant(house,-5.05,-4.25,1.15);
plant(house,5.05,-4.25,1.05);
plant(house,5.0,4.15,.72);

// Back-left bookshelf.
const shelf=group(house,-3.65,.05,-4.55);
box(shelf,1.85,2.65,.55,0x8b594b,0,1.32,0);
box(shelf,1.62,2.4,.08,0x593d43,0,1.32,.29);
for(let r=0;r<3;r++){
 box(shelf,1.9,.10,.70,0xb78059,0,.15+r*.85,.06);
 for(let j=0;j<6;j++){
   const h=.42+((j*3+r*2)%4)*.08;
   box(shelf,.17,h,.30,[0xf1d58b,0xd66f62,0x5f8e86,0xf4e7c9,0x74659c][(j+r)%5],-.62+j*.23,.20+r*.85+h/2,.39);
 }
}
// Back-right cabinet and lamp.
const cabinet=group(house,3.8,.05,-4.5);
box(cabinet,2.25,1.15,.75,0x9c6480,0,.62,0);
box(cabinet,2.4,.12,.88,0xf0d4aa,0,1.24,0);
for(const x of [-.55,.55]){box(cabinet,.98,.88,.05,0xb77b91,x,.63,.40);ball(cabinet,.055,0xffe4a3,x*.25,.65,.46);}
cyl(cabinet,.25,.3,.08,0x493447, .45,1.35,0);
cyl(cabinet,.045,.045,.75,0x493447,.45,1.75,0);
cyl(cabinet,.28,.48,.55,new THREE.MeshStandardMaterial({color:0xffdf9c,emissive:0xffb95c,emissiveIntensity:.45,roughness:.7}),.45,2.2,0);
box(cabinet,.65,.45,.40,0x4e6f78,-.55,1.53,0);
const radio=cyl(cabinet,.12,.12,.04,0xf5dfb4,-.68,1.54,.22);radio.rotation.x=Math.PI/2;

// Side sofa on the right.
const sofa=group(house,4.75,.05,-.65);
box(sofa,1.35,.45,2.75,0x526f83,0,.48,0);
box(sofa,.40,1.05,2.75,0x405b70,.55,.94,0);
for(const z of [-.85,0,.85])box(sofa,1.02,.20,.80,0x6d90a0,-.08,.78,z);
for(const z of [-1.4,1.4])box(sofa,1.45,.78,.32,0x405b70,0,.67,z);
for(const x of [-.45,.45])for(const z of [-1.15,1.15])cyl(sofa,.07,.06,.28,0x5c3c36,x,.14,z,8);
const pillow=box(sofa,.22,.55,.55,0xf2c76b,.23,1.08,.75);pillow.rotation.z=-.2;
const pillow2=box(sofa,.22,.50,.50,0xe98b78,.23,1.06,-.75);pillow2.rotation.z=-.2;

// Left side table and decorative clock.
const table=group(house,-4.8,.05,-1.5);
cyl(table,.72,.72,.12,0xf0d4aa,0,.90,0);
cyl(table,.10,.16,.85,0x6f4560,0,.44,0);
cyl(table,.17,.17,.22,0xf6edda,-.15,1.07,.1);
cyl(table,.23,.23,.05,0xb85d72,-.15,.985,.1);
box(table,.52,.08,.38,0x526f83,.26,1.0,-.18);

const rug=cyl(house,1,1,.025,0xf7e5c5,0,.065,.05,64);rug.scale.set(4.0,1,4.35);
const rugIn=cyl(house,1,1,.028,0xd88f86,0,.08,.05,64);rugIn.scale.set(3.72,1,4.07);
const rugMat=new THREE.MeshStandardMaterial({color:0xc9827c,roughness:1});rugIn.material=rugMat;
for(let i=0;i<36;i++){
 const a=i/36*Math.PI*2;
 const d=ball(house,.055,0xffedc9,Math.cos(a)*3.85,.11,.05+Math.sin(a)*4.18,1,.25,1);d.castShadow=false;
}

// Delivery station.
const goal=group(house,0,.10,-3.65);
const goalRingMat=new THREE.MeshBasicMaterial({color:0xffd75e,transparent:true,opacity:.95,side:THREE.DoubleSide});
const goalRing=mesh(new THREE.RingGeometry(.85,1.08,48),goalRingMat,goal,0,.025,0);goalRing.rotation.x=-Math.PI/2;goalRing.castShadow=false;
const goalPad=cyl(goal,.85,.85,.06,new THREE.MeshStandardMaterial({color:0x51406b,emissive:0x3b2855,roughness:.6}),0,.02,0,40);
cyl(goal,.045,.055,2.25,0xfff4dc,.95,1.12,-.45,10);
const flagG=group(goal,.95,2.05,-.45);
const flagShape=new THREE.Shape();flagShape.moveTo(0,0);flagShape.lineTo(1.0,-.2);flagShape.lineTo(0,-.52);flagShape.closePath();
const flag=mesh(new THREE.ShapeGeometry(flagShape),new THREE.MeshStandardMaterial({color:0xffc94a,side:THREE.DoubleSide,emissive:0x8a5b00,emissiveIntensity:.3}),flagG,0,.15,0);
const goalLabel=sprite(goal,1.75,.43,0,.65,1.0,["DROP OFF"],"#392749","#fff4dc");
goalLabel.o.position.set(0,2.65,-.35);
const delivered=group(goal);
for(let i=0;i<3;i++){
 const d=box(delivered,.65,.16,.45,[0xf5ebd4,0x7bb6b0,0xe7a45c][i],0,.15+i*.17,0);d.visible=false;
}

// Illustrative soft-bodied humanoid robot.
const robot=group(scene);
const robotBody=group(robot);
const cloth=new THREE.MeshStandardMaterial({color:0xf3eee3,roughness:.92});
const clothShade=new THREE.MeshStandardMaterial({color:0xd7d0c4,roughness:.95});
const robotDark=new THREE.MeshStandardMaterial({color:0x403c4c,roughness:.45});
const glow=new THREE.MeshStandardMaterial({color:0x6de5ef,emissive:0x35c8dc,emissiveIntensity:1.1,roughness:.3});
const legs=[],arms=[];
for(const side of [-1,1]){
 const leg=group(robotBody,side*.23,.78,0);
 ball(leg,.20,clothShade,0,-.30,0,.85,1.8,.9);
 ball(leg,.23,robotDark,0,-.66,.09,.9,.48,1.4);
 legs.push(leg);
 const arm=group(robotBody,side*.48,1.48,0);
 ball(arm,.18,cloth,0,0,0);
 ball(arm,.15,cloth,side*.08,-.30,.10,.9,2.0,.9);
 ball(arm,.13,robotDark,side*.05,-.52,.30);
 arms.push(arm);
}
ball(robotBody,.46,cloth,0,1.18,0,.95,1.18,.66);
ball(robotBody,.36,clothShade,0,.83,0,.95,.65,.72);
cyl(robotBody,.16,.18,.20,robotDark,0,1.69,0);
const head=group(robotBody,0,1.98,0);
ball(head,.40,cloth,0,0,0,.88,1.08,.86);
ball(head,.31,robotDark,0,0,.25,.95,.82,.48);
for(const side of [-1,1]){
 ball(head,.055,glow,side*.115,.025,.397,1,1.35,.5);
 cyl(head,.12,.12,.10,robotDark,side*.36,0,0).rotation.z=Math.PI/2;
}
// Back panel makes the onboard AI readable from behind.
ball(robotBody,.29,robotDark,0,1.25,-.27,.9,1.05,.35);
const backRing=mesh(new THREE.TorusGeometry(.15,.035,8,24),glow,robotBody,0,1.27,-.38);
ball(robotBody,.045,glow,0,1.27,-.39);
const cargo=group(robotBody,0,1.13,.52);
cyl(cargo,.43,.32,.35,0xb87c4e,0,0,0,12);
cyl(cargo,.46,.46,.07,0xe0aa70,0,.18,0,12);
const laundry=group(cargo);
for(let i=0;i<3;i++)box(laundry,.58-i*.05,.12,.43,[0xeb8d79,0x7db7b0,0xf4ce6c][i],0,.23+i*.12,0).rotation.y=(i-1)*.2;
const dishes=group(cargo);
for(let i=0;i<3;i++)cyl(dishes,.29-i*.025,.25,.07,i%2?0xf9f1dc:0x80b7c4,0,.23+i*.10,0);
const toys=group(cargo);
ball(toys,.22,0xe97878,-.13,.35,0);
box(toys,.28,.28,.28,0x77b7a0,.18,.34,.05);
function setCargo(i){laundry.visible=i===0;dishes.visible=i===1;toys.visible=i===2;}

// Guide mascot on a small reading nook.
const guide=group(scene,-4.45,.25,2.75);
cyl(scene,.98,1.04,.20,0xffe9c4,-4.45,.15,2.75,40);
cyl(scene,.83,.83,.04,0x8b648e,-4.45,.27,2.75,40);
const mascot=makeAgentFigure();guide.add(mascot.root);
const mb=new THREE.Box3().setFromObject(mascot.root);
const mh=Math.max(.1,mb.max.y-mb.min.y);
mascot.root.scale.setScalar(2.65/mh);
const mb2=new THREE.Box3().setFromObject(mascot.root);
mascot.root.position.y-=mb2.min.y;

// Ambient robot vacuum travels along the front edge outside the play routes.
const vacuum=group(scene,3.9,.08,4.15);
cyl(vacuum,.40,.43,.15,0x494052,0,.10,0);
cyl(vacuum,.30,.30,.04,0xb5a6bf,0,.20,0);
ball(vacuum,.07,glow,0,.23,.22);

// Floating dust motes outside the house.
const motes=[];
for(let i=0;i<28;i++){
 const m=ball(scene,.045+(i%3)*.02,new THREE.MeshBasicMaterial({color:i%2?0xf2cf9e:0xa994c7}),(rnd()-.5)*26,(rnd()-.2)*10,-7-rnd()*8);
 m.castShadow=false;motes.push(m);
}

// Routes and household obstacles.
function makeCat(p){
 const g=group(p);
 ball(g,.36,0x4b4050,0,.38,0,.85,.8,1.25);
 ball(g,.29,0x57495a,0,.72,.35);
 for(const s of [-1,1]){
   mesh(new THREE.ConeGeometry(.13,.27,4),0x57495a,g,s*.17,.99,.34);
   ball(g,.045,0xffdf83,s*.11,.76,.615);
   ball(g,.12,0xe8d9c5,s*.20,.12,.32,1,.6,1.4);
 }
 const tail=mesh(new THREE.TorusGeometry(.32,.075,8,20,Math.PI*1.35),0x57495a,g,.30,.48,-.25);tail.rotation.y=Math.PI/2;
 g.userData.tail=tail;return g;
}
function makeBlocks(p,level=0){
 const g=group(p);
 const a=box(g,.58,.58,.58,0xe36f60,-.27,.30,0);a.rotation.y=.2;
 const b=box(g,.55,.55,.55,0x6f8fb3,.30,.28,.12);b.rotation.y=-.25;
 const c=box(g,.48,.48,.48,0xf0c45d,0,.84,.02);c.rotation.y=.4;
 if(level===1){
   a.visible=b.visible=c.visible=false;
   cyl(g,.48,.36,.48,0xcf6d55,-.12,.26,0,20);
   cyl(g,.52,.52,.07,0xf0d6ad,-.12,.52,0,20);
   cyl(g,.35,.28,.38,0x6d8fa0,.38,.20,.23,20);
   cyl(g,.38,.38,.09,0x51465c,-.05,.10,.55,20);
   box(g,.13,.07,.55,0x51465c,-.05,.10,.93);
 }
 return g;
}
function makePuddle(p){
 const g=group(p);
 const water=new THREE.MeshStandardMaterial({color:0x4f9fc0,roughness:.18,metalness:.15,transparent:true,opacity:.92});
 const a=cyl(g,.72,.72,.035,water,0,.06,0,32);a.scale.z=.75;
 cyl(g,.40,.40,.036,water,.48,.065,.25,24);
 cyl(g,.15,.20,.62,0xf4dfb5,.05,.37,-.08,12).rotation.z=1.25;
 for(let i=0;i<2;i++){const r=mesh(new THREE.RingGeometry(.20+i*.16,.24+i*.16,32),0xbce8ed,g,-.15,.09,.25);r.rotation.x=-Math.PI/2;r.castShadow=false;}
 return g;
}

const routes=[];
const tileGeo=new THREE.CylinderGeometry(.17,.17,.035,8);
for(let i=0;i<3;i++){
 const g=group(scene);
 const mat=new THREE.MeshBasicMaterial({color:0xfff4dc,transparent:true,opacity:.95});
 const tiles=[];
 for(let j=0;j<19;j++){const t=mesh(tileGeo,mat,g,0,.13,0);t.castShadow=false;t.scale.set(1,1,1.25);tiles.push(t);}
 const mark=group(g);
 const disc=cyl(mark,.55,.55,.08,0x35c77d,0,.15,0,32);
 const icon=sprite(mark,.85,.85,0,.78,0,["✓"],"#287d52","#ffffff");
 const obstacle=group(g);
 const variants=[makeBlocks(obstacle,0),makeCat(obstacle),makePuddle(obstacle),makeBlocks(obstacle,1)];
 routes.push({g,mat,tiles,mark,disc,icon,obstacle,variants,curve:null,obsT:.48});
}
const oldPlan=group(scene);
const oldMat=new THREE.MeshBasicMaterial({color:0x6c3d9c,transparent:true,opacity:.9});
for(let i=0;i<8;i++){const o=ball(oldPlan,.075,oldMat,0,.22,0);o.castShadow=false;}
const pointer=sprite(scene,1.25,.48,0,0,0,["TAP ↓"],"#392749","#fff4dc");

let S=null,elapsed=0,acts=[],unlocked=0,started=false,firstResult=null,firstInput=null;
let curves=[],activeCurve=null;
let levelStartScore=0;
const events=[];
function act(name,dur=1.1){acts=[{name,t0:elapsed,dur,...(name==="hop"?{from:[0,0,0],to:[0,0,0],h:.42}:{})}];}

const effects=[],sparkGeo=new THREE.OctahedronGeometry(1,0);
function burst(pos,good=true){
 const colors=good?[0xb8f28b,0xffd75e,0xfff4dc,0x6de5ef]:[0xff795f,0xffc1a6,0xfff4dc];
 for(let i=0;i<(low?12:30);i++){
   const m=new THREE.MeshBasicMaterial({color:colors[i%colors.length],transparent:true,depthWrite:false});
   const o=new THREE.Mesh(sparkGeo,m);o.position.copy(pos);o.scale.setScalar(.055+Math.random()*.10);scene.add(o);
   const a=Math.random()*Math.PI*2,sp=1.3+Math.random()*2.6;
   effects.push({o,v:V(Math.cos(a)*sp,1.8+Math.random()*2.7,Math.sin(a)*sp),life:0,max:.65+Math.random()*.5});
 }
 const ringMat=new THREE.MeshBasicMaterial({color:good?0x7ce39a:0xff795f,transparent:true,side:THREE.DoubleSide,depthWrite:false});
 const ring=new THREE.Mesh(new THREE.RingGeometry(.45,.60,40),ringMat);ring.rotation.x=-Math.PI/2;ring.position.set(pos.x,.16,pos.z);scene.add(ring);
 effects.push({o:ring,life:0,max:.65,ring:true});
}
function clearEffects(){for(const e of effects){scene.remove(e.o);e.o.material.dispose();if(e.ring)e.o.geometry.dispose();}effects.length=0;}

function feedback(text,tone="neutral"){
 $("feedbackText").textContent=text;$("feedback").className="feedback "+tone;$("feedback").scrollTop=0;
 if(!reduced){void $("feedback").offsetWidth;$("feedback").classList.add("pop");}
}
function closeDialogs(){document.querySelectorAll("dialog[open]").forEach(d=>d.close());}
function hud(){
 const L=LEVELS[S.level];
 $("level").textContent="Room "+(S.level+1)+" of 3 · "+L.name;
 $("lives").textContent="♥ ".repeat(S.lives)+"♡ ".repeat(Math.max(0,L.lives-S.lives));
 $("lives").setAttribute("aria-label",S.lives+" lives left");
 $("score").textContent=String(S.score);
 $("progress").replaceChildren();
 for(let i=0;i<3;i++){const e=document.createElement("i");if(i<S.done)e.className="done";else if(i===S.done)e.className="current";$("progress").appendChild(e);}
 $("chore").textContent=L.chore+" · "+Math.min(S.done+1,3)+"/3";
 document.querySelectorAll("[data-level]").forEach(b=>{
   const i=Number(b.dataset.level);b.disabled=i>unlocked;b.classList.toggle("active",i===S.level);
   if(i===S.level)b.setAttribute("aria-current","step");else b.removeAttribute("aria-current");
 });
 for(let i=0;i<3;i++)delivered.children[i].visible=i<S.done;
}
function applyRoom(){
 const L=LEVELS[S.level],i=S.level;
 wallMat.color.setHex(L.wall);stripeMat.color.setHex(L.wall2);
 floorMat.color.setHex(L.floor);floorMat2.color.setHex(L.floor).multiplyScalar(.89);
 rugMat.color.setHex([0xc9827c,0x6f9f91,0x75689f][i]);
 skyMat.color.setHex([0x8fd3df,0xf4c98e,0x414c83][i]);
 sunWindow.material.color.setHex(i===2?0xe8e8ff:0xffe58b);
 hemi.intensity=i===2?1.85:2.2;
 setCargo(i);
 goalLabel.set([L.goal],"#392749","#fff4dc");
}

function buildCurves(){
 const legs=LEVELS[S.level].legs[S.done];
 const from=V(S.from[0],0,S.from[1]);
 return LANES.map(x=>{
   let pts;
   if(legs===1){
     pts=[from,V(x*.72,0,2.0),V(x,0,.55),V(x*.95,0,-1.15),V(x*.45,0,-2.55),GOAL.clone()];
   }else if(S.leg===0){
     pts=[from,V((from.x+x*2)/3,0,2.55),V(x,0,1.65),V(x*.82,0,.65),V(x*.65,0,.05)];
   }else{
     pts=[from,V((from.x+x)/2,0,-.55),V(x,0,-1.45),V(x*.72,0,-2.40),GOAL.clone()];
   }
   return new THREE.CatmullRomCurve3(pts,false,"centripetal");
 });
}
function atZ(curve,z){
 let lo=0,hi=1;
 for(let k=0;k<22;k++){const m=(lo+hi)/2;if(curve.getPoint(m).z>z)lo=m;else hi=m;}
 return (lo+hi)/2;
}

function prepareLeg(){
 const L=LEVELS[S.level];
 S.phase="choose";S.age=0;S.decisionAge=0;S.chosen=-1;
 S.time=L.time+(S.level===0&&S.done===0?8:0);
 S.remaining=S.time;
 const tutorial=S.level===0&&S.done===0&&S.leg===0&&S.mistakes===0;
 let safe;
 if(tutorial)safe=2;
 else{
   const choices=[0,1,2].filter(i=>i!==S.lastSafe);
   safe=rnd()<.18?Math.floor(rnd()*3):choices[Math.floor(rnd()*choices.length)];
 }
 S.safe=safe;S.lastSafe=safe;
 const blocked=[0,1,2].filter(i=>i!==safe);
 S.old=blocked[Math.floor(rnd()*blocked.length)];
 S.willShift=S.level===2&&(S.done+S.leg)%2===1;
 S.shiftAt=1.65+rnd()*.65;S.shifted=false;S.warned=false;
 S.nextSafe=(safe+1+Math.floor(rnd()*2))%3;
 curves=buildCurves();
 S.types=[0,1,2].map(()=>S.level===1?[1,2,3][Math.floor(rnd()*3)]:Math.floor(rnd()*3));
 drawRoutes();hud();
 if(S.leg===1)feedback("The room changed! Look again and tap the clear path.","ready");
 else if(tutorial)feedback("Tap the green path to carry the laundry to the flag.","neutral");
 else feedback("Tap the clear path. Avoid pets, spills, and toys.","neutral");
 controls();
}
function drawRoutes(){
 const legs=LEVELS[S.level].legs[Math.min(S.done,2)];
 routes.forEach((r,i)=>{
   r.g.visible=true;r.curve=curves[i];
   const z=legs===1?.05:S.leg===0?1.65:-1.45;
   r.obsT=atZ(r.curve,z);
   for(let j=0;j<r.tiles.length;j++){
     const t=.08+.86*j/(r.tiles.length-1),p=r.curve.getPoint(t);
     r.tiles[j].position.set(p.x,.14,p.z);
   }
   const p=r.curve.getPoint(r.obsT);
   r.obstacle.position.set(p.x,.08,p.z);
   const safe=i===S.safe;
   r.obstacle.visible=!safe;
   r.variants.forEach((v,k)=>v.visible=k===S.types[i]);
   r.mark.position.set(p.x,0,p.z);
   r.mark.visible=true;
   r.disc.visible=safe;
   r.icon.o.position.set(0,safe?.95:1.48,0);
   const size=safe?(S.level===0?.78:.55):.43;
   r.icon.o.scale.set(size,size,1);
   r.icon.set([safe?"✓":"×"],safe?"#176d49":"#a43e43","#ffffff");
   r.mat.color.setHex(safe?0x35e58c:0xffe7d0);
   r.mat.opacity=safe?1:.72;
 });
}
function startLevel(i,keep=false){
 closeDialogs();clearEffects();pendingEnd=null;
 i=clamp(Number(i)||0,0,2);
 const score=keep&&S?S.score:0;
 const history=keep&&S?S.history.slice():[];
 levelStartScore=score;
 S={level:i,done:0,leg:0,lives:LEVELS[i].lives,score,streak:0,mistakes:0,history,priorHistory:history.slice(),
    from:[START.x,START.z],phase:"choose",age:0,safe:0,chosen:-1,lastSafe:-1,
    extras:0,totalDecisions:0,result:null};
 robot.position.copy(START);robotBody.rotation.set(0,0,0);robotBody.scale.set(1,1,1);
 cargo.visible=true;
 $("captureEnd").classList.remove("show");document.body.classList.remove("ending");
 applyRoom();prepareLeg();
}
function nextChore(){
 S.leg=0;S.from=[START.x,START.z];
 robot.position.copy(START);cargo.visible=true;
 prepareLeg();
}
function loseHeart(reason){
 S.lives=Math.max(0,S.lives-1);S.mistakes++;S.streak=0;
 const before=S.score;
 S.score=Math.max(levelStartScore,S.score-100);
 const lost=before-S.score;
 reason+=lost>0?" −"+lost+" points.":" −1 heart.";
 S.history.push("bad");
 if(firstResult===null)firstResult={elapsed,since:firstInput===null?0:elapsed-firstInput,ok:false};
 NLA.feedback("bad");
 feedback(reason,"bad");
 events.push({t:elapsed,type:"bad",reason});
 hud();
}
let lastExtra=-10;
function choose(i,timeout=false){
 if(!S||document.querySelector("dialog[open]"))return;
 started=true;
 if(firstInput===null)firstInput=elapsed;
 if(S.phase!=="choose"){
   if(["walk","bump","arrive","change"].includes(S.phase)){
     if((S.phase==="walk"||S.phase==="bump")&&S.age<.16)return;
     if(elapsed-lastExtra<.12)return;
     lastExtra=elapsed;
     S.extras++;
     if(S.extras>=3){
       S.extras=0;
       loseHeart("Too many extra taps. Heart lost.");
       if(S.lives<=0){S.phase="endingLoss";S.age=0;}
     }else{
       NLA.feedback("bad");
       feedback("Wait for the robot. Extra taps: "+S.extras+"/3.","bad");
     }
   }
   return;
 }
 i=Number(i);if(![0,1,2].includes(i))return;
 const ok=!timeout&&i===S.safe;
 S.chosen=i;S.age=0;S.totalDecisions++;
 activeCurve=curves[i];
 const r=routes[i];
 if(ok){
   S.phase="walk";S.result="good";S.streak++;
   const bonus=Math.round(50*clamp(S.remaining/S.time));
   const pts=100+bonus+Math.min(4,S.streak-1)*25;
   S.score+=pts;S.history.push("good");
   if(firstResult===null)firstResult={elapsed,since:elapsed-firstInput,ok:true};
   NLA.feedback("good");
   feedback("Clear path! The robot is on its way. +"+pts+" points","good");
   events.push({t:elapsed,type:"good",lane:i});
   act("point",.85);
   const p=r.curve.getPoint(r.obsT);burst(V(p.x,.45,p.z),true);
 }else{
   S.phase="bump";S.result="bad";
   const type=S.types[i];
   const why=timeout?"Too slow! Pick the clear green path.":
     type===1?"Cat ahead! Pick the clear green path.":
     type===2?"Spill ahead! Pick the clear green path.":
     "Blocked! Pick the clear green path.";
   loseHeart(why);
   const p=r.curve.getPoint(r.obsT);burst(V(p.x,.65,p.z),false);
 }
 pointer.o.visible=false;
 hud();controls();
}
let pendingEnd=null;
function controls(){
 document.querySelectorAll("[data-route]").forEach(b=>{
   const i=Number(b.dataset.route);
   b.classList.toggle("hint",!!S&&S.phase==="choose"&&S.level===0&&S.done===0&&i===S.safe);
   b.setAttribute("aria-disabled",String(!S||S.phase!=="choose"));
 });
}
function stars(){return S.mistakes===0?3:S.mistakes===1?2:1;}
function addButton(text,fn,primary=false){
 const b=document.createElement("button");b.type="button";b.textContent=text;
 if(primary)b.className="primary";
 b.addEventListener("click",fn);$("resultActions").appendChild(b);return b;
}
function shareText(){
 const grid=S.history.map(h=>h==="good"?"🟩":"🟥").join("");
 return "Look Again: Home Robot "+"★".repeat(stars())+"☆".repeat(3-stars())+"\n"+grid+"\n"+S.score+" points\nhttps://neuralloot.github.io/demos/2026-12-30-look-again-home-robot/";
}
async function copyResult(b){
 const text=shareText();
 try{await navigator.clipboard.writeText(text);b.textContent="Copied!";}
 catch{const t=document.createElement("textarea");t.value=text;document.body.appendChild(t);t.select();try{document.execCommand("copy");b.textContent="Copied!";}finally{t.remove();}}
}
function finish(win){
 const L=LEVELS[S.level];
 S.phase=win?(S.level===2?"won":"levelwon"):"lost";
 NLA.outcome(win?"win":"lose");
 events.push({t:elapsed,type:win?"win":"lose"});
 if(win){act("hop",1.4);unlocked=Math.max(unlocked,Math.min(2,S.level+1));}
 hud();controls();
 if(CAPTURE)return;
 $("resultKicker").textContent=win?(S.level===2?"All chores done":L.name+" complete"):"The robot needs a rest";
 $("resultTitle").textContent=win?(S.level===2?"Every chore is done!":"Nice work. Next room?"):"Too many bumps!";
 $("resultBody").textContent=win?
   "Homes keep changing. A home robot must look again and plan a new path.":
   "The robot ran out of hearts. Find the green path before time runs out.";
 $("rFound").textContent=S.done+"/3";
 $("rScore").textContent=String(S.score);
 $("rStars").textContent=win?"★".repeat(stars())+"☆".repeat(3-stars()):"☆☆☆";
 $("resultTie").textContent="In this room you made "+S.totalDecisions+" choices. "+(S.mistakes===0?"No hearts lost.":(S.mistakes===1?"1 heart lost.":S.mistakes+" hearts lost."));
 $("shareGrid").textContent=S.history.map(h=>h==="good"?"🟩":"🟥").join("");
 $("resultActions").replaceChildren();
 if(win&&S.level<2){
   addButton("Next room →",()=>startLevel(S.level+1,true),true);
   addButton("Retry this room",retry);
 }else if(win){
   addButton("Play again",()=>{started=false;startLevel(0,false);},true);
 }else{
   addButton("Retry this room",retry,true);
   addButton("Start over",()=>{started=false;startLevel(0,false);});
 }
 const cb=addButton("Copy result",()=>copyResult(cb));
 $("result").showModal();
}
function retry(){
 const i=S.level,score=levelStartScore,prior=S.priorHistory.slice();
 startLevel(i,false);S.score=score;levelStartScore=score;
 S.history=prior;S.priorHistory=prior.slice();
}

let camDist=25,baseW=1,baseH=1,camYaw=0,camPitch=0,shake=0;
const look=V(0,.65,-.15);
let fitPoints=[];
function cameraPosition(dist,yaw,pitch){
 return V(look.x+Math.sin(yaw)*Math.cos(pitch)*dist,look.y+Math.sin(pitch)*dist,look.z+Math.cos(yaw)*Math.cos(pitch)*dist);
}
function resize(){
 const w=Math.max(1,stage.clientWidth),h=Math.max(1,stage.clientHeight);
 baseW=w;baseH=h;
 renderer.setSize(w,h,false);
 camera.aspect=w/h;camera.updateProjectionMatrix();
 fitPoints=[V(-5.95,-.8,5.1),V(5.95,-.8,5.1),V(-5.95,3.85,-5.2),V(5.95,3.85,-5.2),V(-5.95,1.3,-5.2),V(5.95,1.3,-5.2),V(-5.6,-.8,-5.2),V(5.6,-.8,-5.2)];
 let lo=8,hi=100;
 for(let k=0;k<30;k++){
   const d=(lo+hi)/2;
   camera.position.copy(cameraPosition(d,0,.83));camera.lookAt(look);camera.updateMatrixWorld();
   const fits=fitPoints.every(p=>{const q=p.clone().project(camera);return Math.abs(q.x)<.965&&Math.abs(q.y)<.95;});
   if(fits)hi=d;else lo=d;
 }
 camDist=hi;
 camera.position.copy(cameraPosition(camDist,0,.83));camera.lookAt(look);
}
new ResizeObserver(resize).observe(stage);

function faceAngle(dx,dz){return Math.atan2(dx,dz);}
function turn(target,dt,rate=12){
 let d=target-robot.rotation.y;
 while(d>Math.PI)d-=Math.PI*2;
 while(d<-Math.PI)d+=Math.PI*2;
 robot.rotation.y+=d*(1-Math.exp(-dt*rate));
}
let lastTick=-1;
function update(dt){
 dt*=SPEED;
 elapsed+=dt;
 const amb=reduced?0:1;
 const paused=!!document.querySelector("dialog[open]");
 let walking=false;
 if(S&&!paused){
   S.age+=dt;
   const L=LEVELS[S.level];
   if(S.phase==="choose"){
     S.decisionAge+=dt;
     if(started&&!CAPTURE){
       S.remaining=Math.max(0,S.remaining-dt);
       const sec=Math.ceil(S.remaining);
       if(sec<=3&&sec!==lastTick){lastTick=sec;NLA.play&&NLA.play("tick");}
       if(S.remaining<=0){lastTick=-1;choose(S.old,true);}
     }else if(CAPTURE){
       S.remaining=Math.max(S.time*.35,S.remaining-dt*.35);
     }
     if(S.phase==="choose"&&S.willShift&&!S.shifted){
       if(S.decisionAge>=S.shiftAt-.65&&!S.warned){
         S.warned=true;
         feedback("Watch out! The cat is moving into the green path.","ready");
       }
       if(S.decisionAge>=S.shiftAt){
         S.shifted=true;S.old=S.safe;S.safe=S.nextSafe;S.lastSafe=S.safe;
         S.types[S.old]=1;S.age=0;
         drawRoutes();
         feedback("The house changed! Tap the new green path.","ready");
         events.push({t:elapsed,type:"change"});
         controls();
       }
     }
   }else if(S.phase==="walk"){
     const duration=L.legs[S.done]===1?1.55:1.05;
     const u=clamp(S.age/duration);
     const t=smooth(u);
     const p=activeCurve.getPoint(t);
     const ahead=activeCurve.getPoint(Math.min(1,t+.025));
     robot.position.copy(p);
     if(u<.97)turn(faceAngle(ahead.x-p.x,ahead.z-p.z),dt);
     walking=u<1;
     if(u>=1){
       const legs=L.legs[S.done];
       if(S.leg+1<legs){
         S.leg++;S.from=[p.x,p.z];
         NLA.sfx("whoosh");
         events.push({t:elapsed,type:"change"});
         prepareLeg();
       }else{
         S.done++;S.phase="arrive";S.age=0;
         cargo.visible=false;
         burst(V(GOAL.x,1,GOAL.z),true);
         act("hop",1.1);
         NLA.play&&NLA.play("place");
         feedback(L.chore+" delivered! "+S.done+" of 3 chores done.","good");
         hud();
       }
     }
   }else if(S.phase==="bump"){
     const r=routes[S.chosen];
     const stop=Math.max(.12,r.obsT-.13);
     let t;
     if(S.age<.40)t=smooth(S.age/.40)*stop;
     else if(S.age<.65)t=stop;
     else t=(1-smooth((S.age-.65)/.55))*stop;
     const p=activeCurve.getPoint(clamp(t));robot.position.copy(p);
     if(S.age<.4){const ahead=activeCurve.getPoint(Math.min(1,t+.03));turn(faceAngle(ahead.x-p.x,ahead.z-p.z),dt);walking=true;}
     robotBody.rotation.z=S.age>=.4&&S.age<.8?Math.sin((S.age-.4)*35)*.22*amb:0;
     if(S.age>=1.2){
       robotBody.rotation.z=0;
       if(S.lives<=0)finish(false);
       else{
         // Keep the same layout after a mistake so the player can apply what they saw.
         S.phase="choose";S.age=0;S.chosen=-1;S.remaining=S.time;
         feedback("Try again. The green path is still clear.","neutral");
         controls();
       }
     }
   }else if(S.phase==="arrive"){
     turn(0,dt,7);
     if(S.age>=.85){
       if(S.done>=3)finish(true);
       else nextChore();
     }
   }else if(S.phase==="endingLoss"&&S.age>=.5)finish(false);
   if(S.phase!=="choose")lastTick=-1;
 }
 if(S.phase==="choose")turn(.35,dt,8);
 if(S.phase==="won"||S.phase==="levelwon"||S.phase==="lost")turn(0,dt,8);

 const stride=walking?Math.sin(elapsed*15):0;
 legs.forEach((l,i)=>l.rotation.x=(i?1:-1)*stride*.48*amb);
 arms.forEach((a,i)=>{a.rotation.x=-.65+(i?1:-1)*stride*.12*amb;});
 robotBody.position.y=walking?Math.abs(Math.sin(elapsed*15))*.075*amb:Math.sin(elapsed*2.2)*.018*amb;
 if(S.phase==="arrive")robotBody.position.y=Math.sin(clamp(S.age/.6)*Math.PI)*.3*amb;
 head.rotation.y=Math.sin(elapsed*1.3)*.16*amb;
 glow.emissiveIntensity=1+Math.sin(elapsed*4)*.25*amb;

 routes.forEach((r,i)=>{
   if(!r.g.visible)return;
   const appear=S.phase==="choose"?Math.max(.05,back(S.age/.32)):1;
   r.obstacle.scale.setScalar(reduced?1:appear);
   if(S.phase==="choose"&&S.willShift&&!S.shifted&&S.decisionAge>S.shiftAt-.65&&i===S.safe){
     r.mat.color.setHex(Math.sin(elapsed*25)>0?0xffc94a:0x35e58c);
   }
   const cat=r.variants[1];cat.userData.tail.rotation.z=Math.sin(elapsed*3+i)*.25*amb;
   if(S.phase==="walk"){
     r.g.visible=i===S.chosen;
     r.mark.visible=false;
   }else if(S.phase==="arrive"||S.phase==="won"||S.phase==="levelwon"){
     r.g.visible=false;
   }else if(S.phase==="choose"){r.g.visible=true;}
   r.tiles.forEach((t,j)=>{
     const pulse=i===S.safe&&S.phase==="choose"?1+.25*Math.sin(elapsed*6-j*.55)*amb:1;
     t.scale.set(pulse,1,1.25*pulse);
   });
 });
 oldPlan.visible=S.phase==="choose";
 if(oldPlan.visible){
   oldPlan.children.forEach((o,j)=>{
     const t=.04+j*.035;
     const p=curves[S.old].getPoint(t);
     o.position.set(p.x,.25+Math.sin(elapsed*4+j)*.025*amb,p.z);
   });
 }
 const tutorial=S.phase==="choose"&&S.level===0&&S.done===0;
 pointer.o.visible=tutorial;
 if(tutorial){
   const r=routes[S.safe];
   pointer.o.position.set(r.mark.position.x,2.05+Math.sin(elapsed*5)*.12*amb,r.mark.position.z);
 }
 const timerPct=S.phase==="choose"?clamp(S.remaining/S.time):0;
 $("timerFill").style.transform="scaleX("+timerPct+")";
 $("timer").classList.toggle("low",S.phase==="choose"&&S.remaining<=3);
 $("timerText").textContent=!started?"Ready":S.phase==="choose"?Math.ceil(S.remaining)+"s":"—";

 mascot.pose(reduced?0:elapsed,reduced?[]:acts);
 guide.rotation.y=.30+Math.sin(elapsed*.9)*.07*amb;
 flag.rotation.y=Math.sin(elapsed*4)*.22*amb;
 goalRing.scale.setScalar(1+Math.sin(elapsed*3)*.045*amb);
 vacuum.position.x=3.3+Math.sin(elapsed*.65)*.85*amb;
 vacuum.rotation.y=Math.cos(elapsed*.65)>.0?Math.PI/2:-Math.PI/2;
 clouds.forEach((c,i)=>{c.position.x=-1.55+((i*1.15+elapsed*.10*amb)%3.0);});
 motes.forEach((m,i)=>{m.position.y+=Math.sin(elapsed*.7+i)*dt*.08*amb;});

 for(let i=effects.length-1;i>=0;i--){
   const e=effects[i];e.life+=dt;
   if(e.life>=e.max){scene.remove(e.o);e.o.material.dispose();if(e.ring)e.o.geometry.dispose();effects.splice(i,1);continue;}
   e.o.material.opacity=1-e.life/e.max;
   if(e.ring)e.o.scale.setScalar(1+ease(e.life/e.max)*2.4);
   else{e.v.y-=7*dt;e.o.position.addScaledVector(e.v,dt);e.o.rotation.x+=dt*4;e.o.rotation.y+=dt*3;}
 }

 let yaw=.025*Math.sin(elapsed*.35)*amb,pitch=.83,zoom=1;
 if(CAPTURE&&!reduced){
   yaw=[ -.13,.14,-.08][S.level]+Math.sin(elapsed*.4)*.045;
   if(S.phase==="walk"){zoom=.94;pitch=.76;}
   if(S.leg===1){zoom=.94;pitch=.91;}
   if(document.body.classList.contains("ending")){yaw=.18;zoom=.90;pitch=.72;}
 }else if(!reduced&&(S.phase==="walk"||S.phase==="arrive")){zoom=.975;}
 camYaw+=(yaw-camYaw)*(1-Math.exp(-dt*2.5));
 camPitch=camPitch?camPitch+(pitch-camPitch)*(1-Math.exp(-dt*2.5)):pitch;
 camZoom+=(zoom-camZoom)*(1-Math.exp(-dt*2.5));
 camera.position.copy(cameraPosition(camDist*camZoom,camYaw,camPitch));
 if(S.phase==="bump"&&S.age>.35&&S.age<.7&&amb)camera.position.x+=Math.sin(elapsed*80)*.055;
 camera.lookAt(look);
}
var camZoom=1;

function screenPoint(v){
 const p=v.clone().project(camera),r=canvas.getBoundingClientRect();
 return {x:r.left+(p.x+1)/2*r.width,y:r.top+(1-p.y)/2*r.height};
}
function routeScreen(i){
 camera.updateMatrixWorld();
 const r=routes[i];
 return screenPoint(V(r.mark.position.x,.2,r.mark.position.z));
}
document.querySelectorAll("[data-route]").forEach(b=>b.addEventListener("click",()=>choose(Number(b.dataset.route))));
canvas.addEventListener("click",e=>{
 if(!S)return;
 let best=-1,dist=Infinity;
 routes.forEach((r,i)=>{
   for(let j=0;j<=20;j++){
     const p=screenPoint(r.curve.getPoint(j/20).add(V(0,.15,0)));
     const d=Math.hypot(p.x-e.clientX,p.y-e.clientY);
     if(d<dist){dist=d;best=i;}
   }
   for(const y of [.2,.8,1.4]){
     const p=screenPoint(V(r.mark.position.x,y,r.mark.position.z));
     const d=Math.hypot(p.x-e.clientX,p.y-e.clientY);
     if(d<dist){dist=d;best=i;}
   }
 });
 const limit=Math.max(38,Math.min(baseW,baseH)*.13);
 if(best>=0&&dist<=limit)choose(best);
 else if(S.phase==="choose"){NLA.feedback("neutral");feedback("Tap one of the three paths, or use the buttons.","neutral");}
});
window.addEventListener("keydown",e=>{
 if(e.repeat||document.querySelector("dialog[open]")){
   return;
 }
 const map={ArrowLeft:0,ArrowUp:1,ArrowRight:2,"1":0,"2":1,"3":2};
 if(e.key in map){e.preventDefault();choose(map[e.key]);}
});
document.querySelectorAll("[data-level]").forEach(b=>b.addEventListener("click",()=>{
 const i=Number(b.dataset.level);if(i<=unlocked)startLevel(i,false);
}));
$("restart").addEventListener("click",()=>{started=false;startLevel(S.level,false);});
$("notesBtn").addEventListener("click",()=>$("notes").showModal());
$("closeNotes").addEventListener("click",()=>$("notes").close());

let last=performance.now(),raf=0,manual=CAPTURE,frameSamples=0,frameTime=0,fps=60;
function loop(now){
 raf=0;if(document.hidden)return;
 const raw=Math.max(0,(now-last)/1000);last=now;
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
 if(document.hidden){if(raf)cancelAnimationFrame(raf);raf=0;}
 else{last=performance.now();if(!raf)raf=requestAnimationFrame(loop);}
});
// Reserve exactly the space occupied by the mobile bottom dock.
const dock=$("dock"),app=document.querySelector(".app"),mobileQuery=matchMedia("(max-width:760px)");
function syncDock(){
 if(!CAPTURE&&mobileQuery.matches)app.style.setProperty("--dock-height",dock.getBoundingClientRect().height+"px");
 else app.style.removeProperty("--dock-height");
}
new ResizeObserver(syncDock).observe(dock);
window.addEventListener("resize",syncDock);
mobileQuery.addEventListener("change",syncDock);
syncDock();

resize();startLevel(0);act("wave",1.8);
window.__lf={
 state:()=>JSON.parse(JSON.stringify({...S,elapsed,fps:Math.round(fps),low,firstResult,started})),
 startLevel:(i,keep=false)=>{started=true;startLevel(i,keep);},
 choose,routeScreen,
 jump:(l,d)=>{startLevel(l,true);S.done=d;nextChore();},
 setLeg:(leg)=>{
   if(leg===1){S.leg=1;S.from=[0,.05];robot.position.set(0,.0,.05);prepareLeg();}
 },
 caption:t=>{ $("goal").textContent=t; },
 end:()=>{closeDialogs();S.phase="won";$("captureEnd").classList.add("show");document.body.classList.add("ending");act("hop",1.3);controls();},
 mascot:()=>({screen:guide.position.clone().add(V(0,1.5,0)).project(camera).toArray()}),
 events:()=>events.slice(),
 snap:()=>{camera.userData.ready=true;},
 step:dt=>{manual=true;update(dt);renderer.render(scene,camera);},
 advance:dt=>{manual=true;let n=Math.max(1,Math.ceil(dt/(1/60)));for(let i=0;i<n;i++)update(dt/n);},
 render:()=>renderer.render(scene,camera)
};
update(0);renderer.render(scene,camera);
raf=requestAnimationFrame(loop);
