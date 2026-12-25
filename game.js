// ================= ป้องกันเลื่อน/ซูมบน iOS & เต็มจอ =================
document.addEventListener('gesturestart', e => e.preventDefault());
document.addEventListener('touchmove', e => {
  if (e.target.id === 'gameCanvas' || e.target.id === 'joystickZone') e.preventDefault();
}, { passive: false });

const canvas = document.getElementById('gameCanvas');
const menuBgm = document.getElementById('menuBgm');
const chaseBgm = document.getElementById('chaseBgm');
const fadeOverlay = document.getElementById('fadeOverlay');
const bloodOverlay = document.getElementById('bloodOverlay');
const alertEdge = document.getElementById('alertEdge');
const hideVignette = document.getElementById('hideVignette');

// ตัวเชื่อมไฟล์ online.js (รองรับทั้งโหมด Offline และ Play Online)
const Online = window.GranachiOnline || null;

// ================= สถานะเกม (รองรับ Offline & Play Online) =================
const state = {
  screen: 'main',    // main | mode | game | end | exit
  phase: 'idle',     // idle | splash | wakeup | playing | attack | ending
  paused: false,
  mode: 'normal',
  nightmare: false,
  lockMode: false,
  day: 1,
  maxDays: 5,
  codeValue: '4829',
  heldItem: null,    // null | 'hammer' | 'key' | 'code' | 'watermelon' | 'cutters'

  // กรงเหล็ก (Hard/Extreme) + ตู้เย็น + แตงโม + หลังบ้าน + เครื่องหั่น + ตู้ไฟ
  cageRequired: false,
  cageOpen: true,
  cageOpenProgress: 0,
  wireCut: false,
  fridgeOpen: false,
  fridgeSlide: 0,
  backDoorOpen: false,
  backDoorSlide: 0,
  watermelonState: 'inFridge', // inFridge | held | dropped | placed | sliced
  slicerAnimating: false,
  slicerAnimT: 0,
  slicerHasCut: false,
  fuseBoxOpen: false,
  fuseSlide: 0,

  // ระบบซ่อนใต้เตียง
  hiding: false,
  hidingBed: null,
  hideYawCenter: 0,
  hideExitPos: { x: 0, y: 0, z: 0 },

  // ระบบประตูทางออก
  codeUnlocked: false,
  plankBroken: false,
  doorUnlocked: false,
  doorOpenProgress: 0,

  // AI Granachi & เสียงไล่ล่า
  grannySpeeds: { easy: 2.0, normal: 3.15, hard: 4.5, extreme: 6.2 },
  lastNoisePos: null,
  noiseTimer: 0,
  lastSeenPos: null,
  alertTimer: 0,
  wasSeeingPlayer: false,
  seenGraceTimer: 0,
  chaseAudioWanted: false,
  chaseVol: 0,
  animTimer: 0,
  endingStage: 0,
  walkBob: 0,
  attackStartQuat: new THREE.Quaternion(),
  grannyWalkPhase: 0,
  grannyPath: [],
  grannyPathTimer: 0,
  grannyStuckTimer: 0,
  grannyLastX: 0,
  grannyLastZ: 0,

  // สถานะ Play Online (เชื่อมกับ online.js)
  isOnline: false,
  playerAnimState: 'idle',   // idle | walk | hiding | attacked | fallen
  playerEscaped: false,
  keyDrawerIdx: 0,
  hammerDrawerIdx: 1,
  codeSpotIdx: 0,
  remoteGrannyTarget: { x: -1.0, y: 0, z: 6.5, yaw: 0, chasing: false, walkPhase: 0 }
};

const FLOOR1_Y = 0;
const FLOOR2_Y = 4.6;
const EYE_H = 1.65;
const WALL_H = 4.4;
const PLAYER_R = 0.44;
const GRANNY_R = 0.56;

// ================= ระบบเสียง (Web Audio API + Fade Chase Music รองรับ iOS) =================
let audioCtx = null;
let chaseGainNode = null;
let chaseNodeReady = false;

function ensureAudio() {
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) audioCtx = new AC();
  }
  if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
  if (audioCtx && !chaseNodeReady) {
    try {
      const src = audioCtx.createMediaElementSource(chaseBgm);
      chaseGainNode = audioCtx.createGain();
      chaseGainNode.gain.value = 0;
      src.connect(chaseGainNode);
      chaseGainNode.connect(audioCtx.destination);
      chaseNodeReady = true;
    } catch (e) {
      chaseGainNode = null;
      chaseNodeReady = true;
    }
  }
}

function setChaseVolume(v) {
  const cl = Math.max(0, Math.min(1, v));
  if (chaseGainNode && audioCtx) {
    chaseGainNode.gain.setValueAtTime(cl, audioCtx.currentTime);
  } else {
    try { chaseBgm.volume = cl; } catch (e) {}
  }
}

function updateChaseMusic(dt) {
  const active = state.chaseAudioWanted && state.phase === 'playing' && !state.paused && !state.hiding;
  if (active) {
    ensureAudio();
    if (chaseBgm.paused) {
      chaseBgm.loop = true;
      chaseBgm.play().catch(() => {});
    }
    state.chaseVol = Math.min(0.88, state.chaseVol + dt * 2.4);
  } else {
    state.chaseVol = Math.max(0, state.chaseVol - dt * 0.36);
    if (state.chaseVol <= 0.005 && !chaseBgm.paused) {
      chaseBgm.pause();
      chaseBgm.currentTime = 0;
    }
  }
  setChaseVolume(state.chaseVol);
  alertEdge.style.opacity = active ? String(Math.min(1, state.chaseVol * 1.15)) : String(Math.max(0, state.chaseVol * 0.8));
}

function stopChaseMusicImmediate() {
  state.chaseAudioWanted = false;
  state.chaseVol = 0;
  setChaseVolume(0);
  chaseBgm.pause();
  chaseBgm.currentTime = 0;
  alertEdge.style.opacity = '0';
}

function playTone(f1, f2, dur, type = 'sine', vol = 0.22) {
  ensureAudio();
  if (!audioCtx) return;
  const t = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(f1, t);
  if (f2 !== f1) osc.frequency.exponentialRampToValueAtTime(Math.max(25, f2), t + dur);
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(gain); gain.connect(audioCtx.destination);
  osc.start(t); osc.stop(t + dur);
}

function playNoiseBurst(dur, vol = 0.25, lowFreq = 400) {
  ensureAudio();
  if (!audioCtx) return;
  const buf = audioCtx.createBuffer(1, audioCtx.sampleRate * dur, audioCtx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const src = audioCtx.createBufferSource();
  src.buffer = buf;
  const flt = audioCtx.createBiquadFilter();
  flt.type = 'lowpass'; flt.frequency.value = lowFreq;
  const g = audioCtx.createGain();
  g.gain.setValueAtTime(vol, audioCtx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
  src.connect(flt); flt.connect(g); g.connect(audioCtx.destination);
  src.start();
}

function playSpottedSting() {
  ensureAudio();
  if (!audioCtx) return;
  const now = audioCtx.currentTime;
  [185, 261.6, 554.4, 784].forEach((freq, i) => {
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = i % 2 === 0 ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(freq * 0.94, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.12, now + 0.18);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.88, now + 0.85);
    const flt = audioCtx.createBiquadFilter();
    flt.type = 'lowpass'; flt.frequency.value = 1800;
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(i === 0 ? 0.16 : 0.1, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
    osc.connect(flt); flt.connect(g); g.connect(audioCtx.destination);
    osc.start(now); osc.stop(now + 0.92);
  });
}

function tryPlayMenuMusic() {
  if (state.screen !== 'main' && state.screen !== 'mode') return;
  menuBgm.loop = true;
  if (menuBgm.paused) menuBgm.play().catch(() => {});
}

function stopMenuMusic() {
  menuBgm.pause();
  menuBgm.currentTime = 0;
}

window.addEventListener('DOMContentLoaded', tryPlayMenuMusic);
window.addEventListener('load', tryPlayMenuMusic);
['pointerdown', 'touchstart', 'click', 'keydown'].forEach(ev => {
  window.addEventListener(ev, () => {
    ensureAudio();
    if (state.screen === 'main' || state.screen === 'mode') tryPlayMenuMusic();
  }, { passive: true });
});

function showToast(msg, ms = 2700) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.classList.remove('hidden');
  clearTimeout(t._tm);
  t._tm = setTimeout(() => t.classList.add('hidden'), ms);
}

// ================= ปุ่มเมนูหลัก / เลือกโหมด / Pause / Exit =================
document.getElementById('playBtn').onclick = () => {
  ensureAudio();
  state.screen = 'mode';
  document.getElementById('mainMenu').classList.add('hidden');
  document.getElementById('modeMenu').classList.remove('hidden');
  tryPlayMenuMusic();
};

document.getElementById('exitBtn').onclick = () => {
  stopMenuMusic();
  stopChaseMusicImmediate();
  if (window.Capacitor?.Plugins?.App?.exitApp) { window.Capacitor.Plugins.App.exitApp(); return; }
  if (navigator.app && typeof navigator.app.exitApp === 'function') { navigator.app.exitApp(); return; }
  window.close();
  state.screen = 'exit';
  document.getElementById('mainMenu').classList.add('hidden');
  document.getElementById('exitScreen').classList.remove('hidden');
};

document.getElementById('reopenBtn').onclick = () => {
  state.screen = 'main';
  document.getElementById('exitScreen').classList.add('hidden');
  document.getElementById('mainMenu').classList.remove('hidden');
  tryPlayMenuMusic();
};

document.getElementById('backToMainBtn').onclick = () => {
  state.screen = 'main';
  document.getElementById('modeMenu').classList.add('hidden');
  document.getElementById('mainMenu').classList.remove('hidden');
};

document.querySelectorAll('.check-row[data-mode]').forEach(row => {
  row.onclick = () => {
    document.querySelectorAll('.check-row[data-mode]').forEach(r => {
      r.classList.remove('selected');
      r.querySelector('.chk-box').textContent = '';
    });
    row.classList.add('selected');
    row.querySelector('.chk-box').textContent = '✓';
    state.mode = row.dataset.mode;
    playTone(520, 620, 0.06, 'sine', 0.12);
  };
});

document.getElementById('nightmareRow').onclick = () => {
  state.nightmare = !state.nightmare;
  document.getElementById('nightmareRow').classList.toggle('selected', state.nightmare);
  document.getElementById('nightmareChk').textContent = state.nightmare ? '✓' : '';
  playTone(state.nightmare ? 180 : 420, state.nightmare ? 90 : 520, 0.09, 'triangle', 0.15);
};

document.getElementById('lockRow').onclick = () => {
  state.lockMode = !state.lockMode;
  document.getElementById('lockRow').classList.toggle('selected', state.lockMode);
  document.getElementById('lockChk').textContent = state.lockMode ? '✓' : '';
  playTone(state.lockMode ? 240 : 460, state.lockMode ? 120 : 560, 0.09, 'square', 0.12);
};

document.getElementById('nextStartBtn').onclick = () => {
  ensureAudio();
  stopMenuMusic();
  document.getElementById('modeMenu').classList.add('hidden');
  startNewGame();
};

document.getElementById('menuBtn').onclick = () => {
  if (state.phase !== 'playing') return;
  state.paused = true;
  resetJoystick();
  lookTouchId = null;
  document.getElementById('pauseMenu').classList.remove('hidden');
  document.getElementById('joystickZone').classList.add('hidden');
  if (document.pointerLockElement) document.exitPointerLock?.();
};

document.getElementById('continueBtn').onclick = () => {
  state.paused = false;
  document.getElementById('pauseMenu').classList.add('hidden');
  if (!state.hiding) document.getElementById('joystickZone').classList.remove('hidden');
};

document.getElementById('pauseMainMenuBtn').onclick = returnToMainMenu;
document.getElementById('endMainBtn').onclick = returnToMainMenu;
document.getElementById('endingMainBtn').onclick = returnToMainMenu;
document.getElementById('exitHideBtn').onclick = exitHiding;

function returnToMainMenu(leaveOnline = true) {
  if (leaveOnline !== false && state.isOnline && Online) {
    Online.leaveRoom();
  }
  state.isOnline = false;
  state.paused = false;
  state.screen = 'main';
  state.phase = 'idle';
  state.playerEscaped = false;
  state.playerAnimState = 'idle';
  if (Online) Online.hideRoomHud();
  exitHidingSilent();
  resetJoystick();
  lookTouchId = null;
  stopChaseMusicImmediate();
  if (document.pointerLockElement) document.exitPointerLock?.();
  ['hud', 'pauseMenu', 'daySplash', 'endScreen', 'endRestartOnlineBtn', 'modeMenu', 'onlineMenu', 'actionArea', 'exitHideBtn', 'toast', 'endingOverlay', 'endingMainBtn'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.add('hidden');
    el.classList.remove('show');
  });
  bloodOverlay.style.opacity = '0';
  fadeOverlay.style.opacity = '0';
  applyNightmareTheme();
  document.getElementById('mainMenu').classList.remove('hidden');
  menuBgm.currentTime = 0;
  tryPlayMenuMusic();
}

// ================= Helper ซิงก์สถานะของในแมพเดิมกับ online.js =================
function getWorldSyncSnapshot() {
  return {
    mode: state.mode,
    nightmare: state.nightmare,
    lockMode: state.lockMode,
    cageRequired: state.cageRequired,
    cageOpen: state.cageOpen,
    wireCut: state.wireCut,
    fridgeOpen: state.fridgeOpen,
    backDoorOpen: state.backDoorOpen,
    watermelonState: state.watermelonState,
    slicerHasCut: state.slicerHasCut,
    fuseBoxOpen: state.fuseBoxOpen,
    codeValue: state.codeValue,
    codeSpotIdx: state.codeSpotIdx,
    keyDrawerIdx: state.keyDrawerIdx,
    hammerDrawerIdx: state.hammerDrawerIdx,
    drawerOpenStates: drawers.map(d => d.open),
    codeUnlocked: state.codeUnlocked,
    plankBroken: state.plankBroken,
    doorUnlocked: state.doorUnlocked
  };
}

function pushWorldPatch(partial) {
  if (state.isOnline && Online && typeof Online.pushWorldUpdate === 'function') {
    Online.pushWorldUpdate(partial);
  }
}

function applyRemoteWorldState(w) {
  if (!w) return;

  // ตู้เย็น & ประตูหลังบ้าน & ตู้ไฟ
  if (typeof w.fridgeOpen === 'boolean') {
    state.fridgeOpen = w.fridgeOpen;
    fridgeDoorHit.userData.label = state.fridgeOpen ? 'ปิดตู้เย็น' : 'เปิดตู้เย็น';
  }
  if (typeof w.backDoorOpen === 'boolean') {
    state.backDoorOpen = w.backDoorOpen;
    backDoorHit.userData.label = state.backDoorOpen ? 'ปิดประตูหลังบ้าน' : 'เปิดประตูไปหลังบ้าน';
    backDoorCollider.minX = state.backDoorOpen ? 999 : -5.4;
    backDoorCollider.maxX = state.backDoorOpen ? 999 : -2.6;
  }
  if (typeof w.fuseBoxOpen === 'boolean') state.fuseBoxOpen = w.fuseBoxOpen;

  // ลิ้นชักทั้งหมด
  if (Array.isArray(w.drawerOpenStates)) {
    w.drawerOpenStates.forEach((isOpen, idx) => {
      if (!drawers[idx]) return;
      drawers[idx].open = !!isOpen;
      drawers[idx].hit.userData.label = isOpen ? 'ปิดลิ้นชัก' : 'เปิดลิ้นชัก';
    });
  }

  // สายไฟ & กรงเหล็ก
  if (w.wireCut && !state.wireCut) {
    state.wireCut = true;
    powerWireIntact.visible = false;
    powerWireCutL.visible = true;
    powerWireCutR.visible = true;
    fuseLedMat.color.setHex(0x3dff67);
  }
  if (typeof w.cageOpen === 'boolean') {
    state.cageOpen = w.cageOpen;
    cageCollider.minX = state.cageOpen ? 999 : -1.5;
    cageCollider.maxX = state.cageOpen ? 999 : 1.5;
  }

  // ใบโค้ด
  if (w.codeValue && w.codeValue !== state.codeValue) {
    state.codeValue = w.codeValue;
    redrawCodePaperTexture(state.codeValue);
  }
  if (typeof w.codeSpotIdx === 'number' && w.codeSpotIdx !== state.codeSpotIdx && codePaperWorld.parent === scene && w.item_code !== 'held') {
    state.codeSpotIdx = w.codeSpotIdx;
    const spot = codeWallSpots[state.codeSpotIdx % codeWallSpots.length];
    codePaperWorld.position.set(spot.x, spot.y, spot.z);
    codePaperWorld.rotation.set(0, spot.rotY, 0);
  }

  // แตงโม & เครื่องหั่นผลไม้หลังบ้าน
  if (w.watermelonState && w.watermelonState !== state.watermelonState) {
    if (state.heldItem !== 'watermelon') {
      state.watermelonState = w.watermelonState;
      if (w.watermelonState === 'inFridge') {
        fridgeGroup.add(watermelonWorld);
        watermelonWorld.position.set(0, 1.07, 0.08);
        watermelonWorld.rotation.set(0, 0, 0);
        watermelonWorld.visible = true;
      } else if (w.watermelonState === 'held') {
        scene.add(watermelonWorld);
        watermelonWorld.visible = false;
      } else if (w.watermelonState === 'placed') {
        scene.add(watermelonWorld);
        watermelonWorld.position.set(-4.1, 1.32, 19.6);
        watermelonWorld.rotation.set(0, 0, 0);
        watermelonWorld.visible = true;
      } else if (w.watermelonState === 'sliced') {
        watermelonWorld.visible = false;
      }
    }
  }
  if (w.slicerHasCut && !state.slicerHasCut) {
    state.slicerHasCut = true;
    state.watermelonState = 'sliced';
    watermelonWorld.visible = false;
    melonHalfL.visible = true; melonHalfR.visible = true;
    melonHalfL.position.set(-5.76, 0.18, 19.6);
    melonHalfR.position.set(-2.44, 0.18, 19.6);
    if (state.heldItem !== 'cutters' && w.item_cutters !== 'held') {
      scene.add(cuttersWorld);
      cuttersWorld.visible = true;
      cuttersWorld.position.set(-4.1, 1.12, 19.22);
      cuttersWorld.rotation.set(Math.PI / 2, 0, 0.35);
    }
  }

  // สถานะหยิบ/วางไอเทมแต่ละชิ้น (คีย์แบนกันข้อมูลทับกัน)
  ['hammer', 'key', 'cutters', 'code', 'watermelon'].forEach(itemId => {
    const val = w['item_' + itemId];
    if (val === undefined || state.heldItem === itemId) return;
    const model = getItemModel(itemId);
    if (val === 'held') {
      drawers.forEach(d => { if (d.itemInside === itemId) d.itemInside = null; });
      scene.add(model);
      model.visible = false;
    } else if (val && typeof val === 'object') {
      drawers.forEach(d => { if (d.itemInside === itemId) d.itemInside = null; });
      scene.add(model);
      if (itemId === 'watermelon') {
        model.position.set(val.x, val.y + 0.23, val.z);
        model.rotation.set(0, 0, 0);
      } else if (itemId === 'code') {
        model.position.set(val.x, val.y + 0.04, val.z);
        model.rotation.set(-Math.PI / 2, 0, 0);
      } else {
        model.position.set(val.x, val.y + 0.12, val.z);
        model.rotation.set(Math.PI / 2, 0, 0.4);
      }
      model.visible = true;
    }
  });

  // ประตูทางออกหลัก
  if (w.codeUnlocked && !state.codeUnlocked) {
    state.codeUnlocked = true;
    redrawKeypadTexture(true);
  }
  if (w.plankBroken && !state.plankBroken) {
    state.plankBroken = true;
    plankGroup.visible = false;
  }
  if (w.doorUnlocked && !state.doorUnlocked) {
    state.doorUnlocked = true;
    padlockMesh.visible = false;
    exitDoorCollider.minX = 999; exitDoorCollider.maxX = 999;
  }

  updateObjStatus();
}

// ================= สร้าง Procedural Texture =================
function makeTex(draw, repX = 1, repY = 1) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  draw(c.getContext('2d'), 256, 256);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repX, repY);
  return t;
}

const texWallNormal = makeTex((ctx, w, h) => {
  ctx.fillStyle = '#c9bdaa'; ctx.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 32) { ctx.fillStyle = 'rgba(115,100,82,0.14)'; ctx.fillRect(x, 0, 12, h); }
  ctx.fillStyle = 'rgba(80,68,50,0.08)';
  for (let i = 0; i < 650; i++) ctx.fillRect(Math.random()*w, Math.random()*h, 2, 2);
  ctx.fillStyle = '#5a3a22'; ctx.fillRect(0, h - 22, w, 22);
  ctx.fillStyle = '#7c5334'; ctx.fillRect(0, h - 26, w, 4);
}, 3, 1);

