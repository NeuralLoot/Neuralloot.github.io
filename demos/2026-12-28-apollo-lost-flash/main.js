import * as THREE from "./kit/vendor/three/three.module.js";
import { makeAgentFigure } from "./kit/mascot/agent.js";

const $ = id => document.getElementById(id);
const NLA = window.NLAudio || {sfx(){},play(){},feedback(){},outcome(){}};
const params = new URLSearchParams(location.search);
const CAPTURE = params.get("capture") === "1";
const SPEED = Math.max(.5, Math.min(3, Number(params.get("speed")) || 1));
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
if (CAPTURE) document.body.classList.add("capture");
let low = params.get("q") === "low";

let seed = params.has("seed") ? (Number(params.get("seed")) >>> 0) : ((Date.now() ^ (Math.random()*1e9)) >>> 0);
function rnd(){ seed=(seed+0x6D2B79F5)>>>0; let t=seed; t=Math.imul(t^t>>>15,t|1); t^=t+Math.imul(t^t>>>7,t|61); return ((t^t>>>14)>>>0)/4294967296; }
function shuffle(a){for(let i=a.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const ease=x=>{x=clamp(x);return 1-Math.pow(1-x,3);};
const back=x=>{x=clamp(x);const c=1.7;return 1+(c+1)*Math.pow(x-1,3)+c*Math.pow(x-1,2);};

const LEVELS=[
 {name:"Big flash",goal:2,lives:3,time:40,size:.235,types:["steady"]},
 {name:"Moving decoys",goal:3,lives:3,time:38,size:.19,types:["steady","moving"]},
 {name:"Faint flash",goal:3,lives:2,time:32,size:.155,types:["growing","moving","late"]}
];

const canvas=$("c"), stage=$("stage");
const renderer=new THREE.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true,powerPreference:"high-performance"});
renderer.setPixelRatio(Math.min(devicePixelRatio||1,low?1:2));
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.toneMapping=THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.12;
const scene=new THREE.Scene();
scene.background=new THREE.Color(0xefc69f);
scene.fog=new THREE.Fog(0xefc69f,28,55);
const camera=new THREE.PerspectiveCamera(36,1,.1,100);

scene.add(new THREE.HemisphereLight(0xfff4dc,0x8c5264,2.0));
const sun=new THREE.DirectionalLight(0xffedcf,2.7);
sun.position.set(-6,12,12);sun.castShadow=true;
sun.shadow.mapSize.set(low?512:1024,low?512:1024);
Object.assign(sun.shadow.camera,{left:-12,right:12,top:12,bottom:-12,near:1,far:40});
sun.shadow.bias=-.0006;sun.shadow.normalBias=.025;
scene.add(sun);
const rim=new THREE.DirectionalLight(0x9ce4df,1.5);rim.position.set(8,5,-5);scene.add(rim);

const matCache=new Map();
function M(color,extra={}){
 const key=color+JSON.stringify(extra);
 if(!matCache.has(key)) matCache.set(key,new THREE.MeshStandardMaterial({color,roughness:.68,flatShading:true,...extra}));
 return matCache.get(key);
}
function mesh(geo,material,parent,x=0,y=0,z=0){
 const o=new THREE.Mesh(geo,typeof material==="number"?M(material):material);
 o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;
}
function box(p,w,h,d,c,x=0,y=0,z=0){return mesh(new THREE.BoxGeometry(w,h,d),c,p,x,y,z);}
function cyl(p,rt,rb,h,c,x=0,y=0,z=0,n=32){return mesh(new THREE.CylinderGeometry(rt,rb,h,n),c,p,x,y,z);}
function texCanvas(w,h){const c=document.createElement("canvas");c.width=w;c.height=h;const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return {c,g:c.getContext("2d"),t};}

// A warm, physical film archive. Everything in this scene is an illustration.
const floor=mesh(new THREE.CircleGeometry(35,64),0xc88e69,scene,0,-.85,0);
floor.rotation.x=-Math.PI/2;
const backWall=box(scene,45,30,.3,0xefc69f,0,10,-5.2);
const arch=(p,r,h,c,x,y,z)=>{
 const s=new THREE.Shape();s.moveTo(-r,0);s.lineTo(-r,h);s.absarc(0,h,r,Math.PI,0,true);s.lineTo(r,0);s.closePath();
 return mesh(new THREE.ExtrudeGeometry(s,{depth:.12,bevelEnabled:false,curveSegments:32}),c,p,x,y,z);
};
arch(scene,5.6,5.2,0xe5ae87,0,-.1,-4.95);
arch(scene,5.15,5.2,0xf6d8b2,0,-.1,-4.78);
for(let i=-3;i<=3;i++){
 if(i===0)continue;
 const x=i*4.5;
 if(Math.abs(x)<6)continue;
 arch(scene,1.65,5.5,0xdba77f,x,0,-4.9);
 arch(scene,1.4,5.5,0x76516b,x,.05,-4.7);
}
// shelves and film tins along the wall
for(const side of [-1,1]){
 for(let row=0;row<3;row++){
   const sx=side*7.15, sy=1.0+row*2.25;
   box(scene,3.5,.15,.85,0x6c4350,sx,sy,-3.9);
   for(let j=0;j<4;j++){
     const colors=[0x477b7b,0xb85f43,0xe9c27d,0x68415f];
     const b=box(scene,.62,1.1+(j%2)*.28,.55,colors[(j+row)%4],sx-1.2+j*.78,sy+.65+(j%2)*.14,-3.85);
     box(scene,.38,.16,.02,0xffefcf,b.position.x,b.position.y+.1,-3.565);
   }
 }
}
const table=cyl(scene,8.8,9.0,.35,0x87564e,0,-.62,-.1,64);
table.scale.z=.48;
cyl(scene,8.55,8.55,.06,0xb77c5c,0,-.42,-.1,64).scale.z=.47;

