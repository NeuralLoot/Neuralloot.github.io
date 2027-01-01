import * as THREE from "three";
import { makeAgentFigure } from "./kit/mascot/agent.js";

const $ = id => document.getElementById(id);
const params = new URLSearchParams(location.search);
const CAPTURE = params.get("capture") === "1";
const SEED_INIT = params.has("seed") ? (Number(params.get("seed")) >>> 0) : ((Date.now() ^ (Math.random() * 1e9)) >>> 0);
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
if (CAPTURE) document.body.classList.add("capture");

let rngState = SEED_INIT || 42;
function rnd() {
  rngState = (rngState + 0x6D2B79F5) >>> 0;
  let t = rngState;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const easeOut = x => 1 - Math.pow(1 - clamp(x), 3);

// --- Audio setup (CC0 cyber pack; distinct from Dec 30 nature pack) ---
const NLA = window.NLAudio || null;
let audioUnlocked = false;
function initAudio() {
  if (!NLA) return;
  try {
    if (typeof NLA.init === "function") NLA.init({ pack: "cyber", button: false });
    if (typeof NLA.usePack === "function") NLA.usePack("cyber", "a");
  } catch (e) {}
  syncSoundBtn();
}
function unlockAudio() {
  if (audioUnlocked || !NLA) return;
  audioUnlocked = true;
  try {
    if (typeof NLA.unlock === "function") NLA.unlock();
    if (typeof NLA.music === "function") NLA.music("music_cyber_a");
  } catch (e) {}
  syncSoundBtn();
}
function syncSoundBtn() {
  const btn = $("soundBtn");
  if (!btn) return;
  const muted = NLA && typeof NLA.state === "function" ? !!NLA.state().muted : false;
  btn.textContent = muted ? "🔇 Muted" : "🔊 Sound";
  btn.setAttribute("aria-pressed", muted ? "true" : "false");
}
function playFeedback(ok) {
  if (!NLA) return;
  try { NLA.feedback(ok ? "good" : "bad"); } catch (e) {}
}
function playSfx(name) {
  if (!NLA) return;
  try { NLA.sfx(name); } catch (e) {}
}
function playOutcome(won) {
  if (!NLA) return;
  try { NLA.outcome(won ? "win" : "lose"); } catch (e) {}
}
initAudio();

const SHIFTS = [
  {
    id: 0,
    label: "SHIFT 1 / 3 · DEC 24 SANDBOX",
    timeLimit: 8.5,
    packets: [
      { id: 101, target: "HYDROGEN", threat: false, badge: "MFA VERIFIED", badgeTone: "ok", origin: "CORP VPN", originTone: "ok", action: "RUN EVAL", actionTone: "ok", reasonOk: "Cleared! Verified staff evaluation docked safely.", reasonBad: "False alarm! Valid MFA engineer locked out of test lab." },
      { id: 102, target: "CARBON", threat: true, badge: "STOLEN TOKEN", badgeTone: "bad", origin: "EXT PROXY", originTone: "bad", action: "COPY CODE", actionTone: "bad", reasonOk: "Blocked! Hijacked token tried to copy Carbon code.", reasonBad: "BREACH! External proxy copied Carbon model code!" },
      { id: 103, target: "HYDROGEN", threat: true, badge: "REUSED SESSION", badgeTone: "bad", origin: "UNKNOWN IP", originTone: "bad", action: "BULK EXPORT", actionTone: "bad", reasonOk: "Blocked! Reused session caught before bulk export.", reasonBad: "BREACH! Reused session exfiltrated Hydrogen files!" },
      { id: 104, target: "CARBON", threat: false, badge: "MFA VERIFIED", badgeTone: "ok", origin: "TEST RUNNER", originTone: "ok", action: "READ METRICS", actionTone: "ok", reasonOk: "Cleared! Automated test runner logged latency metrics.", reasonBad: "False alarm! Legitimate CI test runner was blocked." }
    ]
  },
  {
    id: 1,
    label: "SHIFT 2 / 3 · DEC 25 HOLIDAY SURGE",
    timeLimit: 6.8,
    packets: [
      { id: 201, target: "HYDROGEN", threat: true, badge: "STAFF ID #419", badgeTone: "neutral", origin: "03:14 AM · EXT", originTone: "bad", action: "COPY CODE", actionTone: "bad", reasonOk: "Blocked! Spoofed holiday staff badge caught copying code.", reasonBad: "BREACH! Hijacked employee credential copied Hydrogen code!" },
      { id: 202, target: "CARBON", threat: false, badge: "ON-CALL + MFA", badgeTone: "ok", origin: "CORP SSO", originTone: "ok", action: "HEALTH CHECK", actionTone: "ok", reasonOk: "Cleared! On-call engineer ran routine uptime check.", reasonBad: "False alarm! On-call engineer blocked during holiday watch." },
      { id: 203, target: "CARBON", threat: true, badge: "STAFF ID #802", badgeTone: "neutral", origin: "REUSED TOKEN", originTone: "bad", action: "DUMP REPO", actionTone: "bad", reasonOk: "Blocked! Reused employee token stopped at the gate.", reasonBad: "BREACH! Attacker used staff token to dump Carbon repo!" },
      { id: 204, target: "HYDROGEN", threat: false, badge: "MFA VERIFIED", badgeTone: "ok", origin: "SANDBOX CI", originTone: "ok", action: "BENCHMARK", actionTone: "ok", reasonOk: "Cleared! Scheduled benchmark ran cleanly on Hydrogen.", reasonBad: "False alarm! Verified benchmark suite interrupted." },
      { id: 205, target: "CARBON", threat: true, badge: "TEST KEY #12", badgeTone: "warn", origin: "TOR EXIT NODE", originTone: "bad", action: "EXFIL ZIP", actionTone: "bad", reasonOk: "Blocked! Tor exit node caught pulling compressed code.", reasonBad: "BREACH! Test key leaked Carbon archive through Tor!" }
    ]
  },
  {
    id: 2,
    label: "SHIFT 3 / 3 · AUTOMATED AGENT WAVE",
    timeLimit: 5.6,
    packets: [
      { id: 301, target: "HYDROGEN", threat: false, badge: "STAFF ID + MFA", badgeTone: "ok", origin: "02:40 AM · VPN", originTone: "warn", action: "READ LOGS", actionTone: "ok", reasonOk: "Cleared! Off-hours MFA engineer only read audit logs.", reasonBad: "False alarm! Verified off-hours audit was legitimate." },
      { id: 302, target: "CARBON", threat: true, badge: "STAFF ID #204", badgeTone: "neutral", origin: "UNVERIFIED IP", originTone: "bad", action: "EXFIL CODE", actionTone: "bad", reasonOk: "Blocked! Automated script riding a stolen staff ID.", reasonBad: "BREACH! Unverified IP exfiltrated Carbon source!" },
      { id: 303, target: "HYDROGEN", threat: true, badge: "SVC TOKEN", badgeTone: "warn", origin: "STALE COOKIE", originTone: "bad", action: "DISTILL API", actionTone: "bad", reasonOk: "Blocked! Stale cookie distillation scrape shut down.", reasonBad: "BREACH! Attacker ran high-rate distillation against Hydrogen!" },
      { id: 304, target: "CARBON", threat: false, badge: "MFA VERIFIED", badgeTone: "ok", origin: "CORP SSO", originTone: "ok", action: "PATCH EVAL", actionTone: "ok", reasonOk: "Cleared! Security patch verified cleanly on Carbon.", reasonBad: "False alarm! Security patch evaluation was blocked." },
      { id: 305, target: "HYDROGEN", threat: true, badge: "STAFF ID #911", badgeTone: "neutral", origin: "PROXY CHAIN", originTone: "bad", action: "CLONE REPO", actionTone: "bad", reasonOk: "Blocked! Proxy-chained repo clone terminated.", reasonBad: "BREACH! Hijacked badge cloned Hydrogen sandbox repo!" },
      { id: 306, target: "CARBON", threat: true, badge: "ADMIN SESSION", badgeTone: "warn", origin: "NO MFA · EXT", originTone: "bad", action: "BULK COPY", actionTone: "bad", reasonOk: "Blocked! Final wave stopped — vault held!", reasonBad: "BREACH! Unverified admin session copied Carbon code!" }
    ]
  }
];

const canvas = $("c");
const stage = $("stage");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b1526);
scene.fog = new THREE.FogExp2(0x0b1526, 0.024);