const texWallHorror = makeTex((ctx, w, h) => {
  ctx.fillStyle = '#472a27'; ctx.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 32) { ctx.fillStyle = 'rgba(20,0,0,0.35)'; ctx.fillRect(x, 0, 12, h); }
  for (let i = 0; i < 24; i++) {
    const gx = Math.random()*w, gy = Math.random()*h;
    const gr = ctx.createRadialGradient(gx, gy, 2, gx, gy, 28);
    gr.addColorStop(0, 'rgba(95,8,8,0.55)');
    gr.addColorStop(1, 'rgba(30,0,0,0)');
    ctx.fillStyle = gr; ctx.fillRect(gx-30, gy-30, 60, 60);
  }
  ctx.fillStyle = '#240c0c'; ctx.fillRect(0, h - 22, w, 22);
}, 3, 1);

const texExteriorSiding = makeTex((ctx, w, h) => {
  ctx.fillStyle = '#3b332c'; ctx.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 26) {
    ctx.fillStyle = (y/26) % 2 === 0 ? '#443a31' : '#332b24';
    ctx.fillRect(0, y, w, 23);
    ctx.fillStyle = '#1c1611'; ctx.fillRect(0, y + 23, w, 3);
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    for (let i = 0; i < 18; i++) ctx.fillRect(Math.random()*w, y + 4, 24, 2);
  }
}, 4, 2);

const texRoofShingle = makeTex((ctx, w, h) => {
  ctx.fillStyle = '#1f1c1c'; ctx.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 24) {
    const off = (y/24) % 2 === 0 ? 0 : 16;
    for (let x = -16; x < w; x += 32) {
      ctx.fillStyle = ((x+y) % 64 === 0) ? '#2c2625' : '#241f1e';
      ctx.fillRect(x + off, y, 30, 21);
      ctx.strokeStyle = '#100d0d'; ctx.lineWidth = 2; ctx.strokeRect(x + off, y, 30, 21);
    }
  }
}, 5, 3);

const texGrass = makeTex((ctx, w, h) => {
  ctx.fillStyle = '#1e331b'; ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 950; i++) {
    ctx.fillStyle = i % 3 === 0 ? '#2f5226' : (i % 3 === 1 ? '#142612' : '#3a5e2d');
    ctx.fillRect(Math.random()*w, Math.random()*h, 3, 10);
  }
}, 16, 16);

const texFence = makeTex((ctx, w, h) => {
  ctx.fillStyle = '#2d1e12'; ctx.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 32) {
    ctx.fillStyle = (x / 32) % 2 === 0 ? '#5c3f28' : '#513722';
    ctx.fillRect(x + 2, 0, 28, h);
    ctx.fillStyle = 'rgba(20,10,5,0.22)';
    for (let i = 0; i < 16; i++) ctx.fillRect(x + 4 + Math.random()*22, 0, 2, h);
    ctx.fillStyle = 'rgba(24,42,18,0.38)';
    ctx.fillRect(x + 2, h - 38, 28, 38);
  }
  ctx.fillStyle = '#3b2717';
  ctx.fillRect(0, 42, w, 18);
  ctx.fillRect(0, h - 72, w, 18);
  ctx.fillStyle = '#1f1f1f';
  for (let x = 14; x < w; x += 32) {
    ctx.fillRect(x, 48, 4, 4);
    ctx.fillRect(x, h - 66, 4, 4);
  }
}, 4, 1);

const texWatermelon = makeTex((ctx, w, h) => {
  ctx.fillStyle = '#246b28'; ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#0d3612';
  ctx.lineWidth = 14;
  for (let x = 16; x < w; x += 36) {
    ctx.beginPath();
    for (let y = 0; y <= h; y += 16) {
      const ox = Math.sin(y * 0.08) * 6;
      if (y === 0) ctx.moveTo(x + ox, y);
      else ctx.lineTo(x + ox, y);
    }
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(130, 210, 95, 0.2)';
  for (let i = 0; i < 200; i++) ctx.fillRect(Math.random()*w, Math.random()*h, 3, 3);
}, 1, 1);

const texDirtPath = makeTex((ctx, w, h) => {
  ctx.fillStyle = '#3d3124'; ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 500; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#4e3f2f' : '#2b2218';
    ctx.fillRect(Math.random()*w, Math.random()*h, 5, 4);
  }
}, 1, 5);

const texBark = makeTex((ctx, w, h) => {
  ctx.fillStyle = '#2d2016'; ctx.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 12) {
    ctx.fillStyle = x % 24 === 0 ? '#3a291c' : '#1f150e';
    ctx.fillRect(x, 0, 7, h);
  }
}, 1, 2);

const texFloorWood = makeTex((ctx, w, h) => {
  ctx.fillStyle = '#8b5e38'; ctx.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 32) {
    ctx.fillStyle = y % 64 === 0 ? '#7d522f' : '#966640';
    ctx.fillRect(0, y, w, 30);
    ctx.fillStyle = 'rgba(45,25,10,0.2)';
    ctx.fillRect(0, y + 10, w, 2); ctx.fillRect(0, y + 20, w, 1);
    ctx.strokeStyle = '#3b2412'; ctx.lineWidth = 2; ctx.strokeRect(0, y, w, 30);
  }
}, 5, 5);

const texBathTile = makeTex((ctx, w, h) => {
  ctx.fillStyle = '#d4dee3'; ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#8c9ea6'; ctx.lineWidth = 4;
  for (let x = 0; x < w; x += 64) {
    for (let y = 0; y < h; y += 64) {
      ctx.fillStyle = ((x/64 + y/64) % 2 === 0) ? '#dce5ea' : '#c6d3d9';
      ctx.fillRect(x, y, 64, 64); ctx.strokeRect(x, y, 64, 64);
    }
  }
}, 3, 3);

const texWoodFurn = makeTex((ctx, w, h) => {
  ctx.fillStyle = '#6f4526'; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(40,20,8,0.22)';
  for (let i = 0; i < 20; i++) ctx.fillRect(0, i*13, w, 3);
}, 1, 1);

const texRug = makeTex((ctx, w, h) => {
  ctx.fillStyle = '#a83c24'; ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#d49a4a'; ctx.lineWidth = 10; ctx.strokeRect(14, 14, w-28, h-28);
  ctx.strokeStyle = '#6d1f12'; ctx.lineWidth = 4; ctx.strokeRect(28, 28, w-56, h-56);
}, 1, 1);

const texPainting = makeTex((ctx, w, h) => {
  ctx.fillStyle = '#2d3b42'; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#d8cbb2'; ctx.beginPath(); ctx.arc(128, 76, 36, 0, Math.PI*2); ctx.fill();
  ctx.fillStyle = '#1b262c'; ctx.fillRect(20, 140, 216, 100);
  ctx.strokeStyle = '#4f351e'; ctx.lineWidth = 18; ctx.strokeRect(0, 0, w, h);
});

const texFuseDoor = makeTex((ctx, w, h) => {
  ctx.fillStyle = '#565d63'; ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#2c3033'; ctx.lineWidth = 12; ctx.strokeRect(8, 8, w - 16, h - 16);
  ctx.fillStyle = '#e5bd1e';
  ctx.beginPath(); ctx.moveTo(128, 62); ctx.lineTo(182, 152); ctx.lineTo(74, 152); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#111'; ctx.lineWidth = 6; ctx.stroke();
  ctx.fillStyle = '#111';
  ctx.beginPath();
  ctx.moveTo(132, 86); ctx.lineTo(114, 120); ctx.lineTo(129, 120); ctx.lineTo(121, 146);
  ctx.lineTo(145, 112); ctx.lineTo(129, 112); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#dce2e8'; ctx.font = 'bold 26px sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('POWER', 128, 200);
});

const texBackSign = makeTex((ctx, w, h) => {
  ctx.fillStyle = '#2b241d'; ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#8b7355'; ctx.lineWidth = 10; ctx.strokeRect(8, 8, w - 16, h - 16);
  ctx.fillStyle = '#e6dec8'; ctx.font = 'bold 42px sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('BACKYARD', 128, 142);
});

const texGrannyFallback = makeTex((ctx, w, h) => {
  ctx.fillStyle = '#c8bfb0'; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#181818';
  ctx.beginPath(); ctx.arc(82, 105, 22, 0, Math.PI*2); ctx.arc(174, 105, 22, 0, Math.PI*2); ctx.fill();
  ctx.fillStyle = '#eee';
  ctx.beginPath(); ctx.arc(82, 105, 6, 0, Math.PI*2); ctx.arc(174, 105, 6, 0, Math.PI*2); ctx.fill();
  ctx.strokeStyle = '#2a0808'; ctx.lineWidth = 10;
  ctx.beginPath(); ctx.moveTo(76, 185); ctx.quadraticCurveTo(128, 165, 180, 185); ctx.stroke();
  ctx.fillStyle = '#f5f0e0';
  for (let i = 0; i < 6; i++) ctx.fillRect(88 + i*14, 178, 8, 12);
});

// Canvas สำหรับใบโค้ด
const codeCanvas = document.createElement('canvas');
codeCanvas.width = 256; codeCanvas.height = 320;
const codeTex = new THREE.CanvasTexture(codeCanvas);
function redrawCodePaperTexture(codeStr) {
  const ctx = codeCanvas.getContext('2d');
  ctx.fillStyle = '#e7dfc9'; ctx.fillRect(0, 0, 256, 320);
  ctx.fillStyle = 'rgba(180, 175, 160, 0.78)'; ctx.fillRect(78, 6, 100, 28);
  ctx.strokeStyle = '#4a3d2d'; ctx.lineWidth = 4; ctx.strokeRect(14, 42, 228, 260);
  ctx.fillStyle = '#2a1812'; ctx.font = 'bold 34px sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('DOOR CODE', 128, 108);
  ctx.fillStyle = '#991111'; ctx.font = 'bold 76px monospace';
  ctx.fillText(codeStr, 128, 210);
  ctx.fillStyle = '#444'; ctx.font = 'bold 20px sans-serif';
  ctx.fillText('EXIT KEYPAD', 128, 265);
  codeTex.needsUpdate = true;
}

// Canvas สำหรับตัวใส่รหัสเหนือประตู
const keypadCanvas = document.createElement('canvas');
keypadCanvas.width = 256; keypadCanvas.height = 192;
const keypadTex = new THREE.CanvasTexture(keypadCanvas);
function redrawKeypadTexture(unlocked) {
  const ctx = keypadCanvas.getContext('2d');
  ctx.fillStyle = '#2a2e33'; ctx.fillRect(0, 0, 256, 192);
  ctx.strokeStyle = '#6c747e'; ctx.lineWidth = 8; ctx.strokeRect(4, 4, 248, 184);
  ctx.fillStyle = unlocked ? '#134f1c' : '#571212';
  ctx.fillRect(24, 20, 208, 52);
  ctx.fillStyle = unlocked ? '#5bff78' : '#ff5555';
  ctx.font = 'bold 30px monospace'; ctx.textAlign = 'center';
  ctx.fillText(unlocked ? 'OPEN ✓' : 'LOCKED', 128, 56);
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 4; c++) {
      ctx.fillStyle = '#484f57';
      ctx.fillRect(28 + c * 52, 92 + r * 44, 42, 34);
      ctx.fillStyle = '#dce2e8';
      ctx.font = 'bold 20px monospace';
      ctx.fillText(String(r * 4 + c + 1), 49 + c * 52, 116 + r * 44);
    }
  }
  keypadTex.needsUpdate = true;
}

// ================= ตั้งค่า Three.js Scene =================
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x131a24);
scene.fog = new THREE.FogExp2(0x131a24, 0.025);

const camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.1, 140);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

const ambientLight = new THREE.AmbientLight(0xfff4e2, 0.62);
scene.add(ambientLight);
const flashLight = new THREE.SpotLight(0xfff6dc, 0.9, 26, Math.PI / 3.3, 0.55, 1.1);
flashLight.position.set(0, -0.1, 0);
flashLight.target.position.set(0, -0.1, -6);
camera.add(flashLight); camera.add(flashLight.target);
scene.add(camera);

const moonLight = new THREE.DirectionalLight(0x889ec4, 0.45);
moonLight.position.set(-14, 24, -36);
scene.add(moonLight);

const mat = {
  wall: new THREE.MeshStandardMaterial({ map: texWallNormal, roughness: 0.92 }),
  extWall: new THREE.MeshStandardMaterial({ map: texExteriorSiding, roughness: 0.95 }),
  roof: new THREE.MeshStandardMaterial({ map: texRoofShingle, roughness: 0.95 }),
  grass: new THREE.MeshStandardMaterial({ map: texGrass, roughness: 0.98 }),
  fence: new THREE.MeshStandardMaterial({ map: texFence, roughness: 0.94 }),
  dirt: new THREE.MeshStandardMaterial({ map: texDirtPath, roughness: 0.98 }),
  bark: new THREE.MeshStandardMaterial({ map: texBark, roughness: 0.95 }),
  foliage: new THREE.MeshStandardMaterial({ color: 0x162916, roughness: 0.96 }),
  floor: new THREE.MeshStandardMaterial({ map: texFloorWood, roughness: 0.78 }),
  tile: new THREE.MeshStandardMaterial({ map: texBathTile, roughness: 0.35 }),
  ceil: new THREE.MeshStandardMaterial({ color: 0xe8e0d2, roughness: 0.95 }),
  wood: new THREE.MeshStandardMaterial({ map: texWoodFurn, roughness: 0.72 }),
  darkWood: new THREE.MeshStandardMaterial({ color: 0x3b2213, map: texWoodFurn, roughness: 0.7 }),
  plank: new THREE.MeshStandardMaterial({ color: 0xd9681e, roughness: 0.75 }),
  metal: new THREE.MeshStandardMaterial({ color: 0xc2c7cf, metalness: 0.72, roughness: 0.25 }),
  ironDark: new THREE.MeshStandardMaterial({ color: 0x26292e, metalness: 0.85, roughness: 0.36 }),
  ceramic: new THREE.MeshStandardMaterial({ color: 0xf4f6f7, roughness: 0.2 }),
  fridgeExt: new THREE.MeshStandardMaterial({ color: 0xd8dfd9, roughness: 0.32, metalness: 0.22 }),
  fridgeInt: new THREE.MeshStandardMaterial({ color: 0xeff4f7, roughness: 0.4 }),
  watermelon: new THREE.MeshStandardMaterial({ map: texWatermelon, roughness: 0.52 }),
  melonFlesh: new THREE.MeshStandardMaterial({ color: 0xd92935, roughness: 0.6 }),
  windowGlass: new THREE.MeshStandardMaterial({
    color: 0x8dbdff, emissive: 0x1d3f75, emissiveIntensity: 0.85,
    transparent: true, opacity: 0.75
  }),
  rug: new THREE.MeshStandardMaterial({ map: texRug, roughness: 0.95 }),
  tvScreen: new THREE.MeshStandardMaterial({ color: 0x0b1622, emissive: 0x1d4066, emissiveIntensity: 0.9 }),
  sofaBlue: new THREE.MeshStandardMaterial({ color: 0x264c85, roughness: 0.85 }),
  bedYellow: new THREE.MeshStandardMaterial({ color: 0xe0aa26, roughness: 0.85 }),
  bedRed: new THREE.MeshStandardMaterial({ color: 0xbb2c2c, roughness: 0.85 }),
  bedBlue: new THREE.MeshStandardMaterial({ color: 0x2d8fd4, roughness: 0.85 }),
  painting: new THREE.MeshStandardMaterial({ map: texPainting }),
  codePaper: new THREE.MeshStandardMaterial({ map: codeTex, side: THREE.DoubleSide })
};

function applyNightmareTheme() {
  if (state.nightmare) {
    scene.background.setHex(0x160000);
    scene.fog.color.setHex(0x160000);
    scene.fog.density = 0.056;
    ambientLight.color.setHex(0xff5a5a);
    ambientLight.intensity = 0.36;
    mat.wall.map = texWallHorror;
    mat.wall.color.setHex(0xcc8888);
    mat.floor.color.setHex(0x663636);
    mat.ceil.color.setHex(0x471d1d);
    mat.windowGlass.emissive.setHex(0x7a0000);
  } else {
    scene.background.setHex(0x131a24);
    scene.fog.color.setHex(0x131a24);
    scene.fog.density = 0.025;
    ambientLight.color.setHex(0xfff4e2);
    ambientLight.intensity = 0.62;
    mat.wall.map = texWallNormal;
    mat.wall.color.setHex(0xffffff);
    mat.floor.color.setHex(0xffffff);
    mat.ceil.color.setHex(0xe8e0d2);
    mat.windowGlass.emissive.setHex(0x1d3f75);
  }
  mat.wall.needsUpdate = true;
}

// ================= Colliders =================
const colliders = { 1: [], 2: [] };
function addCollider(floor, minX, maxX, minZ, maxZ, isWall = false, tag = '') {
  colliders[floor].push({ minX, maxX, minZ, maxZ, isWall, tag });
}

function addBox(w, h, d, x, y, z, material, colFloor = 0, isWall = false, tag = '') {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y, z);
  scene.add(m);
  if (colFloor === 1 || colFloor === 3) addCollider(1, x - w/2, x + w/2, z - d/2, z + d/2, isWall, tag);
  if (colFloor === 2 || colFloor === 3) addCollider(2, x - w/2, x + w/2, z - d/2, z + d/2, isWall, tag);
  return m;
}

function addWallSpan(floor, x1, z1, x2, z2, thick = 0.35) {
  const baseY = floor === 1 ? FLOOR1_Y : FLOOR2_Y;
  const cx = (x1 + x2) / 2, cz = (z1 + z2) / 2;
  const w = Math.abs(x2 - x1) < 0.01 ? thick : Math.abs(x2 - x1);
  const d = Math.abs(z2 - z1) < 0.01 ? thick : Math.abs(z2 - z1);
  return addBox(w, WALL_H, d, cx, baseY + WALL_H / 2, cz, mat.wall, floor, true);
}

function addWindow(x, y, z, rotY = 0) {
  const g = new THREE.Group();
  const glass = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.8, 0.1), mat.windowGlass);
  const top = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.16, 0.28), mat.darkWood); top.position.y = 0.92;
  const bot = top.clone(); bot.position.y = -0.92;
  const l = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.9, 0.28), mat.darkWood); l.position.x = -1.42;
  const r = l.clone(); r.position.x = 1.42;
  const cv = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.8, 0.2), mat.darkWood);
  const ch = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.08, 0.2), mat.darkWood);
  g.add(glass, top, bot, l, r, cv, ch);
  g.position.set(x, y, z); g.rotation.y = rotY;
  scene.add(g);
}

function addLamp(x, y, z, range = 14) {
  addBox(0.9, 0.12, 0.9, x, y, z, new THREE.MeshStandardMaterial({ color: 0xfff7dd, emissive: 0xffdf99, emissiveIntensity: 0.95 }));
  const pl = new THREE.PointLight(0xffe9ba, 0.55, range, 1.6);
  pl.position.set(x, y - 0.6, z);
  scene.add(pl);
}

// ================= โต๊ะ, โซฟา, เตียง (โปร่งใต้เตียงจริง ซ่อนได้ทุกเตียง) =================
const interactables = [];
const drawers = [];
const beds = [];

function addBed(x, baseY, z, w, d, blanketMat, pillowDir, hideCfg) {
  const g = new THREE.Group();
  const legW = 0.18, legH = 0.56;
  const lx = w/2 - 0.14, lz = d/2 - 0.14;
  [[-lx, -lz], [lx, -lz], [-lx, lz], [lx, lz]].forEach(([ox, oz]) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(legW, legH, legW), mat.darkWood);
    leg.position.set(ox, legH / 2, oz);
    g.add(leg);
  });

  const railH = 0.14, railY = 0.56 + railH / 2;
  const slat = new THREE.Mesh(new THREE.BoxGeometry(w - 0.12, 0.06, d - 0.12), mat.wood);
  slat.position.y = 0.58;
  const frameBox = new THREE.Mesh(new THREE.BoxGeometry(w, railH, d), mat.darkWood);
  frameBox.position.y = railY;
  const mattress = new THREE.Mesh(new THREE.BoxGeometry(w - 0.12, 0.24, d - 0.12), mat.ceramic);
  mattress.position.y = 0.78;
  const blanket = new THREE.Mesh(new THREE.BoxGeometry(w - 0.06, 0.12, d - 0.06), blanketMat);
  blanket.position.y = 0.89;
  const drape = new THREE.Mesh(new THREE.BoxGeometry(w + 0.02, 0.12, d + 0.02), blanketMat);
  drape.position.y = 0.72;

  const pillow = new THREE.Mesh(
    new THREE.BoxGeometry(pillowDir === 'north' ? w * 0.72 : 0.72, 0.22, pillowDir === 'north' ? 0.72 : d * 0.72),
    mat.ceramic
  );
  if (pillowDir === 'north') pillow.position.set(0, 1.0, -d/2 + 0.55);
  else if (pillowDir === 'west') pillow.position.set(-w/2 + 0.55, 1.0, 0);
  else pillow.position.set(w/2 - 0.55, 1.0, 0);

  const headB = new THREE.Mesh(
    new THREE.BoxGeometry(pillowDir === 'north' ? w : 0.18, 1.35, pillowDir === 'north' ? 0.18 : d),
    mat.darkWood
  );
  if (pillowDir === 'north') headB.position.set(0, 0.675, -d/2 + 0.09);
  else if (pillowDir === 'west') headB.position.set(-w/2 + 0.09, 0.675, 0);
  else headB.position.set(w/2 - 0.09, 0.675, 0);

  g.add(slat, frameBox, mattress, blanket, drape, pillow, headB);
  g.position.set(x, baseY, z);
  scene.add(g);

  addCollider(baseY > 2 ? 2 : 1, x - w/2, x + w/2, z - d/2, z + d/2, false, 'bed');

  const bedObj = {
    x, baseY, z, w, d,
    camX: hideCfg.camX,
    camY: baseY + 0.34,
    camZ: hideCfg.camZ,
    outYaw: hideCfg.outYaw,
    exitX: hideCfg.exitX,
    exitZ: hideCfg.exitZ,
    name: hideCfg.name
  };
  beds.push(bedObj);

  const bedHit = new THREE.Mesh(new THREE.BoxGeometry(w + 0.25, 1.15, d + 0.25), new THREE.MeshBasicMaterial({ visible: false }));
  bedHit.position.set(0, 0.6, 0);
  bedHit.userData = { type: 'bed', bedRef: bedObj, label: 'ซ่อนใต้เตียง' };
  g.add(bedHit);
  interactables.push(bedHit);
}

