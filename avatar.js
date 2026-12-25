/* =========================================================================
 * avatar.js — ระบบตัวละครแบบแยกไฟล์ (ไม่ต้องแก้ game.js)
 * - เชื่อมต่ออัตโนมัติกับ THREE / scene / camera / player / state / Online
 * - ตัวละครมีครบ: หัว, คอ, ลำตัว, แขน 2 ท่อน, ขา 2 ท่อน, รองเท้า
 * - มุมมองบุคคลที่หนึ่ง (ตัวเรา): ซ่อนหัว/คอ/ลำตัว/แขน ไม่บังจอ ตอนถือกระดาษ
 *   แขนจะไม่โผล่ ของลอยเหมือนโค้ดเดิมของ game.js (เลือกโชว์ขาตอนก้มมองได้)
 * - เพื่อนออนไลน์: สุ่มสีเสื้อไม่ซ้ำกัน, แอนิเมชันเดิน, ล้มเมื่อโดน Granachi ตี
 * - แขนเพื่อนยกถือของจริง (กระดาษ, ค้อน, แตงโม, คีมตัดไฟ, กุญแจบ้าน ฯลฯ)
 *   พอวางลงแขนลดลงกลับมายืนตรง/แกว่งเดินตามปกติ
 * - หัว/คอ/ตัวสมจริง: ก้ม-เงยคอแยกแกนไม่เบี้ยว, หันหัวสุด ~72° แล้วตัวหมุนตาม 360°
 * ========================================================================= */