const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 80);
const camBasePos = new THREE.Vector3(-0.2, 5.6, 10.4);
const camLook = new THREE.Vector3(-0.25, 1.45, -1.4);
camera.position.copy(camBasePos);
camera.lookAt(camLook);

const hemi = new THREE.HemisphereLight(0xb8e2ff, 0x243652, 1.65);
scene.add(hemi);

const keyLight = new THREE.DirectionalLight(0xffffff, 2.15);
keyLight.position.set(5, 10, 7);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(1024, 1024);
keyLight.shadow.camera.near = 1;
keyLight.shadow.camera.far = 28;
keyLight.shadow.camera.left = -9;
keyLight.shadow.camera.right = 9;
keyLight.shadow.camera.top = 9;
keyLight.shadow.camera.bottom = -9;
scene.add(keyLight);

const mascotSpot = new THREE.PointLight(0xfff2d6, 3.8, 12);
mascotSpot.position.set(-1.9, 3.8, 3.4);
scene.add(mascotSpot);

const gateLight = new THREE.PointLight(0x2de2ff, 3.2, 11);
gateLight.position.set(0, 3.0, -0.8);
scene.add(gateLight);

const alarmLight = new THREE.PointLight(0xff2a55, 0, 14);
alarmLight.position.set(0, 4.2, -3.5);
scene.add(alarmLight);

