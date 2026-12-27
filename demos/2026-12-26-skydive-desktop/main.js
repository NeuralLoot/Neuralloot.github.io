import * as THREE from "./kit/vendor/three/three.module.js";
import { makeAgentFigure as makeAgent } from "./kit/mascot/agent.js";

const NLA = window.NLAudio || { sfx() {}, feedback() {}, outcome() {}, cue() {}, music() {} };
const params = new URLSearchParams(location.search);
const AUTOPLAY = params.get("autoplay") === "1";
const SPEED = Math.max(0.5, Math.min(3, parseFloat(params.get("speed") || "1") || 1));
const REDUCED = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const LEVELS = [
  {
    id: 0,
    short: "L1 Old Way",
    badge: "L1 OLD WAY · SCREENSHOT LOOP (2.8s FREEZE)",
    badgeClass: "stale",
    goal: 5,
    timeLimit: 24,
    staleInterval: 2.8,
    shiftInterval: 1.55,
    movingWindows: false,
    voice: false,
    introToast: "Tap the glowing button! Your view freezes for 2.8s per screenshot while apps keep moving."
  },
  {
    id: 1,
    short: "L2 Skydive",
    badge: "L2 SKYDIVE · LIVE VIDEO STREAM (0ms LAG)",
    badgeClass: "live",
    goal: 6,
    timeLimit: 20,
    staleInterval: 0,
    shiftInterval: 1.65,
    movingWindows: false,
    voice: true,
    introToast: "LIVE 60fps stream active! Every shift shows instantly — tap the glowing blue button."
  },
  {
    id: 2,
    short: "L3 Fastest",
    badge: "L3 SKYDIVE FASTEST · LIVE VOICE + MOVING APPS",
    badgeClass: "fast",
    goal: 8,
    timeLimit: 20,
    staleInterval: 0,
    shiftInterval: 1.25,
    movingWindows: true,
    voice: true,
    introToast: "Fastest mode! Windows drift and voice commands stream in — tap 8 targets before time runs out."
  }
];

const APPS = [
  {
    id: "mail",
    title: "MAIL",
    color: 0x2563eb,
    hex: "#2563eb",
    basePos: [-1.85, 1.38, -0.35],
    buttons: ["Format", "Send", "Table"],
    voiceLines: [
      "🎙 \"Clean up the formatting on that client email and hit Send...\"",
      "🎙 \"Bold the summary bullets in Mail and queue the draft...\""
    ]
  },
  {
    id: "game2048",
    title: "2048",
    color: 0xd97706,
    hex: "#d97706",
    basePos: [1.95, 1.38, -0.35],
    buttons: ["Merge 64", "Slide", "Combo"],
    voiceLines: [
      "🎙 \"Slide the 2048 board left and merge those 64 tiles...\"",
      "🎙 \"Quick — grab the 128 combo before the board locks...\""
    ]
  },
  {
    id: "expense",
    title: "EXPENSES",
    color: 0x059669,
    hex: "#059669",
    basePos: [-1.85, -0.58, 0.05],
    buttons: ["Receipt", "Approve", "Export"],
    voiceLines: [
      "🎙 \"Attach the lunch receipt and approve the $48 line item...\"",
      "🎙 \"Export this week's expenses to CSV right now...\""
    ]
  },
  {
    id: "shortcut",
    title: "SHORTCUTS",
    color: 0x7c3aed,
    hex: "#7c3aed",
    basePos: [1.95, -0.58, 0.05],
    buttons: ["Wire", "Trim", "Macro"],
    voiceLines: [
      "🎙 \"Jump to 0:42 in the clip, trim it, and wire the Apple Shortcut...\"",
      "🎙 \"Connect the rename step and run the desktop macro...\""
    ]
  }
];