// decorative floor tiles
for(let i=-8;i<=8;i++){
 const line=box(scene,.018,.012,18,0xb97f60,i*1.5,-.835,4);
 line.castShadow=false;
}

// Moon and a small vintage-inspired capsule in the background.
const moon=mesh(new THREE.IcosahedronGeometry(1.25,2),0xf8e6bd,scene,-4.85,5.65,-3.8);
for(let i=0;i<7;i++){
 const a=i*2.4, rr=.25+(i%3)*.23;
 const cr=mesh(new THREE.SphereGeometry(.18+(i%2)*.08,10,8),0xe3cba5,moon,Math.cos(a)*rr,Math.sin(a)*rr,Math.sqrt(Math.max(.1,1.56-rr*rr)));
 cr.scale.z=.3;
}
const capsule=new THREE.Group();scene.add(capsule);
const capBody=cyl(capsule,.22,.62,.85,0xeee0c3,0,0,0,10);
cyl(capsule,.64,.64,.12,0x55404c,0,-.46,0,16);
cyl(capsule,.48,.48,.65,0xb6a18a,0,-.83,0,12);
const capWin=box(capsule,.22,.17,.08,0x294557,0,.05,.43);capWin.rotation.x=-.42;
capsule.rotation.z=-.65;

// Film reels on the floor.
function reel(x,y,z,r,color){
 const g=new THREE.Group();g.position.set(x,y,z);scene.add(g);
 const d=cyl(g,r,r,.18,color,0,0,0,32);d.rotation.x=Math.PI/2;
 const inner=cyl(g,r*.78,r*.78,.2,0x3e2b3c,0,0,.03,32);inner.rotation.x=Math.PI/2;
 for(let i=0;i<5;i++){
   const a=i/5*Math.PI*2;
   const spoke=box(g,r*.23,r*1.45,.23,color,0,0,.06);spoke.rotation.z=a;
 }
 const hub=cyl(g,r*.22,r*.22,.32,0xf4dfb6,0,0,.08,16);hub.rotation.x=Math.PI/2;
 return g;
}
const reels=[reel(-4.75,.60,.1,.95,0xc66a43),reel(4.75,.40,.3,.75,0x477b7b)];

// Draw a stylized Earth. The same map and texture orientation appear in all three photos.
function earthTexture(variant){
 const T=texCanvas(512,512),g=T.g;
 let s=19+variant*31;
 const r=()=>{s=(s*16807)%2147483647;return (s-1)/2147483646;};
 const grad=g.createRadialGradient(190,150,20,256,256,275);
 grad.addColorStop(0,"#287f91");grad.addColorStop(.55,"#185b78");grad.addColorStop(1,"#10354f");
 g.fillStyle=grad;g.fillRect(0,0,512,512);

 // Map is drawn in a square; coordinates cover the front hemisphere.
 g.save();g.translate(256,256);g.rotate((variant%3-1)*.38);
 function land(points,color){
   g.beginPath();
   const pts=points.map(p=>[(p[0]-.5)*512,(p[1]-.5)*512]);
   g.moveTo((pts[0][0]+pts[pts.length-1][0])/2,(pts[0][1]+pts[pts.length-1][1])/2);
   for(let i=0;i<pts.length;i++){const p=pts[i],n=pts[(i+1)%pts.length];g.quadraticCurveTo(p[0],p[1],(p[0]+n[0])/2,(p[1]+n[1])/2);}
   g.closePath();g.fillStyle=color;g.fill();g.lineWidth=3;g.strokeStyle="rgba(151,190,151,.25)";g.stroke();
 }
 land([[-.1,.18],[.12,.08],[.3,.13],[.39,.04],[.57,.1],[.72,.02],[.91,.12],[1.1,.06],[1.1,.5],[.91,.46],[.83,.53],[.72,.43],[.65,.57],[.55,.48],[.48,.36],[.37,.43],[.28,.31],[.16,.36],[.05,.27],[-.1,.34]],"#b69b68");
 land([[.19,.42],[.32,.38],[.43,.46],[.46,.6],[.39,.73],[.36,.86],[.27,.91],[.22,.76],[.15,.65],[.12,.52]],"#a98e5e");
 land([[.65,.7],[.76,.65],[.87,.7],[.91,.8],[.8,.88],[.66,.84],[.61,.77]],"#b58d5b");
 land([[.02,.03],[.13,0],[.17,.08],[.08,.13]],"#7f9673");
 // inland patches
 for(let i=0;i<150;i++){
   const x=(r()-.5)*550,y=(r()-.5)*550;
   g.fillStyle=r()>.5?"rgba(69,111,91,.09)":"rgba(240,211,150,.08)";
   g.beginPath();g.ellipse(x,y,8+r()*30,4+r()*12,r()*3,0,Math.PI*2);g.fill();
 }
 g.restore();
 // subtle clouds
 for(let i=0;i<32;i++){
   const x=r()*512,y=r()*512,w=25+r()*75;
   g.strokeStyle="rgba(218,232,215,.19)";g.lineWidth=4+r()*9;g.lineCap="round";
   g.beginPath();g.moveTo(x-w/2,y);g.bezierCurveTo(x-w/5,y-13,x+w/5,y+8,x+w/2,y-5);g.stroke();
 }
 g.strokeStyle="rgba(190,220,210,.10)";g.lineWidth=1;
 for(let i=1;i<8;i++){g.beginPath();g.ellipse(256,256,Math.abs(i-4)*64,256,0,0,Math.PI*2);g.stroke();}
 for(let i=1;i<8;i++){g.beginPath();g.moveTo(0,i*64);g.lineTo(512,i*64);g.stroke();}
 for(let i=0;i<1600;i++){g.fillStyle=r()>.5?"rgba(255,255,255,.035)":"rgba(0,0,0,.045)";g.fillRect(r()*512,r()*512,2,2);}
 const shade=g.createRadialGradient(180,160,70,256,256,270);
 shade.addColorStop(0,"rgba(255,245,210,.12)");shade.addColorStop(.65,"rgba(0,0,0,0)");shade.addColorStop(1,"rgba(5,15,35,.48)");
 g.fillStyle=shade;g.fillRect(0,0,512,512);
 return T.t;
}
const earthMaps=[earthTexture(0),earthTexture(1),earthTexture(2)];