const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(34, 34),
  new THREE.MeshStandardMaterial({ color: 0x15233b, roughness: 0.55, metalness: 0.3 })
);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);

const grid = new THREE.GridHelper(28, 28, 0x2c578a, 0x1b3454);
grid.position.y = 0.01;
scene.add(grid);

const runway = new THREE.Mesh(
  new THREE.BoxGeometry(2.6, 0.08, 11.2),
  new THREE.MeshStandardMaterial({ color: 0x1e3354, roughness: 0.38, metalness: 0.45 })
);
runway.position.set(0, 0.04, 0.8);
runway.receiveShadow = true;
scene.add(runway);

const runwayChevrons = [];
for (let i = 0; i < 8; i++) {
  const bar = new THREE.Mesh(
    new THREE.BoxGeometry(1.7, 0.02, 0.14),
    new THREE.MeshStandardMaterial({ color: 0x2de2ff, emissive: 0x2de2ff, emissiveIntensity: 0.7 })
  );
  bar.position.set(0, 0.095, 5.2 - i * 1.15);
  scene.add(bar);
  runwayChevrons.push(bar);
}

function makeCoreRack(x, colorHex, label) {
  const g = new THREE.Group();
  g.position.set(x, 0, -4.8);
  const chassis = new THREE.Mesh(
    new THREE.BoxGeometry(2.2, 4.4, 1.5),
    new THREE.MeshStandardMaterial({ color: 0x253c61, roughness: 0.35, metalness: 0.55 })
  );
  chassis.position.y = 2.2;
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  g.add(chassis);
  const coreMat = new THREE.MeshStandardMaterial({ color: colorHex, emissive: colorHex, emissiveIntensity: 1.35, roughness: 0.2, metalness: 0.1 });
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 3.2, 16), coreMat);
  core.position.set(0, 2.2, 0.45);
  g.add(core);
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.85, 0.055, 10, 32),
    new THREE.MeshStandardMaterial({ color: colorHex, emissive: colorHex, emissiveIntensity: 1.1 })
  );
  ring.position.set(0, 2.2, 0.45);
  g.add(ring);
  const tc = document.createElement("canvas");
  tc.width = 256; tc.height = 64;
  const ctx = tc.getContext("2d");
  ctx.fillStyle = "#08111f";
  ctx.fillRect(0, 0, 256, 64);
  ctx.strokeStyle = "#" + colorHex.toString(16).padStart(6, "0");
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 248, 56);
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 28px monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(label, 128, 34);
  const tex = new THREE.CanvasTexture(tc);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 0.5), new THREE.MeshBasicMaterial({ map: tex }));
  sign.position.set(0, 4.78, 0.78);
  g.add(sign);
  scene.add(g);
  return { group: g, core, coreMat, ring };
}
const rackHydrogen = makeCoreRack(-2.15, 0x2de2ff, "HYDROGEN");
const rackCarbon = makeCoreRack(2.15, 0xa78bfa, "CARBON");

const gateGroup = new THREE.Group();
gateGroup.position.set(0, 0, -0.8);
scene.add(gateGroup);
const pylonMat = new THREE.MeshStandardMaterial({ color: 0x2d4870, roughness: 0.32, metalness: 0.55 });
const leftPylon = new THREE.Mesh(new THREE.BoxGeometry(0.45, 3.3, 0.55), pylonMat);
leftPylon.position.set(-1.65, 1.65, 0); leftPylon.castShadow = true; gateGroup.add(leftPylon);
const rightPylon = new THREE.Mesh(new THREE.BoxGeometry(0.45, 3.3, 0.55), pylonMat);
rightPylon.position.set(1.65, 1.65, 0); rightPylon.castShadow = true; gateGroup.add(rightPylon);
const archMat = new THREE.MeshStandardMaterial({ color: 0x2de2ff, emissive: 0x2de2ff, emissiveIntensity: 1.2 });
const archTop = new THREE.Mesh(new THREE.BoxGeometry(3.75, 0.28, 0.5), archMat);
archTop.position.set(0, 3.35, 0); gateGroup.add(archTop);