function addSofa(x, baseY, z, rotY = 0) {
  const g = new THREE.Group();
  const seat = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.55, 2.5), mat.sofaBlue); seat.position.y = 0.28;
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.15, 2.5), mat.sofaBlue); back.position.set(-0.49, 0.62, 0);
  const arm1 = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.82, 0.28), mat.sofaBlue); arm1.position.set(0, 0.42, -1.11);
  const arm2 = arm1.clone(); arm2.position.z = 1.11;
  g.add(seat, back, arm1, arm2);
  g.position.set(x, baseY, z); g.rotation.y = rotY;
  scene.add(g);
  addCollider(baseY > 2 ? 2 : 1, x - 0.68, x + 0.68, z - 1.25, z + 1.25, false);
}

function addTableWithLegs(x, baseY, z, w, h, d, floor, material = mat.wood) {
  addBox(w, 0.14, d, x, baseY + h, z, material, floor, false);
  const lx = w/2 - 0.15, lz = d/2 - 0.15;
  [[-lx,-lz],[lx,-lz],[-lx,lz],[lx,lz]].forEach(([ox, oz]) => {
    addBox(0.14, h, 0.14, x + ox, baseY + h/2, z + oz, mat.darkWood);
  });
}

function addGuardRail(x1, z1, x2, z2, floorY) {
  const cx = (x1 + x2) / 2, cz = (z1 + z2) / 2;
  const len = Math.hypot(x2 - x1, z2 - z1);
  const alongX = Math.abs(x2 - x1) > Math.abs(z2 - z1);
  addBox(alongX ? len : 0.14, 0.12, alongX ? 0.14 : len, cx, floorY + 1.05, cz, mat.darkWood);
  const steps = Math.max(2, Math.floor(len / 0.85));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    addBox(0.1, 1.05, 0.1, x1 + (x2 - x1) * t, floorY + 0.525, z1 + (z2 - z1) * t, mat.wood);
  }
  addCollider(2, Math.min(x1, x2) - 0.12, Math.max(x1, x2) + 0.12, Math.min(z1, z2) - 0.12, Math.max(z1, z2) + 0.12, false, 'rail');
}

function addTree(x, z, scale = 1) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28 * scale, 0.44 * scale, 4.4 * scale, 8), mat.bark);
  trunk.position.y = 2.2 * scale;
  const f1 = new THREE.Mesh(new THREE.ConeGeometry(2.3 * scale, 4.4 * scale, 8), mat.foliage); f1.position.y = 4.6 * scale;
  const f2 = new THREE.Mesh(new THREE.ConeGeometry(1.85 * scale, 3.8 * scale, 8), mat.foliage); f2.position.y = 6.6 * scale;
  const f3 = new THREE.Mesh(new THREE.ConeGeometry(1.25 * scale, 3.0 * scale, 8), mat.foliage); f3.position.y = 8.4 * scale;
  g.add(trunk, f1, f2, f3);
  g.position.set(x, 0, z);
  scene.add(g);
}
// ================= อ้างอิงวัตถุโต้ตอบ & โมเดลของ =================
let exitDoorPivot, exitDoorCollider, plankGroup, padlockMesh, keypadHit;
let cageGroup, cageCollider, cageHit;
let backDoorPivot, backDoorCollider, backDoorHit;
let fridgeGroup, fridgeDoorPivot, fridgeLight, fridgeDoorHit;
let slicerBlade, slicerLeverPivot, slicerSlotHit, slicerLeverHit, melonHalfL, melonHalfR;
let fuseDoorPivot, fuseLedMat, powerWireIntact, powerWireCutL, powerWireCutR, powerWireHit;
let hammerWorld, keyWorld, codePaperWorld, watermelonWorld, cuttersWorld;
const sparkParticles = [];
const rindSim = { active: false, t: 0, vyL: 0, vyR: 0 };

function buildHammerModel(scale = 1) {
  const g = new THREE.Group();
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.038, 0.56, 10), mat.wood);
  handle.position.y = 0.05;
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.11, 0.11), mat.metal);
  head.position.set(0.03, 0.31, 0);
  const claw = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.06, 0.11), mat.metal);
  claw.position.set(-0.14, 0.28, 0); claw.rotation.z = 0.45;
  g.add(handle, head, claw);
  g.scale.setScalar(scale);
  return g;
}

function buildKeyModel(scale = 1) {
  const g = new THREE.Group();
  const gold = new THREE.MeshStandardMaterial({ color: 0xf4c430, emissive: 0x553b00, metalness: 0.85, roughness: 0.22 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.024, 10, 20), gold); ring.position.y = -0.18;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.34, 10), gold); shaft.position.y = 0.08;
  const t1 = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.03, 0.028), gold); t1.position.set(0.05, 0.22, 0);
  const t2 = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.03, 0.028), gold); t2.position.set(0.04, 0.15, 0);
  g.add(ring, shaft, t1, t2);
  g.scale.setScalar(scale);
  return g;
}

function buildCodePaperModel(scale = 1) {
  const g = new THREE.Group();
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.72), mat.codePaper);
  g.add(sheet);
  g.scale.setScalar(scale);
  return g;
}

function buildWatermelonModel(scale = 1) {
  const g = new THREE.Group();
  const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 12), mat.watermelon);
  sphere.scale.set(1.18, 0.94, 0.94);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, 0.08, 6), mat.darkWood);
  stem.position.set(0.27, 0.05, 0); stem.rotation.z = -1.1;
  g.add(sphere, stem);
  g.scale.setScalar(scale);
  return g;
}

function buildWatermelonHalfModel(side) {
  const g = new THREE.Group();
  const outer = new THREE.Mesh(
    new THREE.SphereGeometry(0.23, 14, 10, 0, Math.PI * 2, side === 0 ? 0 : Math.PI / 2, Math.PI / 2),
    mat.watermelon
  );
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.226, 14), mat.melonFlesh);
  face.rotation.x = side === 0 ? Math.PI / 2 : -Math.PI / 2;
  g.add(outer, face);
  g.rotation.z = side === 0 ? Math.PI / 2 : -Math.PI / 2;
  return g;
}

function buildCuttersModel(scale = 1) {
  const g = new THREE.Group();
  const gripMat = new THREE.MeshStandardMaterial({ color: 0xc92a2a, roughness: 0.45 });
  const h1 = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.34, 8), gripMat);
  h1.position.set(-0.07, -0.06, 0); h1.rotation.z = -0.22;
  const h2 = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.34, 8), gripMat);
  h2.position.set(0.07, -0.06, 0); h2.rotation.z = 0.22;
  const pivot = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.06, 10), mat.ironDark);
  pivot.position.set(0, 0.11, 0); pivot.rotation.x = Math.PI / 2;
  const j1 = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.16, 0.04), mat.metal);
  j1.position.set(-0.035, 0.2, 0); j1.rotation.z = 0.28;
  const j2 = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.16, 0.04), mat.metal);
  j2.position.set(0.035, 0.2, 0); j2.rotation.z = -0.28;
  g.add(h1, h2, pivot, j1, j2);
  g.scale.setScalar(scale);
  return g;
}

// ถือของ 3D มือขวา
const handGroup = new THREE.Group();
handGroup.position.set(0.36, -0.34, -0.62);
camera.add(handGroup);
const handHammer = buildHammerModel(0.85); handHammer.rotation.set(0.25, -0.35, 0.15); handHammer.visible = false;
const handKey = buildKeyModel(0.95); handKey.rotation.set(-0.2, 0.25, -0.2); handKey.visible = false;
const handCode = buildCodePaperModel(0.42); handCode.rotation.set(-0.18, -0.25, 0.04); handCode.visible = false;
const handWatermelon = buildWatermelonModel(0.85); handWatermelon.position.set(-0.04, -0.04, -0.08); handWatermelon.visible = false;
const handCutters = buildCuttersModel(1.05); handCutters.rotation.set(0.35, -0.25, 0.1); handCutters.visible = false;
handGroup.add(handHammer, handKey, handCode, handWatermelon, handCutters);

function createDrawer(floor, x, z, rotY) {
  const baseY = floor === 1 ? FLOOR1_Y : FLOOR2_Y;
  const group = new THREE.Group();
  group.position.set(x, baseY, z);
  group.rotation.y = rotY;
  scene.add(group);

  const body = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1.05, 0.92), mat.darkWood); body.position.y = 0.525;
  group.add(body);

  const trayGroup = new THREE.Group();
  trayGroup.position.set(0, 0.72, 0.04);
  const front = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.36, 0.12), mat.wood); front.position.z = 0.44;
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.08, 0.72), mat.wood); base.position.set(0, -0.14, 0.06);
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.07, 0.1), mat.metal); handle.position.set(0, 0, 0.53);
  trayGroup.add(front, base, handle);
  group.add(trayGroup);

  const hit = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.05, 1.05), new THREE.MeshBasicMaterial({ visible: false }));
  hit.position.set(0, 0.65, 0.2);
  group.add(hit);

  const dObj = { floor, group, trayGroup, hit, open: false, curSlide: 0, itemInside: null };
  hit.userData = { type: 'drawer', drawerRef: dObj, label: 'เปิดลิ้นชัก' };
  drawers.push(dObj);
  interactables.push(hit);

  const horiz = Math.abs(Math.sin(rotY)) < 0.5;
  const w = horiz ? 1.8 : 0.95;
  const d = horiz ? 0.95 : 1.8;
  addCollider(floor, x - w/2, x + w/2, z - d/2, z + d/2, false);
  return dObj;
}

// ================= สร้างบ้าน 2 ชั้น + นอกบ้านหน้า/หลัง + ตู้เย็น + เครื่องหั่น + ตู้ไฟ =================
function buildExteriorWorld() {
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(130, 140), mat.grass);
  grass.rotation.x = -Math.PI / 2;
  grass.position.set(0, -0.05, 0);
  scene.add(grass);

  const path = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 28), mat.dirt);
  path.rotation.x = -Math.PI / 2;
  path.position.set(0, -0.02, -26);
  scene.add(path);

  const backPath = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 8.2), mat.dirt);
  backPath.rotation.x = -Math.PI / 2;
  backPath.position.set(-4.0, -0.02, 16.0);
  scene.add(backPath);

  // ผนังภายนอกหุ้มด้านหน้าบ้าน & หลังบ้าน & ด้านข้าง
  addBox(13.6, 9.0, 0.14, -8.2, 4.5, -12.22, mat.extWall);
  addBox(13.6, 9.0, 0.14, 8.2, 4.5, -12.22, mat.extWall);
  addBox(2.8, 5.7, 0.14, 0, 6.15, -12.22, mat.extWall);

  addBox(9.6, 9.0, 0.14, -10.2, 4.5, 12.22, mat.extWall);
  addBox(17.6, 9.0, 0.14, 6.2, 4.5, 12.22, mat.extWall);
  addBox(2.8, 5.7, 0.14, -4.0, 6.15, 12.22, mat.extWall);

  addBox(0.14, 9.0, 24.4, -15.22, 4.5, 0, mat.extWall);
  addBox(0.14, 9.0, 24.4, 15.22, 4.5, 0, mat.extWall);

  const roofShape = new THREE.Shape();
  roofShape.moveTo(-16.2, 0);
  roofShape.lineTo(16.2, 0);
  roofShape.lineTo(0, 6.2);
  roofShape.closePath();
  const gable = new THREE.Mesh(new THREE.ExtrudeGeometry(roofShape, { depth: 25.0, bevelEnabled: false }), mat.extWall);
  gable.position.set(0, 9.0, -12.5);
  scene.add(gable);

  const rSlabL = new THREE.Mesh(new THREE.BoxGeometry(18.6, 0.45, 26.2), mat.roof);
  rSlabL.position.set(-8.1, 12.1, 0);
  rSlabL.rotation.z = Math.atan2(6.2, 16.2);
  const rSlabR = new THREE.Mesh(new THREE.BoxGeometry(18.6, 0.45, 26.2), mat.roof);
  rSlabR.position.set(8.1, 12.1, 0);
  rSlabR.rotation.z = -Math.atan2(6.2, 16.2);
  scene.add(rSlabL, rSlabR);

  addWindow(0, 11.4, -12.56, 0);
  addWindow(-7.5, 6.8, -12.32, 0);
  addWindow(7.5, 6.8, -12.32, 0);
  addWindow(-7.5, 2.3, -12.32, 0);
  addWindow(7.5, 2.3, -12.32, 0);

  // ระเบียงหน้าประตู (Ending)
  addBox(6.6, 0.25, 3.0, 0, -0.04, -13.6, mat.darkWood);
  addBox(0.32, 3.8, 0.32, -2.7, 1.9, -14.8, mat.darkWood);
  addBox(0.32, 3.8, 0.32, 2.7, 1.9, -14.8, mat.darkWood);
  const awning = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.28, 3.5), mat.roof);
  awning.position.set(0, 4.05, -13.6);
  awning.rotation.x = -0.18;
  scene.add(awning);

  const porchBulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), new THREE.MeshBasicMaterial({ color: 0xffdf9e }));
  porchBulb.position.set(0, 3.65, -12.9);
  scene.add(porchBulb);
  const porchLight = new THREE.PointLight(0xffd28a, 1.5, 16, 1.4);
  porchLight.position.set(0, 3.3, -13.4);
  scene.add(porchLight);

  // ไฟระเบียงหลังบ้าน
  const backBulb = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 10), new THREE.MeshBasicMaterial({ color: 0xffe4a8 }));
  backBulb.position.set(-4.0, 3.5, 12.6);
  scene.add(backBulb);
  const backLight = new THREE.PointLight(0xffe09c, 1.25, 18, 1.3);
  backLight.position.set(-4.0, 3.5, 15.8);
  scene.add(backLight);
  const slicerSpot = new THREE.PointLight(0xfff1c9, 0.9, 10, 1.5);
  slicerSpot.position.set(-4.0, 3.4, 19.6);
  scene.add(slicerSpot);

  // รั้วไม้มี Texture กั้นหลังบ้าน
  addBox(0.32, 2.55, 13.7, -11.5, 1.275, 18.8, mat.fence, 1, true, 'fence');
  addBox(0.32, 2.55, 13.7, 3.5, 1.275, 18.8, mat.fence, 1, true, 'fence');
  addBox(15.32, 2.55, 0.32, -4.0, 1.275, 25.5, mat.fence, 1, true, 'fence');
  [[-11.5, 12.3], [3.5, 12.3], [-11.5, 25.5], [3.5, 25.5], [-4.0, 25.5], [-11.5, 18.8], [3.5, 18.8]].forEach(([px, pz]) => {
    addBox(0.42, 2.8, 0.42, px, 1.4, pz, mat.darkWood);
  });

  // ต้นไม้หน้าบ้านและรอบรั้วหลังบ้าน
  [
    [-8.5, -17.5, 1.1], [8.8, -16.8, 1.25], [-14, -19, 1.4], [14.5, -19.5, 1.3],
    [-6.2, -24.5, 1.15], [6.6, -23.8, 1.05], [-12.5, -26, 1.35], [12.0, -27.5, 1.25],
    [-8.0, -32.5, 1.3], [7.8, -33.2, 1.2], [-18.5, -14, 1.5], [19.0, -14.5, 1.45],
    [-19.5, -25, 1.6], [19.5, -24, 1.55], [-4.8, -38, 1.15], [5.4, -39, 1.2],
    [-14.8, 18.0, 1.35], [-14.2, 26.5, 1.45], [7.0, 18.5, 1.3], [7.4, 26.8, 1.4],
    [-7.5, 29.5, 1.25], [0.5, 30.0, 1.2]
  ].forEach(([tx, tz, sc]) => addTree(tx, tz, sc));
}

function buildFridge() {
  const fx = 11.3, fz = -11.15;
  fridgeGroup = new THREE.Group();
  fridgeGroup.position.set(fx, FLOOR1_Y, fz);
  scene.add(fridgeGroup);

  const back = new THREE.Mesh(new THREE.BoxGeometry(1.42, 2.55, 0.14), mat.fridgeExt); back.position.set(0, 1.275, -0.52);
  const left = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.55, 1.15), mat.fridgeExt); left.position.set(-0.64, 1.275, 0);
  const right = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.55, 1.15), mat.fridgeExt); right.position.set(0.64, 1.275, 0);
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.16, 1.15), mat.fridgeExt); top.position.set(0, 2.47, 0);
  const bot = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.16, 1.15), mat.fridgeExt); bot.position.set(0, 0.08, 0);
  const liner = new THREE.Mesh(new THREE.BoxGeometry(1.12, 2.24, 0.06), mat.fridgeInt); liner.position.set(0, 1.27, -0.43);
  fridgeGroup.add(back, left, right, top, bot, liner);

  [0.82, 1.38, 1.92].forEach(sy => {
    const shelf = new THREE.Mesh(
      new THREE.BoxGeometry(1.14, 0.05, 0.92),
      new THREE.MeshStandardMaterial({ color: 0xcbe5ed, transparent: true, opacity: 0.72 })
    );
    shelf.position.set(0, sy, 0.02);
    fridgeGroup.add(shelf);
  });

  const appleM = new THREE.MeshStandardMaterial({ color: 0xd12c2c, roughness: 0.35 });
  const orangeM = new THREE.MeshStandardMaterial({ color: 0xe68a1e, roughness: 0.45 });
  const pearM = new THREE.MeshStandardMaterial({ color: 0x99bd35, roughness: 0.45 });
  [
    [-0.3, 1.99, -0.05, appleM], [-0.08, 1.99, 0.12, appleM], [0.22, 1.99, -0.02, orangeM], [0.36, 1.99, 0.14, orangeM],
    [-0.28, 1.45, 0.12, orangeM], [0.0, 1.45, -0.08, pearM], [0.28, 1.45, 0.04, appleM]
  ].forEach(([ox, oy, oz, m]) => {
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), m);
    f.position.set(ox, oy + 0.07, oz);
    fridgeGroup.add(f);
  });

  watermelonWorld = buildWatermelonModel(1.0);
  const wHit = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.65, 0.75), new THREE.MeshBasicMaterial({ visible: false }));
  wHit.userData = { type: 'watermelon', label: 'เก็บแตงโม' };
  watermelonWorld.add(wHit);
  fridgeGroup.add(watermelonWorld);
  watermelonWorld.position.set(0, 1.07, 0.08);
  interactables.push(wHit);

  fridgeLight = new THREE.PointLight(0xdff4ff, 0.0, 4.5, 1.6);
  fridgeLight.position.set(0, 2.25, 0.35);
  fridgeGroup.add(fridgeLight);

  fridgeDoorPivot = new THREE.Group();
  fridgeDoorPivot.position.set(0.66, 1.275, 0.58);
  const dSlab = new THREE.Mesh(new THREE.BoxGeometry(1.36, 2.52, 0.12), mat.fridgeExt);
  dSlab.position.set(-0.68, 0, 0);
  const dHandle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.68, 0.1), mat.metal);
  dHandle.position.set(-1.22, 0.12, 0.1);
  fridgeDoorPivot.add(dSlab, dHandle);
  fridgeGroup.add(fridgeDoorPivot);

  fridgeDoorHit = new THREE.Mesh(new THREE.BoxGeometry(1.38, 2.5, 0.34), new THREE.MeshBasicMaterial({ visible: false }));
  fridgeDoorHit.position.set(-0.68, 0, 0.06);
  fridgeDoorHit.userData = { type: 'fridge', label: 'เปิดตู้เย็น' };
  fridgeDoorPivot.add(fridgeDoorHit);
  interactables.push(fridgeDoorHit);

  addCollider(1, fx - 0.76, fx + 0.76, fz - 0.62, fz + 0.64, false, 'fridge');
}