const stage = document.getElementById("stage");
const canvas = document.getElementById("c");
const labelsEl = document.getElementById("labels");
const progFill = document.getElementById("progFill");
const shutterFlash = document.getElementById("shutterFlash");
const modeBadge = document.getElementById("modeBadge");
const modeText = document.getElementById("modeText");
const valTasks = document.getElementById("valTasks");
const valTime = document.getElementById("valTime");
const valAcc = document.getElementById("valAcc");
const pillAcc = document.getElementById("pillAcc");
const staleBarWrap = document.getElementById("staleBarWrap");
const staleLabel = document.getElementById("staleLabel");
const staleSec = document.getElementById("staleSec");
const staleFill = document.getElementById("staleFill");
const voiceBar = document.getElementById("voiceBar");
const voiceText = document.getElementById("voiceText");
const toastEl = document.getElementById("toast");
const toastText = document.getElementById("toastText");
const overlay = document.getElementById("overlay");
const overlayCard = document.getElementById("overlayCard");
const lvlBtns = Array.from(document.querySelectorAll(".lvl-btn"));

// --- THREE.JS BRIGHT STUDIO SCENE ---
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xdbe8f8);
scene.fog = new THREE.Fog(0xdbe8f8, 13, 28);

const camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.1, 60);
camera.position.set(0.35, 1.05, 8.15);
camera.lookAt(0.15, 0.35, 0);

const hemi = new THREE.HemisphereLight(0xffffff, 0x9bb6d6, 1.35);
scene.add(hemi);

const dirLight = new THREE.DirectionalLight(0xfffaf0, 1.55);
dirLight.position.set(5, 9, 7);
dirLight.castShadow = true;
dirLight.shadow.mapSize.set(1024, 1024);
dirLight.shadow.camera.near = 1;
dirLight.shadow.camera.far = 25;
dirLight.shadow.camera.left = -8;
dirLight.shadow.camera.right = 8;
dirLight.shadow.camera.top = 6;
dirLight.shadow.camera.bottom = -6;
scene.add(dirLight);

const rimLight = new THREE.DirectionalLight(0x7dd3fc, 0.75);
rimLight.position.set(-6, 4, -4);
scene.add(rimLight);

const deskMat = new THREE.MeshStandardMaterial({ color: 0xe8dfd3, roughness: 0.62, metalness: 0.04 });
const desk = new THREE.Mesh(new THREE.BoxGeometry(16, 0.5, 9), deskMat);
desk.position.set(0, -2.35, 0.5);
desk.receiveShadow = true;
scene.add(desk);

const gridHelper = new THREE.GridHelper(16, 24, 0xb8cbe0, 0xcbd8e8);
gridHelper.position.set(0, -2.09, 0.5);
scene.add(gridHelper);

const monitorGroup = new THREE.Group();
monitorGroup.position.set(1.05, 0.35, -0.65);
scene.add(monitorGroup);

const frameMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.25, metalness: 0.15 });
const screenBackMat = new THREE.MeshStandardMaterial({
  color: 0xeef5ff, roughness: 0.35, metalness: 0.05, transparent: true, opacity: 0.86
});
const monitorPanel = new THREE.Mesh(new THREE.BoxGeometry(8.1, 4.45, 0.12), screenBackMat);
monitorPanel.position.set(0, 0, -0.18);
monitorPanel.receiveShadow = true;
monitorGroup.add(monitorPanel);

const bezelTop = new THREE.Mesh(new THREE.BoxGeometry(8.24, 0.14, 0.18), frameMat);
bezelTop.position.set(0, 2.24, -0.16);
const bezelBot = bezelTop.clone();
bezelBot.position.set(0, -2.24, -0.16);
const bezelLeft = new THREE.Mesh(new THREE.BoxGeometry(0.14, 4.62, 0.18), frameMat);
bezelLeft.position.set(-4.06, 0, -0.16);
const bezelRight = bezelLeft.clone();
bezelRight.position.set(4.06, 0, -0.16);
monitorGroup.add(bezelTop, bezelBot, bezelLeft, bezelRight);