const firewallMat = new THREE.MeshBasicMaterial({ color: 0xff3b5c, transparent: true, opacity: 0, side: THREE.DoubleSide });
const firewallMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 3.0), firewallMat);
firewallMesh.position.set(0, 1.55, 0); gateGroup.add(firewallMesh);

const clearMat = new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0, side: THREE.DoubleSide });
const clearMesh = new THREE.Mesh(new THREE.RingGeometry(1.15, 1.38, 32), clearMat);
clearMesh.position.set(0, 1.55, 0.05); gateGroup.add(clearMesh);

const consolePedestal = new THREE.Mesh(
  new THREE.CylinderGeometry(0.85, 1.0, 0.22, 24),
  new THREE.MeshStandardMaterial({ color: 0x16243b, roughness: 0.4, metalness: 0.6 })
);
consolePedestal.position.set(-2.25, 0.11, 1.85); consolePedestal.receiveShadow = true; scene.add(consolePedestal);

const mascotAnchor = new THREE.Group();
mascotAnchor.position.set(-2.25, 0.22, 1.85);
mascotAnchor.rotation.y = 0.52;
scene.add(mascotAnchor);
const mascot = makeAgentFigure();
mascotAnchor.add(mascot.root);
const mb = new THREE.Box3().setFromObject(mascot.root);
const mh = Math.max(0.01, mb.max.y - mb.min.y);
mascot.root.scale.setScalar(2.45 / mh);
const mb2 = new THREE.Box3().setFromObject(mascot.root);
mascot.root.position.y -= mb2.min.y;

const desk = new THREE.Mesh(
  new THREE.BoxGeometry(0.85, 0.92, 0.5),
  new THREE.MeshStandardMaterial({ color: 0x132036, roughness: 0.35, metalness: 0.65 })
);
desk.position.set(-1.55, 0.46, 1.65); desk.rotation.y = 0.45; desk.castShadow = true; scene.add(desk);
const deskScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.36), new THREE.MeshBasicMaterial({ color: 0x2de2ff }));
deskScreen.position.set(-1.45, 1.02, 1.58); deskScreen.rotation.y = 0.45; deskScreen.rotation.x = -0.35; scene.add(deskScreen);

const droneGroup = new THREE.Group();
scene.add(droneGroup);
const droneBodyMat = new THREE.MeshStandardMaterial({ color: 0x1d3557, roughness: 0.3, metalness: 0.65, emissive: 0x0a2540, emissiveIntensity: 0.5 });
const droneBody = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.56, 0.85), droneBodyMat);
droneBody.castShadow = true; droneGroup.add(droneBody);
const droneRingMat = new THREE.MeshStandardMaterial({ color: 0x2de2ff, emissive: 0x2de2ff, emissiveIntensity: 1.4 });
const droneRing = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.05, 10, 28), droneRingMat);
droneRing.rotation.x = Math.PI / 2; droneGroup.add(droneRing);
const droneBadgeMat = new THREE.MeshStandardMaterial({ color: 0x4ade80, emissive: 0x4ade80, emissiveIntensity: 1.2 });
const droneBadge = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.24, 0.06), droneBadgeMat);
droneBadge.position.set(0, 0.05, 0.45); droneGroup.add(droneBadge);
const exfilAntenna = new THREE.Mesh(
  new THREE.ConeGeometry(0.14, 0.46, 8),
  new THREE.MeshStandardMaterial({ color: 0xff3b5c, emissive: 0xff3b5c, emissiveIntensity: 1.5 })
);
exfilAntenna.position.set(0, 0.52, 0); droneGroup.add(exfilAntenna);

const particles = [];
const partGeo = new THREE.BoxGeometry(0.13, 0.13, 0.13);
function spawnBurst(pos, colorHex, count) {
  const n = count || 22;
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(partGeo, new THREE.MeshBasicMaterial({ color: colorHex }));
    m.position.copy(pos);
    const a = rnd() * Math.PI * 2;
    const sp = 2.0 + rnd() * 4.5;
    const vy = 1.2 + rnd() * 3.8;
    scene.add(m);
    particles.push({ m, vx: Math.cos(a) * sp, vy, vz: Math.sin(a) * sp, life: 0.65 + rnd() * 0.35, maxLife: 1.0 });
  }
}

