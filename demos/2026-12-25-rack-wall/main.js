import * as THREE from "./kit/vendor/three/three.module.js";
import { makeAgentFigure as makeAgent } from "./kit/mascot/agent.js";

const params = new URLSearchParams(location.search);
const AUTOPLAY = params.get("autoplay") === "1";
const SPEED = Math.max(0.5, Math.min(3, parseFloat(params.get("speed") || "1") || 1));
const REDUCED = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const MAX_P = 136; // Nvidia GB300 rack MaxP nameplate (kW)
const LEVELS = [
  {
    id: 0, name: "pepe++ (1.6T)", short: "L1 pepe++", targetKw: 91, baseKw: 102, dur: 16,
    spawnMin: 2.0, spawnMax: 3.1, faults: ["straggler"],
    desc: "Legacy sync bottlenecks: evict amber Straggler GPUs fast enough to hold at least 91 kW/rack (67% of 136 kW MaxP)."
  },
  {
    id: 1, name: "xGift (1.8T)", short: "L2 xGift", targetKw: 117, baseKw: 123, dur: 20,
    spawnMin: 1.45, spawnMax: 2.35, faults: ["straggler", "flappy"],
    desc: "8 halls running hot: evict amber Stragglers and tap magenta Flappy Links for Starlink-style multipath reroutes (target 117 kW · 86% MaxP)."
  },
  {
    id: 2, name: "xMas (3.6T k=2)", short: "L3 xMas 3.6T", targetKw: 124, baseKw: 129, dur: 24,
    spawnMin: 1.1, spawnMax: 1.85, faults: ["straggler", "flappy", "spike"],
    desc: "Full 220k GB300 sprint (~130T tokens, ~2.5e26 FLOPs): clear Stragglers, Flappy Links, and Red 136 kW Spikes to average 124 kW/rack (91% MaxP)!"
  }
];

const stage = document.getElementById("stage");
const canvas = document.getElementById("c");
const labelsEl = document.getElementById("labels");
const vKw = document.getElementById("v-kw");
const pKw = document.getElementById("p-kw");
const vTarget = document.getElementById("v-target");
const vDay = document.getElementById("v-day");
const vScore = document.getElementById("v-score");
const vTrips = document.getElementById("v-trips");
const progEl = document.getElementById("prog");
const toastEl = document.getElementById("toast");
const nvfp4Btn = document.getElementById("nvfp4-btn");
const startOv = document.getElementById("start-ov");
const endOv = document.getElementById("end-ov");
const ovTitle = document.getElementById("ov-title");
const ovDesc = document.getElementById("ov-desc");
const startBtn = document.getElementById("start-btn");
const nextBtn = document.getElementById("next-btn");
const retryBtn = document.getElementById("retry-btn");
const copyBtn = document.getElementById("copy-btn");
const lvlBtns = [...document.querySelectorAll(".lvl-btn")];

// --- Three.js Scene ---
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x070b13);
scene.fog = new THREE.FogExp2(0x070b13, 0.032);

const camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.1, 100);
function updateCamera() {
  const w = stage.clientWidth || 800, h = stage.clientHeight || 450;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  if (w / h < 0.95) {
    // Portrait / mobile framing: pull back & raise slightly so all 8 halls + mascot stay visible above bottom bar
    camera.fov = 52;
    camera.position.set(0, 12.2, 15.0);
    camera.lookAt(0, 0.6, 0.6);
  } else {
    camera.fov = 40;
    camera.position.set(0, 8.4, 12.2);
    camera.lookAt(0, 0.7, 0.35);
  }
  camera.updateProjectionMatrix();
}

// Lights
scene.add(new THREE.AmbientLight(0x88a8d8, 0.65));
const key = new THREE.DirectionalLight(0xfff5e6, 1.35);
key.position.set(7, 13, 9);
key.castShadow = true;
key.shadow.mapSize.set(1024, 1024);
key.shadow.camera.near = 2; key.shadow.camera.far = 35;
key.shadow.camera.left = -10; key.shadow.camera.right = 10;
key.shadow.camera.top = 10; key.shadow.camera.bottom = -10;
scene.add(key);