const standNeck = new THREE.Mesh(
  new THREE.CylinderGeometry(0.22, 0.3, 1.3, 16),
  new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.3, metalness: 0.65 })
);
standNeck.position.set(0, -2.65, -0.35);
monitorGroup.add(standNeck);

// --- BUILD 4 3D APP WINDOWS + 12 TARGET BUTTONS ---
const windowMeshes = [];
const allButtons = [];
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();

const btnGeo = new THREE.BoxGeometry(0.96, 0.44, 0.14);
const ringGeo = new THREE.TorusGeometry(0.56, 0.045, 12, 32);

APPS.forEach((app, appIdx) => {
  const wg = new THREE.Group();
  wg.position.set(...app.basePos);
  monitorGroup.add(wg);

  const card = new THREE.Mesh(
    new THREE.BoxGeometry(3.38, 1.56, 0.12),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.04 })
  );
  card.castShadow = true;
  card.receiveShadow = true;
  wg.add(card);

  const bar = new THREE.Mesh(
    new THREE.BoxGeometry(3.38, 0.34, 0.14),
    new THREE.MeshStandardMaterial({ color: app.color, roughness: 0.35, metalness: 0.08 })
  );
  bar.position.set(0, 0.61, 0.01);
  wg.add(bar);

  const lineMat = new THREE.MeshStandardMaterial({ color: 0xdbe7f5, roughness: 0.5 });
  const bar1 = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.09, 0.04), lineMat);
  bar1.position.set(-0.1, 0.25, 0.07);
  wg.add(bar1);

  const winTag = document.createElement("div");
  winTag.className = "win-tag";
  winTag.style.background = app.hex;
  winTag.textContent = app.title;
  labelsEl.appendChild(winTag);

  windowMeshes.push({ group: wg, basePos: [...app.basePos], app, winTag });

  app.buttons.forEach((label, btnIdx) => {
    const bx = (btnIdx - 1) * 1.08;
    const by = -0.28;
    const mat = new THREE.MeshStandardMaterial({
      color: 0xe2ecf8, emissive: 0x000000, emissiveIntensity: 0, roughness: 0.32, metalness: 0.06
    });
    const bMesh = new THREE.Mesh(btnGeo, mat);
    bMesh.position.set(bx, by, 0.10);
    bMesh.castShadow = true;
    const id = appIdx * 3 + btnIdx;
    bMesh.userData = { btnId: id };
    wg.add(bMesh);

    const ringMat = new THREE.MeshBasicMaterial({ color: 0x0b6cff, transparent: true, opacity: 0 });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.set(bx, by, 0.19);
    ring.scale.set(1.18, 0.62, 1);
    wg.add(ring);

    const tagEl = document.createElement("div");
    tagEl.className = "btn-tag";
    tagEl.textContent = label;
    labelsEl.appendChild(tagEl);

    allButtons.push({
      id, appIdx, btnIdx, label, mesh: bMesh, ring, tagEl, worldPos: new THREE.Vector3()
    });
  });
});

// --- OFFICIAL 3D NEURALLOOT MASCOT (VISIBLE FROM FRAME 1!) ---
const mascotPivot = new THREE.Group();
mascotPivot.position.set(-4.35, -2.08, 0.85);
mascotPivot.scale.setScalar(1.12);
mascotPivot.rotation.y = 0.58;
const mascot = makeAgent();
mascotPivot.add(mascot.root);
scene.add(mascotPivot);

const beamMat = new THREE.LineBasicMaterial({ color: 0x00b4d8, transparent: true, opacity: 0.85 });
const beamGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-2.8, 0, 2.5), new THREE.Vector3(0, 0, 0)]);
const beamLine = new THREE.Line(beamGeo, beamMat);
scene.add(beamLine);

const sparks = [];
const sparkGeo = new THREE.SphereGeometry(0.08, 8, 8);
function spawnBurst(pos, colorHex) {
  for (let i = 0; i < 12; i++) {
    const m = new THREE.Mesh(sparkGeo, new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 1 }));
    m.position.copy(pos);
    const vel = new THREE.Vector3((Math.random() - 0.5) * 4.5, (Math.random() - 0.2) * 4.2, (Math.random() - 0.2) * 2.5);
    scene.add(m);
    sparks.push({ mesh: m, vel, life: 0.55 });
  }
}