const stolenShard = new THREE.Mesh(
  new THREE.OctahedronGeometry(0.42, 0),
  new THREE.MeshStandardMaterial({ color: 0xff3b5c, emissive: 0xff3b5c, emissiveIntensity: 2.0 })
);
stolenShard.visible = false;
scene.add(stolenShard);
let shardAnim = 0;

const MAX_SHIELDS = 3;
let shiftIdx = 0, packetIdx = 0, shields = MAX_SHIELDS, score = 0, streak = 0;
let correctCount = 0, totalDecisions = 0, breachesStopped = 0, history = [];
let phase = "inspect", packetTimer = 0, phaseTimer = 0, elapsed = 0, shake = 0;
let firewallFlash = 0, clearFlash = 0, alarmFlashT = 0, goodFlashT = 0;
let mascotMood = "idle", mascotMoodT = 0, droneTargetX = 0;

function currentShift() { return SHIFTS[shiftIdx]; }
function currentPacket() { return currentShift().packets[packetIdx]; }

function renderShields() {
  const box = $("shieldsBox");
  box.innerHTML = "";
  for (let i = 0; i < MAX_SHIELDS; i++) {
    const sp = document.createElement("span");
    sp.className = "shield-icon" + (i >= shields ? " lost" : "");
    sp.textContent = "🛡️";
    box.appendChild(sp);
  }
}

function renderDots() {
  const dots = $("progressDots");
  const sh = currentShift();
  dots.innerHTML = "";
  const baseIdx = SHIFTS.slice(0, shiftIdx).reduce((a, s) => a + s.packets.length, 0);
  for (let i = 0; i < sh.packets.length; i++) {
    const d = document.createElement("div");
    let cls = "pdot";
    const h = history[baseIdx + i];
    if (h === "ok") cls += " ok";
    else if (h === "bad") cls += " bad";
    else if (i === packetIdx && phase !== "ended") cls += " cur";
    d.className = cls;
    dots.appendChild(d);
  }
}

function setFeedback(text, tone) {
  const box = $("feedbackBox");
  box.textContent = text;
  box.className = "feedback-box" + (tone ? " " + tone : "");
}

function loadPacket() {
  const sh = currentShift();
  const pkt = currentPacket();
  phase = "inspect";
  packetTimer = sh.timeLimit;
  phaseTimer = 0;
  droneTargetX = pkt.target === "HYDROGEN" ? -2.15 : 2.15;
  $("shiftBadge").innerHTML = sh.label + '<span class="sub" id="shiftSub">Packet ' + (packetIdx + 1) + " of " + sh.packets.length + " · Tap ALLOW or REVOKE</span>";
  $("packetId").textContent = "SESSION #" + pkt.id;
  $("packetTarget").textContent = "TARGET: " + pkt.target;
  const bEl = $("sigBadge"), oEl = $("sigOrigin"), aEl = $("sigAction");
  bEl.textContent = pkt.badge; bEl.className = "sig-v " + pkt.badgeTone;
  oEl.textContent = pkt.origin; oEl.className = "sig-v " + pkt.originTone;
  aEl.textContent = pkt.action; aEl.className = "sig-v " + pkt.actionTone;
  $("btnAllow").disabled = false;
  $("btnRevoke").disabled = false;
  droneGroup.visible = true;
  droneGroup.scale.setScalar(1);
  droneGroup.position.set(0, 1.35, 3.85);
  droneGroup.rotation.set(0, 0, 0);
  const showObviousRed = shiftIdx === 0 && pkt.threat;
  droneRingMat.color.setHex(showObviousRed ? 0xff3b5c : 0x2de2ff);
  droneRingMat.emissive.setHex(showObviousRed ? 0xff3b5c : 0x2de2ff);
  droneBadgeMat.color.setHex(pkt.badgeTone === "bad" ? 0xff3b5c : pkt.badgeTone === "warn" ? 0xfbbf24 : 0x4ade80);
  droneBadgeMat.emissive.copy(droneBadgeMat.color);
  exfilAntenna.visible = pkt.threat && (shiftIdx === 0 || pkt.action.indexOf("EXFIL") >= 0 || pkt.action.indexOf("COPY") >= 0);
  renderDots();
}