const rimCyan = new THREE.PointLight(0x38e8ff, 2.2, 22);
rimCyan.position.set(-7, 5, -5);
scene.add(rimCyan);
const rimMag = new THREE.PointLight(0xb84dff, 1.6, 20);
rimMag.position.set(7, 4, -5);
scene.add(rimMag);

// Floor grid + raised server deck
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(40, 40),
  new THREE.MeshStandardMaterial({ color: 0x0a101b, roughness: 0.75, metalness: 0.25 })
);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);

const grid = new THREE.GridHelper(24, 24, 0x1d3557, 0x111d30);
grid.position.y = 0.01;
scene.add(grid);

// Overhead power busbar arch
const busMat = new THREE.MeshStandardMaterial({ color: 0x1b2940, roughness: 0.4, metalness: 0.7 });
const busBar = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.14, 0.22), busMat);
busBar.position.set(0, 3.15, -0.5);
scene.add(busBar);

// --- 8 Data Halls (2 rows x 4 columns) ---
const HALL_POS = [
  [-3.9, -2.5], [-1.3, -2.5], [1.3, -2.5], [3.9, -2.5],
  [-3.9,  1.2], [-1.3,  1.2], [1.3,  1.2], [3.9,  1.2],
];

const COL = {
  healthy: new THREE.Color(0x28e8ff),
  straggler: new THREE.Color(0xffb020),
  flappy: new THREE.Color(0xe85dff),
  spike: new THREE.Color(0xff3b54),
  tripped: new THREE.Color(0x4a5568),
};

const halls = [];
const hitMeshes = [];
const fibers = [];

for (let i = 0; i < 8; i++) {
  const [x, z] = HALL_POS[i];
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  scene.add(g);

  // Pedestal base
  const base = new THREE.Mesh(
    new THREE.BoxGeometry(1.95, 0.18, 2.25),
    new THREE.MeshStandardMaterial({ color: 0x131d2e, roughness: 0.6, metalness: 0.4 })
  );
  base.position.y = 0.09;
  base.receiveShadow = true;
  g.add(base);

  // Two GB300 liquid-cooled server cabinets side by side
  const cabMat = new THREE.MeshStandardMaterial({ color: 0x22334d, roughness: 0.38, metalness: 0.55 });
  for (const dx of [-0.46, 0.46]) {
    const cab = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.85, 1.55), cabMat);
    cab.position.set(dx, 1.08, 0);
    cab.castShadow = true; cab.receiveShadow = true;
    g.add(cab);
  }

  // Central glowing Power Column (scales vertically with kW!)
  const colMat = new THREE.MeshStandardMaterial({
    color: 0x28e8ff, emissive: 0x28e8ff, emissiveIntensity: 1.35, roughness: 0.2, metalness: 0.1
  });
  const powerCol = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.9, 0.32), colMat);
  powerCol.position.set(0, 1.15, 0.68);
  g.add(powerCol);

  // Status Beacon ring on top
  const ringMat = new THREE.MeshStandardMaterial({
    color: 0x28e8ff, emissive: 0x28e8ff, emissiveIntensity: 1.1, roughness: 0.25
  });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.06, 10, 28), ringMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.set(0, 2.12, 0);
  g.add(ring);

  // Hall point light for dramatic floor glow
  const light = new THREE.PointLight(0x28e8ff, 0.9, 4.2);
  light.position.set(0, 2.35, 0.4);
  g.add(light);

  // Generous invisible raycast hitbox
  const hit = new THREE.Mesh(
    new THREE.BoxGeometry(2.2, 2.9, 2.5),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hit.position.set(0, 1.4, 0);
  hit.userData.hallIndex = i;
  g.add(hit);
  hitMeshes.push(hit);

  // HTML projected tag
  const tag = document.createElement("div");
  tag.className = "h-tag";
  tag.innerHTML = `H${i + 1}<span class="kw">124 kW</span>`;
  labelsEl.appendChild(tag);

  halls.push({
    id: i, group: g, powerCol, colMat, ring, ringMat, light, tag,
    state: "healthy", // healthy | straggler | flappy | spike | tripped
    kw: 102, faultAge: 0, faultMax: 5.5, tripTimer: 0, flash: 0
  });
}