function buildFruitSlicer() {
  const sx = -4.0, sz = 19.6;
  const g = new THREE.Group();
  g.position.set(sx, FLOOR1_Y, sz);
  scene.add(g);

  const top = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.16, 1.5), mat.metal); top.position.y = 0.94;
  [[-1.12, -0.58], [1.12, -0.58], [-1.12, 0.58], [1.12, 0.58]].forEach(([ox, oz]) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.94, 0.14), mat.ironDark);
    leg.position.set(ox, 0.47, oz);
    g.add(leg);
  });
  const board = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.08, 1.05), mat.wood); board.position.set(-0.1, 1.05, 0);
  const railL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.0, 0.22), mat.ironDark); railL.position.set(-0.82, 2.0, 0);
  const railR = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.0, 0.22), mat.ironDark); railR.position.set(0.62, 2.0, 0);
  const cross = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.18, 0.28), mat.ironDark); cross.position.set(-0.1, 2.95, 0);
  g.add(top, board, railL, railR, cross);

  slicerBlade = new THREE.Group();
  slicerBlade.position.set(-0.1, 2.38, 0);
  const bladeBar = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.14, 0.18), mat.ironDark); bladeBar.position.y = 0.2;
  const bladeSteel = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.34, 0.04), mat.metal); bladeSteel.position.y = -0.02;
  slicerBlade.add(bladeBar, bladeSteel);
  g.add(slicerBlade);

  const leverBox = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.42, 0.34), mat.ironDark);
  leverBox.position.set(1.06, 1.23, 0);
  g.add(leverBox);
  slicerLeverPivot = new THREE.Group();
  slicerLeverPivot.position.set(1.06, 1.32, 0);
  const lShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.92, 8), mat.metal);
  lShaft.position.set(0, 0.46, 0);
  const lKnob = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), new THREE.MeshStandardMaterial({ color: 0xdd2222, emissive: 0x440000 }));
  lKnob.position.set(0, 0.92, 0);
  slicerLeverPivot.add(lShaft, lKnob);
  g.add(slicerLeverPivot);

  slicerSlotHit = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.95, 1.15), new THREE.MeshBasicMaterial({ visible: false }));
  slicerSlotHit.position.set(-0.1, 1.4, 0);
  slicerSlotHit.userData = { type: 'slicerSlot', label: 'ใส่แตงโมในเครื่องหั่น' };
  g.add(slicerSlotHit);
  interactables.push(slicerSlotHit);

  slicerLeverHit = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.3, 0.75), new THREE.MeshBasicMaterial({ visible: false }));
  slicerLeverHit.position.set(1.06, 1.68, 0);
  slicerLeverHit.userData = { type: 'slicerLever', label: 'ดึงคันโยกเครื่องหั่น' };
  g.add(slicerLeverHit);
  interactables.push(slicerLeverHit);

  melonHalfL = buildWatermelonHalfModel(0);
  melonHalfR = buildWatermelonHalfModel(1);
  melonHalfL.visible = false; melonHalfR.visible = false;
  scene.add(melonHalfL, melonHalfR);

  cuttersWorld = buildCuttersModel(1.1);
  const cutHit = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.95, 0.95), new THREE.MeshBasicMaterial({ visible: false }));
  cutHit.userData = { type: 'item', itemId: 'cutters', name: 'คีมตัดไฟ', label: 'เก็บคีมตัดไฟ' };
  cuttersWorld.add(cutHit);
  cuttersWorld.visible = false;
  scene.add(cuttersWorld);
  interactables.push(cutHit);

  addCollider(1, sx - 1.35, sx + 1.35, sz - 0.8, sz + 0.8, false, 'slicer');
}

function buildFuseBox() {
  const bx = 11.5, by = FLOOR2_Y + 1.65, bz = -1.68;
  const g = new THREE.Group();
  g.position.set(bx, by, bz);
  g.rotation.y = Math.PI;
  scene.add(g);

  const back = new THREE.Mesh(new THREE.BoxGeometry(0.84, 1.06, 0.08), mat.ironDark); back.position.z = -0.14;
  const sL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.06, 0.32), mat.ironDark); sL.position.x = -0.38;
  const sR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.06, 0.32), mat.ironDark); sR.position.x = 0.38;
  const sT = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.08, 0.32), mat.ironDark); sT.position.y = 0.49;
  const sB = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.08, 0.32), mat.ironDark); sB.position.y = -0.49;
  g.add(back, sL, sR, sT, sB);

  fuseLedMat = new THREE.MeshBasicMaterial({ color: 0xff2b2b });
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), fuseLedMat);
  led.position.set(0.22, 0.3, -0.06);
  g.add(led);

  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd49b38, metalness: 0.85, roughness: 0.25 });
  const lugL = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.08, 10), brassMat);
  lugL.rotation.x = Math.PI / 2; lugL.position.set(-0.22, -0.02, -0.06);
  const lugR = lugL.clone(); lugR.position.x = 0.22;
  g.add(lugL, lugR);

  const wireMat = new THREE.MeshStandardMaterial({ color: 0xff5a1f, emissive: 0x551800, roughness: 0.45 });
  powerWireIntact = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.48, 8), wireMat);
  powerWireIntact.rotation.z = Math.PI / 2;
  powerWireIntact.position.set(0, -0.02, -0.02);
  g.add(powerWireIntact);

  powerWireCutL = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.19, 8), wireMat);
  powerWireCutL.position.set(-0.14, -0.1, -0.01); powerWireCutL.rotation.z = -0.65;
  powerWireCutL.visible = false;
  powerWireCutR = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.19, 8), wireMat);
  powerWireCutR.position.set(0.14, -0.1, -0.01); powerWireCutR.rotation.z = 0.65;
  powerWireCutR.visible = false;
  g.add(powerWireCutL, powerWireCutR);

  powerWireHit = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.66, 0.34), new THREE.MeshBasicMaterial({ visible: false }));
  powerWireHit.position.set(0, -0.02, 0.02);
  powerWireHit.userData = { type: 'powerWire', label: 'ตัดสายไฟ' };
  g.add(powerWireHit);
  interactables.push(powerWireHit);

  fuseDoorPivot = new THREE.Group();
  fuseDoorPivot.position.set(-0.39, 0, 0.16);
  const fDoor = new THREE.Mesh(
    new THREE.BoxGeometry(0.8, 1.0, 0.06),
    new THREE.MeshStandardMaterial({ map: texFuseDoor, roughness: 0.45, metalness: 0.5 })
  );
  fDoor.position.set(0.4, 0, 0);
  const fHit = new THREE.Mesh(new THREE.BoxGeometry(0.88, 1.08, 0.28), new THREE.MeshBasicMaterial({ visible: false }));
  fHit.position.set(0.4, 0, 0.05);
  fHit.userData = { type: 'fuseBox', label: 'เปิดตู้ไฟ' };
  fuseDoorPivot.add(fDoor, fHit);
  g.add(fuseDoorPivot);
  interactables.push(fHit);

  const spGeo = new THREE.SphereGeometry(0.035, 6, 6);
  for (let i = 0; i < 16; i++) {
    const sp = new THREE.Mesh(spGeo, new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xffe84d : 0xff7b29 }));
    sp.visible = false;
    scene.add(sp);
    sparkParticles.push({ mesh: sp, vx: 0, vy: 0, vz: 0, life: 0 });
  }
}

function triggerSparks(wx, wy, wz) {
  sparkParticles.forEach(p => {
    p.mesh.position.set(wx, wy, wz);
    p.vx = (Math.random() - 0.5) * 4.5;
    p.vy = Math.random() * 3.0 + 0.5;
    p.vz = -(Math.random() * 3.2 + 0.6);
    p.life = 0.45 + Math.random() * 0.35;
    p.mesh.visible = true;
  });
}

function buildHouse() {
  buildExteriorWorld();

  // พื้นชั้น 1 และชั้น 2 (เว้นช่องบันได)
  addBox(30, 0.2, 24, 0, -0.1, 0, mat.floor);
  addBox(15.2, 0.2, 24, -7.4, FLOOR2_Y - 0.1, 0, mat.floor);
  addBox(10.9, 0.2, 24, 9.55, FLOOR2_Y - 0.1, 0, mat.floor);
  addBox(3.9, 0.2, 3.4, 2.15, FLOOR2_Y - 0.1, -10.3, mat.floor);
  addBox(3.9, 0.2, 13.4, 2.15, FLOOR2_Y - 0.1, 5.3, mat.floor);
  addBox(10.8, 0.03, 10.6, 9.5, FLOOR2_Y + 0.015, -6.7, mat.tile);
  addBox(30, 0.2, 24, 0, FLOOR2_Y + WALL_H + 0.1, 0, mat.ceil);

  // ผนังรอบนอก 2 ชั้น
  [1, 2].forEach(fl => {
    addWallSpan(fl, -15, -12, -15, 12);
    addWallSpan(fl, 15, -12, 15, 12);
  });
  addWallSpan(2, -15, 12, 15, 12);
  addWallSpan(1, -15, 12, -5.4, 12);
  addWallSpan(1, -2.6, 12, 15, 12);
  addBox(2.8, 1.1, 0.35, -4.0, 3.85, 12, mat.wall);

  // ประตูไปหลังบ้าน
  backDoorPivot = new THREE.Group();
  backDoorPivot.position.set(-5.4, 0, 11.92);
  const bSlab = new THREE.Mesh(new THREE.BoxGeometry(2.8, 3.3, 0.2), mat.darkWood);
  bSlab.position.set(1.4, 1.65, 0);
  const bKnob = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), mat.metal);
  bKnob.position.set(2.35, 1.48, -0.16);
  backDoorPivot.add(bSlab, bKnob);
  scene.add(backDoorPivot);

  backDoorHit = new THREE.Mesh(new THREE.BoxGeometry(2.8, 2.4, 0.65), new THREE.MeshBasicMaterial({ visible: false }));
  backDoorHit.position.set(1.4, 1.35, 0);
  backDoorHit.userData = { type: 'backDoor', label: 'เปิดประตูไปหลังบ้าน' };
  backDoorPivot.add(backDoorHit);
  interactables.push(backDoorHit);
  backDoorCollider = { minX: -5.4, maxX: -2.6, minZ: 11.72, maxZ: 12.16, isWall: true, tag: 'backDoor' };
  colliders[1].push(backDoorCollider);

  addBox(2.2, 0.56, 0.08, -4.0, 3.65, 11.78, new THREE.MeshStandardMaterial({ map: texBackSign }));

  // ผนังทิศเหนือ
  addWallSpan(1, -15, -12, -1.4, -12);
  addWallSpan(1, 1.4, -12, 15, -12);
  addBox(2.8, 1.1, 0.35, 0, 3.85, -12, mat.wall);
  addWallSpan(2, -15, -12, 15, -12);
  addBox(2.4, 3.0, 0.16, 0, FLOOR2_Y + 1.5, -11.74, mat.darkWood);

  // หน้าต่างในบ้าน
  addWindow(-14.78, 2.3, -6, Math.PI / 2);
  addWindow(-14.78, 2.3, 6, Math.PI / 2);
  addWindow(14.78, 2.3, 6, Math.PI / 2);
  addWindow(-8.8, 2.3, 11.78, 0);
  addWindow(8, 2.3, 11.78, 0);
  addWindow(-14.78, FLOOR2_Y + 2.3, -4, Math.PI / 2);
  addWindow(-14.78, FLOOR2_Y + 2.3, 6, Math.PI / 2);
  addWindow(14.78, FLOOR2_Y + 2.3, 6, Math.PI / 2);
  addWindow(14.78, FLOOR2_Y + 2.3, -6, Math.PI / 2);
  addWindow(-10, FLOOR2_Y + 2.3, -11.78, 0);

  // รูปภาพ & ไฟเพดาน
  addBox(1.8, 1.3, 0.08, -9.5, 2.2, -11.78, mat.painting);
  addBox(0.08, 1.3, 1.8, 14.78, 2.3, 1.5, mat.painting);
  addBox(1.8, 1.3, 0.08, -6.0, FLOOR2_Y + 2.3, 11.78, mat.painting);
  addLamp(-10, 4.3, -6); addLamp(-10, 4.3, 6);
  addLamp(9, 4.3, -6);   addLamp(8, 4.3, 6);
  addLamp(0, 4.3, -10);  addLamp(-1, 4.3, 6);
  addLamp(-10, FLOOR2_Y + 4.3, -6); addLamp(-8, FLOOR2_Y + 4.3, 6);
  addLamp(9, FLOOR2_Y + 4.3, 6);    addLamp(9, FLOOR2_Y + 4.3, -6);
  addLamp(-4.5, FLOOR2_Y + 4.3, -5);

  // ผนังกั้นห้องชั้น 1
  addWallSpan(1, -5.0, -12, -5.0, -9.8);
  addWallSpan(1, -5.0, -7.0, -5.0, 0.0);
  addWallSpan(1, -15, 0.0, -8.6, 0.0);
  addWallSpan(1, -5.0, -1.0, 4.2, -1.0);
  addWallSpan(1, 4.2, -12, 4.2, -10.8);
  addWallSpan(1, 4.2, -7.8, 4.2, -1.0);

  // เฟอร์นิเจอร์ชั้น 1
  createDrawer(1, -11.5, -11.2, 0);
  addSofa(-13.6, 0, -2.8, 0);
  addBox(1.1, 0.72, 2.6, -13.9, 0.36, 2.8, mat.darkWood, 1, false);
  addBox(0.18, 1.35, 2.3, -14.2, 1.4, 2.8, mat.tvScreen);
  addSofa(-13.6, 0, 8.8, 0);

  const spawnRing = new THREE.Mesh(
    new THREE.RingGeometry(0.65, 0.85, 28),
    new THREE.MeshBasicMaterial({ color: 0xcc2222, side: THREE.DoubleSide, transparent: true, opacity: 0.72 })
  );
  spawnRing.rotation.x = -Math.PI / 2; spawnRing.position.set(-1.0, 0.02, 6.5); scene.add(spawnRing);

  addTableWithLegs(9.8, 0, 6.5, 4.2, 0.9, 2.6, 1, mat.wood);
  createDrawer(1, 2.2, 11.2, Math.PI);

  // ห้องครัว + ตู้เย็น + เครื่องหั่นผลไม้หลังบ้าน
  addBox(4.8, 0.03, 5.6, 8.6, 0.015, -6.5, mat.rug);
  addTableWithLegs(8.6, 0, -6.5, 2.5, 0.85, 3.6, 1, mat.darkWood);
  addBox(1.9, 0.95, 9.6, 13.85, 0.475, -6.7, new THREE.MeshStandardMaterial({ color: 0x777d82, roughness: 0.4 }), 1, false);
  addBox(1.9, 0.06, 9.6, 13.85, 0.98, -6.7, mat.ceramic);
  addBox(0.95, 0.14, 1.35, 13.85, 0.99, -7.8, mat.metal);
  addBox(5.6, 0.95, 1.3, 11.9, 0.475, -1.65, new THREE.MeshStandardMaterial({ color: 0x6f757a }), 1, false);
  addBox(1.15, 0.56, 0.72, 12.6, 1.24, -1.65, mat.ceramic);
  addBox(0.62, 0.36, 0.04, 12.45, 1.26, -1.28, new THREE.MeshStandardMaterial({ color: 0x181c22, emissive: 0x203344 }));

  buildFridge();
  buildFruitSlicer();

  // ประตูทางออกหลัก
  exitDoorPivot = new THREE.Group();
  exitDoorPivot.position.set(-1.4, 0, -11.92);
  const doorSlab = new THREE.Mesh(new THREE.BoxGeometry(2.8, 3.3, 0.22), mat.darkWood);
  doorSlab.position.set(1.4, 1.65, 0);
  const doorKnob = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 12), mat.metal);
  doorKnob.position.set(2.35, 1.5, 0.18);
  exitDoorPivot.add(doorSlab, doorKnob);
  scene.add(exitDoorPivot);
  exitDoorCollider = { minX: -1.4, maxX: 1.4, minZ: -12.15, maxZ: -11.75, isWall: true, tag: 'exitDoor' };
  colliders[1].push(exitDoorCollider);

  const doorHit = new THREE.Mesh(new THREE.BoxGeometry(2.9, 2.3, 0.6), new THREE.MeshBasicMaterial({ visible: false }));
  doorHit.position.set(1.4, 1.25, 0.22);
  doorHit.userData = { type: 'exitDoor', label: 'เปิดประตูทางออก' };
  exitDoorPivot.add(doorHit);
  interactables.push(doorHit);

  // ตัวใส่รหัสเหนือประตู
  const keypadBox = new THREE.Mesh(
    new THREE.BoxGeometry(1.05, 0.78, 0.18),
    new THREE.MeshStandardMaterial({ map: keypadTex })
  );
  keypadBox.position.set(0, 2.86, -11.68);
  scene.add(keypadBox);
  keypadHit = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.05, 0.65), new THREE.MeshBasicMaterial({ visible: false }));
  keypadHit.position.set(0, 2.86, -11.55);
  keypadHit.userData = { type: 'keypad', label: 'ใส่รหัสปลดล็อกประตู' };
  scene.add(keypadHit);
  interactables.push(keypadHit);

  // ไม้กั้นสีส้ม
  plankGroup = new THREE.Group();
  plankGroup.position.set(0, 0, -11.66);
  const p1 = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.3, 0.16), mat.plank); p1.position.set(0, 2.1, 0); p1.rotation.z = 0.04;
  const p2 = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.3, 0.16), mat.plank); p2.position.set(0, 1.15, 0); p2.rotation.z = -0.04;
  plankGroup.add(p1, p2);
  [[-1.35,2.1],[1.35,2.1],[-1.35,1.15],[1.35,1.15]].forEach(([nx,ny]) => {
    const n = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.2, 8), mat.metal);
    n.rotation.x = Math.PI/2; n.position.set(nx, ny, 0.02); plankGroup.add(n);
  });
  scene.add(plankGroup);
  const plankHit = new THREE.Mesh(new THREE.BoxGeometry(3.3, 1.15, 0.55), new THREE.MeshBasicMaterial({ visible: false }));
  plankHit.position.set(0, 1.65, 0.18);
  plankHit.userData = { type: 'plank', label: 'ใช้ค้อนงัดไม้กั้น' };
  plankGroup.add(plankHit);
  interactables.push(plankHit);

  // แม่กุญแจ
  padlockMesh = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.34, 0.14), new THREE.MeshStandardMaterial({ color: 0xe0b22c, metalness: 0.8 }));
  padlockMesh.position.set(0.95, 1.5, -11.62);
  scene.add(padlockMesh);

  // กรงเหล็กกั้นประตู (Hard & Extreme — เลื่อนขึ้นเมื่อตัดสายไฟในห้องน้ำ)
  cageGroup = new THREE.Group();
  cageGroup.position.set(0, 0, -11.42);
  const topBar = new THREE.Mesh(new THREE.BoxGeometry(3.15, 0.18, 0.16), mat.ironDark); topBar.position.y = 3.22;
  const midBar = new THREE.Mesh(new THREE.BoxGeometry(3.15, 0.14, 0.14), mat.ironDark); midBar.position.y = 1.65;
  const botBar = new THREE.Mesh(new THREE.BoxGeometry(3.15, 0.18, 0.16), mat.ironDark); botBar.position.y = 0.1;
  cageGroup.add(topBar, midBar, botBar);
  for (let i = -3; i <= 3; i++) {
    const vBar = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 3.22, 8), mat.ironDark);
    vBar.position.set(i * 0.45, 1.66, 0);
    cageGroup.add(vBar);
  }
  cageHit = new THREE.Mesh(new THREE.BoxGeometry(3.1, 3.1, 0.42), new THREE.MeshBasicMaterial({ visible: false }));
  cageHit.position.set(0, 1.6, 0.14);
  cageHit.userData = { type: 'cage', label: 'กรงเหล็กปิดกั้นประตู' };
  cageGroup.add(cageHit);
  scene.add(cageGroup);
  interactables.push(cageHit);

  cageCollider = { minX: 999, maxX: 999, minZ: -11.6, maxZ: -11.2, isWall: true, tag: 'cage' };
  colliders[1].push(cageCollider);

  // บันได 14 ขั้น
  const steps = 14;
  for (let i = 0; i < steps; i++) {
    const sy = ((i + 0.5) / steps) * FLOOR2_Y;
    const sz = -8.4 + ((i + 0.5) / steps) * 7.0;
    addBox(3.6, FLOOR2_Y / steps + 0.08, 0.58, 2.15, sy, sz, mat.wood);
  }
  addGuardRail(0.22, -8.55, 0.22, -1.35, FLOOR2_Y);
  addGuardRail(0.22, -8.55, 4.05, -8.55, FLOOR2_Y);
  addCollider(1, 0.08, 0.26, -8.55, -1.35, false, 'stairRail');
  const railDiag = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, Math.hypot(7.0, FLOOR2_Y)), mat.darkWood);
  railDiag.position.set(0.22, FLOOR2_Y / 2 + 0.95, -4.9);
  railDiag.rotation.x = Math.atan2(FLOOR2_Y, 7.0);
  scene.add(railDiag);

  // ผนังกั้นห้องชั้น 2
  addWallSpan(2, -7.0, -12, -7.0, -10.4);
  addWallSpan(2, -7.0, -7.4, -7.0, 1.8);
  addWallSpan(2, -3.2, -12, -3.2, -1.4);
  addWallSpan(2, 4.1, -12, 4.1, -1.4);
  addWallSpan(2, 4.1, -1.4, 5.2, -1.4);
  addWallSpan(2, 8.6, -1.4, 15.0, -1.4);
  addWallSpan(2, -15, 1.8, -13.4, 1.8);
  addWallSpan(2, -10.4, 1.8, -6.2, 1.8);
  addWallSpan(2, -3.4, 1.8, 0.8, 1.8);
  addWallSpan(2, 4.2, 1.8, 15.0, 1.8);
  addWallSpan(2, -1.0, 1.8, -1.0, 12.0);

  // เตียงชั้น 2 ทั้ง 3 เตียง (ซ่อนใต้เตียงได้ทุกเตียง)
  addBed(-13.3, FLOOR2_Y, -8.8, 2.7, 3.8, mat.bedYellow, 'north', {
    name: 'เตียงเหลือง', camX: -12.6, camZ: -8.8, outYaw: -Math.PI / 2, exitX: -11.0, exitZ: -8.8
  });
  addBed(-4.2, FLOOR2_Y, 10.2, 4.2, 2.7, mat.bedRed, 'west', {
    name: 'เตียงแดง', camX: -4.2, camZ: 9.55, outYaw: 0, exitX: -4.2, exitZ: 7.9
  });
  addBed(10.6, FLOOR2_Y, 9.8, 4.8, 2.9, mat.bedBlue, 'east', {
    name: 'เตียงฟ้า', camX: 10.6, camZ: 9.1, outYaw: 0, exitX: 10.6, exitZ: 7.4
  });
  addBox(1.2, 0.78, 1.0, 13.7, FLOOR2_Y + 0.39, 7.6, mat.darkWood, 2, false);

  // ห้องอาบน้ำชั้น 2 + ตู้ไฟ
  addBox(4.8, 0.85, 2.1, 10.8, FLOOR2_Y + 0.425, -10.2, mat.ceramic, 2, false);
  addBox(4.0, 0.12, 1.45, 10.8, FLOOR2_Y + 0.82, -10.2, new THREE.MeshStandardMaterial({ color: 0xaad4e6, roughness: 0.15 }));
  addBox(1.2, 0.92, 1.7, 4.95, FLOOR2_Y + 0.46, -5.6, mat.ceramic, 2, false);
  addBox(0.08, 1.35, 1.4, 4.35, FLOOR2_Y + 2.0, -5.6, mat.windowGlass);
  buildFuseBox();

  createDrawer(2, -6.45, -4.0, Math.PI / 2);
  createDrawer(2, -8.3, 1.25, Math.PI);
  createDrawer(2, 2.6, 11.2, Math.PI);

  // ไอเทม 3D: ค้อน, กุญแจบ้าน, ใบโค้ด
  hammerWorld = buildHammerModel(1.0);
  const hHit = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.95, 0.95), new THREE.MeshBasicMaterial({ visible: false }));
  hHit.userData = { type: 'item', itemId: 'hammer', name: 'ค้อน', label: 'หยิบค้อน' };
  hammerWorld.add(hHit); scene.add(hammerWorld); interactables.push(hHit);

  keyWorld = buildKeyModel(1.1);
  const kHit = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.95, 0.95), new THREE.MeshBasicMaterial({ visible: false }));
  kHit.userData = { type: 'item', itemId: 'key', name: 'กุญแจบ้าน', label: 'หยิบกุญแจบ้าน' };
  keyWorld.add(kHit); scene.add(keyWorld); interactables.push(kHit);

  codePaperWorld = buildCodePaperModel(1.05);
  const cHit = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.05, 0.55), new THREE.MeshBasicMaterial({ visible: false }));
  cHit.userData = { type: 'item', itemId: 'code', name: 'ใบโค้ด', label: 'หยิบใบโค้ด' };
  codePaperWorld.add(cHit); scene.add(codePaperWorld); interactables.push(cHit);
}