const glowTex=(()=>{
 const T=texCanvas(128,128),g=T.g;
 const gr=g.createRadialGradient(64,64,0,64,64,64);
 gr.addColorStop(0,"rgba(255,255,245,1)");gr.addColorStop(.16,"rgba(255,250,218,1)");
 gr.addColorStop(.3,"rgba(255,224,133,.9)");gr.addColorStop(.52,"rgba(255,174,71,.38)");
 gr.addColorStop(1,"rgba(255,145,45,0)");
 g.fillStyle=gr;g.fillRect(0,0,128,128);return T.t;
})();

const R=1.36;
function surface(u,v,offset=.04){
 const z=Math.sqrt(Math.max(.02,1-u*u-v*v));
 return new THREE.Vector3(u*R,v*R+.12, .16+z*.48+offset);
}
const globeGeo=new THREE.SphereGeometry(1,48,32,0,Math.PI*2,0,Math.PI);
{
 // Build a front-facing dome with planar UVs.
}
const dome=(()=>{
 const pos=[],uv=[],idx=[];const rings=24,segs=64;
 pos.push(0,.12,.16+.48);uv.push(.5,.5);
 for(let i=1;i<=rings;i++){
   const rr=i/rings;
   for(let j=0;j<segs;j++){
     const a=j/segs*Math.PI*2,u=Math.cos(a)*rr,v=Math.sin(a)*rr;
     const p=surface(u,v,0);pos.push(p.x,p.y,p.z);uv.push((u+1)/2,(v+1)/2);
   }
 }
 for(let j=0;j<segs;j++){const n=(j+1)%segs;idx.push(0,1+j,1+n);}
 for(let i=1;i<rings;i++)for(let j=0;j<segs;j++){
   const n=(j+1)%segs;
   const a=1+(i-1)*segs+j,b=1+(i-1)*segs+n,c=1+i*segs+j,d=1+i*segs+n;
   idx.push(a,c,b,b,c,d);
 }
 const geo=new THREE.BufferGeometry();
 geo.setAttribute("position",new THREE.Float32BufferAttribute(pos,3));
 geo.setAttribute("uv",new THREE.Float32BufferAttribute(uv,2));
 geo.setIndex(idx);geo.computeVertexNormals();return geo;
})();

function roundedShape(w,h,r){
 const s=new THREE.Shape(),x=-w/2,y=-h/2;
 s.moveTo(x+r,y);s.lineTo(x+w-r,y);s.quadraticCurveTo(x+w,y,x+w,y+r);
 s.lineTo(x+w,y+h-r);s.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
 s.lineTo(x+r,y+h);s.quadraticCurveTo(x,y+h,x,y+h-r);
 s.lineTo(x,y+r);s.quadraticCurveTo(x,y,x+r,y);return s;
}
const outerGeo=new THREE.ExtrudeGeometry(roundedShape(3.22,3.28,.15),{depth:.2,bevelEnabled:true,bevelSize:.055,bevelThickness:.055,bevelSegments:2,curveSegments:8});
const innerGeo=new THREE.ShapeGeometry(roundedShape(2.99,3.05,.09),12);

const world=new THREE.Group();scene.add(world);
const panels=[];
for(let f=0;f<3;f++){
 const g=new THREE.Group();world.add(g);
 const body=mesh(outerGeo,0xfff0d1,g,0,0,-.2);
 const inner=mesh(innerGeo,0x392b40,g,0,0,.065);
 inner.castShadow=false;
 for(let j=0;j<9;j++){
   const x=-1.28+j*.32;
   box(g,.16,.105,.025,0xe9d4b0,x,1.535,.09);
   box(g,.16,.105,.025,0xe9d4b0,x,-1.535,.09);
 }
 const em=new THREE.MeshBasicMaterial({map:earthMaps[0],side:THREE.DoubleSide});
 const earth=mesh(dome,em,g);earth.castShadow=false;earth.receiveShadow=false;
 const ring=mesh(new THREE.TorusGeometry(R+.025,.045,8,64),0x6eb9b5,g,0,.12,.17);
 // Number medallion on the upper left corner.
 const badge=cyl(g,.27,.27,.12,0x542b55,0,0,0,32);
 badge.rotation.x=Math.PI/2;badge.position.set(-1.32,1.35,.28);
 const L=texCanvas(128,128);
 L.g.fillStyle="#fff1d6";L.g.font="700 88px Space Grotesk, sans-serif";L.g.textAlign="center";L.g.textBaseline="middle";L.g.fillText(String(f+1),64,67);
 const label=mesh(new THREE.PlaneGeometry(.43,.43),new THREE.MeshBasicMaterial({map:L.t,transparent:true,depthWrite:false}),g,-1.32,1.35,.355);
 label.castShadow=false;
 const features=new THREE.Group();g.add(features);
 panels.push({g,earth,em,features,base:new THREE.Vector3(),ring});
}