// Overhead optical fiber links + animated packet pulses between adjacent halls
const linkPairs = [[0,1],[1,2],[2,3],[4,5],[5,6],[6,7],[0,4],[1,5],[2,6],[3,7]];
for (const [a, b] of linkPairs) {
  const pa = new THREE.Vector3(HALL_POS[a][0], 2.25, HALL_POS[a][1]);
  const pb = new THREE.Vector3(HALL_POS[b][0], 2.25, HALL_POS[b][1]);
  const mid = pa.clone().lerp(pb, 0.5); mid.y += 0.45;
  const curve = new THREE.QuadraticBezierCurve3(pa, mid, pb);
  const tubeMat = new THREE.MeshBasicMaterial({ color: 0x1e4c6e, transparent: true, opacity: 0.55 });
  const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.025, 6, false), tubeMat);
  scene.add(tube);
  const pktMat = new THREE.MeshBasicMaterial({ color: 0x38e8ff });
  const pkt = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 8), pktMat);
  scene.add(pkt);
  fibers.push({ a, b, curve, tubeMat, pkt, pktMat, u: Math.random() });
}

// Floating burst particles for good/bad feedback
const bursts = [];
function spawnBurst(pos, colorHex, count = 14) {
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.11, 0.11),
      new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 1 })
    );
    m.position.copy(pos).add(new THREE.Vector3(0, 1.8, 0));
    const a = Math.random() * Math.PI * 2;
    const sp = 1.6 + Math.random() * 2.8;
    const vel = new THREE.Vector3(Math.cos(a) * sp, 2.2 + Math.random() * 2.4, Math.sin(a) * sp);
    scene.add(m);
    bursts.push({ mesh: m, vel, life: 0.65 });
  }
}

// --- Official 3D NeuralLoot Mascot in the Control Aisle ---
const mascot = makeAgent();
mascot.root.position.set(0, 0, 4.35);
mascot.root.scale.setScalar(1.22);
mascot.root.rotation.y = 0.08;
scene.add(mascot.root);
const mascotKey = new THREE.PointLight(0xffeedd, 2.6, 8);
mascotKey.position.set(0.6, 3.1, 6.2);
scene.add(mascotKey);
const mascotActs = [];
function cueMascot(name, dur = 0.7, extra = {}) {
  mascotActs.push({ name, t0: clockSec, dur, ...extra });
  if (mascotActs.length > 6) mascotActs.shift();
}

// --- Game State ---
let levelIdx = 0;
let running = false;
let elapsed = 0;
let clockSec = 0;
let score = 0;
let tripsLeft = 3;
let fixes = 0;
let wrongTaps = 0;
let missedFaults = 0;
let spawnTimer = 1.0;
let kwSum = 0;
let kwSamples = 0;
let nvfp4Timer = 0;
let nvfp4Cooldown = 0;
let eventIcons = [];
let shakeAmt = 0;

function setToast(msg, tone = "") {
  toastEl.textContent = msg;
  toastEl.className = "toast" + (tone ? " " + tone : "");
}

function setLevel(idx, showStart = true) {
  levelIdx = idx;
  const L = LEVELS[idx];
  lvlBtns.forEach((b, i) => b.classList.toggle("active", i === idx));
  vTarget.textContent = `${L.targetKw} kW`;
  ovTitle.textContent = `${L.short}: ${L.name} · ${L.targetKw} kW Target`;
  ovDesc.textContent = L.desc;
  running = false;
  elapsed = 0; score = 0; tripsLeft = 3; fixes = 0; wrongTaps = 0; missedFaults = 0;
  kwSum = 0; kwSamples = 0; nvfp4Timer = 0; nvfp4Cooldown = 0; eventIcons = [];
  for (const h of halls) {
    h.state = "healthy"; h.kw = L.baseKw; h.faultAge = 0; h.tripTimer = 0; h.flash = 0;
  }
  updateHud(L.baseKw);
  progEl.style.width = "0%";
  endOv.classList.add("hidden");
  startOv.classList.toggle("hidden", !showStart);
  setToast("Tap faulting halls immediately (Amber = Straggler, Magenta = Flappy Link, Red = 136 kW Spike).");
}