// ================= โมเดล Granachi 3D แบบมีกระดูก/ข้อต่อ =================
const granny = {
  root: new THREE.Group(),
  hips: new THREE.Group(), torso: new THREE.Group(), neck: new THREE.Group(),
  lLeg: new THREE.Group(), lKnee: new THREE.Group(),
  rLeg: new THREE.Group(), rKnee: new THREE.Group(),
  lArm: new THREE.Group(), lElbow: new THREE.Group(),
  rArm: new THREE.Group(), rElbow: new THREE.Group(),
  floor: 1
};

function buildGrannyModel() {
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xbcb19f, roughness: 0.9 });
  const dressMat = new THREE.MeshStandardMaterial({ color: 0x423d38, roughness: 0.95 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x7c7b78, roughness: 0.9 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x221b17, roughness: 0.9 });

  granny.hips.position.y = 0.95;
  granny.root.add(granny.hips);

  granny.lLeg.position.set(-0.2, 0, 0);
  const lThigh = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.48, 10), skinMat); lThigh.position.y = -0.24;
  granny.lKnee.position.y = -0.46;
  const lShin = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.068, 0.46, 10), skinMat); lShin.position.y = -0.23;
  const lFoot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.28), shoeMat); lFoot.position.set(0, -0.45, 0.06);
  granny.lKnee.add(lShin, lFoot); granny.lLeg.add(lThigh, granny.lKnee);

  granny.rLeg.position.set(0.2, 0, 0);
  const rThigh = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.48, 10), skinMat); rThigh.position.y = -0.24;
  granny.rKnee.position.y = -0.46;
  const rShin = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.068, 0.46, 10), skinMat); rShin.position.y = -0.23;
  const rFoot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.28), shoeMat); rFoot.position.set(0, -0.45, 0.06);
  granny.rKnee.add(rShin, rFoot); granny.rLeg.add(rThigh, granny.rKnee);

  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.48, 0.72, 12), dressMat); skirt.position.y = -0.18;
  granny.hips.add(granny.lLeg, granny.rLeg, skirt, granny.torso);
  granny.torso.position.y = 0.12;
  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.24, 0.68, 12), dressMat); chest.position.y = 0.34;
  granny.torso.add(chest);

  granny.neck.position.set(0, 0.72, 0.04);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.5, 0.44), skinMat); head.position.y = 0.24;
  const hairBun = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 10), hairMat); hairBun.position.set(0, 0.4, -0.22);
  const hairTop = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.16, 0.46), hairMat); hairTop.position.set(0, 0.45, -0.02);

  const faceMat = new THREE.MeshBasicMaterial({ map: texGrannyFallback, transparent: true });
  new THREE.TextureLoader().load('texture/granny.png', loaded => { faceMat.map = loaded; faceMat.needsUpdate = true; }, undefined, () => {});
  const facePlane = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 0.5), faceMat);
  facePlane.position.set(0, 0.24, 0.23);
  granny.neck.add(head, hairBun, hairTop, facePlane);
  granny.torso.add(granny.neck);

  granny.lArm.position.set(-0.34, 0.58, 0);
  const lUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.068, 0.36, 10), dressMat); lUpper.position.y = -0.18;
  granny.lElbow.position.y = -0.35;
  const lFore = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.052, 0.34, 10), skinMat); lFore.position.y = -0.17;
  const lHand = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 10), skinMat); lHand.position.y = -0.35;
  granny.lElbow.add(lFore, lHand); granny.lArm.add(lUpper, granny.lElbow);

  granny.rArm.position.set(0.34, 0.58, 0);
  const rUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.068, 0.36, 10), dressMat); rUpper.position.y = -0.18;
  granny.rElbow.position.y = -0.35;
  const rFore = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.052, 0.34, 10), skinMat); rFore.position.y = -0.17;
  const rHand = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 10), skinMat); rHand.position.y = -0.35;
  const bat = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.028, 1.05, 10), mat.darkWood);
  bat.position.set(0, -0.34, 0.42); bat.rotation.x = Math.PI / 2.2;
  granny.rElbow.add(rFore, rHand, bat); granny.rArm.add(rUpper, granny.rElbow);
  granny.torso.add(granny.lArm, granny.rArm);

  granny.root.position.set(-1.0, FLOOR1_Y, 6.5);
  scene.add(granny.root);
}

// ================= โครงข่าย Waypoints 36 จุด (ครบ 2 ชั้น + กลางบันได + หลังบ้าน) =================
const waypoints = [
  /* 0  */ { x: -1.0,  y: FLOOR1_Y, z: 6.5,   fl: 1, nb: [1, 2, 10, 11, 14, 33] },
  /* 1  */ { x: -10.0, y: FLOOR1_Y, z: 6.5,   fl: 1, nb: [0, 2] },
  /* 2  */ { x: -6.8,  y: FLOOR1_Y, z: 2.2,   fl: 1, nb: [0, 1, 3] },
  /* 3  */ { x: -6.8,  y: FLOOR1_Y, z: -2.5,  fl: 1, nb: [2, 4] },
  /* 4  */ { x: -8.5,  y: FLOOR1_Y, z: -8.4,  fl: 1, nb: [3, 5, 15] },
  /* 5  */ { x: -2.5,  y: FLOOR1_Y, z: -8.4,  fl: 1, nb: [4, 6] },
  /* 6  */ { x: -0.2,  y: FLOOR1_Y, z: -9.8,  fl: 1, nb: [5, 7] },
  /* 7  */ { x: 2.15,  y: FLOOR1_Y, z: -9.2,  fl: 1, nb: [6, 8, 35] },
  /* 8  */ { x: 5.8,   y: FLOOR1_Y, z: -9.2,  fl: 1, nb: [7, 9, 12] },
  /* 9  */ { x: 6.0,   y: FLOOR1_Y, z: -3.5,  fl: 1, nb: [8, 10] },
  /* 10 */ { x: 6.0,   y: FLOOR1_Y, z: 2.5,   fl: 1, nb: [0, 9, 11, 13] },
  /* 11 */ { x: 4.5,   y: FLOOR1_Y, z: 6.5,   fl: 1, nb: [0, 10, 14] },
  /* 12 */ { x: 10.6,  y: FLOOR1_Y, z: -9.0,  fl: 1, nb: [8] },
  /* 13 */ { x: 12.6,  y: FLOOR1_Y, z: 2.5,   fl: 1, nb: [10] },
  /* 14 */ { x: 2.2,   y: FLOOR1_Y, z: 9.2,   fl: 1, nb: [0, 11] },
  /* 15 */ { x: -10.5, y: FLOOR1_Y, z: -9.2,  fl: 1, nb: [4] },

  /* 16 */ { x: 2.15,  y: FLOOR2_Y, z: -0.3,  fl: 2, nb: [35, 17, 20, 24] },
  /* 17 */ { x: 6.9,   y: FLOOR2_Y, z: 0.2,   fl: 2, nb: [16, 18] },
  /* 18 */ { x: 6.9,   y: FLOOR2_Y, z: -4.2,  fl: 2, nb: [17, 19] },
  /* 19 */ { x: 10.5,  y: FLOOR2_Y, z: -5.5,  fl: 2, nb: [18] },
  /* 20 */ { x: 2.5,   y: FLOOR2_Y, z: 0.3,   fl: 2, nb: [16, 21] },
  /* 21 */ { x: 2.5,   y: FLOOR2_Y, z: 4.5,   fl: 2, nb: [20, 22, 23] },
  /* 22 */ { x: 7.5,   y: FLOOR2_Y, z: 5.5,   fl: 2, nb: [21] },
  /* 23 */ { x: 2.6,   y: FLOOR2_Y, z: 8.8,   fl: 2, nb: [21] },
  /* 24 */ { x: -4.8,  y: FLOOR2_Y, z: 0.0,   fl: 2, nb: [16, 25, 31] },
  /* 25 */ { x: -4.8,  y: FLOOR2_Y, z: -4.0,  fl: 2, nb: [24, 26] },
  /* 26 */ { x: -5.0,  y: FLOOR2_Y, z: -8.9,  fl: 2, nb: [25, 27] },
  /* 27 */ { x: -9.5,  y: FLOOR2_Y, z: -8.9,  fl: 2, nb: [26, 28] },
  /* 28 */ { x: -10.2, y: FLOOR2_Y, z: -3.5,  fl: 2, nb: [27, 29] },
  /* 29 */ { x: -11.9, y: FLOOR2_Y, z: 0.0,   fl: 2, nb: [28, 30] },
  /* 30 */ { x: -11.9, y: FLOOR2_Y, z: 4.8,   fl: 2, nb: [29, 32] },
  /* 31 */ { x: -4.8,  y: FLOOR2_Y, z: 4.8,   fl: 2, nb: [24, 32] },
  /* 32 */ { x: -8.5,  y: FLOOR2_Y, z: 6.2,   fl: 2, nb: [30, 31] },

  /* 33 */ { x: -4.0,  y: FLOOR1_Y, z: 10.2,  fl: 1, nb: [0, 34] },
  /* 34 */ { x: -4.0,  y: FLOOR1_Y, z: 15.2,  fl: 1, nb: [33], ext: true },
  /* 35 */ { x: 2.15,  y: FLOOR2_Y / 2, z: -4.9, fl: 1, nb: [7, 16] }
];

function nearestNode(x, z, fl) {
  let best = 0, bestD = Infinity;
  const inYard = fl === 1 && z > 12.1;
  waypoints.forEach((n, idx) => {
    if (n.fl !== fl && idx !== 35) return;
    if (idx === 34 && !state.backDoorOpen) return;
    if (!inYard && idx === 34) return;
    const d = Math.hypot(n.x - x, n.z - z);
    if (d < bestD) { bestD = d; best = idx; }
  });
  return best;
}

function findPath(startIdx, endIdx) {
  if (startIdx === endIdx) return [endIdx];
  const q = [[startIdx]], seen = new Set([startIdx]);
  while (q.length) {
    const p = q.shift();
    const cur = p[p.length - 1];
    for (const nb of waypoints[cur].nb) {
      if (nb === 34 && !state.backDoorOpen && granny.root.position.z <= 12.1) continue;
      if (nb === endIdx) return [...p, nb];
      if (!seen.has(nb)) { seen.add(nb); q.push([...p, nb]); }
    }
  }
  return [endIdx];
}

function segHitsWall(ax, az, bx, bz, fl) {
  const steps = Math.max(6, Math.ceil(Math.hypot(bx - ax, bz - az) / 0.32));
  const list = colliders[fl];
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const x = ax + (bx - ax) * t, z = az + (bz - az) * t;
    for (const c of list) {
      if (!c.isWall) continue;
      if (x >= c.minX - 0.14 && x <= c.maxX + 0.14 && z >= c.minZ - 0.14 && z <= c.maxZ + 0.14) return true;
    }
  }
  return false;
}

function resolveCollisions(x, z, r, fl, isGranny = false) {
  let rx = x, rz = z;
  const list = colliders[fl];
  for (let iter = 0; iter < 3; iter++) {
    for (const b of list) {
      if (isGranny && isOnStairs(rx, rz) && b.tag === 'stairRail') continue;
      const cx = Math.max(b.minX, Math.min(rx, b.maxX));
      const cz = Math.max(b.minZ, Math.min(rz, b.maxZ));
      const dx = rx - cx, dz = rz - cz;
      const dSq = dx * dx + dz * dz;
      if (dSq >= r * r) continue;
      if (dSq > 0.00001) {
        const d = Math.sqrt(dSq);
        rx += (dx / d) * (r - d);
        rz += (dz / d) * (r - d);
      } else {
        const dl = Math.abs(rx - b.minX), dr = Math.abs(b.maxX - rx);
        const dt = Math.abs(rz - b.minZ), db = Math.abs(b.maxZ - rz);
        const m = Math.min(dl, dr, dt, db);
        if (m === dl) rx = b.minX - r;
        else if (m === dr) rx = b.maxX + r;
        else if (m === dt) rz = b.minZ - r;
        else rz = b.maxZ + r;
      }
    }
  }

  const inBackDoorGap = state.backDoorOpen && Math.abs(rx - (-4.0)) < 1.15;
  const inFrontExitGap = !isGranny && state.cageOpen && state.codeUnlocked && state.plankBroken && state.doorUnlocked && Math.abs(rx) < 1.25;

  if (fl === 1) {
    if (rz > 12.0) {
      rx = Math.max(-11.3 + r, Math.min(3.3 - r, rx));
      rz = Math.min(25.2 - r, rz);
      if (!inBackDoorGap && rz < 12.0 + r) rz = 12.0 + r;
    } else {
      rx = Math.max(-14.65 + r, Math.min(14.65 - r, rx));
      if (!inFrontExitGap && rz < -11.65 + r) rz = -11.65 + r;
      if (!inBackDoorGap && rz > 11.65 - r) rz = 11.65 - r;
    }
  } else {
    rx = Math.max(-14.65 + r, Math.min(14.65 - r, rx));
    rz = Math.max(-11.65 + r, Math.min(11.65 - r, rz));
  }
  return { x: rx, z: rz };
}

function isOnStairs(x, z) {
  return x >= 0.3 && x <= 4.0 && z >= -8.5 && z <= -1.3;
}

function getFloorAt(x, y, z) {
  if (isOnStairs(x, z)) {
    const stairT = Math.max(0, Math.min(1, (z + 8.4) / 7.0));
    return stairT > 0.52 ? 2 : 1;
  }
  return y > FLOOR2_Y - 1.2 ? 2 : 1;
}

// ================= สุ่มวาง ค้อน & กุญแจ ข้ามชั้น 1-2 + แปะใบโค้ด 3 ห้อง =================
const codeWallSpots = [
  { x: -1.22, y: FLOOR2_Y + 1.85, z: 5.2, rotY: -Math.PI / 2, room: 'ห้องนอน' },
  { x: 14.78, y: FLOOR2_Y + 1.85, z: -5.4, rotY: -Math.PI / 2, room: 'ห้องน้ำ' },
  { x: 7.4,   y: FLOOR1_Y + 1.85, z: -11.78, rotY: 0, room: 'ห้องครัว' }
];

function placeItemsRandomly(preset = null) {
  drawers.forEach(d => {
    d.open = false; d.curSlide = 0; d.trayGroup.position.z = 0.04; d.itemInside = null;
    d.hit.userData.label = 'เปิดลิ้นชัก';
  });

  if (preset && typeof preset.keyDrawerIdx === 'number' && typeof preset.hammerDrawerIdx === 'number') {
    state.keyDrawerIdx = preset.keyDrawerIdx;
    state.hammerDrawerIdx = preset.hammerDrawerIdx;
    state.codeSpotIdx = typeof preset.codeSpotIdx === 'number' ? preset.codeSpotIdx : 0;
    state.codeValue = preset.codeValue || '4829';
  } else {
    const idxs = drawers.map((_, i) => i);
    for (let i = idxs.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [idxs[i], idxs[j]] = [idxs[j], idxs[i]];
    }
    state.keyDrawerIdx = idxs[0];
    state.hammerDrawerIdx = idxs[1];
    state.codeSpotIdx = Math.floor(Math.random() * codeWallSpots.length);
    state.codeValue = String(1000 + Math.floor(Math.random() * 9000));
  }

  drawers[state.keyDrawerIdx].itemInside = 'key';
  drawers[state.hammerDrawerIdx].itemInside = 'hammer';
  attachItemToDrawer(keyWorld, drawers[state.keyDrawerIdx]);
  attachItemToDrawer(hammerWorld, drawers[state.hammerDrawerIdx]);

  redrawCodePaperTexture(state.codeValue);
  redrawKeypadTexture(false);
  const spot = codeWallSpots[state.codeSpotIdx % codeWallSpots.length];
  scene.add(codePaperWorld);
  codePaperWorld.position.set(spot.x, spot.y, spot.z);
  codePaperWorld.rotation.set(0, spot.rotY, (Math.random() - 0.5) * 0.08);
  codePaperWorld.visible = true;
}

function attachItemToDrawer(mesh, dObj) {
  dObj.trayGroup.add(mesh);
  mesh.position.set(0, 0.02, 0.06);
  mesh.rotation.set(Math.PI / 2, 0, mesh === keyWorld ? 0.5 : 0.9);
  mesh.visible = false;
}

function syncDrawerItems() {
  drawers.forEach(d => {
    if (d.itemInside === 'key' && keyWorld.parent === d.trayGroup) keyWorld.visible = d.open || d.curSlide > 0.12;
    if (d.itemInside === 'hammer' && hammerWorld.parent === d.trayGroup) hammerWorld.visible = d.open || d.curSlide > 0.12;
  });
}

