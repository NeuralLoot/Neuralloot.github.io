import * as THREE from "./kit/vendor/three/three.module.js";
import { makeAgentFigure as makeAgent } from "./kit/mascot/agent.js";

const NLA = window.NLAudio || {
  sfx() {}, feedback() {}, outcome() {}, cue() {}, music() {},
  toggleMute() { return false; }, isMuted() { return false; }
};

const params = new URLSearchParams(location.search);
const SPEED = Math.max(0.5, Math.min(3, parseFloat(params.get("speed") || "1") || 1));

// ---------------------------------------------------------------------------
// Sourced Levels (Shield Dec 2026 case study + UK Defence Journal Dec 27 2026)
// ---------------------------------------------------------------------------
const LEVELS = [
  {
    id: 0,
    short: "L1 Manual",
    badge: "L1 MANUAL OPERATOR · 2.6s UPLINK LAG (SIMPLIFIED)",
    badgeClass: "manual",
    goal: 3,
    timeLimit: 28,
    replanDelay: 2.6,
    droneCount: 1,
    jammed: false,
    hasRelay: false,
    boatSpeed: 0.72,
    boxRadius: 2.25,
    rule: "Tap the sea inside the pulsing orange RF rings to drop a search box.",
    intro: "Ground operator mode: every new search box lags 2.6s before the drone reroutes."
  },
  {
    id: 1,
    short: "L2 Hivemind",
    badge: "L2 HIVEMIND LIVE FLIGHT · <1s REPLAN · 2 GREEN WOLVES",
    badgeClass: "hivemind",
    goal: 4,
    timeLimit: 26,
    replanDelay: 0.4,
    droneCount: 2,
    jammed: false,
    hasRelay: false,
    boatSpeed: 1.05,
    boxRadius: 2.45,
    rule: "Tap the pulsing orange RF rings: Hivemind replans both Green Wolves in 0.4s (<1s).",
    intro: "Live exercise mode (June 2026): 2 Green Wolves circle, Deceptor listens, DiSCO fuses 3 angles."
  },
  {
    id: 2,
    short: "L3 4-Drone Sim",
    badge: "L3 HIL SIMULATION (NOT FLOWN LIVE) · 4 DRONES · 2 WAVES + RELAY",
    badgeClass: "sim",
    goal: 5,
    timeLimit: 30,
    replanDelay: 0.45,
    droneCount: 4,
    jammed: true,
    hasRelay: true,
    boatSpeed: 1.18,
    boxRadius: 2.55,
    rule: "Tap pulsing RF rings even inside red jamming domes: Relay links Wave 1 & Wave 2 to DiSCO.",
    intro: "Hardware-in-the-loop sim: 4 Green Wolves across 2 waves + overhead relay aircraft."
  }
];

// ---------------------------------------------------------------------------
// DOM Refs
// ---------------------------------------------------------------------------
const canvas = document.getElementById("c");
const stage = document.getElementById("stage");
const statLocks = document.getElementById("statLocks");
const statReplan = document.getElementById("statReplan");
const statScore = document.getElementById("statScore");
const statTime = document.getElementById("statTime");
const stageBadge = document.getElementById("stageBadge");
const badgeText = document.getElementById("badgeText");
const stageCallout = document.getElementById("stageCallout");
const ruleText = document.getElementById("ruleText");
const feedbackText = document.getElementById("feedbackText");
const overlay = document.getElementById("overlay");
const cardKicker = document.getElementById("cardKicker");
const cardTitle = document.getElementById("cardTitle");
const cardBody = document.getElementById("cardBody");
const cardMetrics = document.getElementById("cardMetrics");
const cardSource = document.getElementById("cardSource");
const cardActions = document.getElementById("cardActions");
const muteBtn = document.getElementById("muteBtn");
const resetBtn = document.getElementById("resetBtn");
const nextBtn = document.getElementById("nextBtn");
const lvlBtns = Array.from(document.querySelectorAll(".lvl-btn"));

// ---------------------------------------------------------------------------
// Three.js Bright Sunlit Maritime Scene
// ---------------------------------------------------------------------------
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xcbe9fa);
scene.fog = new THREE.Fog(0xcbe9fa, 22, 46);

const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
camera.position.set(0.2, 7.6, 15.6);
camera.lookAt(0.2, 0.6, 0.4);

// Crisp daylight lighting (zero gloom)
const hemi = new THREE.HemisphereLight(0xf0f9ff, 0x1b7ea1, 1.05);
scene.add(hemi);

const sun = new THREE.DirectionalLight(0xfffaf0, 1.75);
sun.position.set(10, 18, 11);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.near = 2;
sun.shadow.camera.far = 42;
const d = 14;
sun.shadow.camera.left = -d;
sun.shadow.camera.right = d;
sun.shadow.camera.top = d;
sun.shadow.camera.bottom = -d;
scene.add(sun);

