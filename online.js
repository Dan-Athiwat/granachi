/* =====================================================================
   Granachi 3D — online.js
   ระบบเล่นหลายคนแบบเรียลไทม์ (Firebase Realtime Database)
   - แยกโซนแผนที่: Offline Zone (x = 0) | กำแพงกั้น (x = 60) | Online Zone (x = 120)
   - อัปเกรด Texture บ้าน/สิ่งแวดล้อม + Texture ตัวละครชาย (ผม ตา ปาก เสื้อ 5 สี)
   - สุ่มสีเสื้อชาย 5 สี: แดง ฟ้า เขียว ส้ม ชมพู (มุมมองที่ 1 ไม่เห็นตัวเราเอง)
   - แอนิเมชันเดิน / โดนตี / ล้มก่อนวาร์ปเกิดใหม่ไม่จำกัดในเซิร์ฟเวอร์
   - ป้ายชื่อ Player + ID บนหัวเพื่อน (ซ่อนอัตโนมัติเมื่อไกลหรือมีกำแพงบัง)
   - ตรวจสัญญาณเน็ตก่อนเข้า Play Online และเด้งกลับหน้าหลักถ้าเน็ตหลุดกลางเกม
   - ช่วย AI Granachi ในโหมดออนไลน์: สุ่มเดินตามคนที่มองเห็นก่อน
   ===================================================================== */