// ================= เริ่มเกม & รีเซ็ตระบบทั้งหมด =================
function resetPuzzleObjects() {
  state.cageRequired = (state.mode === 'hard' || state.mode === 'extreme');
  state.cageOpen = !state.cageRequired;
  state.cageOpenProgress = state.cageOpen ? 1 : 0;
  state.wireCut = false;
  cageGroup.visible = state.cageRequired;
  cageGroup.position.y = 0;
  if (state.cageRequired) {
    cageCollider.minX = -1.5; cageCollider.maxX = 1.5;
  } else {
    cageCollider.minX = 999; cageCollider.maxX = 999;
  }

  state.fridgeOpen = false;
  state.fridgeSlide = 0;
  fridgeDoorPivot.rotation.y = 0;
  fridgeLight.intensity = 0;
  fridgeDoorHit.userData.label = 'เปิดตู้เย็น';
  state.watermelonState = 'inFridge';
  fridgeGroup.add(watermelonWorld);
  watermelonWorld.position.set(0, 1.07, 0.08);
  watermelonWorld.rotation.set(0, 0, 0);
  watermelonWorld.visible = true;

  state.backDoorOpen = false;
  state.backDoorSlide = 0;
  backDoorPivot.rotation.y = 0;
  backDoorHit.userData.label = 'เปิดประตูไปหลังบ้าน';
  backDoorCollider.minX = -5.4; backDoorCollider.maxX = -2.6;

  state.slicerAnimating = false;
  state.slicerAnimT = 0;
  state.slicerHasCut = false;
  slicerBlade.position.y = 2.38;
  slicerLeverPivot.rotation.x = 0;
  melonHalfL.visible = false;
  melonHalfR.visible = false;
  rindSim.active = false;
  scene.add(cuttersWorld);
  cuttersWorld.visible = false;

  state.fuseBoxOpen = false;
  state.fuseSlide = 0;
  fuseDoorPivot.rotation.y = 0;
  fuseLedMat.color.setHex(0xff2b2b);
  powerWireIntact.visible = true;
  powerWireCutL.visible = false;
  powerWireCutR.visible = false;
  sparkParticles.forEach(p => { p.life = 0; p.mesh.visible = false; });
}

function startNewGame(onlineOpts = null) {
  state.isOnline = !!onlineOpts;
  if (onlineOpts) {
    state.mode = onlineOpts.mode || 'normal';
    state.nightmare = !!onlineOpts.nightmare;
    state.lockMode = !!onlineOpts.lockMode;
  }

  state.screen = 'game';
  state.paused = false;
  state.day = 1;
  state.heldItem = null;
  state.playerEscaped = false;
  state.playerAnimState = 'idle';
  state.codeUnlocked = false;
  state.plankBroken = false;
  state.doorUnlocked = false;
  state.doorOpenProgress = 0;
  state.lastNoisePos = null; state.noiseTimer = 0;
  state.lastSeenPos = null; state.alertTimer = 0;
  state.wasSeeingPlayer = false; state.seenGraceTimer = 0;
  state.endingStage = 0;
  exitHidingSilent();
  stopChaseMusicImmediate();
  exitDoorPivot.rotation.y = 0;
  exitDoorCollider.minX = -1.4; exitDoorCollider.maxX = 1.4;
  plankGroup.visible = true;
  padlockMesh.visible = true;
  ['endingOverlay', 'endingMainBtn', 'onlineMenu', 'mainMenu', 'modeMenu', 'endScreen', 'endRestartOnlineBtn'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.add('hidden');
    el.classList.remove('show');
  });

  resetPuzzleObjects();
  updateHeldUI();
  updateObjStatus();
  applyNightmareTheme();

  if (state.isOnline && onlineOpts.worldState && typeof onlineOpts.worldState.keyDrawerIdx === 'number') {
    placeItemsRandomly(onlineOpts.worldState);
    applyRemoteWorldState(onlineOpts.worldState);
  } else {
    placeItemsRandomly();
    if (state.isOnline && (!Online || Online.isHost())) {
      pushWorldPatch(getWorldSyncSnapshot());
    }
  }

  if (state.isOnline && Online) Online.updateRoomHud();
  else if (Online) Online.hideRoomHud();

  resetGranny();
  beginDaySequence(1);
}

function resetGranny() {
  granny.root.position.set(-1.0, FLOOR1_Y, 6.5);
  granny.root.rotation.set(0, 0, 0);
  granny.floor = 1;
  granny.rArm.rotation.set(0, 0, 0); granny.rElbow.rotation.set(0, 0, 0);
  granny.lArm.rotation.set(0, 0, 0); granny.lElbow.rotation.set(0, 0, 0);
  granny.lLeg.rotation.set(0, 0, 0); granny.lKnee.rotation.set(0, 0, 0);
  granny.rLeg.rotation.set(0, 0, 0); granny.rKnee.rotation.set(0, 0, 0);
  granny.torso.rotation.set(0, 0, 0);
  state.grannyPath = [];
  state.grannyPathTimer = 0;
  state.grannyStuckTimer = 0;
  state.grannyLastX = -1.0; state.grannyLastZ = 6.5;
  state.lastSeenPos = null; state.alertTimer = 0;
  state.wasSeeingPlayer = false; state.seenGraceTimer = 0;
  stopChaseMusicImmediate();
}

function beginDaySequence(dayNum) {
  exitHidingSilent();
  state.day = dayNum;
  state.phase = 'splash';
  state.animTimer = 0;
  state.playerAnimState = 'idle';
  resetJoystick();
  lookTouchId = null;
  document.getElementById('hud').classList.add('hidden');
  document.getElementById('dayHud').textContent =
    state.isOnline ? `Day ${dayNum} / ${state.maxDays} (∞)` : `Day ${dayNum} / ${state.maxDays}`;
  document.getElementById('daySplashTitle').textContent = `Day ${dayNum}`;
  document.getElementById('daySplashSub').textContent =
    dayNum === 1
      ? (state.lockMode
        ? 'Lock Mode เปิดอยู่: Granachi รู้พิกัดคุณ!'
        : (state.cageRequired
          ? 'โหมดนี้มีกรงเหล็ก! หาแตงโมในตู้เย็นไปหั่นหลังบ้าน'
          : 'หาใบโค้ด ค้อน และกุญแจเพื่อหนีออกจากบ้าน'))
      : `เหลือโอกาสอีก ${state.maxDays - dayNum + 1} วัน`;
  document.getElementById('daySplash').classList.remove('hidden');
  fadeOverlay.style.opacity = '1';
  bloodOverlay.style.opacity = '0';

  camera.position.set(10.6, FLOOR2_Y + 1.0, 9.8);
  camera.rotation.order = 'YXZ';
  camera.rotation.set(1.25, Math.PI * 0.85, 0.25);

  resetGranny();

  setTimeout(() => {
    if (state.screen !== 'game') return;
    document.getElementById('daySplash').classList.add('hidden');
    state.phase = 'wakeup';
    state.animTimer = 0;
    fadeOverlay.style.opacity = '0';
  }, 1900);
}

// ================= จอยสติ๊กวงกลม & หันกล้อง =================
const joyZone = document.getElementById('joystickZone');
const joyKnob = document.getElementById('joystickKnob');
const joyInput = { x: 0, y: 0 };
let joyTouchId = null;
const maxJoy = 38;

function resetJoystick() {
  joyTouchId = null; joyInput.x = 0; joyInput.y = 0;
  joyKnob.style.transform = 'translate(0px, 0px)';
}
joyZone.addEventListener('touchstart', e => {
  e.preventDefault();
  if (state.hiding) return;
  if (joyTouchId === null) { joyTouchId = e.changedTouches[0].identifier; moveJoy(e.changedTouches[0]); }
}, { passive: false });
joyZone.addEventListener('touchmove', e => {
  e.preventDefault();
  if (state.hiding) return;
  for (const t of e.changedTouches) if (t.identifier === joyTouchId) moveJoy(t);
}, { passive: false });
joyZone.addEventListener('touchend', e => {
  for (const t of e.changedTouches) if (t.identifier === joyTouchId) resetJoystick();
});
joyZone.addEventListener('touchcancel', resetJoystick);

function moveJoy(t) {
  const r = joyZone.getBoundingClientRect();
  let dx = t.clientX - (r.left + r.width / 2);
  let dy = t.clientY - (r.top + r.height / 2);
  const d = Math.hypot(dx, dy);
  if (d > maxJoy) { dx = (dx / d) * maxJoy; dy = (dy / d) * maxJoy; }
  joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
  joyInput.x = dx / maxJoy; joyInput.y = dy / maxJoy;
}

let yaw = 0, pitch = 0;
let lookTouchId = null, lastLX = 0, lastLY = 0;

function applyLookDelta(dx, dy, sens) {
  yaw -= dx * sens;
  if (state.hiding) {
    let diff = yaw - state.hideYawCenter;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    diff = Math.max(-0.95, Math.min(0.95, diff));
    yaw = state.hideYawCenter + diff;
    pitch = Math.max(-0.22, Math.min(0.38, pitch - dy * sens));
  } else {
    pitch = Math.max(-1.2, Math.min(1.2, pitch - dy * sens));
  }
}

canvas.addEventListener('touchstart', e => {
  if (state.phase !== 'playing' || state.paused) return;
  for (const t of e.changedTouches) {
    if (lookTouchId === null) { lookTouchId = t.identifier; lastLX = t.clientX; lastLY = t.clientY; }
  }
});
canvas.addEventListener('touchmove', e => {
  if (state.phase !== 'playing' || state.paused) return;
  for (const t of e.changedTouches) {
    if (t.identifier === lookTouchId) {
      applyLookDelta(t.clientX - lastLX, t.clientY - lastLY, 0.0056);
      lastLX = t.clientX; lastLY = t.clientY;
    }
  }
});
canvas.addEventListener('touchend', e => {
  for (const t of e.changedTouches) if (t.identifier === lookTouchId) lookTouchId = null;
});
canvas.addEventListener('touchcancel', () => lookTouchId = null);

const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
canvas.addEventListener('click', () => {
  if (!isTouch && state.phase === 'playing' && !state.paused && !state.hiding && canvas.requestPointerLock) {
    canvas.requestPointerLock();
  }
});
window.addEventListener('mousemove', e => {
  if (state.phase !== 'playing' || state.paused || document.pointerLockElement !== canvas) return;
  applyLookDelta(e.movementX, e.movementY, 0.0024);
});

const keys = {};
window.addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  keys[k] = true;
  if (k === 'e' && state.phase === 'playing' && !state.paused) {
    if (state.hiding) exitHiding();
    else triggerInteract();
  }
});
window.addEventListener('keyup', e => keys[e.key.toLowerCase()] = false);

// ================= ระบบซ่อนใต้เตียง =================
function enterHiding(bed) {
  state.hiding = true;
  state.hidingBed = bed;
  state.playerAnimState = 'hiding';
  state.hideYawCenter = bed.outYaw;
  state.hideExitPos = { x: bed.exitX, y: bed.baseY + EYE_H, z: bed.exitZ };
  yaw = bed.outYaw;
  pitch = 0.04;
  camera.position.set(bed.camX, bed.camY, bed.camZ);
  handGroup.visible = false;
  resetJoystick();
  document.getElementById('joystickZone').classList.add('hidden');
  document.getElementById('actionArea').classList.add('hidden');
  document.getElementById('exitHideBtn').classList.remove('hidden');
  document.getElementById('dropBtn').classList.add('hidden');
  hideVignette.classList.add('show');
  if (document.pointerLockElement) document.exitPointerLock?.();

  // Granachi มองไม่เห็นผู้เล่นทันทีและเลิกไล่ เดินสุ่มไปที่อื่น
  state.wasSeeingPlayer = false;
  state.chaseAudioWanted = false;
  state.alertTimer = 0;
  state.lastSeenPos = null;
  pickNewPatrolAwayFrom(bed.x, bed.z);

  playTone(170, 95, 0.16, 'sine', 0.16);
  showToast(`ซ่อนใต้${bed.name}แล้ว`);
}

function exitHiding() {
  if (!state.hiding) return;
  const ex = state.hideExitPos;
  state.hiding = false;
  state.hidingBed = null;
  state.playerAnimState = 'idle';
  camera.position.set(ex.x, ex.y, ex.z);
  handGroup.visible = true;
  pitch = 0;
  document.getElementById('exitHideBtn').classList.add('hidden');
  document.getElementById('joystickZone').classList.remove('hidden');
  if (state.heldItem) document.getElementById('dropBtn').classList.remove('hidden');
  hideVignette.classList.remove('show');
  playTone(130, 210, 0.14, 'sine', 0.14);
}

function exitHidingSilent() {
  state.hiding = false;
  state.hidingBed = null;
  handGroup.visible = true;
  hideVignette.classList.remove('show');
  document.getElementById('exitHideBtn')?.classList.add('hidden');
}

// ================= ระบบโต้ตอบ & ไอเทมทั้งหมด =================
const raycaster = new THREE.Raycaster();
let currentTarget = null;
document.getElementById('interactBtn').onclick = triggerInteract;

function getItemModel(itemId) {
  if (itemId === 'hammer') return hammerWorld;
  if (itemId === 'key') return keyWorld;
  if (itemId === 'watermelon') return watermelonWorld;
  if (itemId === 'cutters') return cuttersWorld;
  return codePaperWorld;
}

function cageBlockedMsg() {
  return 'มีกรงเหล็กกั้น! หาแตงโมในตู้เย็นไปหั่นหลังบ้าน เอาคีมไปตัดสายในตู้ไฟห้องน้ำชั้น 2';
}

function triggerInteract() {
  if (!currentTarget || state.phase !== 'playing' || state.paused || state.hiding) return;
  const u = currentTarget.userData;

  if (u.type === 'bed') {
    enterHiding(u.bedRef);
  }
  else if (u.type === 'drawer') {
    const d = u.drawerRef;
    d.open = !d.open;
    u.label = d.open ? 'ปิดลิ้นชัก' : 'เปิดลิ้นชัก';
    playTone(d.open ? 220 : 190, d.open ? 140 : 110, 0.14, 'sawtooth', 0.12);
    makeNoise(d.group.position, 4.5);
    pushWorldPatch({ drawerOpenStates: drawers.map(dr => dr.open) });
  }
  else if (u.type === 'fridge') {
    state.fridgeOpen = !state.fridgeOpen;
    fridgeDoorHit.userData.label = state.fridgeOpen ? 'ปิดตู้เย็น' : 'เปิดตู้เย็น';
    playTone(state.fridgeOpen ? 190 : 140, state.fridgeOpen ? 110 : 85, 0.18, 'triangle', 0.16);
    makeNoise(fridgeGroup.position, 4.0);
    pushWorldPatch({ fridgeOpen: state.fridgeOpen });
  }
  else if (u.type === 'watermelon') {
    if (state.heldItem) return showToast('มือไม่ว่าง! กดปุ่ม DROP เพื่อวางของก่อน');
    if (state.watermelonState === 'inFridge' && !state.fridgeOpen) return showToast('เปิดตู้เย็นก่อนครับ');
    state.heldItem = 'watermelon';
    state.watermelonState = 'held';
    scene.add(watermelonWorld);
    watermelonWorld.visible = false;
    updateHeldUI();
    playTone(340, 520, 0.12, 'sine', 0.16);
    showToast('เก็บแตงโมแล้ว! นำไปใส่เครื่องหั่นผลไม้ที่หลังบ้าน');
    pushWorldPatch({ watermelonState: 'held', item_watermelon: 'held' });
  }
  else if (u.type === 'backDoor') {
    state.backDoorOpen = !state.backDoorOpen;
    backDoorHit.userData.label = state.backDoorOpen ? 'ปิดประตูหลังบ้าน' : 'เปิดประตูไปหลังบ้าน';
    if (state.backDoorOpen) {
      backDoorCollider.minX = 999; backDoorCollider.maxX = 999;
    } else {
      backDoorCollider.minX = -5.4; backDoorCollider.maxX = -2.6;
    }
    playTone(state.backDoorOpen ? 160 : 130, 95, 0.2, 'sawtooth', 0.14);
    makeNoise(new THREE.Vector3(-4.0, FLOOR1_Y, 11.9), 5.0);
    pushWorldPatch({ backDoorOpen: state.backDoorOpen });
  }
  else if (u.type === 'slicerSlot') {
    if (state.slicerHasCut) return showToast('เครื่องหั่นใช้งานแล้ว');
    if (state.watermelonState === 'placed') return showToast('ใส่แตงโมแล้ว กดดึงคันโยกด้านข้างได้เลย');
    if (state.heldItem !== 'watermelon') return showToast('ต้องถือ "แตงโม" (หาได้ในตู้เย็นห้องครัว)');
    state.heldItem = null;
    state.watermelonState = 'placed';
    scene.add(watermelonWorld);
    watermelonWorld.position.set(-4.1, 1.32, 19.6);
    watermelonWorld.rotation.set(0, 0, 0);
    watermelonWorld.visible = true;
    updateHeldUI();
    playTone(180, 100, 0.14, 'triangle', 0.18);
    showToast('ใส่แตงโมในเครื่องหั่นแล้ว! กดดึงคันโยกด้านข้าง');
    pushWorldPatch({ watermelonState: 'placed', item_watermelon: null });
  }
  else if (u.type === 'slicerLever') {
    if (state.slicerAnimating) return;
    if (state.slicerHasCut) return showToast('หั่นแตงโมไปแล้ว');
    if (state.watermelonState !== 'placed') return showToast('ต้องใส่แตงโมลงในเครื่องหั่นก่อน!');
    state.slicerAnimating = true;
    state.slicerAnimT = 0;
    playTone(260, 140, 0.22, 'sawtooth', 0.2);
    makeNoise(new THREE.Vector3(-4.0, FLOOR1_Y, 19.6), 9.5);
  }
  else if (u.type === 'fuseBox') {
    state.fuseBoxOpen = !state.fuseBoxOpen;
    u.label = state.fuseBoxOpen ? 'ปิดตู้ไฟ' : 'เปิดตู้ไฟ';
    playTone(state.fuseBoxOpen ? 300 : 220, 140, 0.14, 'square', 0.12);
    pushWorldPatch({ fuseBoxOpen: state.fuseBoxOpen });
  }
  else if (u.type === 'powerWire') {
    if (state.wireCut) return showToast('สายไฟถูกตัดไปแล้ว ✓');
    if (state.heldItem !== 'cutters') return showToast('ไม่สามารถตัดได้ ต้องใช้คีมตัดไฟเท่านั้น!');
    state.wireCut = true;
    powerWireIntact.visible = false;
    powerWireCutL.visible = true;
    powerWireCutR.visible = true;
    fuseLedMat.color.setHex(0x3dff67);
    triggerSparks(11.5, FLOOR2_Y + 1.63, -1.72);
    playNoiseBurst(0.28, 0.36, 1500);
    playTone(900, 180, 0.28, 'sawtooth', 0.24);
    makeNoise(new THREE.Vector3(11.5, FLOOR2_Y, -1.7), 10.5);
    if (state.cageRequired) {
      state.cageOpen = true;
      cageCollider.minX = 999; cageCollider.maxX = 999;
      showToast('ตัดสายไฟสำเร็จ! กรงเหล็กประตูทางออกเลื่อนเปิดขึ้นแล้ว');
    } else {
      showToast('ตัดสายไฟแล้ว (โหมดนี้ไม่มีกรงเหล็กกั้นประตู)');
    }
    updateObjStatus();
    pushWorldPatch({ wireCut: true, cageOpen: state.cageOpen });
  }
  else if (u.type === 'cage') {
    showToast(cageBlockedMsg(), 3400);
  }
  else if (u.type === 'item') {
    if (state.heldItem) return showToast('มือไม่ว่าง! กดปุ่ม DROP เพื่อวางของก่อน');
    state.heldItem = u.itemId;
    const itemModel = getItemModel(u.itemId);
    drawers.forEach(d => { if (d.itemInside === u.itemId && itemModel.parent === d.trayGroup) d.itemInside = null; });
    scene.add(itemModel);
    itemModel.visible = false;
    updateHeldUI();
    playTone(540, 820, 0.11, 'sine', 0.18);
    if (u.itemId === 'code') showToast(`หยิบใบโค้ด (${state.codeValue}) แล้ว!`);
    else if (u.itemId === 'cutters') showToast('เก็บคีมตัดไฟแล้ว! นำไปตัดสายในตู้ไฟห้องน้ำชั้น 2');
    else showToast(`หยิบ${u.name}แล้ว`);
    pushWorldPatch({ ['item_' + u.itemId]: 'held' });
  }
  else if (u.type === 'keypad') {
    if (state.cageRequired && !state.cageOpen) return showToast(cageBlockedMsg(), 3400);
    if (state.codeUnlocked) return showToast('รหัสผ่านปลดล็อกเรียบร้อยแล้ว ✓');
    if (state.heldItem !== 'code') return showToast('ต้องถือ "ใบโค้ด" (แปะในห้องนอน/ห้องน้ำ/ห้องครัว)');
    state.codeUnlocked = true;
    redrawKeypadTexture(true);
    state.heldItem = null;
    updateHeldUI();
    updateObjStatus();
    playTone(660, 880, 0.12, 'triangle', 0.22);
    setTimeout(() => playTone(880, 1180, 0.18, 'triangle', 0.24), 110);
    showToast('ปลดล็อกรหัสสำเร็จ! ต่อไปใช้ค้อนงัดไม้และกุญแจไขประตู');
    pushWorldPatch({ codeUnlocked: true });
  }
  else if (u.type === 'plank') {
    if (state.cageRequired && !state.cageOpen) return showToast(cageBlockedMsg(), 3400);
    if (!state.codeUnlocked) return showToast('ต้องใช้ "ใบโค้ด" ปลดรหัสที่ด้านบนประตูก่อน!');
    if (state.heldItem !== 'hammer') return showToast('ต้องถือ "ค้อน" เพื่อทุบไม้กั้นประตู!');
    state.plankBroken = true;
    plankGroup.visible = false;
    playNoiseBurst(0.32, 0.35, 650);
    playTone(130, 50, 0.25, 'sawtooth', 0.28);
    makeNoise(new THREE.Vector3(0, FLOOR1_Y, -11.4), 10);
    updateObjStatus();
    showToast('งัดไม้กั้นสำเร็จ! กด DROP วางค้อนแล้วนำกุญแจบ้านมาไข');
    pushWorldPatch({ plankBroken: true });
  }
  else if (u.type === 'exitDoor') {
    if (state.cageRequired && !state.cageOpen) return showToast(cageBlockedMsg(), 3400);
    if (!state.codeUnlocked) return showToast('ยังออกไม่ได้! ต้องใช้ "ใบโค้ด" กดตัวใส่รหัสด้านบนก่อน');
    if (!state.plankBroken) return showToast('ยังออกไม่ได้! มีไม้กั้นประตูอยู่ (ต้องใช้ค้อน)');
    if (!state.doorUnlocked) {
      if (state.heldItem !== 'key') return showToast('ประตูล็อกอยู่! ต้องใช้ "กุญแจบ้าน"');
      state.doorUnlocked = true;
      padlockMesh.visible = false;
      state.heldItem = null;
      updateHeldUI();
      exitDoorCollider.minX = 999; exitDoorCollider.maxX = 999;
      playTone(720, 1080, 0.22, 'triangle', 0.22);
      updateObjStatus();
      pushWorldPatch({ doorUnlocked: true });
      showToast('ปลดล็อกประตูสำเร็จ! เดินหนีออกไปได้เลย!');
      return;
    }
    triggerEndingCutscene();
  }
}