// Mascot stands on a round projector platform.
const guide=new THREE.Group();world.add(guide);
const mascot=makeAgentFigure({scale:1});
guide.add(mascot.root);
const mb=new THREE.Box3().setFromObject(mascot.root);
const mh=Math.max(.1,mb.max.y-mb.min.y);
mascot.root.scale.setScalar(2.65/mh);
const pedestal=new THREE.Group();world.add(pedestal);
cyl(pedestal,1.12,1.25,.55,0x542b55,0,-.275,0,40);
cyl(pedestal,1.16,1.16,.08,0xe6b85f,0,-.02,0,40);
const ringFloor=mesh(new THREE.TorusGeometry(.94,.025,8,48),0x542b55,pedestal,0,.025,0);ringFloor.rotation.x=Math.PI/2;

// A little camera prop beside the guide is omitted to keep the silhouette clean.
let acts=[];
let elapsed=0;
function act(name,dur=1.1){
 acts=name==="hop"
 ?[{name:"hop",t0:elapsed,dur:dur*.8,from:[0,0,0],to:[0,0,0],h:.42}]
 :[{name,t0:elapsed,dur}];
}

// Tutorial arrow.
const arrow=new THREE.Group();scene.add(arrow);
const arrowMat=new THREE.MeshBasicMaterial({color:0x3c123f,depthTest:false,transparent:true});
const cone=mesh(new THREE.ConeGeometry(.17,.32,4),arrowMat,arrow,0,0,0);cone.rotation.z=Math.PI;
box(arrow,.12,.25,.12,arrowMat,0,.25,0);
arrow.traverse(o=>{o.renderOrder=20;o.castShadow=false;});

// Effects.
const effects=[];
const sparkGeo=new THREE.OctahedronGeometry(1,0);
function burst(position,good=true){
 const colors=good?[0xffc94a,0xfff4d6,0x3e9c91,0xe87543]:[0xd95345,0x713b55];
 const n=low?10:(good?30:14);
 for(let i=0;i<n;i++){
   const m=new THREE.MeshBasicMaterial({color:colors[i%colors.length],transparent:true,depthWrite:false});
   const o=new THREE.Mesh(sparkGeo,m);o.position.copy(position);o.scale.setScalar(.045+Math.random()*.07);scene.add(o);
   const a=Math.random()*Math.PI*2,sp=1.2+Math.random()*2.5;
   effects.push({o,v:new THREE.Vector3(Math.cos(a)*sp,Math.sin(a)*sp+1,1+Math.random()*2),life:0,max:.65+Math.random()*.5,type:"spark"});
 }
}
function ripple(f,u,v,good){
 const material=new THREE.MeshBasicMaterial({color:good?0x8dffc1:0xff695c,transparent:true,side:THREE.DoubleSide,depthTest:false});
 const o=new THREE.Mesh(new THREE.RingGeometry(.25,.33,48),material);
 o.position.copy(surface(u,v,.12));panels[f].g.add(o);o.renderOrder=15;
 effects.push({o,life:0,max:.85,type:"ring"});
}
let traces=[];
function clearTraces(){
 for(const t of traces){world.remove(t);t.geometry.dispose();t.material.dispose();}
 traces=[];
}
function makeTraces(feature){
 clearTraces();
 for(let f=0;f<2;f++){
   const a=panels[f],b=panels[f+1];
   const p=surface(feature.pos[f][0],feature.pos[f][1],.2).add(a.g.position);
   const q=surface(feature.pos[f+1][0],feature.pos[f+1][1],.2).add(b.g.position);
   const mid=p.clone().lerp(q,.5);mid.z+=1.4;mid.y+=.35;
   const curve=new THREE.QuadraticBezierCurve3(p,mid,q);
   const t=new THREE.Mesh(new THREE.TubeGeometry(curve,32,.035,6,false),new THREE.MeshBasicMaterial({color:0x3d9d83,transparent:true,opacity:.95,depthTest:false}));
   t.renderOrder=12;world.add(t);traces.push(t);
 }
}

// Game state.
let S;
let roundStart=0, transitionUntil=0, shakeUntil=0, payoffUntil=0;
let currentFeatures=[];
let clockStarted=false;
let pending=null;
const history=[];