function startRun() {
  const L = LEVELS[levelIdx];
  setLevel(levelIdx, false);
  running = true;
  spawnTimer = 0.75;
  cueMascot("wave", 0.9);
  if (window.NLAudio) NLAudio.sfx("unlock");
  setToast(`${L.name} live! Keep all 8 halls pushing ${L.targetKw}+ kW/rack.`);
}

function spawnFault() {
  const L = LEVELS[levelIdx];
  const healthy = halls.filter(h => h.state === "healthy");
  if (!healthy.length) return;
  const h = healthy[Math.floor(Math.random() * healthy.length)];
  const kind = L.faults[Math.floor(Math.random() * L.faults.length)];
  h.state = kind;
  h.faultAge = 0;
  h.faultMax = kind === "spike" ? 4.2 : 5.4;
  cueMascot("point", 0.9, { look: [h.group.position.x, 1.2, h.group.position.z] });
  if (window.NLAudio) NLAudio.play("alarm");
}

function handleHallTap(idx) {
  if (!running) return;
  const h = halls[idx];
  const L = LEVELS[levelIdx];
  if (!h) return;

  if (h.state === "straggler") {
    h.state = "healthy"; h.kw = Math.min(132, L.baseKw + 4); h.flash = 1;
    fixes++; score += 100; eventIcons.push("🟩");
    spawnBurst(h.group.position, 0x2ee88a);
    cueMascot("hop", 0.55, { h: 0.45 });
    if (window.NLAudio) NLAudio.feedback("good");
    setToast(`Hall ${idx + 1} straggler GPU evicted — sync barrier cleared (+100)`, "good");
  } else if (h.state === "flappy") {
    h.state = "healthy"; h.kw = Math.min(132, L.baseKw + 5); h.flash = 1;
    fixes++; score += 120; eventIcons.push("🟦");
    spawnBurst(h.group.position, 0x38e8ff);
    cueMascot("hop", 0.55, { h: 0.5 });
    if (window.NLAudio) NLAudio.feedback("good");
    setToast(`Hall ${idx + 1} Starlink reroute active — flappy link cleared (+120)`, "good");
  } else if (h.state === "spike") {
    h.state = "healthy"; h.kw = Math.min(128, L.baseKw + 2); h.flash = 1;
    fixes++; score += 140; eventIcons.push("⚡");
    spawnBurst(h.group.position, 0x2ee88a);
    cueMascot("hop", 0.6, { h: 0.55 });
    if (window.NLAudio) NLAudio.feedback("good");
    setToast(`Hall ${idx + 1} surge shaved below 136 kW MaxP — breaker saved (+140)`, "good");
  } else if (h.state === "healthy") {
    // Unnecessary eviction on a healthy hall!
    h.kw = Math.max(58, h.kw - 16); h.flash = -1;
    wrongTaps++; score = Math.max(0, score - 50); shakeAmt = 0.25; eventIcons.push("🟥");
    spawnBurst(h.group.position, 0xff4757, 10);
    if (window.NLAudio) NLAudio.feedback("bad");
    setToast(`Hall ${idx + 1} was healthy! Unnecessary swap stalled sync (-16 kW).`, "bad");
  } else if (h.state === "tripped") {
    if (window.NLAudio) NLAudio.feedback("bad");
    setToast(`Hall ${idx + 1} breaker is resetting — wait for power recovery.`, "bad");
  }
}