// --- GAME STATE ---
let levelIdx = 0;
let running = true;
let levelElapsed = 0;
let hits = 0;
let misses = 0;
let realTargetId = 0;
let shownTargetId = 0;
let shiftTimer = 0;
let staleTimer = 0;
let targetMovedAgo = 0;
let lastTargetHitAt = 0;
let realRevealTimer = 0;
let clockSec = 0;
let mascotActs = { hop: 0, point: 0.4, wave: 0 };
let mascotMoodTimer = 0;

const userTimes = { l1: null, l2: null, l3: null };

function pickNextTarget(excludeId) {
  let next = Math.floor(Math.random() * allButtons.length);
  if (next === excludeId) next = (next + 1 + Math.floor(Math.random() * (allButtons.length - 1))) % allButtons.length;
  return next;
}

function setToast(text, tone) {
  toastEl.className = "toast" + (tone ? " " + tone : "");
  toastText.textContent = text;
}

function triggerShutter() {
  shutterFlash.classList.add("on");
  setTimeout(() => shutterFlash.classList.remove("on"), 150);
  NLA.sfx("tick");
}

function updateVoiceCaption() {
  const lvl = LEVELS[levelIdx];
  if (!lvl.voice) {
    voiceBar.classList.remove("show");
    return;
  }
  voiceBar.classList.add("show");
  const btn = allButtons[realTargetId];
  const app = APPS[btn.appIdx];
  const lines = app.voiceLines;
  voiceText.textContent = lines[hits % lines.length];
}

function updateHud() {
  const lvl = LEVELS[levelIdx];
  valTasks.textContent = hits + " / " + lvl.goal;
  valTime.textContent = levelElapsed.toFixed(1) + "s";
  valAcc.textContent = hits + " / " + misses;
  pillAcc.className = "pill " + (misses === 0 ? "ok" : misses <= 2 ? "warn" : "bad");
  progFill.style.width = Math.min(100, (hits / lvl.goal) * 100) + "%";

  if (lvl.staleInterval > 0) {
    staleBarWrap.classList.add("show");
    const pct = Math.min(100, (staleTimer / lvl.staleInterval) * 100);
    staleFill.style.width = pct + "%";
    staleSec.textContent = staleTimer.toFixed(1) + "s old";
    staleLabel.textContent = shownTargetId !== realTargetId ? "STALE FRAME (MOVED!)" : "SCREENSHOT FROZEN";
  } else {
    staleBarWrap.classList.remove("show");
  }
}

function startLevel(idx, silent) {
  levelIdx = Math.max(0, Math.min(LEVELS.length - 1, idx));
  const lvl = LEVELS[levelIdx];
  running = true;
  levelElapsed = 0;
  hits = 0;
  misses = 0;
  shiftTimer = 0;
  staleTimer = 0;
  targetMovedAgo = 0;
  realRevealTimer = 0;
  lastTargetHitAt = 0;
  realTargetId = levelIdx === 0 ? 0 : pickNextTarget(-1);
  shownTargetId = realTargetId;

  lvlBtns.forEach((b, i) => b.classList.toggle("active", i === levelIdx));
  modeBadge.className = "mode-badge " + lvl.badgeClass;
  modeText.textContent = lvl.badge;
  overlay.classList.add("hidden");
  setToast(lvl.introToast, "");
  updateVoiceCaption();
  updateHud();
  if (!silent) NLA.sfx("whoosh");
}