const fillLight = new THREE.DirectionalLight(0xbae6fd, 0.55);
fillLight.position.set(-10, 8, -8);
scene.add(fillLight);

// Ocean Plane (clickable target surface)
const oceanGeo = new THREE.PlaneGeometry(90, 70, 52, 40);
oceanGeo.rotateX(-Math.PI / 2);
const oceanBaseY = new Float32Array(oceanGeo.attributes.position.count);
for (let i = 0; i < oceanBaseY.length; i++) oceanBaseY[i] = oceanGeo.attributes.position.getY(i);
const oceanMat = new THREE.MeshStandardMaterial({
  color: 0x1b95c4,
  roughness: 0.32,
  metalness: 0.08,
  flatShading: true
});
const ocean = new THREE.Mesh(oceanGeo, oceanMat);
ocean.receiveShadow = true;
scene.add(ocean);

// Tactical Sea Grid (bright crisp sonar grid lines)
const grid = new THREE.GridHelper(22, 14, 0x7dd3fc, 0x38bdf8);
grid.position.y = 0.03;
grid.material.opacity = 0.32;
grid.material.transparent = true;
scene.add(grid);

// Distant sunlit coastline / islands for depth
function addIsland(x, z, r, h) {
  const g = new THREE.ConeGeometry(r, h, 7);
  const m = new THREE.MeshStandardMaterial({ color: 0x6ea87c, roughness: 0.85, flatShading: true });
  const mesh = new THREE.Mesh(g, m);
  mesh.position.set(x, h * 0.38 - 0.2, z);
  mesh.receiveShadow = true;
  scene.add(mesh);
  const beach = new THREE.Mesh(
    new THREE.CylinderGeometry(r * 1.06, r * 1.18, 0.24, 7),
    new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.9, flatShading: true })
  );
  beach.position.set(x, 0.02, z);
  scene.add(beach);
}
addIsland(-9.2, -7.8, 2.4, 1.8);
addIsland(9.6, -7.4, 2.8, 2.2);
addIsland(11.4, -3.5, 1.6, 1.1);

// ---------------------------------------------------------------------------
// Expeditionary Command Deck + DiSCO Comms Tower + 3D Logo Agent Mascot!
// ---------------------------------------------------------------------------
const deckGroup = new THREE.Group();
deckGroup.position.set(-3.8, 0, 4.6);
scene.add(deckGroup);

const deckBase = new THREE.Mesh(
  new THREE.BoxGeometry(3.4, 0.72, 2.8),
  new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.65, metalness: 0.2 })
);
deckBase.position.y = 0.36;
deckBase.receiveShadow = true;
deckBase.castShadow = true;
deckGroup.add(deckBase);

const deckTop = new THREE.Mesh(
  new THREE.BoxGeometry(3.22, 0.1, 2.62),
  new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.55 })
);
deckTop.position.y = 0.74;
deckTop.receiveShadow = true;
deckGroup.add(deckTop);

// Yellow safety stripe
const stripe = new THREE.Mesh(
  new THREE.BoxGeometry(3.26, 0.03, 0.16),
  new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4 })
);
stripe.position.set(0, 0.79, 1.18);
deckGroup.add(stripe);

// DiSCO Comms Dish on deck corner
const towerMast = new THREE.Mesh(
  new THREE.CylinderGeometry(0.08, 0.12, 1.45, 8),
  new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.5, roughness: 0.4 })
);
towerMast.position.set(-1.15, 1.48, -0.85);
towerMast.castShadow = true;
deckGroup.add(towerMast);

const discoOrb = new THREE.Mesh(
  new THREE.SphereGeometry(0.24, 16, 12),
  new THREE.MeshStandardMaterial({ color: 0x0ea5e9, emissive: 0x0284c7, emissiveIntensity: 0.65, roughness: 0.2 })
);
discoOrb.position.set(-1.15, 2.3, -0.85);
deckGroup.add(discoOrb);

// 3D Logo Agent Mascot (exact vetted agent.js: black hoodie hood down, sunglasses, fedora + faint 2D brain emblem)
const mascot = makeAgent({ scale: 1.0 });
mascot.root.scale.setScalar(1.52);
mascot.root.position.set(0.22, 0.79, 0.15);
mascot.root.rotation.y = 0.25;
deckGroup.add(mascot.root);

let mascotActs = [{ name: "wave", t0: 0.2, dur: 1.8 }];
function triggerMascot(name, dur = 0.9, h = 0.65) {
  mascotActs = [{ name, t0: elapsed, dur, h, from: [0.22, 0.79, 0.15], to: [0.22, 0.79, 0.15] }];
}

// ---------------------------------------------------------------------------
// 3D Radar Emitter Boat + Expanding RF Ripples
// ---------------------------------------------------------------------------
const boatGroup = new THREE.Group();
scene.add(boatGroup);

const hull = new THREE.Mesh(
  new THREE.BoxGeometry(0.88, 0.34, 1.65),
  new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.25 })
);
hull.position.y = 0.16;
hull.castShadow = true;
boatGroup.add(hull);