document.getElementById('dropBtn').onclick = () => {
  if (!state.heldItem || state.phase !== 'playing' || state.paused || state.hiding) return;
  dropItemAtPlayer(state.heldItem);
  playNoiseBurst(0.24, 0.36, 900);
  playTone(210, 95, 0.2, 'triangle', 0.22);
  showToast('วางของเสียงดัง! Granachi กำลังเดินมาทางนี้!');
};

function dropItemAtPlayer(itemId) {
  const fl = getFloorAt(camera.position.x, camera.position.y, camera.position.z);
  const baseY = fl === 1 ? FLOOR1_Y : FLOOR2_Y;
  const fwd = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
  const safe = resolveCollisions(camera.position.x + fwd.x * 1.1, camera.position.z + fwd.z * 1.1, 0.45, fl);
  const model = getItemModel(itemId);
  scene.add(model);
  if (itemId === 'watermelon') {
    state.watermelonState = 'dropped';
    model.position.set(safe.x, baseY + 0.23, safe.z);
    model.rotation.set(0, Math.random() * 2, 0);
  } else if (itemId === 'code') {
    model.position.set(safe.x, baseY + 0.04, safe.z);
    model.rotation.set(-Math.PI / 2, 0, Math.random() * 2);
  } else {
    model.position.set(safe.x, baseY + 0.12, safe.z);
    model.rotation.set(Math.PI / 2, 0, Math.random() * 2);
  }
  model.visible = true;
  makeNoise(new THREE.Vector3(safe.x, baseY, safe.z), 11.5);
  pushWorldPatch({
    ['item_' + itemId]: { x: safe.x, y: baseY, z: safe.z, fl },
    ...(itemId === 'watermelon' ? { watermelonState: 'dropped' } : {})
  });
  state.heldItem = null;
  updateHeldUI();
}

function makeNoise(pos, duration) {
  state.lastNoisePos = pos.clone();
  state.noiseTimer = duration;
  state.grannyPathTimer = 0;
}

function updateHeldUI() {
  const slot = document.getElementById('heldSlot');
  const dropBtn = document.getElementById('dropBtn');
  handHammer.visible = state.heldItem === 'hammer';
  handKey.visible = state.heldItem === 'key';
  handCode.visible = state.heldItem === 'code';
  handWatermelon.visible = state.heldItem === 'watermelon';
  handCutters.visible = state.heldItem === 'cutters';

  const names = {
    hammer: 'ถือ: ค้อน',
    key: 'ถือ: กุญแจบ้าน',
    code: `ถือ: ใบโค้ด (${state.codeValue})`,
    watermelon: 'ถือ: แตงโม',
    cutters: 'ถือ: คีมตัดไฟ'
  };
  if (state.heldItem && names[state.heldItem]) {
    slot.textContent = names[state.heldItem];
    if (!state.hiding) dropBtn.classList.remove('hidden');
  } else {
    slot.textContent = 'มือว่าง';
    dropBtn.classList.add('hidden');
  }
}

function updateObjStatus() {
  const cw = document.getElementById('cageHudWrap');
  const cg = document.getElementById('cageStatus');
  const cs = document.getElementById('codeStatus');
  const ps = document.getElementById('plankStatus');
  const ls = document.getElementById('lockStatus');
  cw.classList.toggle('hidden', !state.cageRequired);
  cg.textContent = state.cageOpen ? '✓' : '✗'; cg.style.color = state.cageOpen ? '#7dff7d' : '#ff8080';
  cs.textContent = state.codeUnlocked ? '✓' : '✗'; cs.style.color = state.codeUnlocked ? '#7dff7d' : '#ff8080';
  ps.textContent = state.plankBroken ? '✓' : '✗'; ps.style.color = state.plankBroken ? '#7dff7d' : '#ff8080';
  ls.textContent = state.doorUnlocked ? '✓' : '✗'; ls.style.color = state.doorUnlocked ? '#7dff7d' : '#ff8080';
}

// ================= โจมตี & ฉากจบ ENDING นอกบ้าน =================
function triggerGrannyAttack() {
  if (state.phase !== 'playing' || state.hiding) return;
  state.phase = 'attack';
  state.playerAnimState = 'attacked';
  state.animTimer = 0;
  resetJoystick();
  lookTouchId = null;
  stopChaseMusicImmediate();
  if (document.pointerLockElement) document.exitPointerLock?.();
  document.getElementById('hud').classList.add('hidden');
  document.getElementById('actionArea').classList.add('hidden');

  if (state.heldItem) dropItemAtPlayer(state.heldItem);
  state.attackStartQuat.copy(camera.quaternion);

  const dirToG = new THREE.Vector3(granny.root.position.x - camera.position.x, 0, granny.root.position.z - camera.position.z);
  if (dirToG.length() < 0.1) dirToG.set(0, 0, -1);
  dirToG.normalize();
  granny.root.position.x = camera.position.x + dirToG.x * 1.45;
  granny.root.position.z = camera.position.z + dirToG.z * 1.45;
  granny.root.lookAt(camera.position.x, granny.root.position.y, camera.position.z);

  playTone(170, 520, 0.35, 'sawtooth', 0.25);
}

function triggerEndingCutscene(isRemote = false) {
  if (state.phase === 'ending') return;
  exitHidingSilent();
  state.phase = 'ending';
  state.screen = 'end';
  state.animTimer = 0;
  state.endingStage = 0;
  state.doorOpenProgress = 1;
  state.playerEscaped = true;
  exitDoorPivot.rotation.y = -1.45;
  resetJoystick();
  lookTouchId = null;
  stopChaseMusicImmediate();
  if (document.pointerLockElement) document.exitPointerLock?.();
  document.getElementById('hud').classList.add('hidden');
  document.getElementById('actionArea').classList.add('hidden');

  granny.root.position.set(0, FLOOR1_Y, -11.3);
  granny.root.lookAt(0, FLOOR1_Y, -34);
  granny.lLeg.rotation.set(0, 0, 0); granny.lKnee.rotation.set(0, 0, 0);
  granny.rLeg.rotation.set(0, 0, 0); granny.rKnee.rotation.set(0, 0, 0);
  granny.lArm.rotation.set(0, 0, 0); granny.rArm.rotation.set(-0.25, 0, 0);
  granny.rElbow.rotation.set(-0.35, 0, 0);
  granny.torso.rotation.set(0.08, 0, 0);

  if (state.isOnline && Online && !isRemote) {
    Online.notifyEscaped();
  }

  scene.background.setHex(0x0b0f14);
  scene.fog.color.setHex(0x0b0f14);
  scene.fog.density = 0.028;
  playTone(220, 110, 1.8, 'sine', 0.14);
}

// ================= AI Granachi (ไม่เห็นด้านหลัง/ใต้เตียง + เดินหลบกำแพง/บันได + Host/Client Online) =================
let patrolNodeIdx = 4;

function pickNewPatrolAwayFrom(ax, az) {
  const candidates = [];
  waypoints.forEach((n, idx) => {
    if (idx === 34 && !state.backDoorOpen) return;
    if (idx === 35) return;
    if (Math.hypot(n.x - ax, n.z - az) > 8.0) candidates.push(idx);
  });
  patrolNodeIdx = candidates.length
    ? candidates[Math.floor(Math.random() * candidates.length)]
    : Math.floor(Math.random() * 33);
  const gFl = getFloorAt(granny.root.position.x, granny.root.position.y, granny.root.position.z);
  state.grannyPath = findPath(nearestNode(granny.root.position.x, granny.root.position.z, gFl), patrolNodeIdx);
  state.grannyPathTimer = 1.6;
}

function moveGrannyWithSteering(tx, tz, spd, gFloor) {
  const gp = granny.root.position;
  // หากอยู่บนบันได ให้วิ่งตรงกลางบันได (x = 2.15) ไม่ให้ติดราว
  if (isOnStairs(gp.x, gp.z) && Math.abs(tx - 2.15) < 0.8) {
    tx = 2.15;
  }
  const baseAng = Math.atan2(tz - gp.z, tx - gp.x);
  const candidates = [0, 0.65, -0.65, 1.25, -1.25, 1.9, -1.9];
  let bestPos = { x: gp.x, z: gp.z };
  let bestScore = -999;
  let bestMove = 0;

  for (let i = 0; i < candidates.length; i++) {
    const a = baseAng + candidates[i];
    const nx = gp.x + Math.cos(a) * spd;
    const nz = gp.z + Math.sin(a) * spd;
    const safe = resolveCollisions(nx, nz, GRANNY_R, gFloor, true);
    const moved = Math.hypot(safe.x - gp.x, safe.z - gp.z);
    if (moved < spd * 0.2) continue;
    const distGain = Math.hypot(tx - gp.x, tz - gp.z) - Math.hypot(tx - safe.x, tz - safe.z);
    const score = moved * 1.4 + distGain * 2.0 - Math.abs(candidates[i]) * 0.28;
    if (score > bestScore) {
      bestScore = score;
      bestPos = safe;
      bestMove = moved;
    }
    if (i === 0 && moved >= spd * 0.78) break;
  }

  gp.x = bestPos.x; gp.z = bestPos.z;
  return bestMove;
}

function updateGrannyAI(dt) {
  const gp = granny.root.position;
  const pp = camera.position;
  const pFloor = getFloorAt(pp.x, pp.y, pp.z);
  const gFloor = getFloorAt(gp.x, gp.y, gp.z);
  granny.floor = gFloor;

  // ---------- โหมด Play Online ฝั่ง Client: รับพิกัดยายจาก Host ----------
  if (state.isOnline && Online && !Online.isHost()) {
    const remoteG = Online.getLastGrannyState();
    if (remoteG) state.remoteGrannyTarget = remoteG;
    const rt = state.remoteGrannyTarget;

    gp.x = THREE.MathUtils.lerp(gp.x, rt.x, Math.min(1, dt * 11));
    gp.y = THREE.MathUtils.lerp(gp.y, rt.y, Math.min(1, dt * 11));
    gp.z = THREE.MathUtils.lerp(gp.z, rt.z, Math.min(1, dt * 11));
    let dy = rt.yaw - granny.root.rotation.y;
    while (dy > Math.PI) dy -= Math.PI * 2;
    while (dy < -Math.PI) dy += Math.PI * 2;
    granny.root.rotation.y += dy * Math.min(1, dt * 10);

    const sameFlClient = Math.abs((pp.y - EYE_H) - gp.y) < 2.15;
    const distClient = Math.hypot(pp.x - gp.x, pp.z - gp.z);
    state.chaseAudioWanted = !state.hiding && sameFlClient && !!rt.chasing && distClient < 14;

    state.grannyWalkPhase += dt * (rt.chasing ? 9.5 : 5.0);
    const ampC = rt.chasing ? 0.62 : 0.42;
    const sC = Math.sin(state.grannyWalkPhase);
    granny.lLeg.rotation.x = sC * ampC;
    granny.rLeg.rotation.x = -sC * ampC;
    granny.lKnee.rotation.x = Math.max(0, -sC) * ampC * 0.85;
    granny.rKnee.rotation.x = Math.max(0, sC) * ampC * 0.85;
    granny.lArm.rotation.x = -sC * ampC * 0.7;
    granny.rArm.rotation.x = rt.chasing ? -0.68 + Math.sin(state.grannyWalkPhase * 1.4) * 0.16 : sC * ampC * 0.45;
    granny.torso.rotation.x = rt.chasing ? 0.18 : 0.08;

    if (!state.hiding && sameFlClient && distClient < PLAYER_R + GRANNY_R + 0.34) {
      triggerGrannyAttack();
    }
    return;
  }

  const sameFloor = Math.abs((pp.y - EYE_H) - gp.y) < 2.15;
  const dxP = pp.x - gp.x, dzP = pp.z - gp.z;
  const distToPlayer = Math.hypot(dxP, dzP);

  // ทิศทางกล้องล่องหนในตา Granachi (local +Z) — เห็นเฉพาะด้านหน้า/เฉียง ไม่เห็นด้านหลัง!
  const gFwd = new THREE.Vector3(0, 0, 1).applyQuaternion(granny.root.quaternion);
  const dirToP = distToPlayer > 0.01 ? new THREE.Vector3(dxP / distToPlayer, 0, dzP / distToPlayer) : new THREE.Vector3(0, 0, 1);
  const dot = gFwd.x * dirToP.x + gFwd.z * dirToP.z;

  const losClear = sameFloor && !segHitsWall(gp.x, gp.z, pp.x, pp.z, gFloor);
  const inVisionCone = !state.hiding && losClear && distToPlayer < 14.0 && dot > 0.3;
  const inCloseFront = !state.hiding && losClear && distToPlayer < 3.6 && dot > 0.12;

  // ---------- เช็กสายตาทั้ง Offline & Online (Host) ----------
  let canSee = inVisionCone || inCloseFront;
  let seenTarget = canSee ? { x: pp.x, y: pp.y - EYE_H, z: pp.z, fl: pFloor, isLocal: true } : null;

  if (state.isOnline && Online && Online.isHost()) {
    const localInfo = {
      id: Online.getLocalPlayer().id,
      x: pp.x, y: pp.y - EYE_H, z: pp.z, floor: pFloor,
      hiding: state.hiding, alive: state.phase === 'playing'
    };
    const picked = Online.pickOnlineTarget(
      { x: gp.x, y: gp.y, z: gp.z },
      granny.root.quaternion,
      gFloor,
      segHitsWall,
      localInfo,
      dt
    );
    if (picked) {
      canSee = true;
      seenTarget = {
        x: picked.x,
        y: picked.y !== undefined ? picked.y : (picked.floor === 2 ? FLOOR2_Y : FLOOR1_Y),
        z: picked.z,
        fl: picked.floor,
        isLocal: picked.id === localInfo.id
      };
    } else {
      canSee = false;
      seenTarget = null;
    }
  }

  if (canSee && seenTarget) {
    state.lastSeenPos = { x: seenTarget.x, y: seenTarget.y, z: seenTarget.z, fl: seenTarget.fl };
    state.alertTimer = 4.2;
    state.seenGraceTimer = 0.75;
    if (seenTarget.isLocal || distToPlayer < 10) {
      if (!state.wasSeeingPlayer) playSpottedSting();
      state.wasSeeingPlayer = true;
      state.chaseAudioWanted = true;
    }
  } else {
    if (state.hiding) {
      state.seenGraceTimer = 0;
      state.wasSeeingPlayer = false;
      state.chaseAudioWanted = false;
      state.alertTimer = 0;
    } else if (state.seenGraceTimer > 0) {
      state.seenGraceTimer -= dt;
    } else {
      state.wasSeeingPlayer = false;
      state.chaseAudioWanted = false;
    }
    if (state.alertTimer > 0) state.alertTimer -= dt;
  }

  let target = null;
  let chasing = false;

  if (canSee && seenTarget) {
    target = { x: seenTarget.x, y: seenTarget.y, z: seenTarget.z };
    chasing = true;
  } else if (state.lockMode && !state.hiding) {
    chasing = true;
    if (pFloor === gFloor && !segHitsWall(gp.x, gp.z, pp.x, pp.z, gFloor)) {
      target = { x: pp.x, y: pp.y - EYE_H, z: pp.z };
    } else {
      state.grannyPathTimer -= dt;
      if (state.grannyPathTimer <= 0 || state.grannyPath.length === 0) {
        state.grannyPath = findPath(nearestNode(gp.x, gp.z, gFloor), nearestNode(pp.x, pp.z, pFloor));
        state.grannyPathTimer = 0.65;
      }
      target = waypoints[state.grannyPath[0]];
    }
  } else if (state.alertTimer > 0 && state.lastSeenPos && !state.hiding) {
    chasing = true;
    const sp = state.lastSeenPos;
    if (sp.fl === gFloor && !segHitsWall(gp.x, gp.z, sp.x, sp.z, gFloor)) {
      target = { x: sp.x, y: sp.y, z: sp.z };
      if (Math.hypot(sp.x - gp.x, sp.z - gp.z) < 1.1) state.alertTimer = 0;
    } else {
      state.grannyPathTimer -= dt;
      if (state.grannyPathTimer <= 0 || state.grannyPath.length === 0) {
        state.grannyPath = findPath(nearestNode(gp.x, gp.z, gFloor), nearestNode(sp.x, sp.z, sp.fl));
        state.grannyPathTimer = 0.7;
      }
      target = waypoints[state.grannyPath[0]];
    }
  } else if (state.noiseTimer > 0 && state.lastNoisePos) {
    state.noiseTimer -= dt;
    const np = state.lastNoisePos;
    const nFloor = np.y > FLOOR2_Y - 1.0 ? 2 : 1;
    if (nFloor === gFloor && Math.hypot(np.x - gp.x, np.z - gp.z) < 5.5 && !segHitsWall(gp.x, gp.z, np.x, np.z, gFloor)) {
      target = { x: np.x, y: np.y, z: np.z };
    } else {
      state.grannyPathTimer -= dt;
      if (state.grannyPathTimer <= 0 || state.grannyPath.length === 0) {
        state.grannyPath = findPath(nearestNode(gp.x, gp.z, gFloor), nearestNode(np.x, np.z, nFloor));
        state.grannyPathTimer = 0.85;
      }
      target = waypoints[state.grannyPath[0]];
    }
  } else {
    state.grannyPathTimer -= dt;
    if (state.grannyPath.length === 0 || Math.hypot(gp.x - waypoints[patrolNodeIdx].x, gp.z - waypoints[patrolNodeIdx].z) < 1.35) {
      if (Math.hypot(gp.x - waypoints[patrolNodeIdx].x, gp.z - waypoints[patrolNodeIdx].z) < 1.55) {
        let nextIdx = patrolNodeIdx;
        while (nextIdx === patrolNodeIdx || (nextIdx === 34 && !state.backDoorOpen) || nextIdx === 35) {
          nextIdx = Math.floor(Math.random() * waypoints.length);
        }
        patrolNodeIdx = nextIdx;
      }
      state.grannyPath = findPath(nearestNode(gp.x, gp.z, gFloor), patrolNodeIdx);
      state.grannyPathTimer = 1.4;
    } else if (state.grannyPathTimer <= 0) {
      state.grannyPath = findPath(nearestNode(gp.x, gp.z, gFloor), patrolNodeIdx);
      state.grannyPathTimer = 1.4;
    }
    target = waypoints[state.grannyPath[0]];
  }

  // หาก Granachi เดินออกหลังบ้านอยู่แล้วประตูถูกปิด ให้เปิดกลับเข้าบ้านได้เอง
  if (!state.backDoorOpen && gFloor === 1 && gp.z > 12.1 && Math.hypot(gp.x - (-4.0), gp.z - 12.0) < 2.2 && target && target.z < 12.0) {
    state.backDoorOpen = true;
    backDoorHit.userData.label = 'ปิดประตูหลังบ้าน';
    backDoorCollider.minX = 999; backDoorCollider.maxX = 999;
    pushWorldPatch({ backDoorOpen: true });
  }

  let moved = 0;
  if (target) {
    const dx = target.x - gp.x, dz = target.z - gp.z;
    const d = Math.hypot(dx, dz);
    if (!canSee && state.grannyPath.length > 0 && d < 0.95) {
      state.grannyPath.shift();
    }
    if (d > 0.14) {
      const spd = state.grannySpeeds[state.mode] * (chasing ? 1.08 : 0.74) * dt;
      moved = moveGrannyWithSteering(target.x, target.z, spd, gFloor);

      if (isOnStairs(gp.x, gp.z)) {
        const st = Math.max(0, Math.min(1, (gp.z + 8.4) / 7.0));
        gp.y = FLOOR1_Y + st * FLOOR2_Y;
      } else {
        gp.y = THREE.MathUtils.lerp(gp.y, (gFloor === 2 ? FLOOR2_Y : FLOOR1_Y), dt * 6);
      }

      const desiredYaw = Math.atan2(target.x - gp.x, target.z - gp.z);
      let diff = desiredYaw - granny.root.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      granny.root.rotation.y += diff * Math.min(1, dt * 8);
    }
  }

  // Stuck recovery ไม่วาร์ป แค่เปลี่ยนเส้นทางใหม่
  const netDelta = Math.hypot(gp.x - state.grannyLastX, gp.z - state.grannyLastZ);
  state.grannyLastX = gp.x; state.grannyLastZ = gp.z;
  if (target && netDelta < 0.008) {
    state.grannyStuckTimer += dt;
    if (state.grannyStuckTimer > 0.65) {
      state.grannyStuckTimer = 0;
      pickNewPatrolAwayFrom(gp.x, gp.z);
    }
  } else {
    state.grannyStuckTimer = 0;
  }

  // แอนิเมชันเดินถือไม้กระบอง
  state.grannyWalkPhase += (moved > 0.002 ? moved * 4.2 : dt * 0.8);
  const amp = moved > 0.002 ? (chasing ? 0.62 : 0.42) : 0.04;
  const s = Math.sin(state.grannyWalkPhase);
  granny.lLeg.rotation.x = s * amp;
  granny.rLeg.rotation.x = -s * amp;
  granny.lKnee.rotation.x = Math.max(0, -s) * amp * 0.85;
  granny.rKnee.rotation.x = Math.max(0, s) * amp * 0.85;
  granny.lArm.rotation.x = -s * amp * 0.7;
  granny.lElbow.rotation.x = -0.35;
  granny.rArm.rotation.x = chasing ? -0.68 + Math.sin(state.grannyWalkPhase * 1.4) * 0.16 : s * amp * 0.45;
  granny.rElbow.rotation.x = -0.45;
  granny.torso.rotation.x = chasing ? 0.18 : 0.08;
  granny.hips.position.y = 0.95 + Math.abs(Math.cos(state.grannyWalkPhase)) * (moved > 0.002 ? 0.055 : 0.01);

  // ชนตัวโจมตี (เฉพาะเมื่อไม่ได้ซ่อนใต้เตียง)
  if (!state.hiding && sameFloor && distToPlayer < PLAYER_R + GRANNY_R + 0.34) {
    const pushD = Math.max(0.05, distToPlayer);
    const ux = dxP / pushD, uz = dzP / pushD;
    pp.x = gp.x + ux * (PLAYER_R + GRANNY_R + 0.36);
    pp.z = gp.z + uz * (PLAYER_R + GRANNY_R + 0.36);
    triggerGrannyAttack();
  }
}