function handleDecision(choice, isTimeout) {
  if (phase !== "inspect") return;
  unlockAudio();
  const pkt = currentPacket();
  $("btnAllow").disabled = true;
  $("btnRevoke").disabled = true;
  totalDecisions++;
  const isCorrect = !isTimeout && ((choice === "revoke" && pkt.threat) || (choice === "allow" && !pkt.threat));
  if (isCorrect) {
    correctCount++;
    streak++;
    const bonus = pkt.threat ? 200 : 150;
    const speedBonus = Math.round((packetTimer / currentShift().timeLimit) * 60);
    score += bonus + speedBonus;
    if (pkt.threat) breachesStopped++;
    history.push("ok");
    setFeedback(pkt.reasonOk + " (+" + (bonus + speedBonus) + ")", "good");
    playFeedback(true);
    goodFlashT = 0.28;
    mascotMood = "cheer";
    mascotMoodT = 0.9;
    if (choice === "revoke") {
      phase = "anim_revoke";
      firewallFlash = 1.0;
      spawnBurst(droneGroup.position.clone(), 0xff3b5c, 26);
      droneGroup.visible = false;
    } else {
      phase = "anim_allow";
      clearFlash = 1.0;
    }
    phaseTimer = 0.85;
  } else {
    streak = 0;
    shields = Math.max(0, shields - 1);
    history.push("bad");
    renderShields();
    const msg = isTimeout
      ? (pkt.threat ? "TOO SLOW! Hijacked credential slipped past the gate! -1 Shield" : "TIMED OUT! Valid lab eval stalled at the gate. -1 Shield")
      : pkt.reasonBad + " (-1 Shield)";
    setFeedback(msg, "bad");
    playFeedback(false);
    alarmFlashT = 0.48;
    shake = 0.45;
    mascotMood = "warn";
    mascotMoodT = 1.0;
    if (pkt.threat) {
      phase = "anim_breach";
      shardAnim = 1.0;
      stolenShard.visible = true;
      stolenShard.position.set(droneTargetX, 2.2, -4.1);
      spawnBurst(new THREE.Vector3(droneTargetX, 2.2, -4.1), 0xff3b5c, 28);
    } else {
      phase = "anim_revoke";
      firewallFlash = 0.85;
      spawnBurst(droneGroup.position.clone(), 0xfbbf24, 18);
      droneGroup.visible = false;
    }
    phaseTimer = 1.05;
  }
  $("scoreVal").textContent = String(score);
  renderDots();
}

function advanceQueue() {
  if (shields <= 0) { finishGame(false); return; }
  const sh = currentShift();
  if (packetIdx + 1 < sh.packets.length) {
    packetIdx++;
    loadPacket();
  } else if (shiftIdx + 1 < SHIFTS.length) {
    shiftIdx++;
    packetIdx = 0;
    playSfx("levelup");
    setFeedback("Shift cleared! Entering " + SHIFTS[shiftIdx].label, "good");
    loadPacket();
  } else {
    finishGame(true);
  }
}

function finishGame(won) {
  phase = "ended";
  $("btnAllow").disabled = true;
  $("btnRevoke").disabled = true;
  playOutcome(won);
  const acc = totalDecisions ? Math.round((correctCount / totalDecisions) * 100) : 0;
  $("endTitle").textContent = won ? "Vault Held — All 3 Shifts Cleared!" : "Vault Breached — Shields Depleted";
  $("endDesc").textContent = won
    ? "You held the AI test sandbox across all 3 shifts, stopping " + breachesStopped + " hijacked credential attempts."
    : "An intruder slipped through the sandbox gate. Watch the Origin and Request signals when employee badges are spoofed.";
  $("endScore").textContent = String(score);
  $("endAcc").textContent = acc + "%";
  $("endBlocked").textContent = String(breachesStopped);
  $("shareStrip").textContent = history.map(h => h === "ok" ? "🟩" : "🟥").join("");
  if (!CAPTURE) $("endModal").classList.add("open");
}

function restartGame() {
  shiftIdx = 0; packetIdx = 0; shields = MAX_SHIELDS; score = 0; streak = 0;
  correctCount = 0; totalDecisions = 0; breachesStopped = 0; history = [];
  $("scoreVal").textContent = "0";
  $("endModal").classList.remove("open");
  setFeedback("Inspect the 3 signals above. Keys: A = Allow, D = Revoke.");
  renderShields();
  loadPacket();
}