const cabin = new THREE.Mesh(
  new THREE.BoxGeometry(0.56, 0.36, 0.68),
  new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 })
);
cabin.position.set(0, 0.46, -0.1);
cabin.castShadow = true;
boatGroup.add(cabin);

const radarMast = new THREE.Group();
radarMast.position.set(0, 0.78, -0.1);
boatGroup.add(radarMast);

const radarDish = new THREE.Mesh(
  new THREE.BoxGeometry(0.62, 0.22, 0.1),
  new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 0.55, roughness: 0.3 })
);
radarMast.add(radarDish);

// 3 Expanding Orange RF Rings around the radar boat (makes the target unmistakable in <1s!)
const rfRings = [];
for (let i = 0; i < 3; i++) {
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.45, 0.62, 40),
    new THREE.MeshBasicMaterial({ color: 0xf97316, side: THREE.DoubleSide, transparent: true, opacity: 0.8 })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.08;
  scene.add(ring);
  rfRings.push({ mesh: ring, phase: i / 3 });
}

// Emerald Lock Ring (flashes on radar lock)
const lockRing = new THREE.Mesh(
  new THREE.RingGeometry(0.95, 1.28, 40),
  new THREE.MeshBasicMaterial({ color: 0x10b981, side: THREE.DoubleSide, transparent: true, opacity: 0 })
);
lockRing.rotation.x = -Math.PI / 2;
lockRing.position.y = 0.12;
scene.add(lockRing);

// ---------------------------------------------------------------------------
// Player Search Box Marker (dropped on sea tap)
// ---------------------------------------------------------------------------
const searchBoxGroup = new THREE.Group();
searchBoxGroup.visible = false;
scene.add(searchBoxGroup);

const boxFill = new THREE.Mesh(
  new THREE.CircleGeometry(1, 36),
  new THREE.MeshBasicMaterial({ color: 0x0ea5e9, transparent: true, opacity: 0.18, side: THREE.DoubleSide })
);
boxFill.rotation.x = -Math.PI / 2;
boxFill.position.y = 0.06;
searchBoxGroup.add(boxFill);

const boxBorder = new THREE.Mesh(
  new THREE.RingGeometry(0.94, 1.04, 36),
  new THREE.MeshBasicMaterial({ color: 0x0284c7, transparent: true, opacity: 0.9, side: THREE.DoubleSide })
);
boxBorder.rotation.x = -Math.PI / 2;
boxBorder.position.y = 0.07;
searchBoxGroup.add(boxBorder);

// Pending lag ring (shows manual 2.6s or Hivemind 0.4s replan progress!)
const progressRing = new THREE.Mesh(
  new THREE.RingGeometry(0.5, 0.72, 32),
  new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.95, side: THREE.DoubleSide })
);
progressRing.rotation.x = -Math.PI / 2;
progressRing.position.y = 0.09;
searchBoxGroup.add(progressRing);

// ---------------------------------------------------------------------------
// 3D Green Wolf Drones (up to 4) + Deceptor Cones + Route Splines + Relay
// ---------------------------------------------------------------------------
function makeGreenWolf(accentHex) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.ConeGeometry(0.22, 1.32, 6),
    new THREE.MeshStandardMaterial({ color: 0x3f4f3c, roughness: 0.42, metalness: 0.35 })
  );
  body.rotation.x = Math.PI / 2;
  body.castShadow = true;
  g.add(body);

  const wings = new THREE.Mesh(
    new THREE.BoxGeometry(1.75, 0.05, 0.42),
    new THREE.MeshStandardMaterial({ color: 0x4b5d47, roughness: 0.45, metalness: 0.3 })
  );
  wings.position.set(0, 0, 0.08);
  wings.castShadow = true;
  g.add(wings);

  const tail = new THREE.Mesh(
    new THREE.BoxGeometry(0.62, 0.04, 0.22),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45 })
  );
  tail.position.set(0, 0.06, -0.52);
  g.add(tail);

  const beacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 12, 10),
    new THREE.MeshStandardMaterial({ color: accentHex, emissive: accentHex, emissiveIntensity: 1.1 })
  );
  beacon.position.set(0, 0.14, 0.15);
  g.add(beacon);

  // Translucent downward Deceptor RF sensing cone
  const cone = new THREE.Mesh(
    new THREE.ConeGeometry(1.15, 2.5, 20, 1, true),
    new THREE.MeshBasicMaterial({ color: accentHex, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false })
  );
  cone.position.set(0, -1.28, 0.1);
  g.add(cone);

  return { group: g, beacon, cone };
}