function positions(){
 // Five well-separated spots; shuffle every film.
 return Array.from({length:5},(_,i)=>{
   const a=Math.PI/2+i*Math.PI*2/5;
   return [Math.cos(a)*.61,Math.sin(a)*.61];
 });
}
function makeFeatures(level,first=false){
 const slots=shuffle(positions().map((p,i)=>i));
 const pts=positions();
 const jitter=()=> (rnd()-.5)*.07;
 const P=slots.map(i=>{const p=pts[i];return [clamp(p[0]+jitter(),-.7,.7),clamp(p[1]+jitter(),-.7,.7)];});
 if(first){
   // Obvious upper-left starting flash, with a contrasting steady light.
   const idx=pts.findIndex(p=>p[0]<-.4 && p[1]>0);
   const k=P.findIndex(p=>Math.hypot(p[0]-pts[idx][0],p[1]-pts[idx][1])<.1);
   if(k>0)[P[0],P[k]]=[P[k],P[0]];
 }
 const out=[{type:"target",values:[1,.43,0],pos:[P[0],P[0],P[0]]}];
 let k=1;
 for(const type of LEVELS[level].types){
   if(type==="steady"){const p=P[k++];out.push({type,values:[.9,.9,.9],pos:[p,p,p]});}
   if(type==="moving"){const p=P[k++],q=P[k++];const flip=rnd()<.5;
     out.push({type,values:[.95,.8,.65],pos:flip?[q,p,q]:[p,q,p]});}
   if(type==="growing"){const p=P[k++];out.push({type,values:[.2,.6,1],pos:[p,p,p]});}
   if(type==="late"){const p=P[k++];out.push({type,values:[0,0,1],pos:[p,p,p]});}
 }
 return out;
}
function clearFeatures(){
 for(const p of panels){
   for(const o of [...p.features.children]){
     p.features.remove(o);
     if(o.material)o.material.dispose();
   }
 }
}
function renderFeatures(){
 clearFeatures();
 const map=earthMaps[(S.level+S.found+S.roundVariant)%earthMaps.length];
 const size=LEVELS[S.level].size;
 panels.forEach((p,f)=>{
   p.em.map=map;p.em.needsUpdate=true;
   currentFeatures.forEach((ft,i)=>{
     const val=ft.values[f];if(val<=0)return;
     const material=new THREE.SpriteMaterial({map:glowTex,transparent:true,opacity:.35+.65*val,depthTest:false,depthWrite:false,toneMapped:false});
     const sp=new THREE.Sprite(material);
     sp.position.copy(surface(ft.pos[f][0],ft.pos[f][1],.1));
     const sc=R*size*2.25*(.45+.55*val);
     sp.scale.set(sc,sc,1);sp.renderOrder=8;
     p.features.add(sp);
   });
 });
}
function newRound(){
 clearTraces();
 const first=S.level===0&&S.found===0&&!S.tutorialDone;
 S.tutorial=first;
 S.roundVariant=Math.floor(rnd()*3);
 currentFeatures=makeFeatures(S.level,first);
 roundStart=elapsed;
 S.phase="play";
 renderFeatures();
 hud();
}
function hud(){
 if(!S)return;
 const L=LEVELS[S.level];
 $("level").textContent="Level "+(S.level+1)+"/3";
 $("found").textContent="Found "+S.found+"/"+L.goal;
 $("lives").innerHTML=Array.from({length:L.lives},(_,i)=>i<S.lives?"♥":"♡").join("");
 $("lives").setAttribute("aria-label",S.lives+" lives left");
 $("score").textContent=S.score+" pts";
 $("timerFill").style.transform="scaleX("+clamp(S.time/L.time)+")";
 document.querySelectorAll("[data-level]").forEach(b=>b.classList.toggle("active",Number(b.dataset.level)===S.level));
}
function feedback(text,tone="neutral"){
 $("feedbackText").textContent=text;
 $("ficon").textContent=tone==="good"?"✓":tone==="bad"?"✕":"↓";
 const el=$("feedback");el.className="feedback "+tone;
 void el.offsetWidth;el.classList.add("pop");
}
function closeDialogs(){
 document.querySelectorAll("dialog[open]").forEach(d=>d.close());
}
function startLevel(i,keep=false){
 closeDialogs();
 const score=keep&&S?S.score:0;
 const total=keep&&S?S.total:0;
 const marks=keep&&S?S.marks.slice():[];
 S={level:i,found:0,lives:LEVELS[i].lives,score,levelStartScore:score,total,levelStartTotal:total,marks,
    time:LEVELS[i].time,combo:0,mistakes:0,phase:"play",tutorialDone:false,roundVariant:0,firstResult:null,startedAt:elapsed};
 pending=null;clockStarted=false;
 $("captureEnd").classList.remove("show");
 newRound();
 const intros=[
 "Compare photos 1, 2 and 3. Tap the light that fades.",
 "Some lights move between photos. Find the one fading in place.",
 "Smaller flash now. Watch for lights that grow or appear late."
 ];
 feedback(intros[i]);
}
function lose(reason){
 if(S.phase==="over"||S.phase==="won")return;
 S.phase="over";pending=null;
 S.marks.push("✕");
 NLA.outcome("lose");hud();
 showResult(false,reason);
}
function wrong(reason,f,u,v,point){
 S.lives--;S.mistakes++;S.combo=0;
 S.score=Math.max(S.levelStartScore,S.score-25);
 if(S.firstResult===null)S.firstResult=elapsed-S.startedAt;
 NLA.feedback("bad");
 feedback(reason,"bad");
 shakeUntil=elapsed+.38;
 if(f>=0)ripple(f,u,v,false);
 if(point)burst(point,false);
 act("wave",.55);
 hud();
 if(S.lives<=0)lose("Out of lives. "+reason);
}
function choose(i,f=0){
 if(!S||S.phase!=="play")return;
 clockStarted=true;
 const ft=currentFeatures[i];if(!ft)return;
 // Evaluate the observed brightness sequence and spatial alignment.
 const [a,b,c]=ft.values;
 const fixed=ft.pos.every(p=>Math.hypot(p[0]-ft.pos[0][0],p[1]-ft.pos[0][1])<.001);
 const ok=a>b&&b>c&&c===0&&fixed;
 const fi=(ft.frameIndex!==undefined)?ft.frameIndex:f;
 let frame=clamp(f,0,2);
 if(ft.values[frame]===0&&ft.type!=="target")frame=ft.values.findIndex(v=>v>0);
 const [u,v]=ft.pos[frame];
 world.updateMatrixWorld(true);
 const point=panels[frame].g.localToWorld(surface(u,v,.15));
 if(!ok){
   const reasons={
    steady:"That light stays bright in every photo. Find one that fades.",
    moving:"That light moves between photos. Find a flash that stays put.",
    growing:"That light grows brighter. Find the one that fades away.",
    late:"That light appears only at the end. Find one that fades."
   };
   wrong(reasons[ft.type],frame,u,v,point);return;
 }
 S.found++;S.total++;S.combo++;S.tutorialDone=true;S.tutorial=false;
 if(S.firstResult===null)S.firstResult=elapsed-S.startedAt;
 const quick=Math.max(0,Math.round(50-(elapsed-roundStart)*5));
 const gain=100+quick+(S.combo-1)*25;
 S.score+=gain;
 NLA.feedback("good");
 feedback("Found it! Bright, dim, gone in the same spot. +"+gain,"good");
 for(let k=0;k<3;k++)ripple(k,ft.pos[k][0],ft.pos[k][1],true);
 burst(point,true);makeTraces(ft);
 act("hop",1.1);
 payoffUntil=elapsed+.85;
 hud();
 if(S.found>=LEVELS[S.level].goal){
   S.phase="won";
   const stars=S.mistakes===0?3:S.mistakes===1?2:1;
   S.stars=stars;
   S.score+=S.lives*25;
   S.marks.push("★".repeat(stars));
   hud();
   pending={at:elapsed+(CAPTURE?.9:1.0),fn:()=>{NLA.outcome("win");showResult(true);}};
 }else{
   S.phase="transition";
   pending={at:elapsed+.95,fn:()=>{NLA.play&&NLA.play("whoosh");newRound();}};
 }
}
function showResult(won,reason=""){
 const L=LEVELS[S.level],final=won&&S.level===2;
 $("resultKicker").textContent=won?(final?"Archive complete":"Level "+(S.level+1)+" complete"):"Film lost · Level "+(S.level+1);
 $("resultTitle").textContent=won?(final?"You found the lost flashes!":"Flash found on film!"):"This film got away.";
 $("resultBody").textContent=won?(final?"Bright, dim, gone. You followed the same clue across every photo.":"Next roll: more decoy lights, and a smaller flash."):reason;
 $("rFound").textContent=S.found+"/"+L.goal;
 $("rScore").textContent=S.score;
 $("rStars").textContent=won?S.stars+"/3":"0/3";
 $("resultTie").textContent="You found "+S.total+" fading "+(S.total===1?"flash":"flashes")+" in this run"+(won?" with "+S.mistakes+" wrong "+(S.mistakes===1?"tap":"taps")+" on this level.":".");
 const actions=$("resultActions");actions.replaceChildren();
 const add=(label,cls,fn)=>{const b=document.createElement("button");b.type="button";b.className=cls;b.textContent=label;b.addEventListener("click",fn);actions.append(b);return b;};
 if(won&&!final)add("Next level","primary",()=>startLevel(S.level+1,true));
 else if(won&&final)add("Play again","primary",()=>startLevel(0));
 else{
   add("Retry level","primary",()=>{
     const i=S.level,score=S.levelStartScore,total=S.levelStartTotal,marks=S.marks.slice(0,-1);
     startLevel(i);S.score=score;S.levelStartScore=score;S.total=total;S.levelStartTotal=total;S.marks=marks;hud();
   });
   add("Try big flashes","secondary",()=>startLevel(0));
 }
 if(won&&!final){
   // One short alternative on the first level lets players try the harder archive.
 } 
 add("Share score","secondary",async()=>{
   const text="Lost Flash | NeuralLoot\n"+S.marks.join(" | ")+"\n"+S.score+" pts · "+S.total+" flashes found\n"+location.origin+location.pathname;
   const ta=$("shareText");ta.value=text;ta.style.display="block";ta.select();
   try{await navigator.clipboard.writeText(text);}catch(e){}
 });
 $("shareText").style.display="none";
 if(!CAPTURE)$("result").showModal();
}