$("btnAllow").addEventListener("click", () => handleDecision("allow", false));
$("btnRevoke").addEventListener("click", () => handleDecision("revoke", false));
$("replayBtn").addEventListener("click", () => { unlockAudio(); restartGame(); });
$("copyBtn").addEventListener("click", () => {
  const acc = totalDecisions ? Math.round((correctCount / totalDecisions) * 100) : 0;
  const txt = "Vault Gate: Credential Breach\nScore: " + score + " | Accuracy: " + acc + "% | Breaches Stopped: " + breachesStopped + "\n" + history.map(h => h === "ok" ? "🟩" : "🟥").join("") + "\nhttps://neuralloot.github.io/demos/2026-12-31-vault-gate-breach/";
  if (navigator.clipboard) navigator.clipboard.writeText(txt).catch(() => {});
  $("copyBtn").textContent = "Copied!";
  setTimeout(() => { $("copyBtn").textContent = "Copy Result"; }, 1400);
});
$("soundBtn").addEventListener("click", () => {
  unlockAudio();
  if (NLA && typeof NLA.toggle === "function") NLA.toggle();
  syncSoundBtn();
});
$("notesBtn").addEventListener("click", () => { $("notesModal").classList.add("open"); });
$("closeNotesBtn").addEventListener("click", () => { $("notesModal").classList.remove("open"); });
$("notesModal").addEventListener("click", e => { if (e.target === $("notesModal")) $("notesModal").classList.remove("open"); });

window.addEventListener("keydown", e => {
  if ($("notesModal").classList.contains("open")) {
    if (e.key === "Escape") $("notesModal").classList.remove("open");
    return;
  }
  if (phase !== "inspect") return;
  const k = e.key.toLowerCase();
  if (k === "a" || e.key === "ArrowLeft") handleDecision("allow", false);
  else if (k === "d" || e.key === "ArrowRight") handleDecision("revoke", false);
});

function resize() {
  const w = CAPTURE ? 1080 : Math.max(240, stage.clientWidth);
  const h = CAPTURE ? 1080 : Math.max(170, stage.clientHeight);
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = camera.aspect < 0.85 ? 56 : camera.aspect < 1.1 ? 47 : 42;
  camera.updateProjectionMatrix();
}
window.addEventListener("resize", resize);
resize();