const drones = [];
const droneColors = [0x0ea5e9, 0x06b6d4, 0x8b5cf6, 0x10b981];
for (let i = 0; i < 4; i++) {
  const dObj = makeGreenWolf(droneColors[i]);
  dObj.group.position.set(-4 + i * 1.4, 2.6 + (i % 2) * 0.35, 3.2);
  dObj.group.visible = false;
  scene.add(dObj.group);

  // Route line from drone to active search box
  const lineGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
  const lineMat = new THREE.LineBasicMaterial({ color: droneColors[i], transparent: true, opacity: 0.85 });
  const routeLine = new THREE.Line(lineGeo, lineMat);
  routeLine.visible = false;
  scene.add(routeLine);

  // Bearing line from drone to RF boat during triangulation
  const bearGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
  const bearMat = new THREE.LineBasicMaterial({ color: 0x10b981, transparent: true, opacity: 0.9 });
  const bearLine = new THREE.Line(bearGeo, bearMat);
  bearLine.visible = false;
  scene.add(bearLine);

  drones.push({
    ...dObj,
    routeLine,
    bearLine,
    orbitAngle: (i / 4) * Math.PI * 2,
    targetPos: new THREE.Vector3(0, 2.6, 0),
    wave: i < 2 ? 1 : 2
  });
}

// High-altitude Relay Aircraft (Level 3 HIL Jammed Sim)
const relayGroup = new THREE.Group();
const relayBody = new THREE.Mesh(
  new THREE.CylinderGeometry(0.14, 0.14, 1.5, 8),
  new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3, metalness: 0.2 })
);
relayBody.rotation.x = Math.PI / 2;
relayGroup.add(relayBody);
const relayWing = new THREE.Mesh(
  new THREE.BoxGeometry(2.6, 0.06, 0.36),
  new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.35 })
);
relayGroup.add(relayWing);
const relayLight = new THREE.Mesh(
  new THREE.SphereGeometry(0.14, 12, 10),
  new THREE.MeshStandardMaterial({ color: 0xa855f7, emissive: 0x9333ea, emissiveIntensity: 1.2 })
);
relayLight.position.y = -0.15;
relayGroup.add(relayLight);
relayGroup.position.set(-1.5, 5.4, 1.2);
relayGroup.visible = false;
scene.add(relayGroup);

const relayBeamGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
const relayBeam = new THREE.Line(
  relayBeamGeo,
  new THREE.LineBasicMaterial({ color: 0xa855f7, transparent: true, opacity: 0.85 })
);
relayBeam.visible = false;
scene.add(relayBeam);

// Enemy Jamming Domes (Level 3 HIL Sim)
const jamDomes = [];
const jamCoords = [[-0.4, -1.6], [3.6, 1.2]];
for (const [jx, jz] of jamCoords) {
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(2.2, 24, 14, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false })
  );
  dome.position.set(jx, 0.02, jz);
  dome.visible = false;
  scene.add(dome);
  const jamRim = new THREE.Mesh(
    new THREE.RingGeometry(2.12, 2.26, 36),
    new THREE.MeshBasicMaterial({ color: 0xef4444, transparent: true, opacity: 0.65, side: THREE.DoubleSide })
  );
  jamRim.rotation.x = -Math.PI / 2;
  jamRim.position.set(jx, 0.05, jz);
  jamRim.visible = false;
  scene.add(jamRim);
  jamDomes.push({ dome, jamRim });
}

// ---------------------------------------------------------------------------
// Game State
// ---------------------------------------------------------------------------
let levelIdx = 0;
let score = 0;
let locks = 0;
let timeLeft = 28;
let elapsed = 0;
let running = true;
let audioStarted = false;
let calloutTimer = 0;
let lockFlashTimer = 0;

const boatPos = new THREE.Vector3(2.4, 0, -1.2);
const boatTarget = new THREE.Vector3(2.4, 0, -1.2);
let boatShiftTimer = 3.2;

// Active search box order
let boxActive = false;
const boxPos = new THREE.Vector3(0, 0, 0);
let replanRemaining = 0;
let replanTotal = 0;
let scanProgress = 0; // 0..1 once drones arrive
let replanSamples = { manual: [], hivemind: [] };
let totalLocksAll = 0;

function ensureAudio() {
  if (!audioStarted) {
    audioStarted = true;
    try { NLA.music("music_tense_pulse"); } catch (_) {}
  }
}

function showCallout(text, kind = "") {
  stageCallout.textContent = text;
  stageCallout.className = "stage-callout show " + kind;
  calloutTimer = 2.4;
}

function setFeedback(text, kind = "") {
  feedbackText.textContent = text;
  feedbackText.className = "feedback " + kind;
}

function pickNewBoatWaypoint(instant = false) {
  // Keep boat in the clear playable sea zone (away from front-left command deck)
  const spots = [
    [2.8, -2.8], [4.6, 0.6], [0.8, -3.4], [-1.8, -2.2],
    [3.8, 2.6], [0.4, 1.4], [-2.2, 0.2], [5.0, -2.2]
  ];
  let best = spots[0];
  let bestDist = -1;
  for (let tries = 0; tries < 4; tries++) {
    const s = spots[Math.floor(Math.random() * spots.length)];
    const dist = Math.hypot(s[0] - boatPos.x, s[1] - boatPos.z);
    if (dist > bestDist) { bestDist = dist; best = s; }
  }
  boatTarget.set(best[0], 0, best[1]);
  if (instant) boatPos.copy(boatTarget);
}