// Pointer input: project the same visible clues used by the renderer.
const raycaster=new THREE.Raycaster();
function screenOf(f,u,v){
 world.updateMatrixWorld(true);camera.updateMatrixWorld(true);
 const p=panels[f].g.localToWorld(surface(u,v,.1)).project(camera);
 const r=canvas.getBoundingClientRect();
 return {x:r.left+(p.x+1)*r.width/2,y:r.top+(1-p.y)*r.height/2};
}
function tapAt(clientX,clientY){
 if(!S||S.phase!=="play"||document.querySelector("dialog[open]"))return;
 const rect=canvas.getBoundingClientRect();
 const nd=new THREE.Vector2((clientX-rect.left)/rect.width*2-1,-(clientY-rect.top)/rect.height*2+1);
 clockStarted=true;
 world.updateMatrixWorld(true);camera.updateMatrixWorld(true);
 raycaster.setFromCamera(nd,camera);
 let hitFrame=-1,hitPoint=null;
 for(let f=0;f<3;f++){
   const p=panels[f].g;
   const plane=new THREE.Plane().setFromNormalAndCoplanarPoint(new THREE.Vector3(0,0,1),p.localToWorld(new THREE.Vector3(0,0,.65)));
   const hit=raycaster.ray.intersectPlane(plane,new THREE.Vector3());
   if(hit){const l=p.worldToLocal(hit.clone());if(Math.abs(l.x)<1.66&&Math.abs(l.y)<1.69){hitFrame=f;hitPoint=l;}}
 }
 if(hitFrame>=0){
   const u=hitPoint.x/R,v=(hitPoint.y-.12)/R;
   let best=-1,bd=Infinity;
   currentFeatures.forEach((ft,i)=>{
     if(ft.values[hitFrame]===0&&ft.type!=="target")return;
     const p=ft.pos[hitFrame],d=Math.hypot(p[0]-u,p[1]-v);
     if(d<bd){bd=d;best=i;}
   });
   if(best>=0&&bd<=.34){choose(best,hitFrame);return;}
   const wp=panels[hitFrame].g.localToWorld(surface(clamp(u,-.7,.7),clamp(v,-.7,.7),.15));
   wrong("No flash there. Tap the light that fades across photos.",hitFrame,clamp(u,-.7,.7),clamp(v,-.7,.7),wp);
   return;
 }
 // Tapping the guide is harmless; it is not part of the film.
 raycaster.setFromCamera(nd,camera);
 if(raycaster.intersectObject(guide,true).length){
   NLA.feedback("neutral");act("point",1.2);feedback("Look from photo 1 to photo 3. Which light fades?", "neutral");return;
 }
 wrong("That is outside the film. Tap a fading light on a photo.",-1,0,0,null);
}
canvas.addEventListener("pointerdown",e=>{
 if(e.button!==0&&e.pointerType==="mouse")return;
 e.preventDefault();tapAt(e.clientX,e.clientY);
});
// Keyboard: focus stays on the canvas; arrow keys move a visible selection, Enter selects.
canvas.tabIndex=0;
let keyIndex=0,keyUsed=false;
const keyRing=new THREE.Mesh(new THREE.RingGeometry(.29,.35,40),new THREE.MeshBasicMaterial({color:0xffffff,side:THREE.DoubleSide,depthTest:false,transparent:true}));
keyRing.renderOrder=19;keyRing.visible=false;
canvas.addEventListener("keydown",e=>{
 if(!S||S.phase!=="play")return;
 if(["ArrowRight","ArrowDown","ArrowLeft","ArrowUp"].includes(e.key)){
   e.preventDefault();keyUsed=true;
   keyIndex=(keyIndex+(e.key==="ArrowLeft"||e.key==="ArrowUp"?-1:1)+currentFeatures.length)%currentFeatures.length;
   NLA.feedback("neutral");
 }else if(e.key==="Enter"||e.key===" "){
   e.preventDefault();choose(keyIndex%currentFeatures.length,0);
 }
});