(function () {
  'use strict';

  // ป้องกันโหลดซ้ำ
  if (window.GranachiAvatar && window.GranachiAvatar.__initialized) return;

  // ===================== ตั้งค่าปรับแต่งได้ตรงนี้ =====================
  const CFG = {
    SHOW_LOCAL_LEGS: true,         // true = ก้มมองเห็นขา/เท้าตัวเอง, false = ซ่อนทั้งหมดในมุมมองที่ 1
    SHOW_LOCAL_BODY_ON_FALL: false,// false = กันตัวเราบังกล้องตอนกล้องล้มของ game.js
    LOCAL_LEG_BACK_OFFSET: 0.08,   // ขยับขาเราไปด้านหลังกล้องเล็กน้อยไม่ให้ตัดหน้าจอ
    EYE_HEIGHT: 1.60,              // ระยะความสูงตาจากพื้น (ใช้ปรับเท้าเพื่อนให้แตะพื้นพอดี)
    REMOTE_Y_IS_FEET: 'auto',      // 'auto' | true | false
    REMOTE_YAW_OFFSET: 0,          // ถ้าหน้าเพื่อนหันกลับด้านกับทิศเดิน ให้เปลี่ยนเป็น Math.PI
    INFER_REMOTE_YAW_FROM_MOVE: true, // ถ้า online.js ไม่ได้ส่ง yaw จะหันตามทิศการเดินให้เอง
    MAX_HEAD_YAW: (72 * Math.PI) / 180,   // ขีดจำกัดหันหัวซ้าย-ขวา (~72°) เกินนี้ตัวจะหมุนตาม
    MAX_HEAD_PITCH: (68 * Math.PI) / 180, // ขีดจำกัดก้ม-เงยคอ (~68°)
    HIDE_ORIGINAL_REMOTE_MESH: true,      // ซ่อนกล่อง/ตัวเก่าจาก online.js ไม่ให้ซ้อนกัน
    RANDOM_SHIRT_UNIQUE: true,            // พยายามสุ่มสีเสื้อไม่ให้เพื่อนในห้องซ้ำสีกัน
    FALL_DURATION: 0.65,                  // วินาทีในการล้มลงพื้น
    DEBUG_WARN_MS: 5000,                  // เว้นระยะแจ้งเตือน error กัน console รก
  };

  // สีเสื้อสำหรับสุ่มให้เพื่อน (โทนมองเห็นชัดในบ้านมืด)
  const SHIRT_PALETTE = [
    0xc0392b, // แดงเข้ม
    0x2980b9, // น้ำเงิน
    0x16a085, // เขียวน้ำทะเล
    0xd35400, // ส้มอิฐ
    0x8e44ad, // ม่วง
    0x27ae60, // เขียว
    0xd4ac0d, // เหลืองมัสตาร์ด
    0x34495e, // เทาอมน้ำเงิน
    0xb03a7b, // ชมพูหม่น
    0x5d6d7e, // ฟ้ายีนส์
    0x7d6608, // เขียวขี้ม้า
    0x1f618d, // กรมท่า
    0xba4a00, // ทองแดง
    0x6c3483, // ม่วงเข้ม
  ];

  const PANTS_PALETTE = [0x1f2630, 0x2c323b, 0x3b352c, 0x25303d, 0x2e2b29];
  const HAIR_PALETTE = [0x161210, 0x2b1e16, 0x3d2817, 0x1d1a18, 0x4a311f];
  const SKIN_PALETTE = [0xe8c39e, 0xdcb48d, 0xf0cfa8, 0xcfa57c];

  // ===================== ตัวแปรระบบภายใน =====================
  let rafId = null;
  let lastTime = performance.now();
  let lastWarnTime = 0;
  let lastAttachedScene = null;

  let localAvatar = null;
  let localTestPrev = null;
  const remoteAvatars = new Map();     // id -> AvatarRecord
  const testFriends = new Map();       // id -> TestFriendState
  const manualRemoteList = { active: false, list: [] };
  const hiddenOriginalMeshes = new WeakMap(); // mesh -> original visible state
  const usedShirtColors = new Set();

  // แคช geometry ที่ใช้ร่วมกันเพื่อประหยัดแรมบนมือถือ/iPad
  let sharedGeo = null;

  function warnThrottled(msg, err) {
    const now = performance.now();
    if (now - lastWarnTime > CFG.DEBUG_WARN_MS) {
      lastWarnTime = now;
      console.warn('[avatar.js]', msg, err || '');
    }
  }

  // ===================== ดึงตัวแปรจาก game.js อัตโนมัติ =====================
  function getTHREE() {
    try { if (typeof THREE !== 'undefined' && THREE) return THREE; } catch (_) {}
    if (window.THREE) return window.THREE;
    return null;
  }

  function getScene() {
    try { if (typeof scene !== 'undefined' && scene && scene.isScene) return scene; } catch (_) {}
    if (window.scene && window.scene.isScene) return window.scene;
    return null;
  }

  function getCamera() {
    try { if (typeof camera !== 'undefined' && camera && camera.isCamera) return camera; } catch (_) {}
    if (window.camera && window.camera.isCamera) return window.camera;
    return null;
  }

  function getPlayer() {
    try { if (typeof player !== 'undefined' && player && typeof player.x === 'number') return player; } catch (_) {}
    if (window.player && typeof window.player.x === 'number') return window.player;
    return null;
  }

  function getState() {
    try { if (typeof state !== 'undefined' && state && typeof state === 'object') return state; } catch (_) {}
    if (window.state && typeof window.state === 'object') return window.state;
    return null;
  }

  function getFloor1Y() {
    try { if (typeof FLOOR1_Y !== 'undefined' && typeof FLOOR1_Y === 'number') return FLOOR1_Y; } catch (_) {}
    if (typeof window.FLOOR1_Y === 'number') return window.FLOOR1_Y;
    return 0;
  }

  function getFloor2Y() {
    try { if (typeof FLOOR2_Y !== 'undefined' && typeof FLOOR2_Y === 'number') return FLOOR2_Y; } catch (_) {}
    if (typeof window.FLOOR2_Y === 'number') return window.FLOOR2_Y;
    return getFloor1Y() + 3.2;
  }

  function getOnlineBridge() {
    let o = null;
    try {
      if (typeof getActiveOnline === 'function') o = getActiveOnline();
    } catch (_) {}
    if (!o) {
      try { if (typeof Online !== 'undefined' && Online) o = Online; } catch (_) {}
    }
    if (!o && window.Online) o = window.Online;
    if (!o && window.online) o = window.online;
    return o;
  }

  function getLocalPlayerId(o) {
    try {
      if (o) {
        if (typeof o.getMyId === 'function') return o.getMyId();
        if (typeof o.getPlayerId === 'function') return o.getPlayerId();
        if (o.myId != null) return o.myId;
        if (o.playerId != null) return o.playerId;
        if (o.uid != null) return o.uid;
      }
    } catch (_) {}
    const s = getState();
    return s && (s.myId || s.playerId || s.uid) ? (s.myId || s.playerId || s.uid) : null;
  }

  function collectRemotePlayers() {
    const out = [];
    let source = 'none';

    const pushMany = (raw, label) => {
      if (!raw) return;
      const arr = Array.isArray(raw)
        ? raw
        : (typeof raw === 'object' ? Object.entries(raw).map(([k, v]) => {
            if (!v || typeof v !== 'object') return null;
            return v.id != null || v.uid != null || v.peerId != null ? v : Object.assign({ id: k }, v);
          }) : []);
      if (arr.length > 0 && source === 'none') source = label;
      const o = getOnlineBridge();
      const myId = getLocalPlayerId(o);
      for (let i = 0; i < arr.length; i++) {
        const p = arr[i];
        if (!p || typeof p !== 'object') continue;
        const pid = p.id ?? p.uid ?? p.peerId ?? p.playerId ?? p.socketId ?? null;
        if (p.isLocal || p.isSelf || (myId != null && pid != null && String(pid) === String(myId))) continue;
        const px = typeof p.x === 'number' ? p.x : (p.pos && typeof p.pos.x === 'number' ? p.pos.x : (p.position && typeof p.position.x === 'number' ? p.position.x : null));
        const pz = typeof p.z === 'number' ? p.z : (p.pos && typeof p.pos.z === 'number' ? p.pos.z : (p.position && typeof p.position.z === 'number' ? p.position.z : null));
        if (px == null || pz == null) continue;
        out.push({ raw: p, id: pid != null ? String(pid) : ('remote_' + i) });
      }
    };

    if (manualRemoteList.active) {
      pushMany(manualRemoteList.list, 'manual');
    } else {
      const o = getOnlineBridge();
      if (o) {
        if (typeof o.getRemotePlayers === 'function') pushMany(o.getRemotePlayers(), 'online.getRemotePlayers');
        else if (typeof o.getPlayers === 'function') pushMany(o.getPlayers(), 'online.getPlayers');
        else if (o.remotePlayers) pushMany(o.remotePlayers, 'online.remotePlayers');
        else if (o.players) pushMany(o.players, 'online.players');
      }
      if (out.length === 0) {
        try { if (typeof remotePlayers !== 'undefined' && remotePlayers) pushMany(remotePlayers, 'global.remotePlayers'); } catch (_) {}
      }
      if (out.length === 0 && window.remotePlayers) pushMany(window.remotePlayers, 'window.remotePlayers');
      if (out.length === 0 && window.onlinePlayers) pushMany(window.onlinePlayers, 'window.onlinePlayers');
    }

    // รวมเพื่อนทดสอบ (ถ้าผู้ใช้เปิดทดสอบในออฟไลน์)
    if (testFriends.size > 0) {
      for (const [id, tf] of testFriends.entries()) {
        out.push({ raw: tf, id });
      }
      if (source === 'none') source = 'testFriends';
    }

    return { list: out, source };
  }

  // ===================== คณิตศาสตร์ช่วยคำนวณ =====================
  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  function lerp(a, b, t) {
    return a + (b - a) * clamp(t, 0, 1);
  }

  function normalizeAngle(a) {
    let r = a;
    while (r > Math.PI) r -= Math.PI * 2;
    while (r < -Math.PI) r += Math.PI * 2;
    return r;
  }

  function lerpAngle(a, b, t) {
    return a + normalizeAngle(b - a) * clamp(t, 0, 1);
  }

  function hashString(str) {
    let h = 2166136261;
    const s = String(str || 'player');
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return Math.abs(h >>> 0);
  }

  function pickShirtColor(id) {
    if (CFG.RANDOM_SHIRT_UNIQUE) {
      const free = SHIRT_PALETTE.filter(c => !usedShirtColors.has(c));
      if (free.length > 0) {
        const picked = free[Math.floor(Math.random() * free.length)];
        usedShirtColors.add(picked);
        return picked;
      }
    }
    return SHIRT_PALETTE[Math.floor(Math.random() * SHIRT_PALETTE.length)];
  }

  function easeOutCubic(t) {
    return 1 - Math.pow(1 - t, 3);
  }

  function easeOutBounceSmall(t) {
    if (t < 0.78) {
      return easeOutCubic(t / 0.78);
    }
    const u = (t - 0.78) / 0.22;
    return 1 - Math.sin(u * Math.PI) * 0.08;
  }

  // ===================== สร้าง Geometry ร่วม =====================
  function ensureSharedGeo(T) {
    if (sharedGeo) return sharedGeo;
    sharedGeo = {
      torso: new T.BoxGeometry(0.38, 0.50, 0.21),
      hipBand: new T.BoxGeometry(0.39, 0.08, 0.22),
      neck: new T.CylinderGeometry(0.06, 0.072, 0.11, 8),
      head: new T.BoxGeometry(0.25, 0.25, 0.25),
      hairTop: new T.BoxGeometry(0.27, 0.085, 0.27),
      hairBack: new T.BoxGeometry(0.27, 0.17, 0.07),
      hairBang: new T.BoxGeometry(0.27, 0.06, 0.06),
      eye: new T.BoxGeometry(0.042, 0.036, 0.015),
      brow: new T.BoxGeometry(0.06, 0.016, 0.016),
      nose: new T.BoxGeometry(0.03, 0.042, 0.025),
      mouth: new T.BoxGeometry(0.07, 0.016, 0.012),
      upperArm: new T.BoxGeometry(0.115, 0.28, 0.115),
      foreArm: new T.BoxGeometry(0.102, 0.25, 0.102),
      hand: new T.BoxGeometry(0.095, 0.085, 0.095),
      upperLeg: new T.BoxGeometry(0.145, 0.39, 0.145),
      lowerLeg: new T.BoxGeometry(0.132, 0.35, 0.132),
      shoe: new T.BoxGeometry(0.145, 0.095, 0.235),
      shadow: new T.CircleGeometry(0.30, 14),
    };
    return sharedGeo;
  }

  // ===================== สร้างโมเดลสิ่งของในมือเพื่อน =====================
  function normalizeItemKey(rawItem) {
    if (!rawItem) return '';
    if (typeof rawItem === 'string') return rawItem.trim().toLowerCase();
    if (typeof rawItem === 'object') {
      const s = rawItem.id || rawItem.type || rawItem.key || rawItem.name || rawItem.label || '';
      return String(s).trim().toLowerCase();
    }
    return '';
  }

  function createHeldItemMesh(T, itemKey) {
    const g = new T.Group();
    const key = itemKey.toLowerCase();

    const std = (color, rough, metal) => new T.MeshStandardMaterial({
      color,
      roughness: rough != null ? rough : 0.72,
      metalness: metal != null ? metal : 0.08,
    });

    // 1. กระดาษ / โน้ต / รหัส
    if (/(paper|note|code|letter|scroll|doc|กระดาษ|โน้ต|รหัส)/.test(key)) {
      const sheet = new T.Mesh(new T.BoxGeometry(0.20, 0.26, 0.012), std(0xf2ebd9, 0.9, 0));
      sheet.position.set(0, -0.02, -0.04);
      sheet.rotation.set(0.25, 0.08, 0);
      g.add(sheet);
      const lineMat = std(0x3a352f, 0.95, 0);
      for (let i = 0; i < 4; i++) {
        const line = new T.Mesh(new T.BoxGeometry(0.14, 0.012, 0.015), lineMat);
        line.position.set(0, 0.06 - i * 0.042, -0.042);
        line.rotation.copy(sheet.rotation);
        g.add(line);
      }
      g.userData.itemKey = key;
      return g;
    }

    // 2. แตงโม
    if (/(watermelon|melon|แตงโม)/.test(key)) {
      const melonMat = std(0x216e2c, 0.55, 0.02);
      const melon = new T.Mesh(new T.SphereGeometry(0.145, 14, 12), melonMat);
      melon.scale.set(1.0, 0.92, 1.15);
      melon.position.set(-0.02, -0.03, -0.08);
      g.add(melon);
      const stripeMat = std(0x0f3b16, 0.6, 0);
      for (let i = -1; i <= 1; i++) {
        const s = new T.Mesh(new T.TorusGeometry(0.144, 0.011, 6, 16), stripeMat);
        s.scale.set(1.0, 0.92, 1.0);
        s.rotation.y = Math.PI / 2 + i * 0.35;
        s.position.copy(melon.position);
        g.add(s);
      }
      g.userData.itemKey = key;
      return g;
    }

    // 3. คีมตัดไฟ
    if (/(wirecutter|wire_cutter|cutter|plier|คีมตัดไฟ|คีม|กรรไกร)/.test(key)) {
      const handleMat = std(0xd93829, 0.55, 0.05);
      const jawMat = std(0xbfc6cc, 0.32, 0.85);
      const h1 = new T.Mesh(new T.BoxGeometry(0.028, 0.17, 0.028), handleMat);
      h1.position.set(-0.028, 0.01, -0.02);
      h1.rotation.z = -0.18;
      const h2 = new T.Mesh(new T.BoxGeometry(0.028, 0.17, 0.028), handleMat);
      h2.position.set(0.028, 0.01, -0.02);
      h2.rotation.z = 0.18;
      const pivot = new T.Mesh(new T.CylinderGeometry(0.024, 0.024, 0.035, 8), jawMat);
      pivot.rotation.x = Math.PI / 2;
      pivot.position.set(0, 0.09, -0.02);
      const j1 = new T.Mesh(new T.BoxGeometry(0.025, 0.11, 0.02), jawMat);
      j1.position.set(-0.016, 0.15, -0.02);
      j1.rotation.z = 0.22;
      const j2 = new T.Mesh(new T.BoxGeometry(0.025, 0.11, 0.02), jawMat);
      j2.position.set(0.016, 0.15, -0.02);
      j2.rotation.z = -0.22;
      g.add(h1, h2, pivot, j1, j2);
      g.rotation.x = -Math.PI * 0.42;
      g.position.set(0, -0.01, -0.03);
      g.userData.itemKey = key;
      return g;
    }

    // 4. ค้อน
    if (/(hammer|mallet|ค้อน)/.test(key)) {
      const handle = new T.Mesh(new T.CylinderGeometry(0.021, 0.024, 0.40, 8), std(0x8b5a2b, 0.8, 0.02));
      handle.position.set(0, 0.12, 0);
      const head = new T.Mesh(new T.BoxGeometry(0.075, 0.085, 0.22), std(0x525860, 0.35, 0.8));
      head.position.set(0, 0.30, 0);
      g.add(handle, head);
      g.rotation.x = -Math.PI * 0.36;
      g.userData.itemKey = key;
      return g;
    }

    // 5. กุญแจบ้าน / กุญแจต่างๆ
    if (/(key|กุญแจ|padlock|master)/.test(key)) {
      let keyColor = 0xe0b53e; // ทอง
      if (/(red|แดง|exit|front)/.test(key)) keyColor = 0xd93829;
      else if (/(blue|ฟ้า|น้ำเงิน|car)/.test(key)) keyColor = 0x2f80ed;
      else if (/(green|เขียว|padlock)/.test(key)) keyColor = 0x2ecc71;
      else if (/(silver|เงิน|safe)/.test(key)) keyColor = 0xcad1d8;

      const mat = std(keyColor, 0.28, 0.85);
      const ring = new T.Mesh(new T.TorusGeometry(0.055, 0.014, 8, 16), mat);
      ring.position.set(0, 0.02, -0.02);
      const shaft = new T.Mesh(new T.CylinderGeometry(0.012, 0.012, 0.18, 8), mat);
      shaft.position.set(0, 0.15, -0.02);
      const t1 = new T.Mesh(new T.BoxGeometry(0.042, 0.018, 0.018), mat);
      t1.position.set(0.024, 0.21, -0.02);
      const t2 = new T.Mesh(new T.BoxGeometry(0.032, 0.018, 0.018), mat);
      t2.position.set(0.019, 0.175, -0.02);
      g.add(ring, shaft, t1, t2);
      g.rotation.x = -Math.PI * 0.45;
      g.userData.itemKey = key;
      return g;
    }

    // 6. คีย์การ์ด / การ์ด
    if (/(card|keycard|idcard|การ์ด|คีย์การ์ด)/.test(key)) {
      const card = new T.Mesh(new T.BoxGeometry(0.16, 0.105, 0.014), std(0xeef5ff, 0.4, 0.1));
      const stripe = new T.Mesh(new T.BoxGeometry(0.162, 0.025, 0.016), std(0x1f3a5f, 0.6, 0.2));
      stripe.position.y = 0.02;
      g.add(card, stripe);
      g.position.set(0, -0.02, -0.05);
      g.rotation.x = -0.35;
      g.userData.itemKey = key;
      return g;
    }

    // 7. คันโยก / ประแจ / ชะแลง / ไม้
    if (/(lever|handle|crowbar|wrench|bat|stick|screwdriver|คันโยก|ประแจ|ชะแลง|ไขควง|ไม้)/.test(key)) {
      const isWood = /(bat|stick|ไม้)/.test(key);
      const mat = std(isWood ? 0x8d6338 : 0x859099, isWood ? 0.85 : 0.35, isWood ? 0.02 : 0.82);
      const rod = new T.Mesh(new T.CylinderGeometry(0.022, 0.018, 0.42, 8), mat);
      rod.position.set(0, 0.14, 0);
      g.add(rod);
      g.rotation.x = -Math.PI * 0.38;
      g.userData.itemKey = key;
      return g;
    }

    // 8. น้ำมัน / แบตเตอรี่ / เฟือง / ฟิวส์ / จาน
    if (/(gas|fuel|battery|cog|gear|fuse|น้ำมัน|แบต|เฟือง|ฟิวส์)/.test(key)) {
      const col = /(gas|fuel|น้ำมัน)/.test(key) ? 0xc0392b : (/(battery|แบต)/.test(key) ? 0x2ecc71 : 0x95a5a6);
      const box = new T.Mesh(new T.BoxGeometry(0.17, 0.20, 0.11), std(col, 0.55, 0.35));
      box.position.set(0, 0.02, -0.06);
      g.add(box);
      g.userData.itemKey = key;
      return g;
    }

    // 9. ของอื่นๆ (Fallback — เห็นชัดเจนในมือเสมอ)
    const prop = new T.Mesh(new T.BoxGeometry(0.14, 0.14, 0.14), std(0xd6a447, 0.55, 0.25));
    prop.position.set(0, 0.0, -0.05);
    g.add(prop);
    g.userData.itemKey = key;
    return g;
  }

  // ===================== สร้างโครงกระดูกตัวละคร 3D =====================
  function buildAvatar(T, opts) {
    const geo = ensureSharedGeo(T);
    const id = opts.id || 'local';
    const isLocal = !!opts.isLocal;
    const h = hashString(id);

    const shirtColor = opts.shirtColor != null ? opts.shirtColor : (isLocal ? 0x2e86c1 : pickShirtColor(id));
    const pantsColor = PANTS_PALETTE[h % PANTS_PALETTE.length];
    const hairColor = HAIR_PALETTE[(h >> 3) % HAIR_PALETTE.length];
    const skinColor = SKIN_PALETTE[(h >> 5) % SKIN_PALETTE.length];

    const matShirt = new T.MeshStandardMaterial({ color: shirtColor, roughness: 0.82, metalness: 0.04 });
    const matPants = new T.MeshStandardMaterial({ color: pantsColor, roughness: 0.88, metalness: 0.02 });
    const matHair = new T.MeshStandardMaterial({ color: hairColor, roughness: 0.9, metalness: 0.03 });
    const matSkin = new T.MeshStandardMaterial({ color: skinColor, roughness: 0.72, metalness: 0.02 });
    const matShoe = new T.MeshStandardMaterial({ color: 0x1e1f22, roughness: 0.78, metalness: 0.08 });
    const matFaceDark = new T.MeshStandardMaterial({ color: 0x151515, roughness: 0.6, metalness: 0.05 });

    const root = new T.Group();
    root.name = isLocal ? 'GranachiAvatar_Local' : ('GranachiAvatar_' + id);
    root.userData.__isGranachiAvatar = true;

    // เงาใต้เท้า (ช่วยให้อ่านตำแหน่งพื้นง่ายขึ้นในบ้านมืด)
    const shadow = new T.Mesh(
      geo.shadow,
      new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.015;
    root.add(shadow);

    // จุดหมุนสะโพก (ศูนย์กลางลำตัว + ใช้หมุนตอนล้ม)
    const hipPivot = new T.Group();
    hipPivot.position.y = 0.82;
    root.add(hipPivot);

    // ลำตัว
    const torsoGroup = new T.Group();
    hipPivot.add(torsoGroup);

    const torso = new T.Mesh(geo.torso, matShirt);
    torso.position.y = 0.25;
    torso.castShadow = true;
    torso.receiveShadow = true;
    torsoGroup.add(torso);

    const hipBand = new T.Mesh(geo.hipBand, matPants);
    hipBand.position.y = 0.01;
    torsoGroup.add(hipBand);

    // คอ & หัว (แยกแกน Yaw กับ Pitch เพื่อไม่ให้หัวเอียงเบี้ยวเวลาหันทแยง)
    const neckYawPivot = new T.Group();
    neckYawPivot.position.set(0, 0.50, 0);
    hipPivot.add(neckYawPivot);

    const neckPitchPivot = new T.Group();
    neckYawPivot.add(neckPitchPivot);

    const neck = new T.Mesh(geo.neck, matSkin);
    neck.position.y = 0.045;
    neckPitchPivot.add(neck);

    const headPitchPivot = new T.Group();
    headPitchPivot.position.y = 0.085;
    neckPitchPivot.add(headPitchPivot);

    const head = new T.Mesh(geo.head, matSkin);
    head.position.y = 0.115;
    head.castShadow = true;
    headPitchPivot.add(head);

    // ผม (หน้าหันไปทาง -Z ตามทิศกล้อง Three.js)
    const hairTop = new T.Mesh(geo.hairTop, matHair);
    hairTop.position.set(0, 0.228, 0);
    headPitchPivot.add(hairTop);

    const hairBack = new T.Mesh(geo.hairBack, matHair);
    hairBack.position.set(0, 0.135, 0.108);
    headPitchPivot.add(hairBack);

    const hairBang = new T.Mesh(geo.hairBang, matHair);
    hairBang.position.set(0, 0.195, -0.108);
    headPitchPivot.add(hairBang);

    // ใบหน้าด้านหน้า (-Z)
    const leftEye = new T.Mesh(geo.eye, matFaceDark);
    leftEye.position.set(-0.055, 0.125, -0.126);
    const rightEye = new T.Mesh(geo.eye, matFaceDark);
    rightEye.position.set(0.055, 0.125, -0.126);
    const leftBrow = new T.Mesh(geo.brow, matHair);
    leftBrow.position.set(-0.055, 0.160, -0.126);
    const rightBrow = new T.Mesh(geo.brow, matHair);
    rightBrow.position.set(0.055, 0.160, -0.126);
    const nose = new T.Mesh(geo.nose, matSkin);
    nose.position.set(0, 0.095, -0.132);
    const mouth = new T.Mesh(geo.mouth, matFaceDark);
    mouth.position.set(0, 0.052, -0.126);
    headPitchPivot.add(leftEye, rightEye, leftBrow, rightBrow, nose, mouth);

    // สร้างแขน 2 ท่อน (ไหล่ -> ข้อศอก -> มือ)
    function makeArm(side) {
      const shoulder = new T.Group();
      shoulder.position.set(side * 0.252, 0.445, 0);
      hipPivot.add(shoulder);

      const upper = new T.Mesh(geo.upperArm, matShirt);
      upper.position.y = -0.135;
      upper.castShadow = true;
      shoulder.add(upper);

      const elbow = new T.Group();
      elbow.position.y = -0.27;
      shoulder.add(elbow);

      const fore = new T.Mesh(geo.foreArm, matSkin);
      fore.position.y = -0.115;
      fore.castShadow = true;
      elbow.add(fore);

      const hand = new T.Mesh(geo.hand, matSkin);
      hand.position.y = -0.245;
      elbow.add(hand);

      const itemMount = new T.Group();
      itemMount.position.set(0, -0.26, -0.045);
      elbow.add(itemMount);

      return { shoulder, elbow, hand, itemMount };
    }

    const leftArm = makeArm(-1);
    const rightArm = makeArm(1);

    // สร้างขา 2 ท่อน (สะโพก -> หัวเข่า -> รองเท้า)
    function makeLeg(side) {
      const hip = new T.Group();
      hip.position.set(side * 0.10, 0.0, 0);
      hipPivot.add(hip);

      const thigh = new T.Mesh(geo.upperLeg, matPants);
      thigh.position.y = -0.19;
      thigh.castShadow = true;
      hip.add(thigh);

      const knee = new T.Group();
      knee.position.y = -0.38;
      hip.add(knee);

      const shin = new T.Mesh(geo.lowerLeg, matPants);
      shin.position.y = -0.175;
      shin.castShadow = true;
      knee.add(shin);

      const shoe = new T.Mesh(geo.shoe, matShoe);
      shoe.position.set(0, -0.39, -0.045);
      knee.add(shoe);

      return { hip, knee, shoe };
    }

    const leftLeg = makeLeg(-1);
    const rightLeg = makeLeg(1);

    // ถ้าเป็นตัวเรา (มุมมองบุคคลที่หนึ่ง): ซ่อนลำตัว/คอ/หัว/แขน/ที่ถือของ
    if (isLocal) {
      torsoGroup.visible = false;
      neckYawPivot.visible = false;
      leftArm.shoulder.visible = false;
      rightArm.shoulder.visible = false;
      rightArm.itemMount.visible = false;
      shadow.visible = false;
      // ขยับขาไปหลังกล้องเล็กน้อยไม่ให้ตัดมุมมองก้มดู
      leftLeg.hip.position.z = CFG.LOCAL_LEG_BACK_OFFSET;
      rightLeg.hip.position.z = CFG.LOCAL_LEG_BACK_OFFSET;
      leftLeg.hip.visible = CFG.SHOW_LOCAL_LEGS;
      rightLeg.hip.visible = CFG.SHOW_LOCAL_LEGS;
    }

    return {
      id,
      isLocal,
      shirtColor,
      root,
      shadow,
      hipPivot,
      torsoGroup,
      neckYawPivot,
      neckPitchPivot,
      headPitchPivot,
      leftArm,
      rightArm,
      leftLeg,
      rightLeg,
      mats: [matShirt, matPants, matHair, matSkin, matShoe, matFaceDark, shadow.material],

      // สถานะแอนิเมชัน
      bodyYaw: 0,
      targetLookYaw: 0,
      headYaw: 0,
      headPitch: 0,
      smoothSpeed: 0,
      walkPhase: Math.random() * Math.PI * 2,
      idlePhase: Math.random() * Math.PI * 2,
      holdBlend: 0,
      fallProgress: 0,
      isFallen: false,
      currentItemKey: '',
      currentItemMesh: null,
      prevX: null,
      prevZ: null,
      lastX: 0,
      lastY: 0,
      lastZ: 0,
      lastSeenAt: performance.now(),
      boundOriginalMesh: null,
      fallSide: (h % 2 === 0 ? 1 : -1),
    };
  }

  function disposeAvatar(av, sceneRef) {
    try {
      if (av.boundOriginalMesh && hiddenOriginalMeshes.has(av.boundOriginalMesh)) {
        restoreOriginalMesh(av.boundOriginalMesh);
      }
      if (sceneRef && av.root.parent === sceneRef) {
        sceneRef.remove(av.root);
      } else if (av.root.parent) {
        av.root.parent.remove(av.root);
      }
      if (!av.isLocal && av.shirtColor != null) {
        usedShirtColors.delete(av.shirtColor);
      }
      clearHeldItem(av);
      for (const m of av.mats) {
        if (m && typeof m.dispose === 'function') m.dispose();
      }
    } catch (_) {}
  }

  function clearHeldItem(av) {
    if (av.currentItemMesh) {
      av.rightArm.itemMount.remove(av.currentItemMesh);
      av.currentItemMesh.traverse(node => {
        if (node.geometry && node.geometry.dispose) node.geometry.dispose();
        if (node.material) {
          if (Array.isArray(node.material)) node.material.forEach(mt => mt && mt.dispose && mt.dispose());
          else if (node.material.dispose) node.material.dispose();
        }
      });
      av.currentItemMesh = null;
    }
    av.currentItemKey = '';
  }

  function syncHeldItem(T, av, rawItem) {
    // ตัวเราไม่โชว์แขนและไม่สร้างของซ้อน — ใช้ของลอยจากโค้ดเดิมของ game.js
    if (av.isLocal) return;
    const key = normalizeItemKey(rawItem);
    const validKey = (!key || key === 'none' || key === 'null' || key === 'empty') ? '' : key;
    if (validKey === av.currentItemKey) return;

    clearHeldItem(av);
    if (!validKey) return;

    av.currentItemKey = validKey;
    av.currentItemMesh = createHeldItemMesh(T, validKey);
    av.rightArm.itemMount.add(av.currentItemMesh);
  }

  // ซ่อนตัวกล่องเก่าของ online.js โดยไม่ไปซ่อนป้ายชื่อ (Sprite)
  function hideOriginalRemoteMesh(mesh) {
    if (!CFG.HIDE_ORIGINAL_REMOTE_MESH || !mesh || mesh.userData?.__isGranachiAvatar) return;
    if (hiddenOriginalMeshes.has(mesh)) return;
    const saved = [];
    const hasSpriteChild = (() => {
      let found = false;
      mesh.traverse(c => { if (c && c.isSprite) found = true; });
      return found;
    })();

    if (!hasSpriteChild) {
      saved.push([mesh, mesh.visible]);
      mesh.visible = false;
    } else {
      mesh.traverse(c => {
        if (c && c.isMesh && !c.isSprite) {
          saved.push([c, c.visible]);
          c.visible = false;
        }
      });
    }
    hiddenOriginalMeshes.set(mesh, saved);
  }

  function restoreOriginalMesh(mesh) {
    const saved = hiddenOriginalMeshes.get(mesh);
    if (!saved) return;
    for (const [obj, vis] of saved) {
      try { obj.visible = vis; } catch (_) {}
    }
    hiddenOriginalMeshes.delete(mesh);
  }

  // ===================== แปลงค่าตำแหน่ง Y ให้เท้าแตะพื้นพอดี =====================
  function resolveFeetY(rawY, floorHint, camYForLocal) {
    const f1 = getFloor1Y();
    const f2 = getFloor2Y();
    if (typeof rawY !== 'number' || !Number.isFinite(rawY)) {
      return floorHint === 2 ? f2 : f1;
    }

    if (camYForLocal != null && Number.isFinite(camYForLocal)) {
      // ตัวเรา: ถ้า player.y ใกล้เคียงกล้อง = เป็นระดับสายตา
      if (Math.abs(camYForLocal - rawY) < 0.35) {
        return rawY - CFG.EYE_HEIGHT;
      }
      return rawY;
    }

    if (CFG.REMOTE_Y_IS_FEET === true) return rawY;
    if (CFG.REMOTE_Y_IS_FEET === false) return rawY - CFG.EYE_HEIGHT;

    // auto: เทียบกับระดับพื้นชั้น 1/2
    const floorBase = (floorHint === 2 || (rawY > f1 + 2.5 && f2 > f1 + 1.5)) ? f2 : f1;
    const delta = rawY - floorBase;
    if (delta > 1.0 && delta < 2.25) {
      return rawY - CFG.EYE_HEIGHT;
    }
    return rawY;
  }

  // ===================== อัปเดตท่าทาง & แอนิเมชัน =====================
  function animateAvatar(av, dt, input) {
    const {
      x, feetY, z,
      lookYaw, lookPitch,
      speed,
      isHolding,
      isFallen,
      isHiding,
      isEscaped,
    } = input;

    // อัปเดตตำแหน่ง
    av.root.position.set(x, feetY, z);
    av.lastX = x; av.lastY = feetY; av.lastZ = z;
    av.lastSeenAt = performance.now();

    if (av.isLocal) {
      const showLegs = CFG.SHOW_LOCAL_LEGS && !isHiding && !isEscaped;
      const showFallBody = CFG.SHOW_LOCAL_BODY_ON_FALL && isFallen;
      av.torsoGroup.visible = showFallBody;
      av.neckYawPivot.visible = showFallBody;
      av.leftArm.shoulder.visible = showFallBody;
      av.rightArm.shoulder.visible = showFallBody;
      av.leftLeg.hip.visible = showLegs || showFallBody;
      av.rightLeg.hip.visible = showLegs || showFallBody;
      av.root.visible = !isEscaped;
    } else {
      av.root.visible = !isHiding && !isEscaped;
    }

    // ความเร็วที่เกลี่ยให้นุ่ม (ลดอาการกระตุกจากเน็ต)
    av.smoothSpeed = lerp(av.smoothSpeed, speed, dt * 10);
    const moveFactor = clamp(av.smoothSpeed / 2.8, 0, 1.3);

    // ---- 1. การหันหัว/คอ และลำตัวหมุนตามจนครบ 360° ----
    if (av.fallProgress < 0.25) {
      if (typeof lookYaw === 'number' && Number.isFinite(lookYaw)) {
        av.targetLookYaw = lerpAngle(av.targetLookYaw, lookYaw, dt * 14);
      }

      // ถ้ากำลังเดิน ให้ลำตัวค่อยๆ หมุนตามทิศที่มอง
      if (moveFactor > 0.14) {
        av.bodyYaw = lerpAngle(av.bodyYaw, av.targetLookYaw, dt * 5.0);
      }

      // เช็กมุมคอ: ถ้าหันหัวเกิน MAX_HEAD_YAW (~72°) หัวจะชนขอบแล้วดึงตัวหมุนตาม 360°!
      let diff = normalizeAngle(av.targetLookYaw - av.bodyYaw);
      if (Math.abs(diff) > CFG.MAX_HEAD_YAW) {
        const clampedDiff = Math.sign(diff) * CFG.MAX_HEAD_YAW;
        av.bodyYaw = normalizeAngle(av.targetLookYaw - clampedDiff);
        diff = clampedDiff;
      }
      av.headYaw = lerpAngle(av.headYaw, diff, dt * 16);

      // คอก้ม-เงย (ขึ้น/ลง)
      const desiredPitch = (typeof lookPitch === 'number' && Number.isFinite(lookPitch))
        ? clamp(lookPitch, -CFG.MAX_HEAD_PITCH, CFG.MAX_HEAD_PITCH)
        : 0;
      av.headPitch = lerp(av.headPitch, desiredPitch, dt * 14);
    }

    av.root.rotation.y = av.bodyYaw;
    av.neckYawPivot.rotation.y = av.headYaw;
    av.neckPitchPivot.rotation.x = av.headPitch * 0.40;
    av.headPitchPivot.rotation.x = av.headPitch * 0.60;

    // ---- 2. สถานะล้มตอนโดน Granachi ตี ----
    av.isFallen = !!isFallen;
    const fallRate = dt / Math.max(0.1, CFG.FALL_DURATION);
    if (av.isFallen) {
      av.fallProgress = Math.min(1, av.fallProgress + fallRate);
    } else {
      av.fallProgress = Math.max(0, av.fallProgress - dt * 2.5);
    }
    const fp = easeOutBounceSmall(av.fallProgress);

    // ---- 3. จังหวะเดิน & หายใจ ----
    av.idlePhase += dt * 1.9;
    const strideFreq = 6.2 + moveFactor * 4.0;
    if (moveFactor > 0.05 && av.fallProgress < 0.4) {
      av.walkPhase += dt * strideFreq;
    }

    const walkSin = Math.sin(av.walkPhase);
    const walkCos = Math.cos(av.walkPhase);
    const bob = Math.abs(walkCos) * 0.045 * Math.min(1, moveFactor) + Math.sin(av.idlePhase) * 0.012;

    // ย่อเมื่อถือของ / ล้ม
    const targetHold = (!av.isLocal && isHolding && av.fallProgress < 0.35) ? 1 : 0;
    av.holdBlend = lerp(av.holdBlend, targetHold, dt * 11);

    // ---- 4. มุมขาซ้าย-ขวา (เดิน/ยืนตรง/ล้ม) ----
    const legAmp = 0.62 * Math.min(1.15, moveFactor);
    const lHipWalk = walkSin * legAmp;
    const rHipWalk = -walkSin * legAmp;
    const lKneeWalk = -Math.max(0, -walkSin) * 0.65 * Math.min(1, moveFactor);
    const rKneeWalk = -Math.max(0, walkSin) * 0.65 * Math.min(1, moveFactor);

    av.leftLeg.hip.rotation.x = lerp(lHipWalk, -0.10, fp);
    av.rightLeg.hip.rotation.x = lerp(rHipWalk, -0.05, fp);
    av.leftLeg.hip.rotation.z = lerp(0, -0.14, fp);
    av.rightLeg.hip.rotation.z = lerp(0, 0.16, fp);
    av.leftLeg.knee.rotation.x = lerp(lKneeWalk, -0.22, fp);
    av.rightLeg.knee.rotation.x = lerp(rKneeWalk, -0.12, fp);

    // ---- 5. มุมแขนซ้าย-ขวา (ยกถือของ / วางแขนยืนตรง / แกว่งเดิน / ล้ม) ----
    const armAmp = 0.52 * Math.min(1.1, moveFactor);

    // แขนซ้ายแกว่งสลับกับขาซ้าย (เหมือนมนุษย์)
    const lArmWalkX = -walkSin * armAmp;
    const lArmWalkElbow = Math.max(0, -walkSin) * 0.32 * Math.min(1, moveFactor) + 0.08;
    av.leftArm.shoulder.rotation.x = lerp(lArmWalkX, 0.18, fp);
    av.leftArm.shoulder.rotation.z = lerp(-0.06, -0.82, fp);
    av.leftArm.elbow.rotation.x = lerp(lArmWalkElbow, 0.25, fp);

    // แขนขวา: ถ้าถือของอยู่ -> ยกแขนไปข้างหน้า (+X) ถือไว้ที่มือ, ถ้าวางของ -> กลับยืนตรง/แกว่งเดิน
    const rArmWalkX = walkSin * armAmp;
    const rArmWalkElbow = Math.max(0, walkSin) * 0.32 * Math.min(1, moveFactor) + 0.08;
    const holdBob = Math.sin(av.walkPhase * 2) * 0.035 * Math.min(1, moveFactor) + Math.sin(av.idlePhase) * 0.015;
    const holdShoulderX = 1.28 + holdBob; // ยกยื่นมาด้านหน้า (-Z)
    const holdShoulderZ = 0.10;
    const holdElbowX = 0.32;

    const rStandX = lerp(rArmWalkX, holdShoulderX, av.holdBlend);
    const rStandZ = lerp(0.06, holdShoulderZ, av.holdBlend);
    const rStandElbow = lerp(rArmWalkElbow, holdElbowX, av.holdBlend);

    av.rightArm.shoulder.rotation.x = lerp(rStandX, 0.20, fp);
    av.rightArm.shoulder.rotation.z = lerp(rStandZ, 0.90, fp);
    av.rightArm.elbow.rotation.x = lerp(rStandElbow, 0.30, fp);

    // ---- 6. สะโพกและลำตัวตอนล้มหงายหลังลงพื้น ----
    const standHipY = 0.82 + bob;
    const fallenHipY = 0.13; // นอนแนบพื้นไม่จม
    av.hipPivot.position.y = lerp(standHipY, fallenHipY, fp);
    av.hipPivot.rotation.x = fp * (Math.PI / 2); // ล้มหงายหลัง (+Z)
    av.hipPivot.rotation.z = fp * 0.08 * av.fallSide;

    // ตอนนอนล้ม หัวเอียงออกข้างนิดหน่อยให้ดูเป็นธรรมชาติ
    if (fp > 0.01) {
      av.neckYawPivot.rotation.y = lerp(av.headYaw, 0.42 * av.fallSide, fp);
      av.neckPitchPivot.rotation.x = lerp(av.headPitch * 0.40, -0.10, fp);
      av.headPitchPivot.rotation.x = lerp(av.headPitch * 0.60, -0.05, fp);
    }

    // ยืดเงาให้ใหญ่ขึ้นเล็กน้อยตอนนอนราบ
    av.shadow.scale.set(lerp(1.0, 1.35, fp), lerp(1.0, 2.2, fp), 1);
  }

  // ===================== ลูปหลัก (เชื่อมอัตโนมัติ) =====================
  function tick(now) {
    rafId = requestAnimationFrame(tick);
    const dt = Math.min(0.08, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;

    try {
      const T = getTHREE();
      const sceneRef = getScene();
      if (!T || !sceneRef) return;

      // กรณี scene ถูกสร้างใหม่ ให้ล้างของเก่าแล้วผูกกับ scene ใหม่
      if (lastAttachedScene && lastAttachedScene !== sceneRef) {
        if (localAvatar) { disposeAvatar(localAvatar, lastAttachedScene); localAvatar = null; }
        for (const av of remoteAvatars.values()) disposeAvatar(av, lastAttachedScene);
        remoteAvatars.clear();
      }
      lastAttachedScene = sceneRef;

      const s = getState();
      const cam = getCamera();
      const p = getPlayer();

      // ---- อัปเดตตัวเรา (Local First-Person) ----
      if (p) {
        if (!localAvatar) {
          localAvatar = buildAvatar(T, { id: 'local', isLocal: true });
          sceneRef.add(localAvatar.root);
        } else if (localAvatar.root.parent !== sceneRef) {
          sceneRef.add(localAvatar.root);
        }

        const feetY = resolveFeetY(p.y, p.floor, cam ? cam.position.y : null);
        let speed = 0;
        if (localTestPrev) {
          speed = Math.hypot(p.x - localTestPrev.x, p.z - localTestPrev.z) / dt;
        }
        localTestPrev = { x: p.x, z: p.z };

        const localYaw = (typeof p.yaw === 'number') ? p.yaw : (cam ? cam.rotation.y : 0);
        const localPitch = (typeof p.pitch === 'number') ? p.pitch : (cam ? cam.rotation.x : 0);
        const localFallen = !!(
          s && (
            s.phase === 'attack' ||
            s.playerAnimState === 'fallen' ||
            s.playerAnimState === 'dead' ||
            (s.phase === 'end' && !s.playerEscaped)
          )
        );

        animateAvatar(localAvatar, dt, {
          x: p.x,
          feetY,
          z: p.z,
          lookYaw: localYaw,
          lookPitch: localPitch,
          speed,
          isHolding: false, // ตัวเราซ่อนแขนเสมอ ของลอยใช้โค้ดเดิมของ game.js
          isFallen: localFallen,
          isHiding: !!(s && s.hiding),
          isEscaped: !!(s && s.playerEscaped),
        });
      }

      // ---- อัปเดตเพื่อนทดสอบ (ถ้ามี) ----
      for (const tf of testFriends.values()) {
        if (tf.__walking) {
          tf.__walkAngle += dt * 0.7;
          const cx = tf.__cx + Math.cos(tf.__walkAngle) * 1.4;
          const cz = tf.__cz + Math.sin(tf.__walkAngle) * 1.4;
          const dx = cx - tf.x;
          const dz = cz - tf.z;
          tf.x = cx;
          tf.z = dz;
          tf.yaw = Math.atan2(-dx, -dz);
        }
      }

      // ---- อัปเดตเพื่อนออนไลน์ทุกคน ----
      const { list } = collectRemotePlayers();
      const seenIds = new Set();

      for (const entry of list) {
        const id = entry.id;
        const r = entry.raw;
        seenIds.add(id);

        let av = remoteAvatars.get(id);
        if (!av) {
          av = buildAvatar(T, { id, isLocal: false });
          av.bodyYaw = typeof r.yaw === 'number' ? (r.yaw + CFG.REMOTE_YAW_OFFSET) : 0;
          av.targetLookYaw = av.bodyYaw;
          sceneRef.add(av.root);
          remoteAvatars.set(id, av);
        } else if (av.root.parent !== sceneRef) {
          sceneRef.add(av.root);
        }

        // ซ่อนตัวเก่าที่ online.js อาจสร้างไว้ ไม่ให้ซ้อนกัน
        const oldMesh = r.mesh || r.group || r.avatar || r.root || null;
        if (oldMesh && oldMesh !== av.root && oldMesh.isObject3D) {
          av.boundOriginalMesh = oldMesh;
          hideOriginalRemoteMesh(oldMesh);
        }

        const rx = typeof r.x === 'number' ? r.x : (r.pos ? r.pos.x : r.position.x);
        const rz = typeof r.z === 'number' ? r.z : (r.pos ? r.pos.z : r.position.z);
        const ryRaw = typeof r.y === 'number' ? r.y : (r.pos ? r.pos.y : (r.position ? r.position.y : undefined));
        const rFloor = r.floor || (typeof ryRaw === 'number' && ryRaw > getFloor1Y() + 2.5 ? 2 : 1);
        const feetY = resolveFeetY(ryRaw, rFloor, null);

        let speed = 0;
        let moveYaw = null;
        if (av.prevX != null && av.prevZ != null) {
          const dx = rx - av.prevX;
          const dz = rz - av.prevZ;
          const dist = Math.hypot(dx, dz);
          // กรองการวาร์ปไกลผิดปกติ (เช่น ตอนเกิดใหม่) ไม่ให้ขาเต้น
          if (dist < 4.5) {
            speed = dist / dt;
            if (dist > 0.015) moveYaw = Math.atan2(-dx, -dz);
          }
        }
        av.prevX = rx;
        av.prevZ = rz;

        // อ่านมุมหันหัวซ้าย-ขวา (yaw) และก้ม-เงยคอ (pitch) จากหลายชื่อฟิลด์ที่เป็นไปได้
        const rawYaw = r.yaw ?? r.rotY ?? r.ry ?? r.rotationY ?? r.lookYaw ?? r.headYaw ?? (r.rotation && r.rotation.y);
        const lookYaw = (typeof rawYaw === 'number' && Number.isFinite(rawYaw))
          ? (rawYaw + CFG.REMOTE_YAW_OFFSET)
          : (CFG.INFER_REMOTE_YAW_FROM_MOVE && moveYaw != null ? moveYaw : av.targetLookYaw);

        const rawPitch = r.pitch ?? r.rotX ?? r.rx ?? r.rotationX ?? r.lookPitch ?? r.headPitch ?? r.camPitch ?? r.cameraPitch ?? (r.rotation && r.rotation.x);
        const lookPitch = (typeof rawPitch === 'number' && Number.isFinite(rawPitch)) ? rawPitch : 0;

        // เช็กของที่เพื่อนถือ
        const rawItem = r.heldItem ?? r.holding ?? r.held ?? r.item ?? r.currentItem ?? null;
        syncHeldItem(T, av, rawItem);

        // เช็กสถานะโดนตี / ล้ม / ตาย
        const isFallen = !!(
          r.animState === 'fallen' ||
          r.animState === 'dead' ||
          r.animState === 'knocked' ||
          r.state === 'fallen' ||
          r.state === 'attack' ||
          r.fallen ||
          r.dead ||
          r.isDown ||
          r.knocked ||
          (typeof r.hp === 'number' && r.hp <= 0) ||
          av.__forceFall
        );

        animateAvatar(av, dt, {
          x: rx,
          feetY,
          z: rz,
          lookYaw,
          lookPitch,
          speed,
          isHolding: !!av.currentItemKey,
          isFallen,
          isHiding: !!r.hiding,
          isEscaped: !!(r.escaped || r.playerEscaped),
        });
      }

      // ลบเพื่อนที่ออกจากห้องแล้ว
      for (const [id, av] of remoteAvatars.entries()) {
        if (!seenIds.has(id)) {
          disposeAvatar(av, sceneRef);
          remoteAvatars.delete(id);
        }
      }
    } catch (err) {
      warnThrottled('tick error:', err);
    }
  }

  // ===================== ชุดคำสั่งทดสอบ / ต่อเสริมผ่าน Console =====================
  function spawnTestFriend(name, itemName) {
    const p = getPlayer();
    const cam = getCamera();
    const fx = cam ? -Math.sin(cam.rotation.y) : 0;
    const fz = cam ? -Math.cos(cam.rotation.y) : -1;
    const baseX = p ? p.x : (cam ? cam.position.x : 0);
    const baseZ = p ? p.z : (cam ? cam.position.z : 0);
    const baseY = p ? resolveFeetY(p.y, p.floor, cam ? cam.position.y : null) : getFloor1Y();

    const id = 'test_' + (name || (testFriends.size + 1));
    const tf = {
      id,
      x: baseX + fx * 2.4,
      y: baseY,
      z: baseZ + fz * 2.4,
      yaw: cam ? normalizeAngle(cam.rotation.y + Math.PI) : 0, // หันหน้าเข้าหาเรา
      pitch: 0,
      heldItem: itemName || null,
      animState: 'idle',
      __walking: false,
      __walkAngle: 0,
      __cx: baseX + fx * 2.4,
      __cz: baseZ + fz * 2.4,
    };
    testFriends.set(id, tf);
    console.log('[avatar.js] สร้างเพื่อนทดสอบแล้ว:', id, tf);
    return id;
  }

  function getFirstTestFriend(id) {
    if (id && testFriends.has(id)) return testFriends.get(id);
    return testFriends.values().next().value || null;
  }

  window.GranachiAvatar = {
    __initialized: true,
    CFG,
    // สั่งอัปเดตเพื่อนจากภายนอกได้ถ้าต้องการ
    updateRemotePlayers(list) {
      manualRemoteList.active = true;
      manualRemoteList.list = Array.isArray(list) ? list : [];
    },
    clearManualRemotePlayers() {
      manualRemoteList.active = false;
      manualRemoteList.list = [];
    },
    triggerFall(id, fallen = true) {
      const av = remoteAvatars.get(String(id));
      if (av) av.__forceFall = !!fallen;
    },
    // คำสั่งทดสอบในโหมด Offline ผ่าน F12 Console
    spawnTestFriend,
    setTestFriendItem(itemName, id) {
      const tf = getFirstTestFriend(id);
      if (tf) tf.heldItem = itemName || null;
    },
    setTestFriendFall(fallen = true, id) {
      const tf = getFirstTestFriend(id);
      if (tf) tf.animState = fallen ? 'fallen' : 'idle';
    },
    setTestFriendLook(yawDeg = 0, pitchDeg = 0, id) {
      const tf = getFirstTestFriend(id);
      if (tf) {
        tf.yaw = (yawDeg * Math.PI) / 180;
        tf.pitch = (pitchDeg * Math.PI) / 180;
      }
    },
    setTestFriendWalk(walking = true, id) {
      const tf = getFirstTestFriend(id);
      if (tf) tf.__walking = !!walking;
    },
    clearTestFriends() {
      testFriends.clear();
    },
    // ดูสถานะการเชื่อมต่อกับ game.js / online.js
    getDebugInfo() {
      const { list, source } = collectRemotePlayers();
      return {
        hasTHREE: !!getTHREE(),
        hasScene: !!getScene(),
        hasCamera: !!getCamera(),
        hasPlayer: !!getPlayer(),
        hasState: !!getState(),
        hasOnlineBridge: !!getOnlineBridge(),
        remoteSource: source,
        remoteCount: list.length,
        activeAvatars: Array.from(remoteAvatars.keys()),
      };
    },
  };

  lastTime = performance.now();
  rafId = requestAnimationFrame(tick);
})();