function updateHUD() {
  const L = LEVELS[levelIdx];
  statLocks.textContent = "Locks " + locks + "/" + L.goal;
  statScore.textContent = score + " pts";
  statTime.textContent = Math.max(0, Math.ceil(timeLeft)) + "s";
  const fast = L.replanDelay < 1.0;
  statReplan.textContent = fast ? "Replan " + L.replanDelay.toFixed(1) + "s (<1s)" : "Replan " + L.replanDelay.toFixed(1) + "s";
  statReplan.className = "pill " + (fast ? "replan-fast" : "replan-slow");

  stageBadge.className = "stage-badge " + L.badgeClass;
  badgeText.textContent = L.badge;
  ruleText.textContent = L.rule;

  lvlBtns.forEach((b, idx) => b.classList.toggle("active", idx === levelIdx));
  nextBtn.textContent = levelIdx < LEVELS.length - 1 ? "Next Level" : "Summary";
}

function startLevel(idx) {
  levelIdx = Math.max(0, Math.min(LEVELS.length - 1, idx));
  const L = LEVELS[levelIdx];
  locks = 0;
  timeLeft = L.timeLimit;
  running = true;
  boxActive = false;
  replanRemaining = 0;
  scanProgress = 0;
  searchBoxGroup.visible = false;
  overlay.classList.remove("open");

  pickNewBoatWaypoint(true);
  boatShiftTimer = L.id === 0 ? 2.4 : 2.1;

  drones.forEach((d, i) => {
    d.group.visible = i < L.droneCount;
    d.routeLine.visible = false;
    d.bearLine.visible = false;
    d.group.position.set(-4.4 + i * 1.1, 2.55 + (i % 2) * 0.3, 3.8 - i * 0.3);
    d.targetPos.copy(d.group.position);
  });

  relayGroup.visible = L.hasRelay;
  relayBeam.visible = L.hasRelay;
  jamDomes.forEach(j => { j.dome.visible = L.jammed; j.jamRim.visible = L.jammed; });

  setFeedback(L.intro, "");
  showCallout(L.short + ": Tap the pulsing orange RF rings!", "");
  triggerMascot("wave", 1.2);
  updateHUD();
}

function dropSearchBox(wx, wz) {
  if (!running) return;
  ensureAudio();
  const L = LEVELS[levelIdx];

  // Clamp to playable sea bounds
  const cx = Math.max(-5.8, Math.min(6.4, wx));
  const cz = Math.max(-4.6, Math.min(4.2, wz));

  boxPos.set(cx, 0, cz);
  boxActive = true;
  scanProgress = 0;
  replanTotal = L.replanDelay;
  replanRemaining = L.replanDelay;

  searchBoxGroup.visible = true;
  searchBoxGroup.position.set(cx, 0, cz);
  boxFill.scale.setScalar(L.boxRadius);
  boxBorder.scale.setScalar(L.boxRadius);

  const isFast = L.replanDelay < 1.0;
  boxBorder.material.color.setHex(isFast ? 0x0284c7 : 0xd97706);
  boxFill.material.color.setHex(isFast ? 0x0ea5e9 : 0xf59e0b);
  progressRing.material.color.setHex(isFast ? 0x10b981 : 0xf59e0b);

  NLA.sfx("ui_tap");
  triggerMascot("point", 0.75);

  if (isFast) {
    replanSamples.hivemind.push(L.replanDelay);
    setFeedback("Hivemind replanned route in " + L.replanDelay.toFixed(1) + "s (<1s)! Green Wolves banking to search box.", "good");
    showCallout("⚡ Hivemind replanned in " + L.replanDelay.toFixed(1) + "s (<1s)!", "good");
  } else {
    replanSamples.manual.push(L.replanDelay);
    setFeedback("Manual uplink waiting " + L.replanDelay.toFixed(1) + "s to replan... watch the radar boat move!", "");
    showCallout("⏳ Manual replan lag: " + L.replanDelay.toFixed(1) + "s...", "");
  }
}