$("restart").addEventListener("click",()=>startLevel(0));
document.querySelectorAll("[data-level]").forEach(b=>b.addEventListener("click",()=>startLevel(Number(b.dataset.level))));
$("notesBtn").addEventListener("click",()=>$("notes").showModal());
$("closeNotes").addEventListener("click",()=>$("notes").close());

// Responsive framing.
let viewW=1,viewH=1,layout="",camDist=20;
const look=new THREE.Vector3();
let camYaw=0;
function resize(){
 const r=stage.getBoundingClientRect();viewW=Math.max(1,r.width);viewH=Math.max(1,r.height);
 renderer.setSize(viewW,viewH,false);
 camera.aspect=viewW/viewH;
 let bw,bh;
 if(camera.aspect>=1.65){
   layout="row";
   panels.forEach((p,i)=>p.base.set((i-1)*3.48,4.15,Math.abs(i-1)*-.12));
   guide.position.set(0,.03,1.5);
   // The row layout places the guide in front below the film.
   panels.forEach(p=>p.base.y=4.45);
   guide.scale.setScalar(.83);pedestal.scale.setScalar(.83);
   pedestal.position.copy(guide.position);
   look.set(0,3.0,0);bw=10.65;bh=6.65;
 }else if(camera.aspect>=1.08){
   layout="widegrid";
   // Three photos across the top is too wide; use a row and shrink vertical demands.
   panels.forEach((p,i)=>p.base.set((i-1)*3.40,4.25,(i===1?-.1:0)));
   guide.position.set(0,.02,1.0);
   guide.scale.setScalar(1);pedestal.scale.setScalar(1);
   pedestal.position.copy(guide.position);
   // Put two photos above and balance the bottom row.
   layout="grid";
 } 
 if(camera.aspect<1.65){
   panels[0].base.set(-1.75,5.05,0);
   panels[1].base.set(1.75,5.05,0);
   panels[2].base.set(-1.75,1.58,.05);
   guide.position.set(1.72,.05,.45);
   guide.scale.setScalar(1.08);pedestal.scale.setScalar(1.08);
   pedestal.position.copy(guide.position);
   look.set(0,3.12,0);bw=7.05;bh=7.35;
 }
 const vfov=THREE.MathUtils.degToRad(camera.fov);
 const hfov=2*Math.atan(Math.tan(vfov/2)*camera.aspect);
 camDist=Math.max((bh/2)/Math.tan(vfov/2),(bw/2)/Math.tan(hfov/2))*1.055+.5;
 camera.updateProjectionMatrix();
 panels.forEach(p=>p.g.position.copy(p.base));
}
new ResizeObserver(resize).observe(stage);
window.addEventListener("resize",resize);