(function (global) {
  'use strict';

  // ================= ตั้งค่า Firebase API Key (วางค่าจริงจาก Firebase Console) =================
 const DEFAULT_FIREBASE_CONFIG = {
    apiKey: "AIzaSyB6aJC8z8AwcBSEd-2LqiDTj5q8zePXhHQ",
  authDomain: "granachi-f52fd.firebaseapp.com",
  databaseURL: "https://granachi-f52fd-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "granachi-f52fd",
  storageBucket: "granachi-f52fd.firebasestorage.app",
  messagingSenderId: "909916104240",
  appId: "1:909916104240:web:98c91ec0495694f227eff5",
  measurementId: "G-FJ99N4HKZL"
  };

  // รองรับการบันทึกค่า Config แยกผ่าน localStorage key: 'granachi_firebase_config'
  function loadFirebaseConfig() {
    try {
      const saved = localStorage.getItem('granachi_firebase_config');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.apiKey && parsed.databaseURL) return parsed;
      }
    } catch (e) {}
    return DEFAULT_FIREBASE_CONFIG;
  }

  let FIREBASE_CONFIG = loadFirebaseConfig();

  // ================= ค่าคงที่โซนแผนที่ (แยกออฟไลน์ vs เซิร์ฟเวอร์ด้วยกำแพง) =================
  const OFFLINE_ZONE_X = 0;
  const PARTITION_WALL_X = 60;
  const ONLINE_ZONE_X = 120;

  // สีเสื้อสุ่ม 5 สีที่กำหนด
  const SHIRT_COLORS = [
    { id: 'red',    label: 'แดง',  hex: '#d63333', dark: '#8f1b1b' },
    { id: 'blue',   label: 'ฟ้า',  hex: '#2b82d9', dark: '#1a4f8a' },
    { id: 'green',  label: 'เขียว', hex: '#2fa84f', dark: '#1b6b30' },
    { id: 'orange', label: 'ส้ม',  hex: '#eb7d1e', dark: '#9c4e0c' },
    { id: 'pink',   label: 'ชมพู', hex: '#e85c9e', dark: '#9c2d61' }
  ];

  const MAX_NAME_DIST = 13.5;     // ระยะมองเห็นชื่อบนหัวเพื่อน
  const SYNC_INTERVAL = 0.085;    // ซิงก์พิกัด ~12 ครั้ง/วินาที เพื่อความลื่นและประหยัดเน็ต
  const STALE_PLAYER_MS = 18000;  // ตัดผู้เล่นที่ขาดการติดต่อเกิน 18 วินาที
  const ROOM_STALE_MS = 900000;   // ซ่อนห้องที่ร้างเกิน 15 นาที
  const DISCONNECT_GRACE_MS = 2500;

  // ================= สถานะระบบออนไลน์ =================
  const online = {
    enabled: false,             // กำลังอยู่ในโหมด Play Online หรือไม่
    inRoom: false,
    inGame: false,              // กำลังอยู่ในฉากเล่นเกมจริง (ไม่ใช่หน้าล็อบบี้)
    isHost: false,
    roomId: null,
    roomName: '',
    roomMode: 'normal',
    roomNightmare: false,
    roomLockMode: false,
    firebaseReady: false,
    db: null,
    connected: false,
    pingMs: 0,
    lastPingAt: 0,
    disconnectTimer: null,
    syncAccum: 0,
    grannySyncAccum: 0,
    pingIntervalId: null,
    serversListenerRef: null,
    roomRef: null,
    roomValueCb: null,
    roomMetaCb: null,
    playersCb: null,
    worldCb: null,
    grannyCb: null,
    eventsCb: null,
    connectedCb: null,
    lastRestartSeq: 0,
    currentTargetPlayerId: null,
    targetLockTimer: 0,

    // ตัวตนของผู้เล่นเครื่องนี้ (สุ่มไอดี 4 หลัก + สีเสื้อ 1 ใน 5 สี)
    localPlayer: null,

    // ข้อมูลผู้เล่นเพื่อน & โมเดล 3D
    remoteData: {},     // { playerId: data }
    remoteAvatars: {},  // { playerId: avatarObj }
    serversCache: [],
    lastWorldState: null,
    lastGrannyState: null,

    // แบ่งพาร์ทิชันแผนที่ 3D
    partitionWallMesh: null,
    avatarScene: null,

    // Callback เชื่อมกับ game.js (จะถูกเรียกเมื่อเชื่อมต่อกันแล้ว)
    bridge: null
  };

  function getOrCreateLocalPlayer() {
    if (online.localPlayer) return online.localPlayer;
    let savedId = null;
    let savedShirt = null;
    try {
      savedId = sessionStorage.getItem('granachi_pid');
      savedShirt = sessionStorage.getItem('granachi_shirt');
    } catch (e) {}
    const id = savedId || String(1000 + Math.floor(Math.random() * 9000));
    const shirt = SHIRT_COLORS.find(c => c.id === savedShirt)
      || SHIRT_COLORS[Math.floor(Math.random() * SHIRT_COLORS.length)];
    try {
      sessionStorage.setItem('granachi_pid', id);
      sessionStorage.setItem('granachi_shirt', shirt.id);
    } catch (e) {}
    online.localPlayer = {
      id,
      name: `Player ${id}`,
      shirtId: shirt.id,
      shirtHex: shirt.hex,
      shirtDark: shirt.dark,
      animState: 'idle', // idle | walk | attacked | fallen | hiding
      hiding: false,
      alive: true,
      heldItem: null,
      escaped: false
    };
    return online.localPlayer;
  }

  // ================= ตัวช่วย UI & Toast =================
  function toast(msg, ms = 2800) {
    if (online.bridge && typeof online.bridge.showToast === 'function') {
      online.bridge.showToast(msg, ms);
      return;
    }
    const el = document.getElementById('toast');
    if (!el) { console.log('[GranachiOnline]', msg); return; }
    el.textContent = msg;
    el.classList.remove('hidden');
    clearTimeout(el._tm);
    el._tm = setTimeout(() => el.classList.add('hidden'), ms);
  }

  function $(id) { return document.getElementById(id); }

  function isFirebaseConfigured() {
    if (!FIREBASE_CONFIG || !FIREBASE_CONFIG.apiKey || !FIREBASE_CONFIG.databaseURL) return false;
    if (String(FIREBASE_CONFIG.apiKey).startsWith('REPLACE_WITH')) return false;
    if (String(FIREBASE_CONFIG.databaseURL).includes('REPLACE_WITH')) return false;
    return true;
  }

  function hasInternetSignal() {
    return typeof navigator !== 'undefined' ? navigator.onLine !== false : true;
  }

  // ================= สร้างและเริ่มต้น Firebase =================
  function initFirebase() {
    if (online.firebaseReady && online.db) return true;
    if (!isFirebaseConfigured()) {
      toast('ยังไม่ได้ใส่ Firebase API Key ใน online.js (ดูวิธีตั้งค่าด้านบนไฟล์)', 4500);
      return false;
    }
    if (!global.firebase || !global.firebase.initializeApp || !global.firebase.database) {
      toast('โหลด Firebase SDK ไม่สำเร็จ กรุณาตรวจสอบอินเทอร์เน็ต', 3500);
      return false;
    }
    try {
      if (!global.firebase.apps || global.firebase.apps.length === 0) {
        global.firebase.initializeApp(FIREBASE_CONFIG);
      }
      online.db = global.firebase.database();
      online.firebaseReady = true;

      // ติดตามสถานะการเชื่อมต่อจริงกับเซิร์ฟเวอร์ Firebase
      const connRef = online.db.ref('.info/connected');
      online.connectedCb = snap => {
        const isConn = snap.val() === true;
        online.connected = isConn;
        updateConnectionBadge(isConn);
        if (!isConn && online.inRoom) {
          scheduleNetworkDropKick();
        } else if (isConn && online.disconnectTimer) {
          clearTimeout(online.disconnectTimer);
          online.disconnectTimer = null;
        }
      };
      connRef.on('value', online.connectedCb);
      return true;
    } catch (err) {
      console.error('Firebase init error:', err);
      toast('ตั้งค่า Firebase API Key ไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง', 4000);
      return false;
    }
  }

  function updateConnectionBadge(isConn) {
    const dot = $('onlineStatusDot');
    const txt = $('onlineStatusText');
    if (dot) {
      dot.classList.toggle('online', isConn);
      dot.classList.toggle('offline', !isConn);
    }
    if (txt) {
      txt.textContent = isConn
        ? `เชื่อมต่อแล้ว • ${online.pingMs > 0 ? online.pingMs + ' ms' : 'กำลังวัดเน็ต...'}`
        : 'ไม่มีสัญญาณ';
    }
    const createPing = $('createdPingText');
    if (createPing) {
      createPing.textContent = isConn ? `${Math.max(1, online.pingMs)} ms` : 'หลุดการเชื่อมต่อ';
      createPing.style.color = isConn ? (online.pingMs < 90 ? '#7dff7d' : online.pingMs < 180 ? '#ffe066' : '#ff8080') : '#ff6666';
    }
    updateRoomHud();
  }

  // วัดค่า Ping (ms) แบบเรียลไทม์
  function startPingLoop() {
    stopPingLoop();
    measurePingOnce();
    online.pingIntervalId = setInterval(measurePingOnce, 3000);
  }

  function stopPingLoop() {
    if (online.pingIntervalId) {
      clearInterval(online.pingIntervalId);
      online.pingIntervalId = null;
    }
  }

  function measurePingOnce() {
    if (!online.db || !hasInternetSignal()) {
      online.connected = false;
      updateConnectionBadge(false);
      return;
    }
    const t0 = performance.now();
    const pid = getOrCreateLocalPlayer().id;
    const pingRef = online.db.ref(`granachi_ping/${pid}`);
    pingRef.set(global.firebase.database.ServerValue.TIMESTAMP)
      .then(() => {
        online.pingMs = Math.max(1, Math.round(performance.now() - t0));
        online.lastPingAt = Date.now();
        online.connected = true;
        updateConnectionBadge(true);
      })
      .catch(() => {
        online.connected = false;
        updateConnectionBadge(false);
      });
  }

  // ================= ตรวจเน็ตหลุดกลางเกม → เด้งกลับหน้าหลัก =================
  function scheduleNetworkDropKick() {
    if (online.disconnectTimer || !online.inRoom) return;
    online.disconnectTimer = setTimeout(() => {
      online.disconnectTimer = null;
      if (!hasInternetSignal() || !online.connected) {
        handleNetworkDrop();
      }
    }, DISCONNECT_GRACE_MS);
  }

  function handleNetworkDrop() {
    const wasInRoom = online.inRoom;
    cleanupRoomListeners();
    clearAllRemoteAvatars();
    online.inRoom = false;
    online.inGame = false;
    online.enabled = false;
    online.roomId = null;
    online.isHost = false;
    stopPingLoop();
    hideRoomHud();

    if (wasInRoom) {
      if (online.bridge && typeof online.bridge.onNetworkDisconnect === 'function') {
        online.bridge.onNetworkDisconnect();
      } else {
        forceReturnMainMenuUI();
      }
      toast('เน็ตหลุด! เด้งออกจากเซิร์ฟเวอร์กลับหน้าหลักแล้ว กรุณาใส่เลขห้องใหม่', 4200);
    }
  }

  global.addEventListener('offline', () => {
    online.connected = false;
    updateConnectionBadge(false);
    if (online.inRoom) {
      handleNetworkDrop();
    } else if (!$('onlineMenu')?.classList.contains('hidden')) {
      forceReturnMainMenuUI();
      toast('ไม่มีสัญญาณอินเทอร์เน็ต! กลับสู่หน้าหลัก (เล่นได้เฉพาะโหมดออฟไลน์)', 3600);
    }
  });

  global.addEventListener('online', () => {
    if (online.db) measurePingOnce();
  });

  function forceReturnMainMenuUI() {
    ['onlineMenu', 'modeMenu', 'hud', 'pauseMenu', 'daySplash', 'endScreen', 'endingOverlay', 'actionArea', 'exitHideBtn', 'onlineRoomHud'].forEach(id => {
      const el = $(id);
      if (el) { el.classList.add('hidden'); el.classList.remove('show'); }
    });
    const mm = $('mainMenu');
    if (mm) mm.classList.remove('hidden');
  }

  // ================= อัปเกรด Texture บ้าน สิ่งแวดล้อม และตัวละครชาย =================
  function makeCanvasTex(size, draw, repX = 1, repY = 1) {
    const c = document.createElement('canvas');
    c.width = size; c.height = size;
    const ctx = c.getContext('2d');
    draw(ctx, size, size);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repX, repY);
    if (global.THREE && THREE.sRGBEncoding) t.encoding = THREE.sRGBEncoding;
    return t;
  }

  function createEnhancedTextures() {
    if (!global.THREE) return null;

    const wallNormal = makeCanvasTex(512, (ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#cfc2ad');
      grad.addColorStop(0.75, '#bfa98e');
      grad.addColorStop(1, '#9e8970');
      ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
      // ลายวอลเปเปอร์แนวตั้งคลาสสิก + รอยคราบเก่า
      for (let x = 0; x < w; x += 64) {
        ctx.fillStyle = 'rgba(105,88,68,0.12)';
        ctx.fillRect(x, 0, 22, h);
        ctx.fillStyle = 'rgba(255,245,228,0.08)';
        ctx.fillRect(x + 28, 0, 6, h);
      }
      for (let i = 0; i < 2400; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(65,50,35,0.06)' : 'rgba(255,250,240,0.05)';
        ctx.fillRect(Math.random() * w, Math.random() * h, 3, 3);
      }
      for (let i = 0; i < 14; i++) {
        const rx = Math.random() * w, ry = Math.random() * (h - 90);
        const rg = ctx.createRadialGradient(rx, ry, 4, rx, ry, 42);
        rg.addColorStop(0, 'rgba(72,56,42,0.16)');
        rg.addColorStop(1, 'rgba(72,56,42,0)');
        ctx.fillStyle = rg; ctx.fillRect(rx - 44, ry - 44, 88, 88);
      }
      // คิ้วไม้บัวพื้น
      ctx.fillStyle = '#472d19'; ctx.fillRect(0, h - 42, w, 42);
      ctx.fillStyle = '#6d4729'; ctx.fillRect(0, h - 48, w, 8);
      ctx.fillStyle = '#2d1a0d'; ctx.fillRect(0, h - 52, w, 4);
    }, 3, 1);

    const wallHorror = makeCanvasTex(512, (ctx, w, h) => {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, '#3a1f1e'); grad.addColorStop(1, '#210b0b');
      ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 64) {
        ctx.fillStyle = 'rgba(10,0,0,0.34)'; ctx.fillRect(x, 0, 24, h);
      }
      for (let i = 0; i < 38; i++) {
        const gx = Math.random() * w, gy = Math.random() * h;
        const rg = ctx.createRadialGradient(gx, gy, 3, gx, gy, 54);
        rg.addColorStop(0, 'rgba(110,8,8,0.58)');
        rg.addColorStop(1, 'rgba(20,0,0,0)');
        ctx.fillStyle = rg; ctx.fillRect(gx - 56, gy - 56, 112, 112);
      }
      // คราบไหลแนวดิ่ง
      ctx.fillStyle = 'rgba(85,0,0,0.32)';
      for (let i = 0; i < 20; i++) {
        const sx = Math.random() * w, sh = 40 + Math.random() * 140;
        ctx.fillRect(sx, Math.random() * 120, 4 + Math.random() * 6, sh);
      }
      ctx.fillStyle = '#1b0909'; ctx.fillRect(0, h - 44, w, 44);
    }, 3, 1);

    const floorWood = makeCanvasTex(512, (ctx, w, h) => {
      ctx.fillStyle = '#5e3c22'; ctx.fillRect(0, 0, w, h);
      const plankH = 64;
      for (let row = 0; row < h / plankH; row++) {
        const y = row * plankH;
        const off = (row % 2) * 128;
        for (let x = -128; x < w; x += 256) {
          const tone = 108 + ((row * 17 + x) % 28);
          ctx.fillStyle = `rgb(${tone + 20}, ${Math.round(tone * 0.72)}, ${Math.round(tone * 0.44)})`;
          ctx.fillRect(x + off + 2, y + 2, 252, plankH - 4);
          // เสี้ยนไม้ละเอียด
          for (let g = 0; g < 16; g++) {
            ctx.fillStyle = g % 2 === 0 ? 'rgba(48,25,10,0.16)' : 'rgba(220,175,130,0.08)';
            ctx.fillRect(x + off + 4, y + 6 + g * 3.4, 248, 2);
          }
          // ตาไม้ & ตะปูหัวแผ่น
          ctx.fillStyle = 'rgba(35,18,8,0.45)';
          ctx.beginPath(); ctx.ellipse(x + off + 70 + (row * 31) % 100, y + 32, 10, 5, 0.2, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#241914';
          ctx.beginPath();
          ctx.arc(x + off + 14, y + 16, 3, 0, Math.PI * 2);
          ctx.arc(x + off + 14, y + plankH - 16, 3, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#2e1a0c'; ctx.lineWidth = 3;
          ctx.strokeRect(x + off + 1, y + 1, 254, plankH - 2);
        }
      }
    }, 5, 5);

    const bathTile = makeCanvasTex(512, (ctx, w, h) => {
      ctx.fillStyle = '#a8b7be'; ctx.fillRect(0, 0, w, h);
      const step = 128;
      for (let x = 0; x < w; x += step) {
        for (let y = 0; y < h; y += step) {
          const even = ((x / step + y / step) % 2 === 0);
          const g = ctx.createLinearGradient(x, y, x + step, y + step);
          g.addColorStop(0, even ? '#e6eef2' : '#d0dde3');
          g.addColorStop(1, even ? '#c8d6dc' : '#b7c7cf');
          ctx.fillStyle = g; ctx.fillRect(x + 4, y + 4, step - 8, step - 8);
          ctx.strokeStyle = '#7e9098'; ctx.lineWidth = 4; ctx.strokeRect(x + 2, y + 2, step - 4, step - 4);
        }
      }
    }, 3, 3);

    const grass = makeCanvasTex(512, (ctx, w, h) => {
      ctx.fillStyle = '#1b3118'; ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 4200; i++) {
        const c = i % 4 === 0 ? '#2f5726' : i % 4 === 1 ? '#122411' : i % 4 === 2 ? '#3c682f' : '#25431e';
        ctx.fillStyle = c;
        const bx = Math.random() * w, by = Math.random() * h;
        ctx.fillRect(bx, by, 3, 12 + Math.random() * 8);
      }
    }, 16, 16);

    const fence = makeCanvasTex(512, (ctx, w, h) => {
      ctx.fillStyle = '#2a1b10'; ctx.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 64) {
        ctx.fillStyle = (x / 64) % 2 === 0 ? '#62432b' : '#523823';
        ctx.fillRect(x + 3, 0, 58, h);
        for (let i = 0; i < 28; i++) {
          ctx.fillStyle = 'rgba(20,10,4,0.2)';
          ctx.fillRect(x + 6 + Math.random() * 48, 0, 2, h);
        }
        ctx.fillStyle = 'rgba(28,50,20,0.42)';
        ctx.fillRect(x + 3, h - 76, 58, 76);
      }
      ctx.fillStyle = '#3a2617';
      ctx.fillRect(0, 82, w, 34);
      ctx.fillRect(0, h - 144, w, 34);
    }, 4, 1);

    const exteriorSiding = makeCanvasTex(512, (ctx, w, h) => {
      ctx.fillStyle = '#352e28'; ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 52) {
        const g = ctx.createLinearGradient(0, y, 0, y + 52);
        g.addColorStop(0, '#4c4136'); g.addColorStop(0.85, '#332b24'); g.addColorStop(1, '#19130f');
        ctx.fillStyle = g; ctx.fillRect(0, y, w, 48);
        ctx.fillStyle = '#140f0b'; ctx.fillRect(0, y + 48, w, 4);
      }
    }, 4, 2);

    const roofShingle = makeCanvasTex(512, (ctx, w, h) => {
      ctx.fillStyle = '#181515'; ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 48) {
        const off = (y / 48) % 2 === 0 ? 0 : 32;
        for (let x = -32; x < w; x += 64) {
          ctx.fillStyle = ((x + y) % 128 === 0) ? '#2f2928' : '#241f1e';
          ctx.fillRect(x + off, y, 60, 44);
          ctx.strokeStyle = '#0e0b0b'; ctx.lineWidth = 3; ctx.strokeRect(x + off, y, 60, 44);
        }
      }
    }, 5, 3);

    const watermelon = makeCanvasTex(512, (ctx, w, h) => {
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#2c7e31'); g.addColorStop(0.5, '#1d5d21'); g.addColorStop(1, '#266f2a');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#0a2b0d'; ctx.lineWidth = 22;
      for (let x = 24; x < w; x += 64) {
        ctx.beginPath();
        for (let y = 0; y <= h; y += 18) {
          const ox = Math.sin(y * 0.05) * 10;
          if (y === 0) ctx.moveTo(x + ox, y); else ctx.lineTo(x + ox, y);
        }
        ctx.stroke();
      }
    }, 1, 1);

    const dirtPath = makeCanvasTex(512, (ctx, w, h) => {
      ctx.fillStyle = '#3b2f22'; ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 1600; i++) {
        ctx.fillStyle = i % 3 === 0 ? '#514130' : i % 3 === 1 ? '#292017' : '#635340';
        ctx.fillRect(Math.random() * w, Math.random() * h, 6, 5);
      }
    }, 1, 5);

    const woodFurn = makeCanvasTex(256, (ctx, w, h) => {
      ctx.fillStyle = '#6c4324'; ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 36; i++) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(38,18,6,0.22)' : 'rgba(205,155,105,0.08)';
        ctx.fillRect(0, i * 7, w, 3);
      }
    }, 1, 1);

    const bark = makeCanvasTex(256, (ctx, w, h) => {
      ctx.fillStyle = '#2d2016'; ctx.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 12) {
        ctx.fillStyle = x % 24 === 0 ? '#3f2d1f' : '#1b120b';
        ctx.fillRect(x, 0, 7, h);
      }
    }, 1, 2);

    const metal = makeCanvasTex(256, (ctx, w, h) => {
      ctx.fillStyle = '#aeb5be'; ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 3) {
        ctx.fillStyle = y % 6 === 0 ? 'rgba(255,255,255,0.09)' : 'rgba(30,35,40,0.08)';
        ctx.fillRect(0, y, w, 2);
      }
    }, 1, 1);

    return {
      wallNormal, wallHorror, floorWood, bathTile, grass, fence,
      exteriorSiding, roofShingle, watermelon, dirtPath, woodFurn, bark, metal
    };
  }

  // Texture ตัวละครชาย: หน้า (มีตา มีปาก คิ้ว จมูก), ผม, เสื้อ 5 สี, กางเกง, ผิว
  function makeMaleFaceTex() {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    const sg = ctx.createLinearGradient(0, 0, 0, 256);
    sg.addColorStop(0, '#f2cfa9'); sg.addColorStop(1, '#e1b588');
    ctx.fillStyle = sg; ctx.fillRect(0, 0, 256, 256);

    // ไรผมด้านบนหน้าผาก
    ctx.fillStyle = '#1f1814';
    ctx.fillRect(0, 0, 256, 46);
    ctx.beginPath();
    ctx.moveTo(0, 44); ctx.lineTo(52, 66); ctx.lineTo(106, 42);
    ctx.lineTo(156, 68); ctx.lineTo(208, 44); ctx.lineTo(256, 56);
    ctx.lineTo(256, 0); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill();

    // คิ้วผู้ชาย
    ctx.fillStyle = '#211914';
    ctx.fillRect(54, 88, 52, 12);
    ctx.fillRect(150, 88, 52, 12);

    // ตาขาว + ตาดำ + ประกายตา
    [80, 176].forEach(ex => {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.ellipse(ex, 122, 22, 15, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#33251c'; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = '#1a1a1d';
      ctx.beginPath(); ctx.arc(ex, 123, 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(ex - 3, 119, 3.2, 0, Math.PI * 2); ctx.fill();
    });

    // จมูกเล็ก
    ctx.fillStyle = 'rgba(170,115,75,0.45)';
    ctx.beginPath(); ctx.ellipse(128, 154, 8, 12, 0, 0, Math.PI * 2); ctx.fill();

    // แก้มระเรื่อเบาๆ
    ctx.fillStyle = 'rgba(220,115,105,0.2)';
    ctx.beginPath(); ctx.ellipse(58, 158, 16, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(198, 158, 16, 10, 0, 0, Math.PI * 2); ctx.fill();

    // ปาก
    ctx.strokeStyle = '#73342a'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(96, 198);
    ctx.quadraticCurveTo(128, 212, 160, 198);
    ctx.stroke();

    const t = new THREE.CanvasTexture(c);
    if (global.THREE && THREE.sRGBEncoding) t.encoding = THREE.sRGBEncoding;
    return t;
  }

  function makeShirtTex(hex, dark) {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 256;
    const ctx = c.getContext('2d');
    ctx.fillStyle = hex; ctx.fillRect(0, 0, 256, 256);
    // ลายทอผ้า
    for (let y = 0; y < 256; y += 6) {
      ctx.fillStyle = y % 12 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';
      ctx.fillRect(0, y, 256, 2);
    }
    // คอเสื้อ + ตะเข็บกระเป๋า
    ctx.fillStyle = dark;
    ctx.beginPath(); ctx.arc(128, 0, 44, 0, Math.PI); ctx.fill();
    ctx.strokeStyle = dark; ctx.lineWidth = 4;
    ctx.strokeRect(156, 78, 42, 46);
    ctx.fillStyle = dark; ctx.fillRect(0, 232, 256, 24);
    const t = new THREE.CanvasTexture(c);
    if (global.THREE && THREE.sRGBEncoding) t.encoding = THREE.sRGBEncoding;
    return t;
  }

  function makeHairTex() {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#1b1511'; ctx.fillRect(0, 0, 128, 128);
    for (let x = 0; x < 128; x += 6) {
      ctx.fillStyle = x % 12 === 0 ? '#2b221c' : '#120e0b';
      ctx.fillRect(x, 0, 3, 128);
    }
    return new THREE.CanvasTexture(c);
  }

  function makePantsTex() {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#232c3d'; ctx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 600; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.08)';
      ctx.fillRect(Math.random() * 128, Math.random() * 128, 2, 6);
    }
    return new THREE.CanvasTexture(c);
  }

  let sharedFaceTex = null;
  let sharedHairTex = null;
  let sharedPantsTex = null;
  const shirtTexCache = {};

  function getShirtTexture(colorHex) {
    if (!shirtTexCache[colorHex]) {
      const def = SHIRT_COLORS.find(c => c.hex.toLowerCase() === String(colorHex).toLowerCase()) || SHIRT_COLORS[0];
      shirtTexCache[colorHex] = makeShirtTex(def.hex, def.dark);
    }
    return shirtTexCache[colorHex];
  }

  // ป้ายชื่อลอยเหนือหัวเพื่อน: "Player XXXX"
  function makeNameplateSprite(displayName, shirtHex) {
    const c = document.createElement('canvas');
    c.width = 320; c.height = 76;
    const ctx = c.getContext('2d');
    ctx.fillStyle = 'rgba(12, 12, 16, 0.78)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 3;
    // วาดกรอบมน
    const r = 16, w = 304, h = 58, x = 8, y = 9;
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    // จุดสีตามสีเสื้อ
    ctx.fillStyle = shirtHex || '#ffffff';
    ctx.beginPath(); ctx.arc(36, 38, 11, 0, Math.PI * 2); ctx.fill();

    ctx.fillStyle = '#f5f5f5';
    ctx.font = 'bold 28px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(displayName, 58, 39);

    const tex = new THREE.CanvasTexture(c);
    const spMat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: true });
    const sprite = new THREE.Sprite(spMat);
    sprite.scale.set(1.55, 0.37, 1);
    sprite.position.set(0, 2.18, 0);
    return sprite;
  }

  // สร้างโมเดล 3D ตัวละครชายแบบมีข้อต่อ (แขน ขา ลำตัว ผม ตา ปาก เสื้อสุ่มสี)
  function buildMaleAvatar(playerId, displayName, shirtHex) {
    if (!sharedFaceTex) sharedFaceTex = makeMaleFaceTex();
    if (!sharedHairTex) sharedHairTex = makeHairTex();
    if (!sharedPantsTex) sharedPantsTex = makePantsTex();

    const skinMat = new THREE.MeshStandardMaterial({ color: 0xe6be94, roughness: 0.72 });
    const faceMat = new THREE.MeshStandardMaterial({ map: sharedFaceTex, roughness: 0.65 });
    const hairMat = new THREE.MeshStandardMaterial({ map: sharedHairTex, roughness: 0.85 });
    const shirtMat = new THREE.MeshStandardMaterial({ map: getShirtTexture(shirtHex), roughness: 0.78 });
    const pantsMat = new THREE.MeshStandardMaterial({ map: sharedPantsTex, roughness: 0.88 });
    const shoeMat = new THREE.MeshStandardMaterial({ color: 0x1c1c20, roughness: 0.7 });

    const root = new THREE.Group();
    const bodyTilt = new THREE.Group(); // ใช้เอียงตัวตอนล้ม
    root.add(bodyTilt);

    const hips = new THREE.Group();
    hips.position.y = 0.88;
    bodyTilt.add(hips);

    // ขาซ้าย & ขวา + ข้อเข่า + รองเท้า
    const lLeg = new THREE.Group(); lLeg.position.set(-0.15, 0, 0);
    const lThigh = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.42, 0.2), pantsMat); lThigh.position.y = -0.21;
    const lKnee = new THREE.Group(); lKnee.position.y = -0.42;
    const lShin = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.4, 0.18), pantsMat); lShin.position.y = -0.2;
    const lShoe = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.11, 0.28), shoeMat); lShoe.position.set(0, -0.41, 0.05);
    lKnee.add(lShin, lShoe); lLeg.add(lThigh, lKnee);

    const rLeg = new THREE.Group(); rLeg.position.set(0.15, 0, 0);
    const rThigh = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.42, 0.2), pantsMat); rThigh.position.y = -0.21;
    const rKnee = new THREE.Group(); rKnee.position.y = -0.42;
    const rShin = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.4, 0.18), pantsMat); rShin.position.y = -0.2;
    const rShoe = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.11, 0.28), shoeMat); rShoe.position.set(0, -0.41, 0.05);
    rKnee.add(rShin, rShoe); rLeg.add(rThigh, rKnee);

    // ลำตัวเสื้อยืดสีสุ่ม + คอ
    const torso = new THREE.Group();
    const chest = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.58, 0.28), shirtMat);
    chest.position.y = 0.31;
    const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.16, 0.26), pantsMat);
    pelvis.position.y = 0.02;
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.14, 10), skinMat);
    neck.position.y = 0.64;
    torso.add(pelvis, chest, neck);

    // หัว + หน้ามีตา/ปาก + ผมทรงผู้ชาย 3 มิติ
    const headPivot = new THREE.Group();
    headPivot.position.set(0, 0.72, 0);
    const headGeo = new THREE.BoxGeometry(0.38, 0.38, 0.36);
    const headMats = [skinMat, skinMat, hairMat, skinMat, faceMat, hairMat]; // ด้านหน้า +Z เป็นใบหน้ามีตาและปาก
    const head = new THREE.Mesh(headGeo, headMats);
    head.position.y = 0.19;
    const hairTop = new THREE.Mesh(new THREE.BoxGeometry(0.41, 0.11, 0.4), hairMat);
    hairTop.position.set(0, 0.39, -0.01);
    const hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.28, 0.11), hairMat);
    hairBack.position.set(0, 0.24, -0.17);
    const hairBang = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.07, 0.08), hairMat);
    hairBang.position.set(0, 0.36, 0.18);
    headPivot.add(head, hairTop, hairBack, hairBang);
    torso.add(headPivot);

    // แขนซ้าย & แขนขวา + ข้อศอก + มือ
    const lArm = new THREE.Group(); lArm.position.set(-0.34, 0.54, 0);
    const lSleeve = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.26, 0.17), shirtMat); lSleeve.position.y = -0.11;
    const lElbow = new THREE.Group(); lElbow.position.y = -0.25;
    const lFore = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.26, 0.13), skinMat); lFore.position.y = -0.13;
    const lHand = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), skinMat); lHand.position.y = -0.28;
    lElbow.add(lFore, lHand); lArm.add(lSleeve, lElbow);

    const rArm = new THREE.Group(); rArm.position.set(0.34, 0.54, 0);
    const rSleeve = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.26, 0.17), shirtMat); rSleeve.position.y = -0.11;
    const rElbow = new THREE.Group(); rElbow.position.y = -0.25;
    const rFore = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.26, 0.13), skinMat); rFore.position.y = -0.13;
    const rHand = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 8), skinMat); rHand.position.y = -0.28;
    rElbow.add(rFore, rHand); rArm.add(rSleeve, rElbow);

    torso.add(lArm, rArm);
    hips.add(lLeg, rLeg, torso);

    const nameSprite = makeNameplateSprite(displayName || `Player ${playerId}`, shirtHex);
    root.add(nameSprite);

    return {
      root, bodyTilt, hips, torso, headPivot,
      lLeg, lKnee, rLeg, rKnee,
      lArm, lElbow, rArm, rElbow,
      nameSprite,
      walkPhase: 0,
      fallProgress: 0,
      targetPos: new THREE.Vector3(),
      targetYaw: 0,
      initializedPos: false
    };
  }

  // กำแพงกั้นแบ่งครึ่งระหว่างโซน Offline (x=0) กับโซน Online Server (x=120)
  function ensurePartitionWall(scene) {
    if (!scene || !global.THREE) return;
    online.avatarScene = scene;
    if (online.partitionWallMesh) return;
    const mat = new THREE.MeshStandardMaterial({
      color: 0x0d0d10, roughness: 0.98, side: THREE.DoubleSide
    });
    const wall = new THREE.Mesh(new THREE.BoxGeometry(1.5, 22, 160), mat);
    wall.position.set(PARTITION_WALL_X, 9, 0);
    wall.name = 'zonePartitionWall';
    scene.add(wall);
    online.partitionWallMesh = wall;
  }

  function clearAllRemoteAvatars() {
    Object.values(online.remoteAvatars).forEach(av => {
      if (av.root.parent) av.root.parent.remove(av.root);
    });
    online.remoteAvatars = {};
    online.remoteData = {};
  }

  // อัปเดตตำแหน่ง แอนิเมชัน และการซ่อน/แสดงป้ายชื่อเพื่อนตามระยะและกำแพงบัง
  function updateRemoteAvatars(dt, viewerPos, viewerFloor, segHitsWallLocalFn) {
    if (!online.enabled || !online.inRoom || !online.avatarScene) return;
    const now = Date.now();
    const myId = getOrCreateLocalPlayer().id;
    const ox = getWorldOffsetX();

    Object.keys(online.remoteData).forEach(pid => {
      if (pid === myId) return;
      const d = online.remoteData[pid];
      if (!d || (now - (d.lastSeen || 0)) > STALE_PLAYER_MS) {
        if (online.remoteAvatars[pid]) {
          online.avatarScene.remove(online.remoteAvatars[pid].root);
          delete online.remoteAvatars[pid];
        }
        return;
      }

      let av = online.remoteAvatars[pid];
      if (!av) {
        av = buildMaleAvatar(pid, d.name || `Player ${pid}`, d.shirtHex || SHIRT_COLORS[0].hex);
        online.avatarScene.add(av.root);
        online.remoteAvatars[pid] = av;
      }

      // ถ้ากำลังซ่อนใต้เตียง ให้ซ่อนโมเดลหรือหมอบต่ำลง
      av.root.visible = !d.hiding;
      if (d.hiding) {
        av.nameSprite.visible = false;
        return;
      }

      const wx = (d.x || 0) + ox;
      const wy = d.y || 0;
      const wz = d.z || 0;
      av.targetPos.set(wx, wy, wz);

      if (!av.initializedPos) {
        av.root.position.copy(av.targetPos);
        av.root.rotation.y = (d.yaw || 0) + Math.PI;
        av.initializedPos = true;
      } else {
        av.root.position.lerp(av.targetPos, Math.min(1, dt * 12));
        const targetRot = (d.yaw || 0) + Math.PI; // ให้ด้านหน้า +Z หันตรงตามกล้องเพื่อน
        let diff = targetRot - av.root.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        av.root.rotation.y += diff * Math.min(1, dt * 10);
      }

      // แอนิเมชันตามสถานะ: idle | walk | attacked | fallen
      const st = d.animState || 'idle';
      if (st === 'fallen') {
        av.fallProgress = Math.min(1, av.fallProgress + dt * 4.5);
        av.bodyTilt.rotation.x = THREE.MathUtils.lerp(0, -1.48, av.fallProgress);
        av.bodyTilt.position.y = THREE.MathUtils.lerp(0, 0.24, av.fallProgress);
        av.lArm.rotation.x = -0.8; av.rArm.rotation.x = -0.6;
        av.lArm.rotation.z = -0.6; av.rArm.rotation.z = 0.6;
        av.lLeg.rotation.x = 0.2; av.rLeg.rotation.x = -0.15;
      } else if (st === 'attacked') {
        av.fallProgress = 0;
        av.bodyTilt.rotation.x = -0.28 + Math.sin(performance.now() * 0.03) * 0.08;
        av.bodyTilt.position.y = 0;
        av.lArm.rotation.x = -1.6 + Math.sin(performance.now() * 0.03) * 0.35;
        av.rArm.rotation.x = -1.4 + Math.cos(performance.now() * 0.03) * 0.35;
        av.lArm.rotation.z = -0.35; av.rArm.rotation.z = 0.35;
        av.lKnee.rotation.x = 0.25; av.rKnee.rotation.x = 0.25;
      } else if (st === 'walk') {
        av.fallProgress = 0;
        av.bodyTilt.rotation.x = THREE.MathUtils.lerp(av.bodyTilt.rotation.x, 0.04, dt * 10);
        av.bodyTilt.position.y = 0;
        av.walkPhase += dt * 9.5;
        const s = Math.sin(av.walkPhase);
        av.lLeg.rotation.x = s * 0.62;
        av.rLeg.rotation.x = -s * 0.62;
        av.lKnee.rotation.x = Math.max(0, -s) * 0.55;
        av.rKnee.rotation.x = Math.max(0, s) * 0.55;
        av.lArm.rotation.x = -s * 0.52;
        av.rArm.rotation.x = s * 0.52;
        av.lArm.rotation.z = 0; av.rArm.rotation.z = 0;
        av.lElbow.rotation.x = -0.28; av.rElbow.rotation.x = -0.28;
        av.hips.position.y = 0.88 + Math.abs(Math.cos(av.walkPhase)) * 0.04;
      } else {
        av.fallProgress = 0;
        av.bodyTilt.rotation.x = THREE.MathUtils.lerp(av.bodyTilt.rotation.x, 0, dt * 10);
        av.bodyTilt.position.y = 0;
        av.walkPhase += dt * 1.8;
        av.lLeg.rotation.x = THREE.MathUtils.lerp(av.lLeg.rotation.x, 0, dt * 8);
        av.rLeg.rotation.x = THREE.MathUtils.lerp(av.rLeg.rotation.x, 0, dt * 8);
        av.lKnee.rotation.x = 0; av.rKnee.rotation.x = 0;
        av.lArm.rotation.x = THREE.MathUtils.lerp(av.lArm.rotation.x, 0, dt * 8);
        av.rArm.rotation.x = THREE.MathUtils.lerp(av.rArm.rotation.x, 0, dt * 8);
        av.lArm.rotation.z = 0; av.rArm.rotation.z = 0;
        av.lElbow.rotation.x = -0.12; av.rElbow.rotation.x = -0.12;
        av.hips.position.y = 0.88 + Math.sin(av.walkPhase) * 0.015;
      }

      // เช็กระยะ & กำแพงบัง → ซ่อนชื่อ Player ID บนหัวเพื่อนถ้าไกลหรือโดนกำแพงบัง
      if (viewerPos) {
        const vxLocal = viewerPos.x - ox;
        const vzLocal = viewerPos.z;
        const dist = Math.hypot((d.x || 0) - vxLocal, (d.z || 0) - vzLocal);
        const sameFloor = (d.floor || 1) === viewerFloor;
        const wallBlocked = typeof segHitsWallLocalFn === 'function'
          ? segHitsWallLocalFn(vxLocal, vzLocal, d.x || 0, d.z || 0, viewerFloor)
          : false;
        av.nameSprite.visible = sameFloor && dist <= MAX_NAME_DIST && !wallBlocked;
      } else {
        av.nameSprite.visible = false;
      }
    });
  }

  function getWorldOffsetX() {
    return online.enabled ? ONLINE_ZONE_X : OFFLINE_ZONE_X;
  }

  // ================= ช่วย AI Granachi ในโหมดออนไลน์ (สุ่มเดินตามคนที่เห็นก่อน) =================
  function pickOnlineTarget(grannyLocalPos, grannyQuat, grannyFloor, segHitsWallFn, localPlayerInfo, dt) {
    const candidates = [];

    const checkPlayer = (p) => {
      if (!p || p.hiding || !p.alive) return;
      if ((p.floor || 1) !== grannyFloor) return;
      const dx = p.x - grannyLocalPos.x;
      const dz = p.z - grannyLocalPos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 16.5) return;
      const clear = !segHitsWallFn(grannyLocalPos.x, grannyLocalPos.z, p.x, p.z, grannyFloor);
      if (!clear) return;

      const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(grannyQuat);
      const dirX = dist > 0.01 ? dx / dist : 0;
      const dirZ = dist > 0.01 ? dz / dist : 1;
      const dot = fwd.x * dirX + fwd.z * dirZ;
      // เห็นด้านหน้า/เฉียงกว้างขึ้น + รู้สึกตัวหากยืนชิดด้านข้างไม่หลงทิศ
      if (dot > 0.22 || dist < 3.6) {
        candidates.push({ id: p.id, x: p.x, y: p.y, z: p.z, floor: p.floor || 1, dist });
      }
    };

    checkPlayer(localPlayerInfo);
    const now = Date.now();
    Object.values(online.remoteData).forEach(rp => {
      if (!rp || (now - (rp.lastSeen || 0)) > STALE_PLAYER_MS) return;
      checkPlayer(rp);
    });

    if (candidates.length === 0) {
      online.targetLockTimer = Math.max(0, online.targetLockTimer - (dt || 0.016));
      if (online.targetLockTimer <= 0) online.currentTargetPlayerId = null;
      return null;
    }

    // ถ้าเป้าหมายเดิมยังมองเห็นอยู่ ให้ไล่คนนั้นต่อก่อน
    const existing = candidates.find(c => c.id === online.currentTargetPlayerId);
    if (existing) {
      online.targetLockTimer = 3.2;
      return existing;
    }

    // สุ่มเดินตามคนที่เห็นก่อน
    const picked = candidates[Math.floor(Math.random() * candidates.length)];
    online.currentTargetPlayerId = picked.id;
    online.targetLockTimer = 3.5;
    return picked;
  }

  // ================= จัดการเซิร์ฟเวอร์ / สร้างห้อง / เข้าห้อง 6 หลัก =================
  function generateRoomCode() {
    return String(100000 + Math.floor(Math.random() * 900000));
  }

  function sanitizeRoomCode(val) {
    return String(val || '').replace(/\D/g, '').slice(0, 6);
  }

  function getActivePlayersCount(roomData) {
    if (!roomData || !roomData.players) return 0;
    const now = Date.now();
    return Object.values(roomData.players).filter(p => p && (now - (p.lastSeen || 0)) <= STALE_PLAYER_MS).length;
  }

  function updateRoomHud() {
    const hud = $('onlineRoomHud');
    if (!hud) return;
    if (!online.enabled || !online.inRoom) {
      hud.classList.add('hidden');
      return;
    }
    hud.classList.remove('hidden');
    const idEl = $('hudRoomId');
    const nameEl = $('hudRoomName');
    const pingEl = $('hudPingMs');
    const cntEl = $('hudPlayerCount');
    if (idEl) idEl.textContent = online.roomId || '------';
    if (nameEl) nameEl.textContent = online.roomName || 'เซิร์ฟเวอร์';
    if (pingEl) pingEl.textContent = online.connected ? `${Math.max(1, online.pingMs)} ms` : 'OFF';
    if (cntEl) cntEl.textContent = String(1 + Object.keys(online.remoteData).filter(id => id !== getOrCreateLocalPlayer().id && (Date.now() - (online.remoteData[id].lastSeen || 0)) <= STALE_PLAYER_MS).length);
  }

  function hideRoomHud() {
    const hud = $('onlineRoomHud');
    if (hud) hud.classList.add('hidden');
  }

  function attachRoomListeners(roomId) {
    cleanupRoomListeners();
    online.roomRef = online.db.ref(`granachi_rooms/${roomId}`);

    online.roomMetaCb = snap => {
      const m = snap.val();
      if (!m) return;
      online.roomName = m.name || `ห้อง ${roomId}`;
      online.roomMode = m.mode || 'normal';
      online.roomNightmare = !!m.nightmare;
      online.roomLockMode = !!m.lockMode;
      online.isHost = m.hostId === getOrCreateLocalPlayer().id;
      updateRoomHud();
      if ($('createdRoomCode')) $('createdRoomCode').textContent = roomId;
      if ($('createServerNameInput') && document.activeElement !== $('createServerNameInput')) {
        $('createServerNameInput').value = online.roomName;
      }
      if (m.status === 'playing' && !online.inGame && online.bridge && typeof online.bridge.onEnterOnlineGame === 'function') {
        online.inGame = true;
        $('onlineMenu')?.classList.add('hidden');
        online.bridge.onEnterOnlineGame(getRoomInfoPayload());
      }
    };
    online.roomRef.child('meta').on('value', online.roomMetaCb);

    online.playersCb = snap => {
      const val = snap.val() || {};
      const myId = getOrCreateLocalPlayer().id;
      const now = Date.now();
      online.remoteData = {};
      let playerCount = 0;
      Object.keys(val).forEach(pid => {
        if (val[pid] && (now - (val[pid].lastSeen || 0)) <= STALE_PLAYER_MS) {
          playerCount++;
          if (pid !== myId) online.remoteData[pid] = val[pid];
        }
      });
      if ($('createdPlayerCount')) $('createdPlayerCount').textContent = `${playerCount} คน`;
      updateRoomHud();

      // หาก Host หลุด ให้ผู้เล่นที่เหลือคนแรกขึ้นเป็น Host แทน
      if (online.roomRef && playerCount > 0) {
        online.roomRef.child('meta/hostId').once('value').then(hSnap => {
          const hid = hSnap.val();
          if (!hid || !val[hid] || (now - (val[hid].lastSeen || 0)) > STALE_PLAYER_MS) {
            const aliveIds = Object.keys(val).filter(id => val[id] && (now - (val[id].lastSeen || 0)) <= STALE_PLAYER_MS).sort();
            if (aliveIds[0] === myId) {
              online.roomRef.child('meta/hostId').set(myId);
              online.isHost = true;
            }
          }
        }).catch(() => {});
      }
    };
    online.roomRef.child('players').on('value', online.playersCb);

    online.worldCb = snap => {
      const w = snap.val();
      if (!w) return;
      online.lastWorldState = w;
      if (online.bridge && typeof online.bridge.onRemoteWorldState === 'function') {
        online.bridge.onRemoteWorldState(w);
      }
    };
    online.roomRef.child('world').on('value', online.worldCb);

    online.grannyCb = snap => {
      const g = snap.val();
      if (!g) return;
      online.lastGrannyState = g;
      if (!online.isHost && online.bridge && typeof online.bridge.onRemoteGrannyState === 'function') {
        online.bridge.onRemoteGrannyState(g);
      }
    };
    online.roomRef.child('granny').on('value', online.grannyCb);

    online.eventsCb = snap => {
      const ev = snap.val();
      if (!ev) return;
      if (ev.restartSeq && ev.restartSeq > online.lastRestartSeq) {
        online.lastRestartSeq = ev.restartSeq;
        if (online.bridge && typeof online.bridge.onOnlineRestart === 'function') {
          online.bridge.onOnlineRestart();
        }
      }
      if (ev.escapedAll && online.inGame && online.bridge && typeof online.bridge.onOnlineEnding === 'function') {
        online.bridge.onOnlineEnding();
      }
    };
    online.roomRef.child('events').on('value', online.eventsCb);
  }

  function cleanupRoomListeners() {
    if (online.roomRef) {
      if (online.roomMetaCb) online.roomRef.child('meta').off('value', online.roomMetaCb);
      if (online.playersCb) online.roomRef.child('players').off('value', online.playersCb);
      if (online.worldCb) online.roomRef.child('world').off('value', online.worldCb);
      if (online.grannyCb) online.roomRef.child('granny').off('value', online.grannyCb);
      if (online.eventsCb) online.roomRef.child('events').off('value', online.eventsCb);
    }
    online.roomMetaCb = online.playersCb = online.worldCb = online.grannyCb = online.eventsCb = null;
    online.roomRef = null;
  }

  function startServersListListener() {
    if (!online.db) return;
    stopServersListListener();
    online.serversListenerRef = online.db.ref('granachi_rooms');
    online.serversListenerRef.on('value', snap => {
      const all = snap.val() || {};
      const now = Date.now();
      const list = [];
      Object.keys(all).forEach(code => {
        const r = all[code];
        if (!r || !r.meta) return;
        const pCount = getActivePlayersCount(r);
        if (pCount === 0 && (now - (r.meta.createdAt || 0)) > ROOM_STALE_MS) return;
        list.push({
          roomId: code,
          name: r.meta.name || `ห้อง ${code}`,
          mode: r.meta.mode || 'normal',
          nightmare: !!r.meta.nightmare,
          status: r.meta.status || 'lobby',
          players: pCount,
          createdAt: r.meta.createdAt || 0
        });
      });
      list.sort((a, b) => b.createdAt - a.createdAt);
      online.serversCache = list;
      renderServersList(list);
    });
  }

  function stopServersListListener() {
    if (online.serversListenerRef) {
      online.serversListenerRef.off();
      online.serversListenerRef = null;
    }
  }

  function renderServersList(list) {
    const container = $('serverListContainer');
    const countBadge = $('serverCountBadge');
    if (countBadge) countBadge.textContent = `${list.length} ห้อง`;
    if (!container) return;

    if (list.length === 0) {
      container.innerHTML = `<div class="online-empty">ยังไม่มีเซิร์ฟเวอร์เปิดอยู่<br>กดปุ่ม "สร้างห้อง" ฝั่งซ้ายเพื่อเปิดห้องแรกได้เลยครับ</div>`;
      return;
    }

    container.innerHTML = list.map(s => {
      const statusText = s.status === 'playing' ? 'กำลังเล่น' : 'รอผู้เล่น';
      const statusCls = s.status === 'playing' ? 'playing' : 'lobby';
      const nmTag = s.nightmare ? ' • Nightmare' : '';
      return `
        <button class="server-card" data-room="${s.roomId}">
          <div class="server-card-top">
            <span class="server-name">${escapeHtml(s.name)}</span>
            <span class="server-pill ${statusCls}">${statusText}</span>
          </div>
          <div class="server-card-bot">
            <span>ID: <b>${s.roomId}</b></span>
            <span>${s.mode.toUpperCase()}${nmTag}</span>
            <span>${s.players} คน</span>
          </div>
        </button>`;
    }).join('');

    container.querySelectorAll('.server-card').forEach(btn => {
      btn.onclick = () => joinRoomByCode(btn.dataset.room, true);
    });
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, ch => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[ch]));
  }

  function getRoomInfoPayload() {
    return {
      roomId: online.roomId,
      roomName: online.roomName,
      mode: online.roomMode,
      nightmare: online.roomNightmare,
      lockMode: online.roomLockMode,
      isHost: online.isHost,
      zoneOffsetX: ONLINE_ZONE_X,
      localPlayer: getOrCreateLocalPlayer(),
      worldState: online.lastWorldState
    };
  }

  // สร้างห้องใหม่ (ฝั่งขวาแสดง เลขห้อง 6 หลัก, ชื่อเซิร์ฟเวอร์, Ping, ปุ่มเริ่มเกม)
  async function createRoom() {
    if (!hasInternetSignal()) return toast('ไม่มีสัญญาณอินเทอร์เน็ต!');
    if (!initFirebase()) return;
    if (online.inRoom) await leaveRoomSilent();

    const p = getOrCreateLocalPlayer();
    const code = generateRoomCode();
    const defaultName = `ห้องของ ${p.name}`;
    const ref = online.db.ref(`granachi_rooms/${code}`);
    const now = Date.now();

    const initialWorld = {
      cageOpen: false,
      wireCut: false,
      fridgeOpen: false,
      backDoorOpen: false,
      watermelonState: 'inFridge',
      slicerHasCut: false,
      fuseBoxOpen: false,
      codeValue: String(1000 + Math.floor(Math.random() * 9000)),
      codeSpotIdx: Math.floor(Math.random() * 3),
      keyDrawerIdx: 0,
      hammerDrawerIdx: 1,
      openedDrawers: {},
      codeUnlocked: false,
      plankBroken: false,
      doorUnlocked: false
    };

    try {
      await ref.set({
        meta: {
          roomId: code,
          name: defaultName,
          hostId: p.id,
          status: 'lobby',
          mode: 'normal',
          nightmare: false,
          lockMode: false,
          zoneOffsetX: ONLINE_ZONE_X,
          createdAt: now
        },
        world: initialWorld,
        events: { restartSeq: 0, escapedAll: false },
        players: {
          [p.id]: {
            id: p.id, name: p.name, shirtId: p.shirtId, shirtHex: p.shirtHex,
            x: 10.6, y: 4.6 + 1.65, z: 7.2, yaw: 0, floor: 2,
            animState: 'idle', hiding: false, alive: true, escaped: false, lastSeen: now
          }
        }
      });

      ref.child(`players/${p.id}`).onDisconnect().remove();

      online.enabled = true;
      online.inRoom = true;
      online.inGame = false;
      online.isHost = true;
      online.roomId = code;
      online.roomName = defaultName;
      online.roomMode = 'normal';
      online.roomNightmare = false;
      online.roomLockMode = false;
      online.lastWorldState = initialWorld;
      online.lastRestartSeq = 0;

      attachRoomListeners(code);
      switchRightView('create');
      if ($('createdRoomCode')) $('createdRoomCode').textContent = code;
      if ($('createServerNameInput')) $('createServerNameInput').value = defaultName;
      if ($('createdPlayerCount')) $('createdPlayerCount').textContent = '1 คน';
      measurePingOnce();
      updateRoomHud();
      toast(`สร้างห้อง ${code} สำเร็จ! ส่งเลขนี้ให้เพื่อนได้เลย`);
    } catch (err) {
      console.error('Create room error:', err);
      toast('สร้างห้องไม่สำเร็จ ตรวจสอบสิทธิ์ Firebase Realtime Database');
    }
  }

  // เข้าห้องจากรายการเซิร์ฟเวอร์ หรือจากหน้าใส่เลขห้อง 6 หลัก
  async function joinRoomByCode(rawCode, enterImmediately = true) {
    if (!hasInternetSignal()) return toast('ไม่มีสัญญาณอินเทอร์เน็ต!');
    if (!initFirebase()) return;
    const code = sanitizeRoomCode(rawCode);
    const errEl = $('joinCodeError');
    if (code.length !== 6) {
      if (errEl) errEl.textContent = 'กรุณาใส่เลขห้องให้ครบ 6 หลักครับ';
      return false;
    }
    if (errEl) errEl.textContent = '';

    try {
      const ref = online.db.ref(`granachi_rooms/${code}`);
      const snap = await ref.once('value');
      if (!snap.exists()) {
        if (errEl) errEl.textContent = `ไม่พบห้องหมายเลข ${code} กรุณาเช็กเลขห้องจากมือถือเพื่อน`;
        toast(`ไม่พบห้อง ${code}`);
        return false;
      }

      if (online.inRoom) await leaveRoomSilent();

      const data = snap.val();
      const meta = data.meta || {};
      const p = getOrCreateLocalPlayer();
      const now = Date.now();

      await ref.child(`players/${p.id}`).set({
        id: p.id, name: p.name, shirtId: p.shirtId, shirtHex: p.shirtHex,
        x: 10.6, y: 4.6 + 1.65, z: 7.2, yaw: 0, floor: 2,
        animState: 'idle', hiding: false, alive: true, escaped: false, lastSeen: now
      });
      ref.child(`players/${p.id}`).onDisconnect().remove();

      online.enabled = true;
      online.inRoom = true;
      online.isHost = meta.hostId === p.id;
      online.roomId = code;
      online.roomName = meta.name || `ห้อง ${code}`;
      online.roomMode = meta.mode || 'normal';
      online.roomNightmare = !!meta.nightmare;
      online.roomLockMode = !!meta.lockMode;
      online.lastWorldState = data.world || null;
      online.lastRestartSeq = data.events?.restartSeq || 0;

      attachRoomListeners(code);
      measurePingOnce();
      updateRoomHud();

      if (enterImmediately) {
        online.inGame = true;
        $('onlineMenu')?.classList.add('hidden');
        stopServersListListener();
        if (online.bridge && typeof online.bridge.onEnterOnlineGame === 'function') {
          online.bridge.onEnterOnlineGame(getRoomInfoPayload());
        } else {
          toast(`เข้าห้อง ${code} สำเร็จ! (รอเชื่อมต่อไฟล์ game.js)`);
        }
      }
      return true;
    } catch (err) {
      console.error('Join room error:', err);
      if (errEl) errEl.textContent = 'เข้าห้องไม่สำเร็จ กรุณาลองอีกครั้ง';
      return false;
    }
  }

  async function hostStartOnlineGame() {
    if (!online.inRoom || !online.roomRef) return;
    if (!hasInternetSignal()) return handleNetworkDrop();
    try {
      await online.roomRef.child('meta').update({
        name: online.roomName,
        mode: online.roomMode,
        nightmare: online.roomNightmare,
        lockMode: online.roomLockMode,
        status: 'playing'
      });
      online.inGame = true;
      stopServersListListener();
      $('onlineMenu')?.classList.add('hidden');
      updateRoomHud();
      if (online.bridge && typeof online.bridge.onEnterOnlineGame === 'function') {
        online.bridge.onEnterOnlineGame(getRoomInfoPayload());
      } else {
        toast('เริ่มเกมออนไลน์แล้ว! (รอเชื่อมต่อไฟล์ game.js)');
      }
    } catch (e) {
      toast('เริ่มเกมไม่สำเร็จ กรุณาเช็กสัญญาณเน็ต');
    }
  }

  async function leaveRoomSilent() {
    const pid = getOrCreateLocalPlayer().id;
    const ref = online.roomRef;
    cleanupRoomListeners();
    clearAllRemoteAvatars();
    if (ref) {
      try {
        ref.child(`players/${pid}`).onDisconnect().cancel();
        await ref.child(`players/${pid}`).remove();
      } catch (e) {}
    }
    online.inRoom = false;
    online.inGame = false;
    online.enabled = false;
    online.roomId = null;
    online.isHost = false;
    online.lastWorldState = null;
    online.lastGrannyState = null;
    online.currentTargetPlayerId = null;
    hideRoomHud();
  }

  // ซิงก์สถานะตัวเอง / โลก / Granachi จาก game.js ทุกเฟรม
  function tickSync(dt, localSnap, grannySnap) {
    if (!online.enabled || !online.inRoom || !online.roomRef || !online.connected) return;
    online.syncAccum += dt;
    if (online.syncAccum >= SYNC_INTERVAL && localSnap) {
      online.syncAccum = 0;
      const p = getOrCreateLocalPlayer();
      p.animState = localSnap.animState || 'idle';
      p.hiding = !!localSnap.hiding;
      p.alive = localSnap.alive !== false;
      p.heldItem = localSnap.heldItem || null;
      p.escaped = !!localSnap.escaped;
      online.roomRef.child(`players/${p.id}`).update({
        id: p.id, name: p.name, shirtId: p.shirtId, shirtHex: p.shirtHex,
        x: Number(localSnap.x.toFixed(2)),
        y: Number(localSnap.y.toFixed(2)),
        z: Number(localSnap.z.toFixed(2)),
        yaw: Number(localSnap.yaw.toFixed(2)),
        floor: localSnap.floor || 1,
        animState: p.animState,
        hiding: p.hiding,
        alive: p.alive,
        escaped: p.escaped,
        heldItem: p.heldItem,
        lastSeen: Date.now()
      }).catch(() => {});
    }

    if (online.isHost && grannySnap) {
      online.grannySyncAccum += dt;
      if (online.grannySyncAccum >= SYNC_INTERVAL) {
        online.grannySyncAccum = 0;
        online.roomRef.child('granny').set({
          x: Number(grannySnap.x.toFixed(2)),
          y: Number(grannySnap.y.toFixed(2)),
          z: Number(grannySnap.z.toFixed(2)),
          yaw: Number(grannySnap.yaw.toFixed(2)),
          floor: grannySnap.floor || 1,
          chasing: !!grannySnap.chasing,
          walkPhase: Number((grannySnap.walkPhase || 0).toFixed(2)),
          targetPlayerId: online.currentTargetPlayerId || null,
          updatedAt: Date.now()
        }).catch(() => {});
      }
    }
  }

  function pushWorldUpdate(partial) {
    if (!online.enabled || !online.inRoom || !online.roomRef) return;
    online.roomRef.child('world').update(partial).catch(() => {});
  }

  function requestOnlineRestart() {
    if (!online.enabled || !online.inRoom || !online.roomRef) return;
    const nextSeq = (online.lastRestartSeq || 0) + 1;
    online.roomRef.child('events').update({ restartSeq: nextSeq, escapedAll: false }).catch(() => {});
    online.roomRef.child('world').update({
      cageOpen: !(online.roomMode === 'hard' || online.roomMode === 'extreme'),
      wireCut: false, fridgeOpen: false, backDoorOpen: false,
      watermelonState: 'inFridge', slicerHasCut: false, fuseBoxOpen: false,
      codeUnlocked: false, plankBroken: false, doorUnlocked: false
    }).catch(() => {});
  }

  function notifyEscaped() {
    if (!online.enabled || !online.inRoom || !online.roomRef) return;
    const p = getOrCreateLocalPlayer();
    p.escaped = true;
    online.roomRef.child(`players/${p.id}/escaped`).set(true).catch(() => {});
    online.roomRef.child('events/escapedAll').set(true).catch(() => {});
  }

  // ================= ควบคุมหน้าจอ Play Online UI =================
  function switchRightView(view) {
    // view: 'lobby' | 'join' | 'create'
    ['onlineLobbyView', 'onlineJoinCodeView', 'onlineCreateView'].forEach(id => {
      const el = $(id);
      if (el) el.classList.add('hidden');
    });
    if (view === 'lobby') $('onlineLobbyView')?.classList.remove('hidden');
    else if (view === 'join') $('onlineJoinCodeView')?.classList.remove('hidden');
    else if (view === 'create') $('onlineCreateView')?.classList.remove('hidden');
  }

  function syncDigitBoxes(val) {
    const clean = sanitizeRoomCode(val);
    const boxes = document.querySelectorAll('.code-digit-box');
    boxes.forEach((b, idx) => {
      b.textContent = clean[idx] || '';
      b.classList.toggle('filled', !!clean[idx]);
      b.classList.toggle('active', idx === Math.min(clean.length, 5));
    });
  }

  function bindOnlineUI() {
    const p = getOrCreateLocalPlayer();
    const badge = $('myPlayerBadge');
    if (badge) {
      badge.innerHTML = `<span class="shirt-dot" style="background:${p.shirtHex};"></span>${p.name} • เสื้อสี${SHIRT_COLORS.find(c => c.id === p.shirtId)?.label || ''}`;
    }

    // ปุ่ม Play Online บนหน้าเมนูหลัก (บล็อกทันทีถ้าไม่มีสัญญาณ!)
    const playOnlineBtn = $('playOnlineBtn');
    if (playOnlineBtn) {
      playOnlineBtn.onclick = () => {
        if (!hasInternetSignal()) {
          toast('ไม่มีสัญญาณอินเทอร์เน็ต! กรุณาต่อเน็ตก่อนเล่น Play Online (เล่นได้เฉพาะโหมดออฟไลน์)', 3500);
          return;
        }
        if (online.bridge && typeof online.bridge.ensureAudio === 'function') online.bridge.ensureAudio();
        $('mainMenu')?.classList.add('hidden');
        $('onlineMenu')?.classList.remove('hidden');
        switchRightView('lobby');
        updateConnectionBadge(hasInternetSignal());
        if (initFirebase()) {
          startPingLoop();
          startServersListListener();
        }
      };
    }

    // ฝั่งซ้าย: สร้างห้อง / แสดงเซิร์ฟเวอร์ทั้งหมด / กลับหน้าหลัก
    if ($('createRoomBtn')) $('createRoomBtn').onclick = createRoom;
    if ($('showServersBtn')) $('showServersBtn').onclick = () => {
      switchRightView('lobby');
      if (initFirebase()) startServersListListener();
    };
    if ($('onlineBackMainBtn')) $('onlineBackMainBtn').onclick = async () => {
      stopServersListListener();
      stopPingLoop();
      if (online.inRoom) await leaveRoomSilent();
      $('onlineMenu')?.classList.add('hidden');
      $('mainMenu')?.classList.remove('hidden');
    };

    // ฝั่งขวา (ล็อบบี้): ปุ่มใส่เลขห้อง
    if ($('openJoinCodeBtn')) $('openJoinCodeBtn').onclick = () => {
      switchRightView('join');
      const inp = $('roomCodeInput');
      if (inp) { inp.value = ''; syncDigitBoxes(''); setTimeout(() => inp.focus(), 100); }
      if ($('joinCodeError')) $('joinCodeError').textContent = '';
    };

    // ฝั่งขวา (UI ใส่เลขห้อง 6 หลัก + ปุ่มกดเล่น)
    const codeInp = $('roomCodeInput');
    if (codeInp) {
      codeInp.addEventListener('input', () => {
        const clean = sanitizeRoomCode(codeInp.value);
        codeInp.value = clean;
        syncDigitBoxes(clean);
        if ($('joinCodeError')) $('joinCodeError').textContent = '';
      });
    }
    const digitGrid = $('codeDigitsGrid');
    if (digitGrid && codeInp) {
      digitGrid.onclick = () => codeInp.focus();
    }
    if ($('joinCodeBackBtn')) $('joinCodeBackBtn').onclick = () => switchRightView('lobby');
    if ($('joinCodePlayBtn')) $('joinCodePlayBtn').onclick = () => {
      joinRoomByCode(codeInp ? codeInp.value : '', true);
    };

    // ฝั่งขวา (หน้าสร้างห้อง: แก้ชื่อเซิร์ฟเวอร์, คัดลอกเลขห้อง, เลือกโหมด, ปุ่มเริ่มเกม)
    const srvNameInp = $('createServerNameInput');
    if (srvNameInp) {
      srvNameInp.addEventListener('input', () => {
        online.roomName = srvNameInp.value.trim().slice(0, 24) || `ห้อง ${online.roomId}`;
        if (online.roomRef) online.roomRef.child('meta/name').set(online.roomName).catch(() => {});
        updateRoomHud();
      });
    }
    if ($('copyRoomCodeBtn')) $('copyRoomCodeBtn').onclick = () => {
      if (!online.roomId) return;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(online.roomId).then(() => toast(`คัดลอกเลขห้อง ${online.roomId} แล้ว`));
      } else {
        toast(`เลขห้องของคุณคือ: ${online.roomId}`);
      }
    };
    if ($('onlineModeSelect')) $('onlineModeSelect').onchange = e => {
      online.roomMode = e.target.value;
      if (online.roomRef) online.roomRef.child('meta/mode').set(online.roomMode).catch(() => {});
    };
    if ($('onlineNightmareToggle')) $('onlineNightmareToggle').onclick = () => {
      online.roomNightmare = !online.roomNightmare;
      $('onlineNightmareToggle').classList.toggle('selected', online.roomNightmare);
      const chk = $('onlineNightmareChk'); if (chk) chk.textContent = online.roomNightmare ? '✓' : '';
      if (online.roomRef) online.roomRef.child('meta/nightmare').set(online.roomNightmare).catch(() => {});
    };
    if ($('onlineLockToggle')) $('onlineLockToggle').onclick = () => {
      online.roomLockMode = !online.roomLockMode;
      $('onlineLockToggle').classList.toggle('selected', online.roomLockMode);
      const chk = $('onlineLockChk'); if (chk) chk.textContent = online.roomLockMode ? '✓' : '';
      if (online.roomRef) online.roomRef.child('meta/lockMode').set(online.roomLockMode).catch(() => {});
    };
    if ($('createBackBtn')) $('createBackBtn').onclick = async () => {
      if (online.inRoom) await leaveRoomSilent();
      switchRightView('lobby');
    };
    if ($('onlineStartGameBtn')) $('onlineStartGameBtn').onclick = hostStartOnlineGame;

    // ปุ่มเริ่มใหม่บนหน้า Game Over (เฉพาะโหมดออนไลน์!)
    if ($('endRestartOnlineBtn')) $('endRestartOnlineBtn').onclick = () => {
      if (online.enabled && online.inRoom) {
        requestOnlineRestart();
        $('endScreen')?.classList.add('hidden');
        if (online.bridge && typeof online.bridge.onOnlineRestart === 'function') {
          online.bridge.onOnlineRestart();
        }
      }
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bindOnlineUI);
  } else {
    bindOnlineUI();
  }

  // ================= Public API สำหรับให้ game.js เรียกเชื่อม =================
  global.GranachiOnline = {
    constants: {
      OFFLINE_ZONE_X,
      PARTITION_WALL_X,
      ONLINE_ZONE_X,
      SHIRT_COLORS
    },
    connectBridge(bridgeObj) { online.bridge = bridgeObj; },
    setApiConfig(cfg) {
      FIREBASE_CONFIG = cfg;
      try { localStorage.setItem('granachi_firebase_config', JSON.stringify(cfg)); } catch (e) {}
      online.firebaseReady = false;
      online.db = null;
    },
    isOnlineMode() { return online.enabled && online.inRoom; },
    isHost() { return online.isHost; },
    getRoomId() { return online.roomId; },
    getWorldOffsetX,
    getLocalPlayer: getOrCreateLocalPlayer,
    getRemotePlayers() { return online.remoteData; },
    getLastGrannyState() { return online.lastGrannyState; },
    hasInternetSignal,
    ensurePartitionWall,
    createEnhancedTextures,
    updateRemoteAvatars,
    pickOnlineTarget,
    tickSync,
    pushWorldUpdate,
    requestOnlineRestart,
    notifyEscaped,
    leaveRoom: leaveRoomSilent,
    updateRoomHud,
    hideRoomHud
  };
})(window);