function finishRun(forcedLoseReason = "") {
  running = false;
  const L = LEVELS[levelIdx];
  const avgKw = kwSamples ? kwSum / kwSamples : L.baseKw;
  const pct = Math.round((avgKw / MAX_P) * 100);
  const won = !forcedLoseReason && avgKw >= L.targetKw && tripsLeft > 0;
  const estDays = Math.max(18, Math.round(20 * (124 / Math.max(50, avgKw))));

  if (window.NLAudio) NLAudio.outcome(won ? "win" : "lose");
  if (won) cueMascot("wave", 1.2);

  document.getElementById("end-title").textContent = won
    ? `${L.name} Complete — ${Math.round(avgKw)} kW/rack!`
    : (forcedLoseReason || `Power Below Target (${Math.round(avgKw)} / ${L.targetKw} kW)`);
  document.getElementById("end-desc").textContent = won
    ? `All 8 GB300 halls held ${pct}% of Nvidia's 136 kW MaxP across the sprint (${fixes} faults cleared, ${wrongTaps} false swaps). On legacy JAX (~45k GPU ceiling), this 3.6T run took over 6 months.`
    : `Stragglers, flappy links, or breaker trips dragged cluster utilization to ${pct}% MaxP. Evict faults faster and avoid tapping healthy cyan halls.`;

  document.getElementById("st-kw").textContent = `${Math.round(avgKw)} kW`;
  document.getElementById("st-pct").textContent = `${pct}%`;
  document.getElementById("st-days").textContent = `~${estDays}d`;

  const gridLine = (eventIcons.slice(0, 12).join("") || "⬜") + (eventIcons.length > 12 ? "…" : "");
  const shareText = `NeuralLoot · Rack Wall (220k GB300s)
${L.short}: ${won ? "PASS" : "STALLED"} · ${Math.round(avgKw)} kW/rack (${pct}% MaxP)
${gridLine}
Score ${score} · Est. ~${estDays}d vs >6mo JAX
neuralloot.github.io/demos/2026-12-25-rack-wall/`;
  document.getElementById("share-box").textContent = shareText;
  nextBtn.style.display = (won && levelIdx < LEVELS.length - 1) ? "" : "none";
  endOv.classList.remove("hidden");
}

function updateHud(medKw) {
  const L = LEVELS[levelIdx];
  const pct = Math.round((medKw / MAX_P) * 100);
  vKw.textContent = `${Math.round(medKw)} kW · ${pct}%`;
  pKw.className = "pill " + (medKw >= L.targetKw ? "ok" : medKw >= L.targetKw - 12 ? "warn" : "bad");
  const simDay = Math.min(20, (elapsed / L.dur) * 20);
  vDay.textContent = `Day ${simDay.toFixed(1)} / 20`;
  vScore.textContent = String(score);
  vTrips.textContent = `${tripsLeft} / 3`;
  progEl.style.width = `${Math.min(100, (elapsed / L.dur) * 100)}%`;
  nvfp4Btn.classList.toggle("on", nvfp4Timer > 0);
  nvfp4Btn.disabled = !running || (nvfp4Cooldown > 0 && nvfp4Timer <= 0);
  nvfp4Btn.textContent = nvfp4Timer > 0
    ? `NVFP4 ON (${Math.ceil(nvfp4Timer)}s)`
    : nvfp4Cooldown > 0 ? `NVFP4 (${Math.ceil(nvfp4Cooldown)}s)` : "BF16 → NVFP4";
}

// --- Raycasting & Input ---
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
function onPointerDown(e) {
  if (!running) return;
  const rect = canvas.getBoundingClientRect();
  pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(hitMeshes, false);
  if (hits.length) {
    handleHallTap(hits[0].object.userData.hallIndex);
  }
}
canvas.addEventListener("pointerdown", onPointerDown);

nvfp4Btn.addEventListener("click", () => {
  if (!running || nvfp4Cooldown > 0 || nvfp4Timer > 0) return;
  nvfp4Timer = 5.0;
  nvfp4Cooldown = 9.0;
  if (window.NLAudio) NLAudio.play("powerup");
  setToast("NVFP4 quantization active! NVLink & Ethernet bottlenecks cut (+6 kW headroom for 5s).", "good");
});

lvlBtns.forEach((b, i) => b.addEventListener("click", () => setLevel(i, true)));
startBtn.addEventListener("click", startRun);
retryBtn.addEventListener("click", startRun);
nextBtn.addEventListener("click", () => { setLevel(Math.min(LEVELS.length - 1, levelIdx + 1), false); startRun(); });
copyBtn.addEventListener("click", () => {
  const txt = document.getElementById("share-box").textContent;
  if (navigator.clipboard) navigator.clipboard.writeText(txt).catch(() => {});
  copyBtn.textContent = "Copied!";
  setTimeout(() => (copyBtn.textContent = "Copy Card"), 1400);
});