function showEndCard(won) {
  running = false;
  const lvl = LEVELS[levelIdx];
  if (won) {
    if (levelIdx === 0) userTimes.l1 = levelElapsed;
    if (levelIdx === 1) userTimes.l2 = levelElapsed;
    if (levelIdx === 2) userTimes.l3 = levelElapsed;
  }

  const l1Str = userTimes.l1 != null ? userTimes.l1.toFixed(1) + "s" : (levelIdx === 0 ? levelElapsed.toFixed(1) + "s" : "—");
  const l2Str = userTimes.l2 != null ? userTimes.l2.toFixed(1) + "s" : (levelIdx === 1 ? levelElapsed.toFixed(1) + "s" : "—");
  const speedupStr = (userTimes.l1 && userTimes.l2 && userTimes.l2 > 0.1)
    ? (userTimes.l1 / userTimes.l2).toFixed(1) + "x faster"
    : "Live > Stale";

  const title = won
    ? (levelIdx === 0 ? "L1 Cleared — Feel That Lag?" : levelIdx === 1 ? "L2 Cleared — Live Video Wins!" : "L3 Cleared — Full Speed!")
    : lvl.short + " Timed Out";

  const subtitle = won
    ? (levelIdx === 0
        ? "You finished 5 tasks in " + levelElapsed.toFixed(1) + "s (" + misses + " stale-frame misses). Now try the live video stream in L2."
        : levelIdx === 1
          ? "You cleared 6 tasks in " + levelElapsed.toFixed(1) + "s with live vision. Ready for moving apps in L3?"
          : "You cleared all 8 moving-desktop targets in " + levelElapsed.toFixed(1) + "s!")
    : "You hit " + hits + "/" + lvl.goal + " targets before the clock ran out (" + misses + " misses).";

  const nextBtnHtml = levelIdx < 2
    ? '<button class="btn" id="btnNext">Play ' + LEVELS[levelIdx + 1].short + " →</button>"
    : '<button class="btn" id="btnNext">Replay L1 vs L2</button>';

  overlayCard.innerHTML =
    "<h2>" + title + "</h2>" +
    "<p>" + subtitle + "</p>" +
    '<div class="stats-grid">' +
      '<div class="stat warn"><div class="k">Your L1 (Stale)</div><div class="v">' + l1Str + "</div></div>" +
      '<div class="stat good"><div class="k">Your L2 (Live)</div><div class="v">' + l2Str + "</div></div>" +
      '<div class="stat"><div class="k">Your Run</div><div class="v">' + speedupStr + "</div></div>" +
    "</div>" +
    '<div class="bench-box">' +
      "<strong>OpenAI's Reported Skydive Benchmarks (GPT-6.1 Terra):</strong>" +
      '<div class="bench-row"><span>OSWorld 2.1 avg task time</span><strong>11 min → ~2 min (&gt;5x)</strong></div>' +
      '<div class="bench-row"><span>Action response (Default / Fastest)</span><strong>17x / 26x faster</strong></div>' +
      '<div class="bench-row"><span>Free trial (Plus &amp; Business)</span><strong>Through Jan 2 (1 hr/wk)</strong></div>' +
      '<span class="illus">Illustrative game timing. 11 min → ~2 min and 17x/26x are OpenAI\'s own claims (TechSpot, VentureBeat, The Decoder).</span>' +
    "</div>" +
    '<div class="btn-row">' + nextBtnHtml + '<button class="btn sec" id="btnRetry">Retry ' + lvl.short + "</button></div>";
  overlay.classList.remove("hidden");

  document.getElementById("btnNext").addEventListener("click", () => {
    startLevel(levelIdx < 2 ? levelIdx + 1 : 0, false);
  });
  document.getElementById("btnRetry").addEventListener("click", () => {
    startLevel(levelIdx, false);
  });
}