let last=performance.now(),raf=0,frameSamples=0,frameTime=0,fps=60;
let manual=false;
const tmp=new THREE.Vector3();
function update(dt){
 elapsed+=dt;
 if(pending&&elapsed>=pending.at){const p=pending;pending=null;p.fn();}
 if(S&&S.phase==="play"&&clockStarted&&!document.querySelector("dialog[open]")){
   const before=S.time;
   S.time-=dt*SPEED;
   if(before>5&&S.time<=5)NLA.play&&NLA.play("alarm");
   if(S.time<=0){
     S.time=0;NLA.feedback("bad");feedback("Time ran out. Compare the same spot in each photo.","bad");
     lose("Time ran out before you found every fading flash.");
   }
   hudTimer();
 }
 const ambient=reduced?0:1;
 panels.forEach((p,i)=>{
   const age=elapsed-roundStart;
   const enter=reduced?1:back((age-i*.055)/.55);
   const from=(i%2===0?-1:1);
   p.g.position.copy(p.base);
   if(S.roundStarted!==0){
     // New film slides in gently; the very first frame is already readable in capture.
   }
   const initial=S.level===0&&S.found===0&&!clockStarted&&roundStart<.05;
   if(!initial && !(CAPTURE&&elapsed<.2)){
     p.g.position.y+=(1-enter)*(i===2?-1.1:1.1);
     p.g.position.z-=(1-clamp(enter))*.8;
   }
   const successful=S.phase==="transition"||S.phase==="won";
   if(successful&&!reduced){
     const k=clamp((payoffUntil-elapsed)/.85);
     p.g.position.y+=Math.sin(k*Math.PI)*.16;
   }
   const shake=elapsed<shakeUntil&&!reduced?Math.sin((shakeUntil-elapsed)*75)*.055:0;
   p.g.position.x+=shake;
   p.g.position.y+=Math.sin(elapsed*1.35+i*.9)*.035*ambient;
   p.g.rotation.y=(layout==="row"?(1-i)*.07:(i===1?-.045:.045))+Math.sin(elapsed*.8+i)*.012*ambient;
   p.g.rotation.z=(i===1?-.012:(i===0?.012:-.012));
 });

 // Guide animation: wrap the character because pose() resets its internal root.
 mascot.pose(elapsed,acts);
 guide.rotation.y=layout==="row"?0:-.18;
 if(!reduced)guide.rotation.y+=Math.sin(elapsed*.9)*.045;

 capsule.position.set(4.85+Math.sin(elapsed*.35)*.35*ambient,5.8+Math.sin(elapsed*.7)*.25*ambient,-3.1);
 capsule.rotation.y=.4+Math.sin(elapsed*.4)*.3*ambient;
 reels.forEach((r,i)=>r.rotation.z=elapsed*(i?-.25:.2)*ambient);

 arrow.visible=!!(S.tutorial&&S.phase==="play");
 if(arrow.visible){
   const p=currentFeatures[0].pos[0];
   world.updateMatrixWorld(true);
   // Point upward from below, avoiding overlap with the neighboring header.
   arrow.position.copy(panels[0].g.localToWorld(surface(p[0],p[1],.3)));
   arrow.position.x+=.58;
   arrow.position.y-=.08;
   arrow.rotation.z=-Math.PI/2;
   arrow.position.x+=(Math.sin(elapsed*6)+1)*.055*ambient;
   arrow.scale.setScalar(.85);
 }
 if(keyUsed&&S.phase==="play"){
   const ft=currentFeatures[keyIndex%currentFeatures.length];
   let f=ft.values.findIndex(v=>v>0);
   if(keyRing.parent!==panels[f].g)panels[f].g.add(keyRing);
   keyRing.position.copy(surface(ft.pos[f][0],ft.pos[f][1],.16));keyRing.visible=true;
 }else keyRing.visible=false;

 for(let i=effects.length-1;i>=0;i--){
   const e=effects[i];e.life+=dt;
   const k=e.life/e.max;
   if(k>=1){e.o.parent&&e.o.parent.remove(e.o);e.o.material.dispose();if(e.type==="ring")e.o.geometry.dispose();effects.splice(i,1);continue;}
   e.o.material.opacity=1-k;
   if(e.type==="spark"){e.v.y-=4.5*dt;e.o.position.addScaledVector(e.v,dt);e.o.rotation.x+=dt*4;e.o.rotation.y+=dt*3;}
   else e.o.scale.setScalar(1+ease(k)*1.25);
 }

 // Smooth camera drift and a brief push-in on a correct discovery.
 const push=elapsed<payoffUntil?Math.sin(clamp((payoffUntil-elapsed)/.85)*Math.PI):0;
 let targetYaw=CAPTURE?Math.sin(elapsed*.32)*.075:.035*Math.sin(elapsed*.25);
 let targetDist=camDist*(1-(reduced?0:push*.035));
 if(CAPTURE){
   // Distinct framings for the recording: opening, closer middle, angled later level.
   if(S.level===1){targetYaw=-.12+Math.sin(elapsed*.4)*.035;targetDist=camDist*.96;}
   if(S.level===2){targetYaw=.13+Math.sin(elapsed*.4)*.035;targetDist=camDist*1.02;}
 }
 if(reduced)targetYaw=0;
 camYaw+=(targetYaw-camYaw)*(1-Math.exp(-dt*2.5));
 tmp.set(look.x+Math.sin(camYaw)*targetDist,look.y+1.15+(push*.1),Math.cos(camYaw)*targetDist);
 if(!camera.userData.ready){camera.position.copy(tmp);camera.userData.ready=true;}
 else camera.position.lerp(tmp,1-Math.exp(-dt*5));
 camera.lookAt(look);
}
let lastHudTime="";
function hudTimer(){
 $("timerFill").style.transform="scaleX("+clamp(S.time/LEVELS[S.level].time)+")";
}
function loop(now){
 raf=0;if(document.hidden)return;
 const raw=Math.max(0,(now-last)/1000);last=now;
 const dt=Math.min(raw,.05);
 if(!manual){update(dt);renderer.render(scene,camera);}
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

resize();
startLevel(0);
act("wave",1.6);

// Test and recording hooks use the same game decisions as pointer input.
window.__lf={
 state:()=>({...S,layout,fps:Math.round(fps),low,elapsed,features:currentFeatures.map(f=>({type:f.type,values:f.values,pos:f.pos}))}),
 startLevel:(i,keep=false)=>startLevel(i,keep),
 point:(kind="target",f=0)=>{
   const ft=currentFeatures.find(x=>kind==="target"?x.type==="target":kind==="decoy"?x.type!=="target":x.type===kind)||currentFeatures[0];
   if(ft.values[f]===0&&ft.type!=="target")f=ft.values.findIndex(v=>v>0);
   return screenOf(f,ft.pos[f][0],ft.pos[f][1]);
 },
 choose:(kind="target",f=0)=>{
   const i=currentFeatures.findIndex(x=>kind==="target"?x.type==="target":kind==="decoy"?x.type!=="target":x.type===kind);
   if(i>=0)choose(i,f);
 },
 caption:(title)=>{ $("goal").textContent=title; },
 end:()=>{closeDialogs();S.phase="won";$("captureEnd").classList.add("show");act("hop",1.3);},
 mascot:()=>{
   const b=new THREE.Box3().setFromObject(guide);
   return {min:b.min.toArray(),max:b.max.toArray(),screen:guide.position.clone().add(new THREE.Vector3(0,1.4,0)).project(camera).toArray()};
 },
 setCameraCut:(yaw)=>{camYaw=yaw;}
};
raf=requestAnimationFrame(loop);