// Expose hook for automated playtest & audio verification
window.__rackWall = {
  start: (lvl = 2) => { setLevel(lvl, false); startRun(); },
  forceFault: (hallIdx, kind = "straggler") => {
    const h = halls[hallIdx];
    if (h) { h.state = kind; h.faultAge = 0; h.faultMax = 6; }
  },
  tapHall: (hallIdx) => handleHallTap(hallIdx),
  state: () => ({ running, levelIdx, score, fixes, wrongTaps, tripsLeft, halls: halls.map(h => ({ state: h.state, kw: Math.round(h.kw) })) })
};

// --- Main Loop ---
let lastTs = performance.now();
let autoTapTimer = 0;
const tmpV = new THREE.Vector3();

function tick(now) {
  requestAnimationFrame(tick);
  if (document.hidden) { lastTs = now; return; }
  const dt = Math.min(0.05, ((now - lastTs) / 1000) * SPEED);
  lastTs = now;
  clockSec += dt;

  const L = LEVELS[levelIdx];

  if (running) {
    elapsed += dt;
    if (nvfp4Timer > 0) nvfp4Timer = Math.max(0, nvfp4Timer - dt);
    if (nvfp4Cooldown > 0 && nvfp4Timer <= 0) nvfp4Cooldown = Math.max(0, nvfp4Cooldown - dt);

    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnFault();
      spawnTimer = L.spawnMin + Math.random() * (L.spawnMax - L.spawnMin);
    }

    // Autoplay bot for clean cinematic clip recording (?autoplay=1)
    if (AUTOPLAY) {
      autoTapTimer -= dt;
      if (autoTapTimer <= 0) {
        const faulting = halls.find(h => h.state !== "healthy" && h.state !== "tripped" && h.faultAge > 0.65);
        if (faulting) {
          handleHallTap(faulting.id);
          autoTapTimer = 0.7;
        }
      }
      if (elapsed > 6 && nvfp4Cooldown <= 0 && nvfp4Timer <= 0) nvfp4Btn.click();
    }

    // Physics per hall
    let clusterDrag = 0;
    for (const h of halls) {
      if (h.state === "straggler") clusterDrag += 11;
      if (h.state === "flappy") clusterDrag += 13;
      if (h.state === "tripped") clusterDrag += 16;
    }
    const nvBoost = nvfp4Timer > 0 ? 6 : 0;

    for (const h of halls) {
      if (h.state === "healthy") {
        const target = Math.min(131, L.baseKw + nvBoost - clusterDrag * 0.45 + Math.sin(clockSec * 2.3 + h.id) * 1.8);
        h.kw += (target - h.kw) * Math.min(1, dt * 3.5);
      } else if (h.state === "straggler") {
        h.faultAge += dt;
        h.kw = Math.max(48, h.kw - dt * 16);
        if (h.faultAge >= h.faultMax) {
          missedFaults++; eventIcons.push("🟧");
          h.state = "healthy"; h.kw = 68;
          setToast(`Hall ${h.id + 1} straggler timed out — cluster dropped to 68 kW!`, "bad");
          if (window.NLAudio) NLAudio.feedback("bad");
        }
      } else if (h.state === "flappy") {
        h.faultAge += dt;
        h.kw = Math.max(42, h.kw - dt * 20);
        if (h.faultAge >= h.faultMax) {
          missedFaults++; eventIcons.push("🟪");
          h.state = "healthy"; h.kw = 62;
          setToast(`Hall ${h.id + 1} packet storm stalled all-reduce!`, "bad");
          if (window.NLAudio) NLAudio.feedback("bad");
        }
      } else if (h.state === "spike") {
        h.faultAge += dt;
        h.kw = Math.min(138, 126 + (h.faultAge / h.faultMax) * 11);
        if (h.faultAge >= h.faultMax) {
          h.state = "tripped"; h.tripTimer = 4.5; h.kw = 0;
          tripsLeft--; missedFaults++; shakeAmt = 0.45; eventIcons.push("💥");
          spawnBurst(h.group.position, 0xff4757, 18);
          if (window.NLAudio) NLAudio.play("explode");
          setToast(`Hall ${h.id + 1} BREAKER TRIPPED at 136 kW MaxP! (${tripsLeft} breakers left)`, "bad");
          if (tripsLeft <= 0) {
            finishRun("3 Hall Breakers Tripped at 136 kW MaxP!");
            break;
          }
        }
      } else if (h.state === "tripped") {
        h.tripTimer -= dt;
        h.kw = 0;
        if (h.tripTimer <= 0) { h.state = "healthy"; h.kw = 80; }
      }
      if (h.flash !== 0) h.flash *= Math.pow(0.05, dt);
    }

    if (running) {
      const sortedKw = halls.map(h => h.kw).sort((a, b) => a - b);
      const medKw = (sortedKw[3] + sortedKw[4]) * 0.5;
      kwSum += medKw; kwSamples++;
      updateHud(medKw);
      if (elapsed >= L.dur) finishRun();
    }
  }

  // Update 3D visuals for each hall
  const w = stage.clientWidth, hPx = stage.clientHeight;
  for (const h of halls) {
    const col = COL[h.state];
    h.colMat.color.lerp(col, 0.2);
    h.colMat.emissive.lerp(col, 0.2);
    h.ringMat.color.lerp(col, 0.2);
    h.ringMat.emissive.lerp(col, 0.2);
    h.light.color.lerp(col, 0.2);

    const pulse = h.state === "healthy" ? 1.0 : 1.35 + 0.65 * Math.sin(clockSec * 12);
    h.colMat.emissiveIntensity = pulse;
    h.ringMat.emissiveIntensity = pulse * 0.9;
    const hScale = Math.max(0.08, Math.min(1.15, h.kw / MAX_P));
    h.powerCol.scale.y = hScale;
    h.powerCol.position.y = 0.2 + hScale * 0.95;
    h.ring.rotation.z += dt * (h.state === "healthy" ? 0.5 : 2.6);

    // Project 3D hall tag onto 2D overlay
    tmpV.set(h.group.position.x, 2.55, h.group.position.z);
    tmpV.project(camera);
    const sx = (tmpV.x * 0.5 + 0.5) * w;
    const sy = (-tmpV.y * 0.5 + 0.5) * hPx;
    h.tag.style.left = `${sx}px`;
    h.tag.style.top = `${sy}px`;
    h.tag.className = "h-tag" + (h.state !== "healthy" ? " " + h.state : "");
    const statusTxt = h.state === "straggler" ? "STRAGGLER!"
      : h.state === "flappy" ? "FLAPPY LINK!"
      : h.state === "spike" ? `${Math.round(h.kw)} kW SPIKE!`
      : h.state === "tripped" ? "TRIPPED"
      : `${Math.round(h.kw)} kW`;
    h.tag.innerHTML = `H${h.id + 1}<span class="kw">${statusTxt}</span>`;
  }

  // Update overhead fiber pulses
  for (const f of fibers) {
    const flappy = halls[f.a].state === "flappy" || halls[f.b].state === "flappy";
    f.u = (f.u + dt * (flappy ? 0.15 : (nvfp4Timer > 0 ? 1.4 : 0.85))) % 1;
    f.curve.getPointAt(f.u, f.pkt.position);
    f.pktMat.color.setHex(flappy ? 0xe85dff : (nvfp4Timer > 0 ? 0x2ee88a : 0x38e8ff));
    f.tubeMat.color.setHex(flappy ? 0xe85dff : 0x1e4c6e);
  }

  // Update burst particles
  for (let i = bursts.length - 1; i >= 0; i--) {
    const b = bursts[i];
    b.life -= dt;
    if (b.life <= 0) { scene.remove(b.mesh); bursts.splice(i, 1); continue; }
    b.vel.y -= 9.5 * dt;
    b.mesh.position.addScaledVector(b.vel, dt);
    b.mesh.rotation.x += dt * 5;
    b.mesh.material.opacity = Math.max(0, b.life / 0.65);
  }

  // Camera micro-shake on wrong tap / trip
  if (shakeAmt > 0.005 && !REDUCED) {
    camera.position.x = (Math.random() - 0.5) * shakeAmt;
    shakeAmt *= Math.pow(0.01, dt);
  } else {
    camera.position.x = 0;
  }

  // Pose official 3D mascot
  mascot.pose(clockSec, mascotActs);
  renderer.render(scene, camera);
}

window.addEventListener("resize", updateCamera);
updateCamera();
setLevel(AUTOPLAY ? 2 : 0, !AUTOPLAY);
if (AUTOPLAY) startRun();
requestAnimationFrame(tick);