function handleTapButton(btnId) {
  if (!running) return;
  const lvl = LEVELS[levelIdx];
  const btn = allButtons[btnId];
  const realBtn = allButtons[realTargetId];

  if (btnId === realTargetId) {
    hits++;
    const reactSec = Math.max(0.15, levelElapsed - lastTargetHitAt);
    lastTargetHitAt = levelElapsed;
    spawnBurst(btn.worldPos, 0x10b981);
    mascotActs = { hop: 1, point: 1, wave: 0 };
    mascotMoodTimer = 0.55;

    if (lvl.staleInterval > 0) {
      setToast('Hit "' + btn.label + '"! Caught it before the desktop shifted.', "good");
    } else {
      setToast('Hit "' + btn.label + '" in ' + reactSec.toFixed(2) + "s! Live video tracked the shift.", "good");
    }

    if (hits >= lvl.goal) {
      NLA.feedback("good");
      setTimeout(() => NLA.outcome("win"), 360);
      updateHud();
      showEndCard(true);
      return;
    }

    NLA.feedback("good");
    realTargetId = pickNextTarget(realTargetId);
    shownTargetId = realTargetId;
    shiftTimer = 0;
    targetMovedAgo = 0;
    if (lvl.staleInterval > 0) {
      staleTimer = 0;
      triggerShutter();
    }
    updateVoiceCaption();
    updateHud();
  } else {
    misses++;
    spawnBurst(btn.worldPos, 0xe11d48);
    NLA.feedback("bad");
    mascotActs = { hop: 0, point: 0.2, wave: 1 };
    mascotMoodTimer = 0.5;

    if (lvl.staleInterval > 0 && btnId === shownTargetId && shownTargetId !== realTargetId) {
      realRevealTimer = 1.15;
      setToast("Missed! That button moved " + targetMovedAgo.toFixed(1) + "s ago — your screenshot was stale (real target: " + realBtn.label + ").", "bad");
    } else {
      setToast('Missed "' + btn.label + '" — active target is "' + realBtn.label + '".', "bad");
    }
    updateHud();
  }
}

function onPointerDown(e) {
  if (!running) return;
  const rect = canvas.getBoundingClientRect();
  const clientX = e.touches ? e.touches[0].clientX : e.clientX;
  const clientY = e.touches ? e.touches[0].clientY : e.clientY;
  pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;

  raycaster.setFromCamera(pointer, camera);
  const hits3d = raycaster.intersectObjects(allButtons.map(b => b.mesh), false);
  if (hits3d.length > 0) {
    handleTapButton(hits3d[0].object.userData.btnId);
    return;
  }

  let bestId = -1;
  let bestDist = 58;
  const px = clientX - rect.left;
  const py = clientY - rect.top;
  for (const b of allButtons) {
    const v = b.worldPos.clone().project(camera);
    const sx = (v.x * 0.5 + 0.5) * rect.width;
    const sy = (-v.y * 0.5 + 0.5) * rect.height;
    const d = Math.hypot(px - sx, py - sy);
    if (d < bestDist) {
      bestDist = d;
      bestId = b.id;
    }
  }
  if (bestId >= 0) handleTapButton(bestId);
}

canvas.addEventListener("pointerdown", onPointerDown);
lvlBtns.forEach(btn => {
  btn.addEventListener("click", () => startLevel(parseInt(btn.dataset.lvl, 10), false));
});

function resize() {
  const w = stage.clientWidth || 800;
  const h = stage.clientHeight || 450;
  renderer.setSize(w, h, false);
  const asp = w / h;
  camera.aspect = asp;
  if (asp < 0.95) {
    // Portrait mobile: pull back and center on the 4 windows, tuck mascot lower-left
    camera.fov = 48;
    camera.position.set(0.75, 0.85, 13.8);
    camera.lookAt(0.75, 0.15, -0.4);
    mascotPivot.position.set(-2.35, -2.35, 1.35);
    mascotPivot.scale.setScalar(0.88);
  } else if (asp < 1.25) {
    // Square 1080x1080 clip: crisp hero framing of mascot + 4 windows
    camera.fov = 44;
    camera.position.set(0.15, 0.85, 11.4);
    camera.lookAt(0.15, 0.25, -0.4);
    mascotPivot.position.set(-3.95, -2.08, 0.95);
    mascotPivot.scale.setScalar(1.08);
  } else {
    // Desktop 16:9
    camera.fov = 42;
    camera.position.set(0.15, 0.95, 9.15);
    camera.lookAt(0.15, 0.25, -0.4);
    mascotPivot.position.set(-4.35, -2.08, 0.85);
    mascotPivot.scale.setScalar(1.12);
  }
  camera.updateProjectionMatrix();
}
window.addEventListener("resize", resize);
resize();