// ================= ตัวช่วยซิงก์ผู้เล่น & เพื่อนใน online.js =================
function syncOnlineFrame(dt, isAlive) {
  if (!state.isOnline || !Online) return;
  const pFeetY = state.hiding && state.hidingBed
    ? state.hidingBed.baseY
    : (camera.position.y - EYE_H);
  const pFl = getFloorAt(camera.position.x, camera.position.y, camera.position.z);

  Online.tickSync(
    dt,
    {
      x: camera.position.x,
      y: pFeetY,
      z: camera.position.z,
      yaw: yaw,
      floor: pFl,
      animState: state.hiding ? 'hiding' : state.playerAnimState,
      hiding: state.hiding,
      alive: isAlive,
      heldItem: state.heldItem,
      escaped: state.playerEscaped
    },
    Online.isHost() ? {
      x: granny.root.position.x,
      y: granny.root.position.y,
      z: granny.root.position.z,
      yaw: granny.root.rotation.y,
      floor: granny.floor,
      chasing: state.chaseAudioWanted || state.alertTimer > 0,
      walkPhase: state.grannyWalkPhase
    } : null
  );
  Online.updateRemoteAvatars(dt, camera.position, pFl, segHitsWall);
}

// ================= ลูปเกมหลัก =================
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);

  updateChaseMusic(dt);

  // ประตูทางออกเปิดสวิงเข้าด้านใน
  if (state.doorUnlocked && state.doorOpenProgress < 1) {
    state.doorOpenProgress = Math.min(1, state.doorOpenProgress + dt * 1.35);
    exitDoorPivot.rotation.y = -state.doorOpenProgress * 1.45;
  }

  // กรงเหล็กเลื่อนขึ้นบนเมื่อตัดสายไฟแล้ว
  if (state.cageRequired && state.cageOpen && state.cageOpenProgress < 1) {
    state.cageOpenProgress = Math.min(1, state.cageOpenProgress + dt * 0.72);
    cageGroup.position.y = state.cageOpenProgress * 3.6;
  }

  // ประตูตู้เย็นเปิด-ปิด + ไฟในตู้เย็น
  const fridgeTarget = state.fridgeOpen ? 1.95 : 0;
  state.fridgeSlide = THREE.MathUtils.lerp(state.fridgeSlide, fridgeTarget, dt * 8);
  fridgeDoorPivot.rotation.y = state.fridgeSlide;
  fridgeLight.intensity = state.fridgeOpen ? 0.95 : 0;

  // ประตูหลังบ้านเปิด-ปิด
  const backTarget = state.backDoorOpen ? 1.55 : 0;
  state.backDoorSlide = THREE.MathUtils.lerp(state.backDoorSlide, backTarget, dt * 8);
  backDoorPivot.rotation.y = state.backDoorSlide;

  // ฝาตู้ไฟห้องน้ำเปิด-ปิด
  const fuseTarget = state.fuseBoxOpen ? -2.0 : 0;
  state.fuseSlide = THREE.MathUtils.lerp(state.fuseSlide, fuseTarget, dt * 9);
  fuseDoorPivot.rotation.y = state.fuseSlide;

  // ลิ้นชักเลื่อนเปิด-ปิด
  drawers.forEach(d => {
    const t = d.open ? 0.56 : 0;
    d.curSlide = THREE.MathUtils.lerp(d.curSlide, t, dt * 10);
    d.trayGroup.position.z = 0.04 + d.curSlide;
  });
  syncDrawerItems();

  // แอนิเมชันเครื่องหั่นผลไม้ + คันโยก -> เปลือกแตงโมร่วง + คีมตัดไฟตก
  if (state.slicerAnimating) {
    state.slicerAnimT += dt;
    const t = state.slicerAnimT;
    if (t < 0.35) {
      const k = t / 0.35;
      slicerLeverPivot.rotation.x = k * 1.15;
    } else if (t < 0.62) {
      const k = (t - 0.35) / 0.27;
      slicerBlade.position.y = THREE.MathUtils.lerp(2.38, 1.14, k * k);
      if (k > 0.85 && !state.slicerHasCut) {
        state.slicerHasCut = true;
        state.watermelonState = 'sliced';
        watermelonWorld.visible = false;
        playNoiseBurst(0.24, 0.38, 520);
        playTone(150, 62, 0.22, 'sawtooth', 0.26);

        melonHalfL.visible = true; melonHalfR.visible = true;
        melonHalfL.position.set(-4.32, 1.32, 19.6);
        melonHalfR.position.set(-3.88, 1.32, 19.6);
        melonHalfL.rotation.set(0, 0, Math.PI / 2);
        melonHalfR.rotation.set(0, 0, -Math.PI / 2);
        rindSim.active = true; rindSim.t = 0; rindSim.vyL = 2.0; rindSim.vyR = 1.9;

        cuttersWorld.visible = true;
        cuttersWorld.position.set(-4.1, 1.12, 19.22);
        cuttersWorld.rotation.set(Math.PI / 2, 0, 0.35);
        pushWorldPatch({
          slicerHasCut: true,
          watermelonState: 'sliced',
          item_watermelon: null,
          item_cutters: { x: -4.1, y: 1.0, z: 19.22, fl: 1 }
        });
        showToast('แตงโมถูกหั่นแล้ว! พบ "คีมตัดไฟ" ตกอยู่หน้าเครื่องหั่น');
      }
    } else if (t < 1.1) {
      const k = (t - 0.62) / 0.48;
      slicerBlade.position.y = THREE.MathUtils.lerp(1.14, 2.38, k);
      slicerLeverPivot.rotation.x = THREE.MathUtils.lerp(1.15, 0, k);
    } else {
      slicerBlade.position.y = 2.38;
      slicerLeverPivot.rotation.x = 0;
      state.slicerAnimating = false;
    }
  }

  // เปลือกแตงโม 2 ซีกตกลงพื้นหญ้าหลังบ้าน
  if (rindSim.active) {
    rindSim.t += dt;
    rindSim.vyL -= 9.5 * dt;
    rindSim.vyR -= 9.5 * dt;
    melonHalfL.position.x -= dt * 1.15;
    melonHalfR.position.x += dt * 1.15;
    melonHalfL.position.y = Math.max(0.18, melonHalfL.position.y + rindSim.vyL * dt);
    melonHalfR.position.y = Math.max(0.18, melonHalfR.position.y + rindSim.vyR * dt);
    melonHalfL.rotation.z += dt * 2.8;
    melonHalfR.rotation.z -= dt * 2.6;
    if (rindSim.t > 1.25) rindSim.active = false;
  }

  // ประกายไฟตอนตัดสายไฟ
  sparkParticles.forEach(p => {
    if (p.life <= 0) return;
    p.life -= dt;
    p.vy -= 8.0 * dt;
    p.mesh.position.x += p.vx * dt;
    p.mesh.position.y += p.vy * dt;
    p.mesh.position.z += p.vz * dt;
    if (p.life <= 0) p.mesh.visible = false;
  });

  // ---- WAKEUP ----
  if (state.phase === 'wakeup') {
    state.animTimer += dt;
    const t = state.animTimer;
    if (t < 1.3) {
      const k = THREE.MathUtils.smoothstep(t / 1.3, 0, 1);
      camera.position.set(10.6, FLOOR2_Y + 1.0 + k * 0.5, 9.8);
      camera.rotation.set(1.25 * (1 - k) + 0.08 * k, THREE.MathUtils.lerp(Math.PI * 0.85, 0, k), 0.25 * (1 - k));
    } else if (t < 2.5) {
      const k = THREE.MathUtils.smoothstep((t - 1.3) / 1.2, 0, 1);
      camera.position.set(10.6, FLOOR2_Y + 1.5 + k * 0.15, THREE.MathUtils.lerp(9.8, 7.2, k));
      camera.rotation.set(0.08 * (1 - k), 0, 0);
    } else {
      state.phase = 'playing';
      yaw = 0; pitch = 0;
      camera.position.set(10.6, FLOOR2_Y + EYE_H, 7.2);
      document.getElementById('hud').classList.remove('hidden');
      document.getElementById('joystickZone').classList.remove('hidden');
    }
  }

  // ---- PLAYING ----
  else if (state.phase === 'playing' && !state.paused) {
    camera.rotation.order = 'YXZ';
    camera.rotation.y = yaw;
    camera.rotation.x = pitch;

    if (!state.hiding) {
      let mx = joyInput.x, my = joyInput.y;
      if (keys['a'] || keys['arrowleft']) mx -= 1;
      if (keys['d'] || keys['arrowright']) mx += 1;
      if (keys['w'] || keys['arrowup']) my -= 1;
      if (keys['s'] || keys['arrowdown']) my += 1;

      const len = Math.hypot(mx, my);
      let moving = false;
      if (len > 0.08) {
        moving = true;
        const mag = Math.min(len, 1);
        const speed = 5.1 * mag * dt;
        const fwd = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
        const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
        const delta = new THREE.Vector3().addScaledVector(fwd, (-my / len) * speed).addScaledVector(right, (mx / len) * speed);
        const curFl = getFloorAt(camera.position.x, camera.position.y, camera.position.z);
        const res = resolveCollisions(camera.position.x + delta.x, camera.position.z + delta.z, PLAYER_R, curFl);
        camera.position.x = res.x;
        camera.position.z = res.z;
      }

      if (isOnStairs(camera.position.x, camera.position.z)) {
        const stairT = Math.max(0, Math.min(1, (camera.position.z + 8.4) / 7.0));
        camera.position.y = THREE.MathUtils.lerp(camera.position.y, FLOOR1_Y + stairT * FLOOR2_Y + EYE_H, 0.28);
      } else if (camera.position.y < FLOOR2_Y - 1.2) {
        camera.position.y = FLOOR1_Y + EYE_H;
      } else {
        camera.position.y = FLOOR2_Y + EYE_H;
      }

      if (moving) state.walkBob += dt * 9;
      state.playerAnimState = moving ? 'walk' : 'idle';
      handGroup.position.set(
        0.36 + Math.cos(state.walkBob * 0.5) * 0.015,
        -0.34 + Math.abs(Math.sin(state.walkBob)) * 0.018,
        -0.62
      );

      if (state.cageOpen && state.codeUnlocked && state.plankBroken && state.doorUnlocked && camera.position.y < 3 && camera.position.z < -12.35) {
        triggerEndingCutscene();
      }

      // Raycast เล็งโต้ตอบ
      raycaster.setFromCamera({ x: 0, y: 0 }, camera);
      const activeInteractables = interactables.filter(obj => {
        const tp = obj.userData.type;
        if (tp === 'item') return obj.parent.visible;
        if (tp === 'watermelon') return watermelonWorld.visible && (state.watermelonState === 'dropped' || (state.watermelonState === 'inFridge' && state.fridgeOpen));
        if (tp === 'powerWire') return state.fuseBoxOpen && !state.wireCut;
        if (tp === 'slicerSlot') return !state.slicerHasCut && state.watermelonState !== 'placed';
        if (tp === 'slicerLever') return !state.slicerAnimating && !state.slicerHasCut;
        if (tp === 'plank') return plankGroup.visible;
        if (tp === 'cage') return state.cageRequired && !state.cageOpen;
        return true;
      });
      const hits = raycaster.intersectObjects(activeInteractables, false);
      const area = document.getElementById('actionArea');
      if (hits.length > 0 && hits[0].distance < 4.2) {
        currentTarget = hits[0].object;
        let txt = currentTarget.userData.label;
        if (currentTarget.userData.type === 'keypad') {
          txt = state.codeUnlocked ? 'รหัสปลดล็อกแล้ว ✓' : 'ใส่รหัสปลดล็อกประตู';
        }
        document.getElementById('interactBtn').textContent = txt;
        area.classList.remove('hidden');
      } else {
        currentTarget = null;
        area.classList.add('hidden');
      }
    } else {
      currentTarget = null;
      document.getElementById('actionArea').classList.add('hidden');
    }

    updateGrannyAI(dt);
    syncOnlineFrame(dt, true);
  }

  // ---- ATTACK ----
  else if (state.phase === 'attack') {
    state.animTimer += dt;
    const t = state.animTimer;
    const facePos = new THREE.Vector3(granny.root.position.x, granny.root.position.y + 1.98, granny.root.position.z);

    if (t < 0.45) {
      const k = Math.min(1, t / 0.4);
      const lookMat = new THREE.Matrix4().lookAt(camera.position, facePos, new THREE.Vector3(0, 1, 0));
      camera.quaternion.slerpQuaternions(state.attackStartQuat, new THREE.Quaternion().setFromRotationMatrix(lookMat), k);
      granny.rArm.rotation.x = THREE.MathUtils.lerp(0, -2.15, k);
      granny.rElbow.rotation.x = THREE.MathUtils.lerp(0, -0.5, k);
      granny.torso.rotation.x = THREE.MathUtils.lerp(0, -0.18, k);
    } else if (t < 0.72) {
      const k = (t - 0.45) / 0.27;
      granny.rArm.rotation.x = THREE.MathUtils.lerp(-2.15, 0.75, k * k);
      granny.torso.rotation.x = THREE.MathUtils.lerp(-0.18, 0.35, k);
      if (k > 0.7 && bloodOverlay.style.opacity === '0') {
        bloodOverlay.style.opacity = '0.9';
        playNoiseBurst(0.28, 0.45, 320);
        playTone(110, 42, 0.35, 'sawtooth', 0.35);
      }
    } else if (t < 1.65) {
      state.playerAnimState = 'fallen';
      const k = Math.min(1, (t - 0.72) / 0.8);
      camera.position.y = Math.max(camera.position.y - dt * 1.45, (getFloorAt(camera.position.x, camera.position.y, camera.position.z) === 2 ? FLOOR2_Y : FLOOR1_Y) + 0.35);
      camera.rotation.z += dt * 1.35;
      fadeOverlay.style.opacity = String(k);
    } else {
      bloodOverlay.style.opacity = '0';
      if (state.day >= state.maxDays) {
        state.phase = 'idle'; state.screen = 'end';
        document.getElementById('endTitle').textContent = 'GAME OVER';
        document.getElementById('endTitle').style.color = '#cc2222';
        const restartBtn = document.getElementById('endRestartOnlineBtn');
        if (state.isOnline) {
          document.getElementById('endSub').textContent = 'คุณใช้ครบ 5 วันแล้ว — กดเริ่มเกมใหม่เพื่อเล่นต่อในเซิร์ฟเวอร์ได้เลย!';
          if (restartBtn) restartBtn.classList.remove('hidden');
        } else {
          document.getElementById('endSub').textContent = 'คุณใช้ครบทั้ง 5 วันแล้ว!';
          if (restartBtn) restartBtn.classList.add('hidden');
        }
        document.getElementById('endScreen').classList.remove('hidden');
      } else {
        beginDaySequence(state.day + 1);
      }
    }
    syncOnlineFrame(dt, false);
  }

  // ---- ENDING CUTSCENE ----
  else if (state.phase === 'ending') {
    state.animTimer += dt;
    const t = state.animTimer;
    const p = Math.min(1, t / 5.0);
    const ease = p * p * (3 - 2 * p);

    camera.position.set(0, THREE.MathUtils.lerp(1.9, 3.6, ease), THREE.MathUtils.lerp(-15.8, -32.5, ease));
    camera.lookAt(0, THREE.MathUtils.lerp(2.0, 3.9, ease), -12.0);

    scene.fog.density = THREE.MathUtils.lerp(0.028, 0.068, ease);
    ambientLight.intensity = THREE.MathUtils.lerp(0.55, 0.24, ease);
    granny.torso.rotation.x = 0.08 + Math.sin(t * 2.0) * 0.03;

    if (t >= 5.0 && state.endingStage === 0) {
      state.endingStage = 1;
      const ov = document.getElementById('endingOverlay');
      ov.classList.remove('hidden');
      requestAnimationFrame(() => ov.classList.add('show'));
    }
    if (t >= 7.0 && state.endingStage === 1) {
      state.endingStage = 2;
      const btn = document.getElementById('endingMainBtn');
      btn.classList.remove('hidden');
      requestAnimationFrame(() => btn.classList.add('show'));
    }
  }

  renderer.render(scene, camera);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ================= เชื่อม Bridge กับ online.js =================
if (Online && typeof Online.connectBridge === 'function') {
  Online.connectBridge({
    showToast,
    ensureAudio,
    onEnterOnlineGame(payload) {
      startNewGame({
        mode: payload.mode || 'normal',
        nightmare: !!payload.nightmare,
        lockMode: !!payload.lockMode,
        worldState: payload.worldState || null
      });
    },
    onRemoteWorldState(w) {
      if (!state.isOnline) return;
      applyRemoteWorldState(w);
    },
    onRemoteGrannyState(g) {
      if (!g) return;
      state.remoteGrannyTarget = {
        x: g.x, y: g.y, z: g.z, yaw: g.yaw,
        chasing: !!g.chasing, walkPhase: g.walkPhase || 0
      };
    },
    onOnlineRestart() {
      if (!state.isOnline) return;
      startNewGame({ mode: state.mode, nightmare: state.nightmare, lockMode: state.lockMode });
      showToast('เริ่มเกมรอบใหม่ในเซิร์ฟเวอร์แล้ว!');
    },
    onOnlineEnding() {
      if (state.isOnline && state.phase === 'playing') triggerEndingCutscene(true);
    },
    onNetworkDisconnect() {
      returnToMainMenu(false);
    }
  });
}

// ปุ่มเริ่มเกมใหม่ในเซิร์ฟเวอร์ (หน้า Game Over โหมด Play Online)
const endRestartBtn = document.getElementById('endRestartOnlineBtn');
if (endRestartBtn) {
  endRestartBtn.onclick = () => {
    if (!state.isOnline) return;
    if (Online && typeof Online.requestRestart === 'function') {
      Online.requestRestart();
    } else {
      startNewGame({ mode: state.mode, nightmare: state.nightmare, lockMode: state.lockMode });
    }
  };
}

buildHouse();
buildGrannyModel();
animate();