function handleLockSuccess() {
  const L = LEVELS[levelIdx];
  locks++;
  totalLocksAll++;
  score += L.id === 0 ? 100 : (L.id === 1 ? 150 : 200);
  boxActive = false;
  searchBoxGroup.visible = false;
  lockFlashTimer = 1.1;
  lockRing.position.set(boatPos.x, 0.12, boatPos.z);

  NLA.feedback(true);
  triggerMascot("hop", 0.85, 0.75);

  const why = L.id === 0
    ? "LOCKED! Manual drone caught the boat despite 2.6s lag."
    : L.id === 1
      ? "LOCKED! Hivemind replanned in 0.4s (<1s) and DiSCO fused 3 Deceptor angles."
      : "LOCKED! Relay bridged jamming: Wave 1 flagged & Wave 2 pinpointed the emitter.";
  setFeedback(why, "good");
  showCallout("✓ RADAR LOCKED! +" + (L.id === 0 ? 100 : L.id === 1 ? 150 : 200) + " pts", "good");

  pickNewBoatWaypoint(false);
  updateHUD();

  if (locks >= L.goal) {
    running = false;
    if (levelIdx < LEVELS.length - 1) {
      NLA.cue("level_up");
      openLevelClearCard();
    } else {
      NLA.outcome(true);
      openFinalEndCard();
    }
  }
}

function handleSearchMiss(reason) {
  boxActive = false;
  searchBoxGroup.visible = false;
  NLA.feedback(false);
  setFeedback(reason, "bad");
  showCallout("✗ " + reason, "bad");
}

function openLevelClearCard() {
  const L = LEVELS[levelIdx];
  cardKicker.textContent = L.short.toUpperCase() + " COMPLETE";
  cardTitle.textContent = levelIdx === 0
    ? "Feel that 2.6s manual lag?"
    : "Hivemind replanned in under 1 second!";
  cardBody.textContent = levelIdx === 0
    ? "Ground-controlled drones stall whenever an operator is overloaded or links lag. Next: hand control to Shield's Hivemind onboard 2 L3Harris Green Wolves."
    : "In late June 2026 live flights, Hivemind replanned Green Wolf's route in <1s when operators moved the search box. Next: try the 4-drone, 2-wave jammed hardware-in-the-loop simulation.";
  cardMetrics.innerHTML =
    '<div class="metric"><div class="val">' + locks + "/" + L.goal + '</div><div class="lbl">Radars Locked</div></div>' +
    '<div class="metric"><div class="val">' + L.replanDelay.toFixed(1) + 's</div><div class="lbl">Replan Time</div></div>' +
    '<div class="metric"><div class="val">' + score + '</div><div class="lbl">Score</div></div>';
  cardSource.innerHTML = levelIdx === 0
    ? "<strong>Why this matters:</strong> Shield notes most uncrewed aircraft still rely on a ground operator to react when threats appear."
    : "<strong>Live Flight Fact:</strong> 2 Green Wolves flew multiple 1-hour flights over air & sea with L3Harris Deceptor + DiSCO (Shield case study, Dec 2026).";
  cardActions.innerHTML =
    '<button class="btn-primary" id="cardNextBtn">Start ' + LEVELS[levelIdx + 1].short + ' →</button>' +
    '<button class="btn-secondary" id="cardReplayBtn">Replay</button>';
  overlay.classList.add("open");
  document.getElementById("cardNextBtn").onclick = () => startLevel(levelIdx + 1);
  document.getElementById("cardReplayBtn").onclick = () => startLevel(levelIdx);
}

function openFinalEndCard(timedOut = false) {
  cardKicker.textContent = timedOut ? "MISSION TIMER ENDED" : "ALL 3 MISSIONS COMPLETE";
  cardTitle.textContent = timedOut ? "Time's Up: Compare Manual vs. Hivemind" : "Green Wolf Radar Hunt Debrief";
  cardBody.textContent = "You compared slow ground-operator replanning against Shield's Hivemind onboard autonomy and L3Harris's Deceptor + DiSCO radar fusion.";
  cardMetrics.innerHTML =
    '<div class="metric"><div class="val">&lt; 1 s</div><div class="lbl">Hivemind Replan</div></div>' +
    '<div class="metric"><div class="val">2 Live</div><div class="lbl">1-Hr Sea Flights</div></div>' +
    '<div class="metric"><div class="val">4 Sim</div><div class="lbl">2 Waves + Relay</div></div>';
  cardSource.innerHTML =
    "<strong>Verified Sources (Dec 2026):</strong> Shield case study & UK Defence Journal (Dec 27, 2026). " +
    "Live June 2026 flights used <strong>2 Green Wolves</strong> hunting a boat RF emitter with <strong>&lt;1s</strong> mid-flight replanning. " +
    "The <strong>4-drone, 2-wave jammed mission</strong> was hardware-in-the-loop simulation only (not flown live). " +
    "<em>Game arena & timers are simplified for play.</em>";
  cardActions.innerHTML =
    '<button class="btn-primary" id="cardRestartAll">Play Again from L1</button>' +
    '<button class="btn-secondary" id="cardJumpL2">Jump to L2 Hivemind</button>';
  overlay.classList.add("open");
  document.getElementById("cardRestartAll").onclick = () => { score = 0; totalLocksAll = 0; startLevel(0); };
  document.getElementById("cardJumpL2").onclick = () => startLevel(1);
}