let autoTimer = 0;
let autoStep = 0;
function stepAutoplay(dt) {
  if (!AUTOPLAY || !running) return;
  autoTimer += dt;
  if (levelIdx === 0) {
    if (autoStep === 0 && shownTargetId !== realTargetId && autoTimer > 1.8) {
      autoStep = 1;
      handleTapButton(shownTargetId);
      autoTimer = 0;
    } else if (autoStep >= 1 && autoTimer > 1.0 && shownTargetId === realTargetId) {
      handleTapButton(realTargetId);
      autoTimer = 0;
    }
  } else if (levelIdx === 1) {
    if (autoTimer > 0.72) {
      handleTapButton(realTargetId);
      autoTimer = 0;
    }
  } else if (levelIdx === 2) {
    if (autoTimer > 0.62) {
      handleTapButton(realTargetId);
      autoTimer = 0;
    }
  }
}

let lastTs = performance.now();
function tick(now) {
  requestAnimationFrame(tick);
  if (document.hidden) { lastTs = now; return; }
  const rawDt = Math.min(0.05, (now - lastTs) / 1000);
  lastTs = now;
  const dt = rawDt * SPEED;
  clockSec += dt;

  const lvl = LEVELS[levelIdx];

  if (running) {
    levelElapsed += dt;
    shiftTimer += dt;
    if (realRevealTimer > 0) realRevealTimer = Math.max(0, realRevealTimer - dt);

    if (shiftTimer >= lvl.shiftInterval) {
      shiftTimer = 0;
      realTargetId = pickNextTarget(realTargetId);
      targetMovedAgo = 0;
      if (lvl.staleInterval === 0) {
        shownTargetId = realTargetId;
        updateVoiceCaption();
      }
    } else if (shownTargetId !== realTargetId) {
      targetMovedAgo += dt;
    }

    if (lvl.staleInterval > 0) {
      staleTimer += dt;
      if (staleTimer >= lvl.staleInterval) {
        staleTimer = 0;
        shownTargetId = realTargetId;
        targetMovedAgo = 0;
        triggerShutter();
      }
    }

    if (levelElapsed >= lvl.timeLimit) {
      NLA.outcome("lose");
      showEndCard(false);
    }

    stepAutoplay(dt);
    updateHud();
  }

  windowMeshes.forEach((w, idx) => {
    if (!REDUCED && lvl.movingWindows) {
      const ph = clockSec * 1.65 + idx * 1.55;
      w.group.position.x = w.basePos[0] + Math.sin(ph) * 0.42;
      w.group.position.y = w.basePos[1] + Math.cos(ph * 1.2) * 0.24;
      w.group.rotation.y = Math.sin(ph * 0.8) * 0.08;
    } else if (!REDUCED) {
      const ph = clockSec * 0.9 + idx * 1.2;
      w.group.position.x = w.basePos[0];
      w.group.position.y = w.basePos[1] + Math.sin(ph) * 0.04;
      w.group.rotation.y = Math.sin(ph * 0.5) * 0.025;
    } else {
      w.group.position.set(...w.basePos);
      w.group.rotation.set(0, 0, 0);
    }
  });

  const stageW = stage.clientWidth || 800;
  const stageH = stage.clientHeight || 450;

  windowMeshes.forEach((w) => {
    const wp = new THREE.Vector3(0, 0.61, 0.14);
    w.group.localToWorld(wp);
    wp.project(camera);
    w.winTag.style.left = ((wp.x * 0.5 + 0.5) * stageW) + "px";
    w.winTag.style.top = ((-wp.y * 0.5 + 0.5) * stageH) + "px";
  });

  let activeWorldPos = null;
  allButtons.forEach((b) => {
    b.mesh.getWorldPosition(b.worldPos);
    const isShown = b.id === shownTargetId;
    const isReal = b.id === realTargetId;
    const isStaleGhost = isShown && lvl.staleInterval > 0 && !isReal;
    const showRealReveal = realRevealTimer > 0 && isReal && !isShown;

    if (isShown) {
      activeWorldPos = b.worldPos;
      const pulse = 0.5 + 0.5 * Math.sin(clockSec * 9);
      b.mesh.material.color.setHex(isStaleGhost ? 0xf59e0b : 0x0b6cff);
      b.mesh.material.emissive.setHex(isStaleGhost ? 0xd97706 : 0x2563eb);
      b.mesh.material.emissiveIntensity = 0.35 + 0.35 * pulse;
      b.ring.material.color.setHex(isStaleGhost ? 0xf59e0b : 0x00b4d8);
      b.ring.material.opacity = 0.65 + 0.35 * pulse;
      b.ring.scale.set(1.18 + 0.08 * pulse, 0.62 + 0.05 * pulse, 1);
      b.tagEl.className = "btn-tag active" + (isStaleGhost ? " stale-ghost" : "");
    } else if (showRealReveal) {
      b.mesh.material.color.setHex(0x10b981);
      b.mesh.material.emissive.setHex(0x059669);
      b.mesh.material.emissiveIntensity = 0.45;
      b.ring.material.color.setHex(0x10b981);
      b.ring.material.opacity = 0.85;
      b.tagEl.className = "btn-tag real-reveal";
    } else {
      b.mesh.material.color.setHex(0xe2ecf8);
      b.mesh.material.emissive.setHex(0x000000);
      b.mesh.material.emissiveIntensity = 0;
      b.ring.material.opacity = 0;
      b.tagEl.className = "btn-tag";
    }

    const proj = b.worldPos.clone().project(camera);
    b.tagEl.style.left = ((proj.x * 0.5 + 0.5) * stageW) + "px";
    b.tagEl.style.top = ((-proj.y * 0.5 + 0.5) * stageH) + "px";
  });

  if (activeWorldPos && lvl.staleInterval === 0) {
    beamLine.visible = true;
    const handPos = new THREE.Vector3(-3.65, -0.55, 0.95);
    beamGeo.setFromPoints([handPos, activeWorldPos]);
    beamMat.color.setHex(lvl.id === 2 ? 0x2563eb : 0x00b4d8);
  } else {
    beamLine.visible = false;
  }

  for (let i = sparks.length - 1; i >= 0; i--) {
    const s = sparks[i];
    s.life -= dt;
    if (s.life <= 0) {
      scene.remove(s.mesh);
      sparks.splice(i, 1);
    } else {
      s.mesh.position.addScaledVector(s.vel, dt);
      s.vel.y -= 8.5 * dt;
      s.mesh.material.opacity = Math.max(0, s.life / 0.55);
    }
  }

  if (mascotMoodTimer > 0) {
    mascotMoodTimer -= dt;
    if (mascotMoodTimer <= 0) mascotActs = { hop: 0, point: 0.4, wave: 0 };
  }
  mascot.pose(clockSec, mascotActs);

  renderer.render(scene, camera);
}

window.__skydive = {
  startLevel: (i) => startLevel(i, true),
  tapActive: () => handleTapButton(realTargetId),
  tapWrong: () => handleTapButton((realTargetId + 1) % allButtons.length),
  forceStaleShift: () => {
    realTargetId = pickNextTarget(realTargetId);
    targetMovedAgo = 1.6;
  },
  tapShown: () => handleTapButton(shownTargetId),
  showEndCard: (won = true) => showEndCard(won),
  state: () => ({
    levelIdx, running, hits, misses, levelElapsed,
    realTargetId, shownTargetId, userTimes
  })
};

startLevel(0, true);
requestAnimationFrame(tick);