function step(dt) {
  elapsed += dt;
  for (let i = 0; i < runwayChevrons.length; i++) {
    const wave = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(elapsed * 5.2 - i * 0.75), 2);
    runwayChevrons[i].material.emissiveIntensity = wave;
  }
  rackHydrogen.ring.rotation.z = elapsed * 0.9;
  rackHydrogen.ring.rotation.x = Math.sin(elapsed * 0.7) * 0.35;
  rackCarbon.ring.rotation.z = -elapsed * 1.05;
  rackCarbon.ring.rotation.y = Math.cos(elapsed * 0.6) * 0.35;
  if (phase === "inspect") {
    const sh = currentShift();
    packetTimer = Math.max(0, packetTimer - dt);
    const frac = clamp(packetTimer / sh.timeLimit);
    $("timerText").textContent = packetTimer.toFixed(1) + "s";
    const fill = $("timerFill");
    fill.style.width = (frac * 100).toFixed(1) + "%";
    fill.className = "timer-fill" + (frac < 0.28 ? " crit" : frac < 0.52 ? " warn" : "");
    const prog = 1 - frac;
    droneGroup.position.z = 3.85 - prog * 4.45;
    droneGroup.position.y = 1.32 + Math.sin(elapsed * 4.5) * 0.1;
    droneGroup.rotation.y = Math.sin(elapsed * 2.2) * 0.12;
    droneRing.rotation.z = elapsed * 3.2;
    if (packetTimer <= 0) handleDecision("timeout", true);
  } else if (phase === "anim_allow") {
    phaseTimer -= dt;
    const t = easeOut(1 - phaseTimer / 0.85);
    droneGroup.position.z = -0.55 - t * 4.1;
    droneGroup.position.x = t * droneTargetX;
    droneGroup.scale.setScalar(Math.max(0.15, 1 - t * 0.7));
    if (phaseTimer <= 0) advanceQueue();
  } else if (phase === "anim_revoke") {
    phaseTimer -= dt;
    if (phaseTimer <= 0) advanceQueue();
  } else if (phase === "anim_breach") {
    phaseTimer -= dt;
    const t = easeOut(1 - phaseTimer / 1.05);
    droneGroup.position.z = -0.55 - t * 3.8;
    droneGroup.position.x = t * droneTargetX;
    if (phaseTimer <= 0) advanceQueue();
  }
  if (firewallFlash > 0) {
    firewallFlash = Math.max(0, firewallFlash - dt * 2.1);
    firewallMat.opacity = firewallFlash * 0.78;
    archMat.color.setHex(0xff3b5c); archMat.emissive.setHex(0xff3b5c);
  } else if (clearFlash > 0) {
    clearFlash = Math.max(0, clearFlash - dt * 2.1);
    clearMat.opacity = clearFlash * 0.85;
    clearMesh.scale.setScalar(1 + (1 - clearFlash) * 0.55);
    archMat.color.setHex(0x22c55e); archMat.emissive.setHex(0x22c55e);
  } else {
    firewallMat.opacity = 0; clearMat.opacity = 0;
    archMat.color.setHex(0x2de2ff); archMat.emissive.setHex(0x2de2ff);
  }
  if (alarmFlashT > 0) {
    alarmFlashT = Math.max(0, alarmFlashT - dt);
    $("alarmFlash").classList.toggle("on", alarmFlashT > 0.05);
    alarmLight.intensity = alarmFlashT * 9.0;
  } else {
    $("alarmFlash").classList.remove("on"); alarmLight.intensity = 0;
  }
  if (goodFlashT > 0) {
    goodFlashT = Math.max(0, goodFlashT - dt);
    $("goodFlash").classList.toggle("on", goodFlashT > 0.04);
  } else {
    $("goodFlash").classList.remove("on");
  }
  if (shardAnim > 0) {
    shardAnim = Math.max(0, shardAnim - dt * 1.15);
    stolenShard.position.y += dt * 4.4;
    stolenShard.rotation.y += dt * 6; stolenShard.rotation.x += dt * 4;
    if (shardAnim <= 0) stolenShard.visible = false;
  }
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    if (p.life <= 0) { scene.remove(p.m); particles.splice(i, 1); continue; }
    p.vy -= 9.5 * dt;
    p.m.position.x += p.vx * dt; p.m.position.y = Math.max(0.08, p.m.position.y + p.vy * dt); p.m.position.z += p.vz * dt;
    p.m.scale.setScalar(clamp(p.life / p.maxLife));
  }
  if (mascotMoodT > 0) { mascotMoodT = Math.max(0, mascotMoodT - dt); if (mascotMoodT <= 0) mascotMood = "idle"; }
  const acts = mascotMood === "cheer"
    ? [{ type: "hop", t0: elapsed - 0.1, dur: 0.6 }, { type: "wave", t0: elapsed - 0.1, dur: 0.7 }]
    : mascotMood === "warn" ? [{ type: "point", t0: elapsed - 0.1, dur: 0.8 }] : [];
  if (typeof mascot.pose === "function") mascot.pose(reduced ? 0 : elapsed, reduced ? [] : acts);
  if (shake > 0) shake = Math.max(0, shake - dt * 1.8);
  const sx = shake > 0 ? Math.sin(elapsed * 55) * 0.22 * shake : 0;
  const sy = shake > 0 ? Math.cos(elapsed * 47) * 0.16 * shake : 0;
  camera.position.set(camBasePos.x + Math.sin(elapsed * 0.35) * 0.28 + sx, camBasePos.y + Math.cos(elapsed * 0.45) * 0.1 + sy, camBasePos.z);
  camera.lookAt(camLook);
  renderer.render(scene, camera);
}

renderShields();
loadPacket();

let last = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  if (CAPTURE) return;
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  step(dt);
}
if (CAPTURE) step(0.016);
else requestAnimationFrame(loop);

window.__vg = {
  state: () => ({ shiftIdx, packetIdx, shields, score, streak, correctCount, totalDecisions, breachesStopped, phase, packet: currentPacket(), audio: NLA && typeof NLA.state === "function" ? NLA.state() : null }),
  decide: (choice) => handleDecision(choice, false),
  advance: (dt) => { const steps = Math.max(1, Math.ceil(dt / (1 / 30))); const h = dt / steps; for (let i = 0; i < steps; i++) step(h); },
  jumpShift: (idx) => { shiftIdx = clamp(idx, 0, SHIFTS.length - 1); packetIdx = 0; loadPacket(); },
  setCaption: (txt) => { const el = $("capCaption"); el.textContent = txt || ""; el.classList.toggle("show", !!txt); },
  showEndCard: (on) => { $("capEndCard").classList.toggle("show", !!on); },
  restart: () => restartGame(),
  mascotScreen: () => { const p = mascotAnchor.position.clone().add(new THREE.Vector3(0, 1.4, 0)).project(camera); return { x: p.x, y: p.y, z: p.z, visible: p.x >= -1 && p.x <= 1 && p.y >= -1 && p.y <= 1 }; }
};