// ---------------------------------------------------------------------------
// Pointer / Touch Input (Raycasting onto Ocean Plane)
// ---------------------------------------------------------------------------
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
const oceanPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const hitPt = new THREE.Vector3();

canvas.addEventListener("pointerdown", (e) => {
  if (!running) return;
  const rect = canvas.getBoundingClientRect();
  pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  if (raycaster.ray.intersectPlane(oceanPlane, hitPt)) {
    dropSearchBox(hitPt.x, hitPt.z);
  }
});

lvlBtns.forEach((b) => {
  b.addEventListener("click", () => {
    ensureAudio();
    NLA.sfx("ui_click");
    startLevel(parseInt(b.dataset.lvl, 10));
  });
});

resetBtn.addEventListener("click", () => {
  ensureAudio();
  NLA.sfx("ui_click");
  startLevel(levelIdx);
});

nextBtn.addEventListener("click", () => {
  ensureAudio();
  NLA.sfx("ui_click");
  if (levelIdx < LEVELS.length - 1) startLevel(levelIdx + 1);
  else { running = false; openFinalEndCard(false); }
});

muteBtn.addEventListener("click", () => {
  ensureAudio();
  const m = NLA.toggleMute();
  muteBtn.textContent = m ? "🔇 Muted" : "🔊 Sound";
});

// ---------------------------------------------------------------------------
// Resize Handling (Responsive Desktop 1280x800 & Mobile 390x844)
// ---------------------------------------------------------------------------
function onResize() {
  const w = Math.max(1, stage.clientWidth);
  const h = Math.max(1, stage.clientHeight);
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  // Pull camera slightly back on narrow portrait mobile so deck + entire sea arena stay crisp & visible
  if (w / h < 0.85) {
    camera.position.set(-0.4, 10.6, 20.8);
    camera.lookAt(-0.4, 0.5, 0.8);
  } else if (w / h < 1.15) {
    camera.position.set(0.0, 8.2, 16.4);
    camera.lookAt(0.0, 0.6, 0.6);
  } else {
    camera.position.set(0.2, 7.6, 15.6);
    camera.lookAt(0.2, 0.6, 0.4);
  }
  camera.updateProjectionMatrix();
}
window.addEventListener("resize", onResize);
onResize();

// ---------------------------------------------------------------------------
// Animation Loop
// ---------------------------------------------------------------------------
let lastT = performance.now();

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, Math.max(0.001, (now - lastT) / 1000)) * SPEED;
  lastT = now;
  elapsed += dt;

  const L = LEVELS[levelIdx];

  // Gentle sunlit ocean waves
  const posAttr = oceanGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const z = posAttr.getZ(i);
    const wave = Math.sin(x * 0.45 + elapsed * 1.4) * 0.08 + Math.cos(z * 0.55 + elapsed * 1.1) * 0.06;
    posAttr.setY(i, oceanBaseY[i] + wave);
  }
  posAttr.needsUpdate = true;

  // Mascot pose & DiSCO orb pulse
  mascot.pose(elapsed, mascotActs);
  discoOrb.scale.setScalar(1 + 0.08 * Math.sin(elapsed * 4.5));

  // Radar boat movement & spinning dish
  radarMast.rotation.y += dt * 3.8;
  if (running) {
    boatShiftTimer -= dt;
    if (boatShiftTimer <= 0) {
      pickNewBoatWaypoint(false);
      boatShiftTimer = L.id === 0 ? 3.2 : (L.id === 1 ? 2.8 : 2.5);
    }
    const toWp = boatTarget.clone().sub(boatPos);
    const distWp = toWp.length();
    if (distWp > 0.08) {
      const step = Math.min(distWp, L.boatSpeed * dt);
      boatPos.addScaledVector(toWp.normalize(), step);
      boatGroup.rotation.y = Math.atan2(toWp.x, toWp.z);
    }
    boatGroup.position.set(boatPos.x, Math.sin(elapsed * 2.5) * 0.04, boatPos.z);

    // Timer
    timeLeft -= dt;
    statTime.textContent = Math.max(0, Math.ceil(timeLeft)) + "s";
    if (timeLeft <= 0) {
      running = false;
      NLA.outcome(false);
      openFinalEndCard(true);
    }
  }

  // Expanding orange RF sonar rings around the boat
  for (const r of rfRings) {
    const p = (elapsed * 0.65 + r.phase) % 1;
    const sc = 0.7 + p * 3.9;
    r.mesh.position.set(boatPos.x, 0.08, boatPos.z);
    r.mesh.scale.setScalar(sc);
    r.mesh.material.opacity = (1 - p) * 0.78;
  }

  // Lock ring celebration pulse
  if (lockFlashTimer > 0) {
    lockFlashTimer -= dt;
    const u = 1 - Math.max(0, lockFlashTimer) / 1.1;
    lockRing.scale.setScalar(1 + u * 2.2);
    lockRing.material.opacity = (1 - u) * 0.95;
  } else {
    lockRing.material.opacity = 0;
  }

  // Callout timer
  if (calloutTimer > 0) {
    calloutTimer -= dt;
    if (calloutTimer <= 0) stageCallout.classList.remove("show");
  }

  // Relay aircraft orbit (L3)
  if (L.hasRelay) {
    const ra = elapsed * 0.55;
    relayGroup.position.set(Math.cos(ra) * 3.4, 5.2, Math.sin(ra) * 2.4 - 0.5);
    relayGroup.rotation.y = -ra;
    const deckWorld = new THREE.Vector3(-4.95, 2.3, 3.75);
    relayBeam.geometry.setFromPoints([deckWorld, relayGroup.position]);
  }

  // Active search box replan & Deceptor/DiSCO triangulation
  if (boxActive && running) {
    if (replanRemaining > 0) {
      replanRemaining = Math.max(0, replanRemaining - dt);
      const frac = 1 - replanRemaining / Math.max(0.01, replanTotal);
      progressRing.visible = true;
      progressRing.scale.setScalar(0.35 + frac * (L.boxRadius * 0.9));
    } else {
      progressRing.visible = false;
      // Check if boat is inside the dropped search box
      const distBoat = Math.hypot(boatPos.x - boxPos.x, boatPos.z - boxPos.z);
      if (distBoat <= L.boxRadius + 0.55) {
        // Drones are sweeping & Deceptor triangulating
        scanProgress += dt * (L.id === 0 ? 0.85 : 1.35);
        boxBorder.material.color.setHex(0x10b981);
        if (scanProgress >= 1.0) {
          handleLockSuccess();
        }
      } else {
        // Missed! Explain plain-English WHY
        if (L.id === 0) {
          handleSearchMiss("TOO SLOW! Manual replan lagged 2.6s and the radar boat moved out of the box.");
        } else {
          handleSearchMiss("EMPTY WATER! Drop the search box inside the pulsing orange RF rings.");
        }
      }
    }
  }

  // Drone Flight & Orbit Behavior
  for (let i = 0; i < L.droneCount; i++) {
    const d = drones[i];
    d.orbitAngle += dt * (L.id === 0 ? 1.15 : 1.85);
    const orbitR = boxActive && replanRemaining <= 0 ? L.boxRadius * 0.65 : 1.65;
    const cx = boxActive && replanRemaining <= 0 ? boxPos.x : -2.6 + i * 0.6;
    const cz = boxActive && replanRemaining <= 0 ? boxPos.z : 2.2 - i * 0.4;
    const desired = new THREE.Vector3(
      cx + Math.cos(d.orbitAngle + i * 1.57) * orbitR,
      2.55 + (i % 2) * 0.32 + Math.sin(elapsed * 2 + i) * 0.08,
      cz + Math.sin(d.orbitAngle + i * 1.57) * orbitR
    );

    const prev = d.group.position.clone();
    d.group.position.lerp(desired, Math.min(1, dt * (L.id === 0 ? 2.4 : 4.8)));
    const vel = d.group.position.clone().sub(prev);
    if (vel.lengthSq() > 0.00001) {
      d.group.rotation.y = Math.atan2(vel.x, vel.z);
    }

    // Route spline line
    if (boxActive) {
      d.routeLine.visible = true;
      d.routeLine.geometry.setFromPoints([
        d.group.position,
        new THREE.Vector3(boxPos.x, 0.12, boxPos.z)
      ]);
    } else {
      d.routeLine.visible = false;
    }

    // Deceptor bearing line to boat when scanning
    if (boxActive && replanRemaining <= 0 && scanProgress > 0.05) {
      d.bearLine.visible = true;
      d.bearLine.geometry.setFromPoints([
        d.group.position,
        new THREE.Vector3(boatPos.x, 0.6, boatPos.z)
      ]);
    } else {
      d.bearLine.visible = false;
    }
  }

  renderer.render(scene, camera);
}

// ---------------------------------------------------------------------------
// Deterministic Playwright / Clip Verification Hook
// ---------------------------------------------------------------------------
window.__gw = {
  startLevel: (idx) => startLevel(idx),
  dropBoxAtTarget: () => dropSearchBox(boatPos.x, boatPos.z),
  dropBoxMiss: () => {
    // Drop intentionally far from boat to demonstrate instant miss feedback
    const mx = boatPos.x > 0 ? -3.4 : 4.2;
    const mz = boatPos.z > 0 ? -3.2 : 2.8;
    dropSearchBox(mx, mz);
  },
  openEndCard: () => { running = false; openFinalEndCard(false); },
  state: () => ({
    levelIdx,
    locks,
    score,
    timeLeft: Math.round(timeLeft * 10) / 10,
    running,
    boxActive,
    boatPos: [Math.round(boatPos.x * 10) / 10, Math.round(boatPos.z * 10) / 10],
    overlayOpen: overlay.classList.contains("open")
  })
};

startLevel(0);
requestAnimationFrame(animate);
