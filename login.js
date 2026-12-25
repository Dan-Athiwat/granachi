/* =========================================================================
 * login.js — ระบบเข้าสู่ระบบ Google + ซิงก์ข้อมูลสกิน/EXP + เชื่อม online.js
 *
 * ความสามารถ:
 *   • แถบด้านล่างหน้าเมนูหลัก (ซ่อนอัตโนมัติตอนเล่นเกม / เปิดหน้าออนไลน์ / เปิดสกิน / เปิดคริสต์มาส)
 *   • ยังไม่ล็อกอิน: โหมด "เกสต์ (บัญชีทดลอง)" เล่น Wi-Fi / Play Online กับเพื่อนได้ตามปกติ
 *     + ปุ่ม "เข้าสู่ระบบ Google" (เปิดหน้าเลือก/ใส่บัญชี Google ของจริงผ่าน Firebase Auth)
 *   • ล็อกอินแล้ว: แถบด้านล่างแสดง รูปโปรไฟล์ Google + ชื่อ Google + EXP/Lv คริสต์มาส
 *     + ชุดที่สวมอยู่ / สกินบ้าน / แผ่นเพลง / จำนวนสกินที่ปลดล็อก
 *   • บันทึกข้อมูลทั้งหมดไว้ในบัญชี Google บน Firebase (รองรับทั้ง Realtime Database และ Firestore)
 *   • เชื่อมชื่อ Google เข้า online.js อัตโนมัติ (ช่องกรอกชื่อ + ป้ายแจ้งสถานะ + API)
 *   • กดที่แถบโปรไฟล์ด้านล่างอีกครั้ง -> ขึ้นถาม "คุณจะออกสู่ระบบไหม" (ยกเลิก / ตกลง)
 *     พอกด "ตกลง": บันทึกข้อมูลขึ้นบัญชีก่อน แล้วออกสู่ระบบ + ล้าง EXP/สกินในเครื่องกลับเป็นเกสต์
 *     (เมื่อล็อกอินกลับเข้ามาใหม่ ข้อมูลทั้งหมดจะคืนกลับมาเหมือนเดิม)
 *   • ออกแบบให้รองรับมือถือทุกรุ่นทั้งแนวตั้ง/แนวนอน ไม่ล้นจอ
 * ========================================================================= */
(function () {
  'use strict';

  if (window.GranachiLogin && window.GranachiLogin.__initialized) return;

  // ===================== ตั้งค่าเสริม (แก้เฉพาะถ้าจำเป็น) =====================
  const CONFIG = {
    // ถ้า online.js ใช้ Firebase แบบ ES Module (import ... จาก type="module") จนมองไม่เห็น window.firebase
    // ให้เอาค่า firebaseConfig จาก online.js มาวางตรงนี้ หรือกำหนด window.GRANACHI_FIREBASE_CONFIG ก่อนโหลด login.js
    firebaseConfig: window.GRANACHI_FIREBASE_CONFIG || null,

    // ถ้า christmas.js หรือ skin.js มีชื่อ key ใน localStorage แปลกๆ ที่ไม่ตรง pattern ใส่เพิ่มตรงนี้ได้
    extraStorageKeys: [],

    // รอโหลด Firebase/สคริปต์อื่น (มิลลิวินาที)
    autoSyncIntervalMs: 4000,
    saveDebounceMs: 2200,
    cloudTimeoutMs: 6000,

    // พาธเก็บข้อมูลใน Firebase Realtime Database / Firestore -> users/{uid}
    usersPath: 'users',
  };

  // ===================== คีย์ภายในของ login.js =====================
  const LS_GUEST_NAME = 'granachi_guest_name_v1';
  const LS_AUTO_FILLED_NAME = 'granachi_login_autofilled_name_v1';
  const SS_SYNCED_UID = 'granachi_login_synced_uid_v1';
  const SS_PENDING_TOAST = 'granachi_login_pending_toast_v1';
  const SS_LOGIN_ATTEMPT = 'granachi_login_attempt_v1';

  // ===================== สถานะภายในระบบ =====================
  let fbApp = null;
  let fbAuth = null;
  let dbAdapter = null; // { type: 'rtdb' | 'firestore', read(uid), write(uid, data) }
  let fbInitPromise = null;
  let authListenerBound = false;

  let currentUser = null; // { uid, displayName, photoURL, email } หรือ null
  let lastCloudData = null;
  let lastSyncedHash = '';
  let lastLocalHash = '';
  let saveTimer = null;
  let isSyncing = false;
  let isBusy = false;
  let redirectChecked = false;
  let lastBarSignature = '';

  // UI elements
  let bottomBarEl = null;
  let modalOverlayEl = null;
  let toastEl = null;
  let toastTimer = null;
  let onlineBadgeObserver = null;

  // ===================== ไอคอน SVG =====================
  const GOOGLE_SVG = `
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" style="flex-shrink:0;">
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
    </svg>`;

  const GUEST_SVG = `
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <circle cx="12" cy="8" r="4"/>
      <path d="M4.5 20a7.5 7.5 0 0 1 15 0"/>
    </svg>`;

  // ===================== Helper พื้นฐาน =====================
  function safeLSGet(key) {
    try { return localStorage.getItem(key); } catch (_) { return null; }
  }
  function safeLSSet(key, val) {
    try { localStorage.setItem(key, val); return true; } catch (_) { return false; }
  }
  function safeLSRemove(key) {
    try { localStorage.removeItem(key); } catch (_) {}
  }
  function safeSSGet(key) {
    try { return sessionStorage.getItem(key); } catch (_) { return null; }
  }
  function safeSSSet(key, val) {
    try { sessionStorage.setItem(key, val); } catch (_) {}
  }
  function safeSSRemove(key) {
    try { sessionStorage.removeItem(key); } catch (_) {}
  }

  function safeJsonParse(str, fallback = null) {
    try { return JSON.parse(str); } catch (_) { return fallback; }
  }

  function isSafeHttpUrl(url) {
    return typeof url === 'string' && /^https?:\/\//i.test(url.trim());
  }

  function withTimeout(promise, ms, errMsg) {
    return new Promise((resolve, reject) => {
      const t = setTimeout(() => reject(new Error(errMsg || 'timeout')), ms);
      promise.then(
        (v) => { clearTimeout(t); resolve(v); },
        (e) => { clearTimeout(t); reject(e); }
      );
    });
  }

  function getSkinAPI() {
    return (window.GranachiSkin && window.GranachiSkin.__initialized) ? window.GranachiSkin : null;
  }

  function getChristmasAPI() {
    return window.GranachiChristmas || window.christmasEvent || window.ChristmasEvent || null;
  }

  function getGameState() {
    try { if (typeof state !== 'undefined' && state && typeof state === 'object') return state; } catch (_) {}
    return (window.state && typeof window.state === 'object') ? window.state : null;
  }

  function getOrCreateGuestName() {
    let g = safeLSGet(LS_GUEST_NAME);
    if (!g || !g.trim()) {
      const num = Math.floor(1000 + Math.random() * 9000);
      g = `Guest_${num}`;
      safeLSSet(LS_GUEST_NAME, g);
    }
    return g.trim();
  }

  function getActivePlayerName() {
    if (currentUser && currentUser.displayName) return currentUser.displayName;
    return getOrCreateGuestName();
  }

  function isElementVisible(el) {
    if (!el || !el.isConnected) return false;
    if (el.classList && el.classList.contains('hidden')) return false;
    let cur = el;
    while (cur && cur.nodeType === 1) {
      const cs = window.getComputedStyle(cur);
      if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity || '1') <= 0.01) {
        return false;
      }
      cur = cur.parentElement;
    }
    const r = el.getBoundingClientRect();
    return r.width > 1 && r.height > 1;
  }

  function isMainMenuVisible() {
    if (window.__granachiMenuSkinOpen || window.__granachiChristmasOpen) return false;
    const hideIds = ['onlineMenu', 'onlineLobby', 'multiplayerMenu', 'modeMenu', 'gwseOverlay', 'gmsOverlay'];
    for (const id of hideIds) {
      const el = document.getElementById(id);
      if (el && isElementVisible(el)) return false;
    }
    const s = getGameState();
    const phase = s ? String(s.phase || '').toLowerCase() : '';
    if (phase === 'playing' || phase === 'attack' || phase === 'end' || phase === 'gameover' || phase === 'win') {
      return false;
    }
    return isElementVisible(document.getElementById('mainMenu'));
  }

  // ===================== Toast =====================
  function ensureToast() {
    if (toastEl) return toastEl;
    toastEl = document.createElement('div');
    toastEl.id = 'glgToast';
    document.body.appendChild(toastEl);
    return toastEl;
  }

  function showToast(msg, borderColor = 'rgba(255,255,255,0.34)', ms = 3200) {
    const el = ensureToast();
    el.textContent = msg;
    el.style.borderColor = borderColor;
    el.classList.add('glg-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.classList.remove('glg-show'); }, ms);
  }

  // ===================== จัดการ Storage / อ่านข้อมูล EXP & สกิน =====================
  function isTrackedStorageKey(key) {
    if (!key || typeof key !== 'string') return false;
    const k = key.toLowerCase();
    // ไม่แตะระบบภายใน auth, firebase, guest หรือการตั้งค่าการเล่น/เสียง
    if (k.startsWith('firebase') || k.startsWith('granachi_login') || k.startsWith('granachi_guest')) return false;
    if (/(volume|audio|mute|sensitiv|graphics|quality|joystick|invert|control|fps)/.test(k)) return false;
    if (Array.isArray(CONFIG.extraStorageKeys) && CONFIG.extraStorageKeys.includes(key)) return true;
    return /(granachi|grandachi).*(skin|xmas|christmas|event|exp|xp|level|reward|quest|locker|disc|outfit|theme)/.test(k)
      || /^(skin|xmas|christmas|granachi_xmas|granachi_skin|grandachi_xmas|grandachi_skin)/.test(k);
  }

  function readTrackedStorage() {
    const map = {};
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (isTrackedStorageKey(key)) {
          const val = localStorage.getItem(key);
          if (val !== null) map[key] = val;
        }
      }
    } catch (_) {}
    return map;
  }

  function extractChristmasStatsFromObject(obj, out) {
    if (!obj || typeof obj !== 'object') return;
    const expKeys = ['exp', 'xp', 'totalExp', 'totalXp', 'eventExp', 'xmasExp', 'christmasExp', 'currentExp'];
    const lvlKeys = ['level', 'lv', 'eventLevel', 'xmasLevel', 'christmasLevel'];
    const claimedKeys = ['claimed', 'claimedLevels', 'claimedRewards', 'rewardsClaimed', 'unlockedRewards'];

    for (const ek of expKeys) {
      if (typeof obj[ek] === 'number' && Number.isFinite(obj[ek]) && obj[ek] > out.exp) {
        out.exp = obj[ek];
      }
    }
    for (const lk of lvlKeys) {
      if (typeof obj[lk] === 'number' && Number.isFinite(obj[lk]) && obj[lk] > out.level) {
        out.level = obj[lk];
      }
    }
    for (const ck of claimedKeys) {
      if (Array.isArray(obj[ck])) {
        obj[ck].forEach((v) => out.claimedSet.add(String(v)));
      }
    }
    // ไล่ระดับย่อย 1 ชั้น (เช่น { progress: { exp, level } })
    Object.keys(obj).forEach((k) => {
      if (obj[k] && typeof obj[k] === 'object' && !Array.isArray(obj[k]) && /(xmas|christmas|event|progress|pass)/i.test(k)) {
        extractChristmasStatsFromObject(obj[k], out);
      }
    });
  }

  function readChristmasSummary(rawStorageMap) {
    const out = { exp: 0, level: 1, claimedSet: new Set() };

    // 1) ลองอ่านจาก API ของ christmas.js ก่อน (ถ้ามี)
    const cx = getChristmasAPI();
    if (cx) {
      try {
        const candidates = [];
        if (typeof cx.getState === 'function') candidates.push(cx.getState());
        if (typeof cx.getProgress === 'function') candidates.push(cx.getProgress());
        if (typeof cx.getData === 'function') candidates.push(cx.getData());
        if (typeof cx.getSaveData === 'function') candidates.push(cx.getSaveData());
        if (typeof cx.exp === 'number') candidates.push({ exp: cx.exp });
        if (typeof cx.level === 'number') candidates.push({ level: cx.level });
        if (typeof cx.getExp === 'function') candidates.push({ exp: cx.getExp() });
        if (typeof cx.getLevel === 'function') candidates.push({ level: cx.getLevel() });
        candidates.forEach((c) => extractChristmasStatsFromObject(c, out));
      } catch (_) {}
    }

    // 2) สแกน localStorage ที่เกี่ยวกับ christmas / xmas / exp
    const storage = rawStorageMap || readTrackedStorage();
    Object.keys(storage).forEach((key) => {
      const lk = key.toLowerCase();
      if (lk.includes('seen')) return; // ข้าม menuskin_seen
      if (!/(xmas|christmas|event|exp|xp|level|reward|quest)/.test(lk)) return;

      const raw = storage[key];
      if (raw == null || raw === '') return;

      // กรณีเป็นตัวเลขล้วน
      if (/^-?\d+(\.\d+)?$/.test(String(raw).trim())) {
        const num = Number(raw);
        if (Number.isFinite(num)) {
          if (/(level|lv)/.test(lk) && num > out.level) out.level = Math.floor(num);
          else if (/(exp|xp)/.test(lk) && num > out.exp) out.exp = Math.floor(num);
        }
        return;
      }

      // กรณีเป็น JSON object
      const parsed = safeJsonParse(raw, null);
      if (parsed && typeof parsed === 'object') {
        extractChristmasStatsFromObject(parsed, out);
      }
    });

    return {
      exp: Math.max(0, Math.floor(out.exp || 0)),
      level: Math.max(1, Math.floor(out.level || 1)),
      claimed: Array.from(out.claimedSet),
    };
  }

  function readSkinSnapshot() {
    const skin = getSkinAPI();
    if (skin && typeof skin.getInventory === 'function') {
      try {
        const inv = skin.getInventory();
        const unlocked = Array.isArray(inv && inv.unlocked) ? Array.from(new Set(inv.unlocked)) : ['original_menu_disc'];
        if (!unlocked.includes('original_menu_disc')) unlocked.push('original_menu_disc');
        const eq = (inv && inv.equipped) || {};
        return {
          unlocked,
          equipped: {
            houseTheme: eq.houseTheme || null,
            shirt: eq.shirt || null,
            mask: eq.mask || null,
            hat: eq.hat || null,
            disc: eq.disc || 'original_menu_disc',
          },
        };
      } catch (_) {}
    }

    // Fallback กรณีเรียกตอน skin.js ยังโหลดไม่เสร็จ
    return {
      unlocked: ['original_menu_disc'],
      equipped: {
        houseTheme: null,
        shirt: null,
        mask: null,
        hat: null,
        disc: 'original_menu_disc',
      },
    };
  }

  function buildLocalSnapshot() {
    const rawStorage = readTrackedStorage();
    const christmas = readChristmasSummary(rawStorage);
    const skin = readSkinSnapshot();
    return {
      christmas,
      skin,
      rawStorage,
      updatedAt: Date.now(),
    };
  }

  function computeSnapshotHash(snap) {
    if (!snap) return '';
    const sortedStorage = {};
    Object.keys(snap.rawStorage || {}).sort().forEach((k) => {
      sortedStorage[k] = snap.rawStorage[k];
    });
    return JSON.stringify({
      c: {
        exp: snap.christmas ? snap.christmas.exp : 0,
        level: snap.christmas ? snap.christmas.level : 1,
        claimed: snap.christmas && Array.isArray(snap.christmas.claimed) ? [...snap.christmas.claimed].sort() : [],
      },
      s: {
        u: snap.skin && Array.isArray(snap.skin.unlocked) ? [...snap.skin.unlocked].sort() : [],
        e: snap.skin ? snap.skin.equipped : {},
      },
      r: sortedStorage,
    });
  }

  function patchNumericObject(target, source) {
    if (!target || typeof target !== 'object' || !source || typeof source !== 'object') return false;
    let changed = false;
    const numKeys = ['exp', 'xp', 'totalExp', 'totalXp', 'eventExp', 'xmasExp', 'christmasExp', 'currentExp', 'level', 'lv', 'eventLevel', 'xmasLevel', 'christmasLevel'];
    for (const k of numKeys) {
      if (typeof source[k] === 'number' && Number.isFinite(source[k])) {
        if (typeof target[k] !== 'number' || source[k] > target[k]) {
          target[k] = source[k];
          changed = true;
        }
      }
    }
    const arrKeys = ['claimed', 'claimedLevels', 'claimedRewards', 'rewardsClaimed', 'unlockedRewards'];
    for (const k of arrKeys) {
      if (Array.isArray(source[k]) && Array.isArray(target[k])) {
        const prevLen = target[k].length;
        const merged = Array.from(new Set([...target[k], ...source[k]]));
        if (merged.length > prevLen) {
          target[k] = merged;
          changed = true;
        }
      }
    }
    return changed;
  }

  function mergeSnapshots(localSnap, cloudSnap) {
    if (!cloudSnap || typeof cloudSnap !== 'object') return localSnap;

    const cRaw = (cloudSnap.rawStorage && typeof cloudSnap.rawStorage === 'object') ? { ...cloudSnap.rawStorage } : {};
    const lRaw = (localSnap.rawStorage && typeof localSnap.rawStorage === 'object') ? localSnap.rawStorage : {};

    const cSkin = cloudSnap.skin || { unlocked: ['original_menu_disc'], equipped: {} };
    const lSkin = localSnap.skin || { unlocked: ['original_menu_disc'], equipped: {} };
    const cXmas = cloudSnap.christmas || { exp: 0, level: 1, claimed: [] };
    const lXmas = localSnap.christmas || { exp: 0, level: 1, claimed: [] };

    const mergedUnlocked = Array.from(new Set([
      ...(Array.isArray(cSkin.unlocked) ? cSkin.unlocked : []),
      ...(Array.isArray(lSkin.unlocked) ? lSkin.unlocked : []),
      'original_menu_disc',
    ]));

    // ตรวจว่าเครื่องมีข้อมูลเล่นใหม่จริงไหม (เช่น เกสต์เพิ่งเล่นก่อนล็อกอิน)
    const localHasProgress = (lXmas.exp > 0 || lXmas.level > 1 || (Array.isArray(lSkin.unlocked) && lSkin.unlocked.filter((i) => i !== 'original_menu_disc').length > 0));
    const cEq = cSkin.equipped || {};
    const lEq = lSkin.equipped || {};

    const mergedEquipped = {
      houseTheme: cEq.houseTheme || (localHasProgress ? (lEq.houseTheme || null) : null),
      shirt: cEq.shirt || (localHasProgress ? (lEq.shirt || null) : null),
      mask: cEq.mask || (localHasProgress ? (lEq.mask || null) : null),
      hat: cEq.hat || (localHasProgress ? (lEq.hat || null) : null),
      disc: cEq.disc || (localHasProgress ? (lEq.disc || 'original_menu_disc') : 'original_menu_disc'),
    };
    if (!mergedUnlocked.includes(mergedEquipped.disc)) mergedEquipped.disc = 'original_menu_disc';

    const mergedRaw = { ...cRaw };
    Object.keys(lRaw).forEach((key) => {
      if (!(key in mergedRaw)) {
        if (localHasProgress) mergedRaw[key] = lRaw[key];
        return;
      }
      const lk = key.toLowerCase();
      // ผสานข้อมูล skin storage JSON
      if (lk.includes('skin') && !lk.includes('seen')) {
        const cObj = safeJsonParse(mergedRaw[key], null);
        const lObj = safeJsonParse(lRaw[key], null);
        if (cObj && typeof cObj === 'object' && lObj && typeof lObj === 'object') {
          if (Array.isArray(cObj.unlocked) || Array.isArray(lObj.unlocked)) {
            cObj.unlocked = mergedUnlocked;
            cObj.equipped = { ...(cObj.equipped || {}), ...mergedEquipped };
            mergedRaw[key] = JSON.stringify(cObj);
          }
        }
        return;
      }
      // ผสานข้อมูล christmas/event EXP JSON (เอาค่าที่มากกว่ากัน เพื่อกัน EXP หาย)
      if (/(xmas|christmas|event|exp|xp|level|reward|quest)/.test(lk) && !lk.includes('seen')) {
        if (/^-?\d+(\.\d+)?$/.test(String(mergedRaw[key]).trim()) && /^-?\d+(\.\d+)?$/.test(String(lRaw[key]).trim())) {
          mergedRaw[key] = String(Math.max(Number(mergedRaw[key]), Number(lRaw[key])));
          return;
        }
        const cObj = safeJsonParse(mergedRaw[key], null);
        const lObj = safeJsonParse(lRaw[key], null);
        if (cObj && typeof cObj === 'object' && lObj && typeof lObj === 'object') {
          if (patchNumericObject(cObj, lObj)) {
            mergedRaw[key] = JSON.stringify(cObj);
          }
        }
      }
    });

    return {
      christmas: {
        exp: Math.max(cXmas.exp || 0, lXmas.exp || 0),
        level: Math.max(cXmas.level || 1, lXmas.level || 1),
        claimed: Array.from(new Set([...(cXmas.claimed || []), ...(lXmas.claimed || [])])),
      },
      skin: {
        unlocked: mergedUnlocked,
        equipped: mergedEquipped,
      },
      rawStorage: mergedRaw,
      updatedAt: Date.now(),
    };
  }

  function applyStorageMap(rawStorage) {
    try {
      const toRemove = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (isTrackedStorageKey(key)) toRemove.push(key);
      }
      toRemove.forEach((k) => localStorage.removeItem(k));
    } catch (_) {}

    if (rawStorage && typeof rawStorage === 'object') {
      Object.keys(rawStorage).forEach((key) => {
        if (isTrackedStorageKey(key) && rawStorage[key] != null) {
          safeLSSet(key, String(rawStorage[key]));
        }
      });
    }
  }

  function clearLocalProgressToGuest() {
    applyStorageMap({});
    const skin = getSkinAPI();
    if (skin && typeof skin.resetToDefault === 'function') {
      try { skin.resetToDefault(); } catch (_) {}
    }
    const cx = getChristmasAPI();
    if (cx && typeof cx.resetToDefault === 'function') {
      try { cx.resetToDefault(); } catch (_) {}
    }
    safeSSRemove(SS_SYNCED_UID);
    emitAppEvents();
  }

  function tryLiveReloadModules(mergedSnap) {
    let skinReloaded = false;
    let cxReloaded = false;

    const skin = getSkinAPI();
    if (skin) {
      if (typeof skin.reloadFromStorage === 'function') {
        try { skin.reloadFromStorage(); skinReloaded = true; } catch (_) {}
      } else if (typeof skin.importInventory === 'function' && mergedSnap && mergedSnap.skin) {
        try { skin.importInventory(mergedSnap.skin); skinReloaded = true; } catch (_) {}
      }
    }

    const cx = getChristmasAPI();
    if (cx) {
      if (typeof cx.reloadFromStorage === 'function') {
        try { cx.reloadFromStorage(); cxReloaded = true; } catch (_) {}
      } else if (typeof cx.importData === 'function' && mergedSnap && mergedSnap.christmas) {
        try { cx.importData(mergedSnap.christmas); cxReloaded = true; } catch (_) {}
      }
    }

    return skinReloaded && cxReloaded;
  }

  function emitAppEvents() {
    const profile = getPublicProfile();
    window.dispatchEvent(new CustomEvent('granachi-auth-changed', { detail: profile }));
    window.dispatchEvent(new CustomEvent('granachi-skin-changed', { detail: { source: 'login' } }));
    window.dispatchEvent(new CustomEvent('granachi-christmas-changed', { detail: { source: 'login' } }));
  }

  // ===================== สรุปข้อความโชว์ในแถบด้านล่าง =====================
  function buildSummaryLabels() {
    const raw = readTrackedStorage();
    const cx = readChristmasSummary(raw);
    const inv = readSkinSnapshot();
    const skin = getSkinAPI();

    const getName = (id, fallback) => {
      if (!id) return fallback;
      if (skin && typeof skin.getItem === 'function') {
        const it = skin.getItem(id);
        if (it && it.name) return it.name;
      }
      return id;
    };

    const outfitIds = [inv.equipped.shirt, inv.equipped.mask, inv.equipped.hat].filter(Boolean);
    const outfitText = outfitIds.length > 0
      ? outfitIds.map((id) => getName(id, id)).join(' • ')
      : 'ชุดเริ่มต้น';
    const houseText = inv.equipped.houseTheme ? getName(inv.equipped.houseTheme, 'ปกติ') : 'บ้านปกติ';
    const discText = getName(inv.equipped.disc || 'original_menu_disc', 'เพลงหลัก');
    const unlockedCount = inv.unlocked.length;

    return {
      exp: cx.exp,
      level: cx.level,
      expText: `Lv.${cx.level} (${cx.exp.toLocaleString('th-TH')} EXP)`,
      outfitCount: outfitIds.length,
      outfitText,
      houseText,
      discText,
      unlockedCount,
    };
  }

  function getPublicProfile() {
    const summary = buildSummaryLabels();
    return {
      isLoggedIn: !!currentUser,
      isGuest: !currentUser,
      uid: currentUser ? currentUser.uid : null,
      displayName: getActivePlayerName(),
      photoURL: (currentUser && isSafeHttpUrl(currentUser.photoURL)) ? currentUser.photoURL : null,
      summary,
    };
  }

  // ===================== โหลด Firebase Auth / เชื่อม online.js อัตโนมัติ =====================
  function loadExternalScript(src) {
    return new Promise((resolve, reject) => {
      const existing = Array.from(document.scripts).find((s) => s.src && s.src.includes(src));
      if (existing) {
        if (existing.dataset.glgLoaded === '1') return resolve();
        existing.addEventListener('load', () => resolve(), { once: true });
        existing.addEventListener('error', () => reject(new Error(`โหลดสคริปต์ไม่สำเร็จ: ${src}`)), { once: true });
        setTimeout(() => resolve(), 2500);
        return;
      }
      const script = document.createElement('script');
      script.src = src;
      script.async = true;
      script.onload = () => { script.dataset.glgLoaded = '1'; resolve(); };
      script.onerror = () => reject(new Error(`โหลดสคริปต์ไม่สำเร็จ: ${src}`));
      document.head.appendChild(script);
    });
  }

  function createDatabaseAdapter(fb, app) {
    // 1) ใช้ Realtime Database ถ้ามี (มักเป็นตัวที่ online.js ใช้ทำห้องเล่นออนไลน์)
    if (fb && typeof fb.database === 'function') {
      try {
        const db = app ? fb.database(app) : fb.database();
        return {
          type: 'rtdb',
          async read(uid) {
            const snap = await db.ref(`${CONFIG.usersPath}/${uid}`).once('value');
            return snap.exists() ? snap.val() : null;
          },
          async write(uid, data) {
            await db.ref(`${CONFIG.usersPath}/${uid}`).set(data);
          },
        };
      } catch (_) {}
    }

    // 2) สำรอง: ใช้ Firestore ถ้าโปรเจกต์เปิดใช้ Firestore
    if (fb && typeof fb.firestore === 'function') {
      try {
        const fs = app ? fb.firestore(app) : fb.firestore();
        return {
          type: 'firestore',
          async read(uid) {
            const snap = await fs.collection(CONFIG.usersPath).doc(uid).get();
            return snap.exists ? snap.data() : null;
          },
          async write(uid, data) {
            await fs.collection(CONFIG.usersPath).doc(uid).set(data, { merge: true });
          },
        };
      } catch (_) {}
    }

    return null;
  }

  async function ensureFirebaseReady() {
    if (fbAuth) return { ok: true, app: fbApp, auth: fbAuth, db: dbAdapter };
    if (fbInitPromise) return fbInitPromise;

    fbInitPromise = (async () => {
      // ถ้าเปิดด้วย file:// ระบบ Google OAuth ของเบราว์เซอร์จะบล็อกเสมอ
      if (window.location.protocol === 'file:') {
        return { ok: false, reason: 'file_protocol' };
      }

      let fb = window.firebase || null;

      // ถ้าไม่มี window.firebase แต่ผู้ใช้ใส่ firebaseConfig ให้โหลด compat SDK มาสร้างเอง
      if (!fb && CONFIG.firebaseConfig && CONFIG.firebaseConfig.apiKey) {
        try {
          const base = 'https://www.gstatic.com/firebasejs/10.12.2';
          await loadExternalScript(`${base}/firebase-app-compat.js`);
          await loadExternalScript(`${base}/firebase-auth-compat.js`);
          if (CONFIG.firebaseConfig.databaseURL) {
            await loadExternalScript(`${base}/firebase-database-compat.js`);
          }
          fb = window.firebase || null;
        } catch (err) {
          return { ok: false, reason: 'load_sdk_failed', error: err };
        }
      }

      if (!fb) {
        return { ok: false, reason: 'no_firebase' };
      }

      // หา App ที่ online.js initialize ไว้แล้ว (หรือสร้างใหม่จาก config)
      let app = null;
      if (Array.isArray(fb.apps) && fb.apps.length > 0) {
        app = fb.apps[0];
      } else if (CONFIG.firebaseConfig && CONFIG.firebaseConfig.apiKey && typeof fb.initializeApp === 'function') {
        app = fb.initializeApp(CONFIG.firebaseConfig);
      } else {
        return { ok: false, reason: 'no_firebase_app' };
      }

      // โหลด firebase-auth เพิ่มอัตโนมัติถ้า index.html ยังไม่ได้ใส่สคริปต์ auth
      if (typeof fb.auth !== 'function') {
        const sdkVer = String(fb.SDK_VERSION || '10.12.2');
        const major = parseInt(sdkVer.split('.')[0], 10);
        const authFile = (!Number.isNaN(major) && major < 9) ? 'firebase-auth.js' : 'firebase-auth-compat.js';
        try {
          await loadExternalScript(`https://www.gstatic.com/firebasejs/${sdkVer}/${authFile}`);
        } catch (err) {
          return { ok: false, reason: 'load_auth_failed', error: err };
        }
      }

      if (typeof fb.auth !== 'function') {
        return { ok: false, reason: 'load_auth_failed' };
      }

      fbApp = app;
      fbAuth = fb.auth(app);
      dbAdapter = createDatabaseAdapter(fb, app);

      bindAuthObserver();
      return { ok: true, app: fbApp, auth: fbAuth, db: dbAdapter };
    })();

    const res = await fbInitPromise;
    if (!res.ok) fbInitPromise = null; // เผื่อ online.js โหลดตามมาทีหลังจะได้ลองใหม่ได้
    return res;
  }

  function bindAuthObserver() {
    if (authListenerBound || !fbAuth) return;
    authListenerBound = true;

    // ตรวจผลจาก signInWithRedirect (กรณีมือถือ/iPad สลับกลับมาหน้าเว็บ)
    if (!redirectChecked) {
      redirectChecked = true;
      fbAuth.getRedirectResult().catch((err) => {
        if (err && err.code && err.code !== 'auth/no-auth-event') {
          showAuthErrorModal(err);
        }
      });
    }

    fbAuth.onAuthStateChanged(async (user) => {
      if (!user) {
        currentUser = null;
        lastCloudData = null;
        lastSyncedHash = '';
        updateOnlineNameInputs();
        renderBottomBar(true);
        emitAppEvents();
        return;
      }

      currentUser = {
        uid: user.uid,
        displayName: (user.displayName && user.displayName.trim()) || (user.email ? user.email.split('@')[0] : 'ผู้เล่น Google'),
        photoURL: isSafeHttpUrl(user.photoURL) ? user.photoURL.trim() : null,
        email: user.email || '',
      };

      const attemptFlag = safeSSGet(SS_LOGIN_ATTEMPT) === '1';
      safeSSRemove(SS_LOGIN_ATTEMPT);

      await syncFromCloudOnLogin(currentUser, attemptFlag);
      updateOnlineNameInputs();
      renderBottomBar(true);
      emitAppEvents();
    });
  }

  // ===================== ซิงก์ข้อมูล Cloud <-> Local =====================
  async function writeSnapshotToCloud(userObj, snapshot) {
    if (!userObj || !userObj.uid) return { ok: false, reason: 'no_user' };
    if (!dbAdapter) return { ok: false, reason: 'no_database' };

    const payload = {
      uid: userObj.uid,
      displayName: userObj.displayName || 'ผู้เล่น Google',
      photoURL: userObj.photoURL || null,
      christmas: snapshot.christmas,
      skin: snapshot.skin,
      rawStorage: snapshot.rawStorage,
      updatedAt: Date.now(),
    };

    try {
      await withTimeout(dbAdapter.write(userObj.uid, payload), CONFIG.cloudTimeoutMs, 'cloud_write_timeout');
      lastCloudData = payload;
      lastSyncedHash = computeSnapshotHash(snapshot);
      return { ok: true, payload };
    } catch (err) {
      return { ok: false, reason: 'write_failed', error: err };
    }
  }

  async function syncFromCloudOnLogin(userObj, showWelcomeToast) {
    if (!userObj || isSyncing) return;
    isSyncing = true;
    renderBottomBar(true);

    try {
      const localSnap = buildLocalSnapshot();
      const localHash = computeSnapshotHash(localSnap);
      lastLocalHash = localHash;

      if (!dbAdapter) {
        lastSyncedHash = localHash;
        if (showWelcomeToast) {
          showToast(`ยินดีต้อนรับ ${userObj.displayName} (ยังไม่พบฐานข้อมูลใน online.js)`, '#fde047', 4200);
        }
        return;
      }

      let cloudSnap = null;
      try {
        cloudSnap = await withTimeout(dbAdapter.read(userObj.uid), CONFIG.cloudTimeoutMs, 'cloud_read_timeout');
      } catch (err) {
        console.warn('[GranachiLogin] อ่านข้อมูลคลาวด์ไม่สำเร็จ:', err);
        if (showWelcomeToast) {
          showToast(`เข้าสู่ระบบเป็น ${userObj.displayName} แล้ว (ซิงก์คลาวด์ชั่วคราวไม่สำเร็จ)`, '#fde047', 3800);
        }
        return;
      }

      const merged = mergeSnapshots(localSnap, cloudSnap);
      const mergedHash = computeSnapshotHash(merged);
      const cloudHash = cloudSnap ? computeSnapshotHash(cloudSnap) : '';

      // บันทึกข้อมูลผสานขึ้นคลาวด์ถ้ายังไม่มีข้อมูลหรือข้อมูลใหม่กว่า
      if (!cloudSnap || mergedHash !== cloudHash) {
        await writeSnapshotToCloud(userObj, merged);
      } else {
        lastCloudData = cloudSnap;
        lastSyncedHash = cloudHash;
      }

      // ถ้าข้อมูลเครื่องเปลี่ยนไปจากเดิม -> เขียนลง localStorage แล้วรีเฟรชโมดูล
      const alreadySyncedUid = safeSSGet(SS_SYNCED_UID);
      if (mergedHash !== localHash) {
        applyStorageMap(merged.rawStorage);
        lastLocalHash = mergedHash;
        lastSyncedHash = mergedHash;

        const liveOk = tryLiveReloadModules(merged);
        if (!liveOk && alreadySyncedUid !== userObj.uid) {
          safeSSSet(SS_SYNCED_UID, userObj.uid);
          safeSSSet(SS_PENDING_TOAST, `login:${userObj.displayName}`);
          setTimeout(() => { window.location.reload(); }, 180);
          return;
        }
      }

      safeSSSet(SS_SYNCED_UID, userObj.uid);
      if (showWelcomeToast) {
        showToast(`เข้าสู่ระบบเป็น ${userObj.displayName} เรียบร้อย • ซิงก์ข้อมูลแล้ว`, '#4ade80', 3400);
      }
    } finally {
      isSyncing = false;
      renderBottomBar(true);
    }
  }

  async function saveNow() {
    if (!currentUser) return { ok: false, reason: 'guest' };
    const ready = await ensureFirebaseReady();
    if (!ready.ok || !dbAdapter) return { ok: false, reason: 'no_database' };
    const snap = buildLocalSnapshot();
    const res = await writeSnapshotToCloud(currentUser, snap);
    if (res.ok) lastLocalHash = computeSnapshotHash(snap);
    return res;
  }

  function scheduleAutoSave() {
    if (!currentUser || !dbAdapter) return;
    const snap = buildLocalSnapshot();
    const h = computeSnapshotHash(snap);
    if (h === lastSyncedHash) return;
    lastLocalHash = h;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => { saveNow(); }, CONFIG.saveDebounceMs);
  }

  // ===================== การเข้าสู่ระบบ / ออกจากระบบ Google =====================
  async function startGoogleSignIn() {
    if (isBusy) return;
    isBusy = true;
    renderBottomBar(true);

    try {
      const ready = await ensureFirebaseReady();
      if (!ready.ok) {
        showSetupGuideModal(ready.reason);
        return;
      }

      const fb = window.firebase;
      const provider = new fb.auth.GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });

      safeSSSet(SS_LOGIN_ATTEMPT, '1');

      try {
        await fbAuth.signInWithPopup(provider);
      } catch (err) {
        const code = (err && err.code) || '';
        // ถ้าป๊อปอัปโดนบล็อกบนมือถือ/ซาฟารี ให้สลับเป็นแบบ Redirect อัตโนมัติ
        if (code === 'auth/popup-blocked') {
          showToast('เบราว์เซอร์บล็อกหน้าต่างเด้ง • กำลังสลับเป็นหน้าเข้าสู่ระบบ Google...', '#93c5fd', 3000);
          await fbAuth.signInWithRedirect(provider);
          return;
        }
        safeSSRemove(SS_LOGIN_ATTEMPT);
        if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
          showToast('ยกเลิกการเข้าสู่ระบบ Google แล้ว', 'rgba(255,255,255,0.3)', 2200);
          return;
        }
        showAuthErrorModal(err);
      }
    } finally {
      isBusy = false;
      renderBottomBar(true);
    }
  }

  async function performSignOut(forceSkipSave = false) {
    if (isBusy) return;
    isBusy = true;

    try {
      if (currentUser && !forceSkipSave) {
        const snap = buildLocalSnapshot();
        const saveRes = await writeSnapshotToCloud(currentUser, snap);
        if (!saveRes.ok && saveRes.reason !== 'no_database') {
          // กันกรณีออฟไลน์แล้วเผลอกดออกจน EXP หาย — ให้ผู้ใช้เลือกเอง
          showSignOutConfirmModal(true);
          return;
        }
      }

      clearTimeout(saveTimer);
      safeSSSet(SS_PENDING_TOAST, 'logout');
      clearLocalProgressToGuest();

      if (fbAuth) {
        try { await withTimeout(fbAuth.signOut(), 4000, 'signout_timeout'); } catch (_) {}
      }

      currentUser = null;
      lastCloudData = null;
      lastSyncedHash = '';
      lastLocalHash = '';
      safeLSRemove(LS_AUTO_FILLED_NAME);

      closeModal();
      window.location.reload();
    } finally {
      isBusy = false;
      renderBottomBar(true);
    }
  }

  // ===================== เชื่อมชื่อ Google เข้ากับ online.js =====================
  function isNameInputCandidate(input) {
    if (!input || input.tagName !== 'INPUT') return false;
    const type = (input.type || 'text').toLowerCase();
    if (!['text', 'search', ''].includes(type)) return false;

    const hint = `${input.id || ''} ${input.name || ''} ${input.placeholder || ''} ${input.getAttribute('aria-label') || ''}`.toLowerCase();
    // ห้ามไปแตะช่องรหัสห้อง / ค้นหา / แชท / อีเมล / รหัสผ่าน
    if (/(room|code|ห้อง|รหัส|search|ค้นหา|chat|แชท|msg|message|pass|email|mail)/.test(hint)) return false;
    return /(player.*name|online.*name|nick|user.*name|^name$|ชื่อ)/.test(hint);
  }

  function updateOnlineNameInputs() {
    const activeName = currentUser ? currentUser.displayName : null;
    const prevAuto = safeLSGet(LS_AUTO_FILLED_NAME) || '';
    const containers = ['onlineMenu', 'onlineLobby', 'multiplayerMenu', 'modeMenu'];

    const inputs = new Set();
    containers.forEach((id) => {
      const el = document.getElementById(id);
      if (el) {
        el.querySelectorAll('input').forEach((inp) => {
          if (isNameInputCandidate(inp)) inputs.add(inp);
        });
        ensureOnlineProfileBanner(el);
      }
    });

    // กรณี online.js วางช่องชื่อไว้ด้านนอก container หลัก
    document.querySelectorAll('input[id*="name" i], input[name*="name" i], input[placeholder*="ชื่อ"]').forEach((inp) => {
      if (isNameInputCandidate(inp)) inputs.add(inp);
    });

    inputs.forEach((inp) => {
      const curVal = String(inp.value || '').trim();
      if (activeName) {
        if (!curVal || curVal === prevAuto || /^guest[_-]?\d*$/i.test(curVal) || curVal === getOrCreateGuestName()) {
          if (curVal !== activeName) {
            inp.value = activeName;
            inp.dispatchEvent(new Event('input', { bubbles: true }));
            inp.dispatchEvent(new Event('change', { bubbles: true }));
          }
          safeLSSet(LS_AUTO_FILLED_NAME, activeName);
        }
      } else if (prevAuto && curVal === prevAuto) {
        const g = getOrCreateGuestName();
        inp.value = g;
        inp.dispatchEvent(new Event('input', { bubbles: true }));
        inp.dispatchEvent(new Event('change', { bubbles: true }));
        safeLSRemove(LS_AUTO_FILLED_NAME);
      }
    });
  }

  function ensureOnlineProfileBanner(container) {
    if (!container || container.id === 'modeMenu') return;
    let badge = container.querySelector('.glg-online-badge');
    if (!badge) {
      badge = document.createElement('div');
      badge.className = 'glg-online-badge';
      if (container.firstChild) container.insertBefore(badge, container.firstChild);
      else container.appendChild(badge);
    }

    const sig = currentUser
      ? `u:${currentUser.displayName}:${currentUser.photoURL || ''}`
      : `g:${getOrCreateGuestName()}`;
    if (badge.dataset.glgSig === sig) return;
    badge.dataset.glgSig = sig;
    badge.innerHTML = '';

    if (currentUser) {
      const av = createAvatarElement(currentUser.photoURL, currentUser.displayName, 24);
      const txt = document.createElement('span');
      txt.textContent = `ชื่อบัญชี Google: ${currentUser.displayName}`;
      badge.classList.remove('glg-online-guest');
      badge.append(av, txt);
    } else {
      const icon = document.createElement('span');
      icon.className = 'glg-online-dot';
      const txt = document.createElement('span');
      txt.textContent = 'เกสต์ (บัญชีทดลอง) • เล่นกับเพื่อนได้ปกติ (ล็อกอินหน้าหลักเพื่อบันทึกสกิน & EXP)';
      badge.classList.add('glg-online-guest');
      badge.append(icon, txt);
    }
  }

  // ===================== UI CSS (รองรับมือถือทุกรุ่น + แท็บเล็ต) =====================
  function injectStyles() {
    if (document.getElementById('glgStyles')) return;
    const style = document.createElement('style');
    style.id = 'glgStyles';
    style.textContent = `
      /* แถบด้านล่างหน้าเมนูหลัก */
      #glgBottomBar {
        position: fixed;
        left: 50%;
        bottom: max(12px, env(safe-area-inset-bottom));
        transform: translateX(-50%);
        z-index: 9010;
        display: none;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        width: fit-content;
        min-width: min(300px, calc(100vw - 16px));
        max-width: min(680px, calc(100vw - 16px));
        padding: 9px 13px;
        border-radius: 13px;
        border: 1.5px solid rgba(255, 255, 255, 0.3);
        background: rgba(18, 17, 22, 0.88);
        backdrop-filter: blur(12px);
        -webkit-backdrop-filter: blur(12px);
        box-shadow: 0 10px 28px rgba(0, 0, 0, 0.58), inset 0 1px 0 rgba(255, 255, 255, 0.12);
        color: #f8fafc;
        font-family: system-ui, -apple-system, 'Segoe UI', sans-serif;
        box-sizing: border-box;
        user-select: none;
        -webkit-user-select: none;
        -webkit-tap-highlight-color: transparent;
      }
      #glgBottomBar.glg-visible {
        display: flex;
      }
      #glgBottomBar.glg-signed-in {
        cursor: pointer;
        border-color: rgba(134, 239, 172, 0.52);
        transition: border-color 0.15s, transform 0.08s, filter 0.15s;
      }
      #glgBottomBar.glg-signed-in:hover {
        filter: brightness(1.08);
        border-color: rgba(187, 247, 208, 0.8);
      }
      #glgBottomBar.glg-signed-in:active {
        transform: translateX(-50%) scale(0.985);
      }

      .glg-bar-left {
        display: flex;
        align-items: center;
        gap: 9px;
        min-width: 0;
        flex: 1 1 auto;
      }
      .glg-avatar {
        width: 38px;
        height: 38px;
        border-radius: 50%;
        object-fit: cover;
        flex-shrink: 0;
        border: 1.5px solid rgba(255, 255, 255, 0.5);
        background: #27272a;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        color: #e2e8f0;
        font-weight: 800;
        font-size: 15px;
        overflow: hidden;
      }
      .glg-avatar img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        display: block;
      }
      .glg-info {
        display: flex;
        flex-direction: column;
        gap: 3px;
        min-width: 0;
        flex: 1 1 auto;
      }
      .glg-name-row {
        display: flex;
        align-items: center;
        gap: 6px;
        min-width: 0;
      }
      .glg-name {
        font-size: 13.5px;
        font-weight: 800;
        color: #ffffff;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        max-width: 100%;
      }
      .glg-status-pill {
        flex-shrink: 0;
        font-size: 10px;
        font-weight: 800;
        padding: 1px 6px;
        border-radius: 999px;
        background: rgba(100, 116, 139, 0.35);
        border: 1px solid rgba(148, 163, 184, 0.45);
        color: #e2e8f0;
      }
      .glg-status-pill.glg-ok {
        background: rgba(22, 163, 74, 0.28);
        border-color: rgba(74, 222, 128, 0.55);
        color: #bbf7d0;
      }
      .glg-sub-text {
        font-size: 11px;
        line-height: 1.25;
        color: rgba(226, 232, 240, 0.78);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .glg-chips {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 4px;
        min-width: 0;
      }
      .glg-chip {
        display: inline-flex;
        align-items: center;
        padding: 1.5px 7px;
        border-radius: 999px;
        font-size: 10.5px;
        font-weight: 700;
        background: rgba(255, 255, 255, 0.08);
        border: 1px solid rgba(255, 255, 255, 0.16);
        color: #f1f5f9;
        white-space: nowrap;
        max-width: 170px;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .glg-chip.glg-chip-xmas {
        background: rgba(185, 28, 28, 0.34);
        border-color: rgba(252, 165, 165, 0.45);
        color: #fee2e2;
      }

      /* ปุ่มเข้าสู่ระบบ Google */
      .glg-google-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 7px;
        height: 38px;
        padding: 0 13px;
        border-radius: 9px;
        border: 1px solid rgba(255, 255, 255, 0.85);
        background: linear-gradient(180deg, #ffffff 0%, #eef2f6 100%);
        color: #1f2937;
        font-family: inherit;
        font-size: 12.5px;
        font-weight: 800;
        white-space: nowrap;
        flex-shrink: 0;
        cursor: pointer;
        box-shadow: 0 3px 10px rgba(0, 0, 0, 0.4);
        transition: filter 0.14s, transform 0.08s;
      }
      .glg-google-btn:hover { filter: brightness(0.96); }
      .glg-google-btn:active { transform: scale(0.96); }
      .glg-google-btn:disabled { opacity: 0.65; cursor: wait; }

      .glg-logout-hint {
        flex-shrink: 0;
        font-size: 11px;
        font-weight: 800;
        padding: 5px 9px;
        border-radius: 8px;
        border: 1px solid rgba(252, 165, 165, 0.42);
        background: rgba(127, 29, 29, 0.42);
        color: #fecaca;
        white-space: nowrap;
      }

      /* ป้ายโปรไฟล์ที่ไปแสดงในหน้า online.js */
      .glg-online-badge {
        display: flex;
        align-items: center;
        gap: 8px;
        max-width: 100%;
        padding: 6px 11px;
        margin: 0 auto 8px;
        border-radius: 10px;
        border: 1px solid rgba(74, 222, 128, 0.45);
        background: rgba(20, 46, 30, 0.72);
        color: #dcfce7;
        font-size: 12px;
        font-weight: 700;
        font-family: system-ui, -apple-system, sans-serif;
        box-sizing: border-box;
      }
      .glg-online-badge.glg-online-guest {
        border-color: rgba(148, 163, 184, 0.4);
        background: rgba(30, 32, 40, 0.72);
        color: #e2e8f0;
      }
      .glg-online-dot {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background: #94a3b8;
        flex-shrink: 0;
      }

      /* หน้าต่างยืนยันออกจากระบบ / แจ้งเตือน */
      #glgModalOverlay {
        position: fixed;
        inset: 0;
        z-index: 100020;
        display: none;
        align-items: center;
        justify-content: center;
        padding: 16px;
        background: rgba(6, 7, 10, 0.68);
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
        box-sizing: border-box;
        font-family: system-ui, -apple-system, 'Segoe UI', sans-serif;
      }
      #glgModalOverlay.glg-open {
        display: flex;
        animation: glgFadeIn 0.16s ease-out;
      }
      @keyframes glgFadeIn {
        from { opacity: 0; }
        to { opacity: 1; }
      }
      .glg-modal {
        width: 100%;
        max-width: 390px;
        max-height: calc(100dvh - 32px);
        overflow-y: auto;
        padding: 20px 18px 16px;
        border-radius: 15px;
        border: 1.5px solid rgba(255, 255, 255, 0.24);
        background: rgba(24, 21, 24, 0.96);
        box-shadow: 0 20px 46px rgba(0, 0, 0, 0.65);
        color: #f8fafc;
        box-sizing: border-box;
      }
      .glg-modal-head {
        display: flex;
        align-items: center;
        gap: 10px;
        margin-bottom: 10px;
      }
      .glg-modal-title {
        margin: 0;
        font-size: 18px;
        font-weight: 900;
        color: #ffffff;
      }
      .glg-modal-body {
        margin: 0 0 14px;
        font-size: 13.5px;
        line-height: 1.55;
        color: rgba(226, 232, 240, 0.88);
      }
      .glg-modal-warn {
        padding: 9px 11px;
        border-radius: 9px;
        margin-bottom: 12px;
        border: 1px solid rgba(250, 204, 21, 0.45);
        background: rgba(113, 63, 18, 0.35);
        color: #fef08a;
        font-size: 12px;
        line-height: 1.45;
      }
      .glg-modal-actions {
        display: flex;
        gap: 9px;
        justify-content: flex-end;
      }
      .glg-mbtn {
        flex: 1 1 0;
        height: 41px;
        border-radius: 9px;
        border: 1.5px solid rgba(255, 255, 255, 0.3);
        font-family: inherit;
        font-size: 14px;
        font-weight: 800;
        color: #ffffff;
        cursor: pointer;
        transition: filter 0.14s, transform 0.08s;
      }
      .glg-mbtn:hover { filter: brightness(1.1); }
      .glg-mbtn:active { transform: scale(0.97); }
      .glg-mbtn-cancel {
        background: linear-gradient(180deg, #4b5059 0%, #343840 100%);
      }
      .glg-mbtn-confirm {
        background: linear-gradient(180deg, #b91c1c 0%, #881313 100%);
        border-color: rgba(252, 165, 165, 0.65);
      }
      .glg-mbtn-ok {
        background: linear-gradient(180deg, #2563eb 0%, #1d4ed8 100%);
        border-color: rgba(191, 219, 254, 0.65);
      }

      /* Toast */
      #glgToast {
        position: fixed;
        top: max(18px, env(safe-area-inset-top));
        left: 50%;
        transform: translateX(-50%);
        z-index: 100040;
        display: none;
        padding: 9px 16px;
        border-radius: 10px;
        background: rgba(16, 18, 24, 0.95);
        border: 1.5px solid rgba(255, 255, 255, 0.32);
        color: #f8fafc;
        font-size: 13px;
        font-weight: 700;
        font-family: system-ui, -apple-system, sans-serif;
        box-shadow: 0 10px 26px rgba(0, 0, 0, 0.56);
        pointer-events: none;
        text-align: center;
        max-width: calc(100vw - 24px);
        box-sizing: border-box;
      }
      #glgToast.glg-show { display: block; }

      /* รองรับมือถือจอเล็กแนวตั้ง (320px–520px) */
      @media (max-width: 520px) {
        #glgBottomBar {
          width: calc(100vw - 14px);
          max-width: calc(100vw - 14px);
          min-width: 0;
          padding: 8px 9px;
          gap: 7px;
          bottom: max(8px, env(safe-area-inset-bottom));
        }
        .glg-avatar {
          width: 34px;
          height: 34px;
          font-size: 13px;
        }
        .glg-name { font-size: 12.5px; }
        .glg-sub-text {
          white-space: normal;
          font-size: 10px;
        }
        .glg-google-btn {
          height: 34px;
          padding: 0 10px;
          font-size: 11.5px;
          gap: 5px;
        }
        .glg-chip {
          font-size: 9.5px;
          padding: 1px 6px;
          max-width: 128px;
        }
        .glg-logout-hint {
          padding: 4px 7px;
          font-size: 10px;
        }
      }

      /* รองรับมือถือแนวนอนที่ความสูงน้อย (ไม่ทับปุ่ม PLAY / EXIT) */
      @media (max-height: 480px) {
        #glgBottomBar {
          bottom: max(6px, env(safe-area-inset-bottom));
          padding: 5px 10px;
          border-radius: 10px;
          max-width: min(640px, calc(100vw - 18px));
        }
        .glg-avatar { width: 28px; height: 28px; font-size: 12px; }
        .glg-name { font-size: 12px; }
        .glg-sub-text { font-size: 10px; }
        .glg-google-btn { height: 30px; padding: 0 10px; font-size: 11.5px; }
        .glg-chip { font-size: 9.5px; padding: 1px 6px; }
      }
    `;
    document.head.appendChild(style);
  }

  // ===================== สร้าง Avatar element (กันรูปเสีย) =====================
  function createAvatarElement(photoURL, displayName, sizePx) {
    const wrap = document.createElement('div');
    wrap.className = 'glg-avatar';
    if (sizePx) {
      wrap.style.width = `${sizePx}px`;
      wrap.style.height = `${sizePx}px`;
      wrap.style.fontSize = `${Math.max(11, Math.round(sizePx * 0.42))}px`;
    }

    const fallbackText = () => {
      wrap.innerHTML = '';
      if (displayName) {
        wrap.textContent = String(displayName).trim().charAt(0).toUpperCase() || 'G';
      } else {
        wrap.innerHTML = GUEST_SVG;
      }
    };

    if (isSafeHttpUrl(photoURL)) {
      const img = document.createElement('img');
      img.src = photoURL;
      img.alt = displayName || 'Google Profile';
      img.referrerPolicy = 'no-referrer';
      img.onerror = fallbackText;
      wrap.appendChild(img);
    } else {
      fallbackText();
    }
    return wrap;
  }

  // ===================== สร้าง & อัปเดตแถบด้านล่าง =====================
  function ensureBottomBar() {
    if (bottomBarEl) return bottomBarEl;
    injectStyles();

    bottomBarEl = document.createElement('div');
    bottomBarEl.id = 'glgBottomBar';

    const playBtn = document.querySelector('#mainMenu button, #mainMenu [role="button"]');
    if (playBtn) {
      const cs = window.getComputedStyle(playBtn);
      if (cs.fontFamily) bottomBarEl.style.fontFamily = cs.fontFamily;
    }

    ['pointerdown', 'touchstart'].forEach((ev) => {
      bottomBarEl.addEventListener(ev, (e) => e.stopPropagation(), { passive: true });
    });

    bottomBarEl.addEventListener('click', (e) => {
      e.stopPropagation();
      if (currentUser) {
        showSignOutConfirmModal(false);
      }
    });

    document.body.appendChild(bottomBarEl);
    return bottomBarEl;
  }

  function renderBottomBar(force = false) {
    const bar = ensureBottomBar();
    const visible = isMainMenuVisible();
    bar.classList.toggle('glg-visible', visible);
    if (!visible) return;

    const sum = buildSummaryLabels();
    const sig = currentUser
      ? `in|${currentUser.uid}|${currentUser.displayName}|${currentUser.photoURL || ''}|${sum.exp}|${sum.level}|${sum.outfitText}|${sum.houseText}|${sum.discText}|${sum.unlockedCount}|${isSyncing ? 1 : 0}|${isBusy ? 1 : 0}`
      : `out|${isBusy ? 1 : 0}|${sum.exp}|${sum.level}`;

    if (!force && sig === lastBarSignature) return;
    lastBarSignature = sig;

    bar.innerHTML = '';

    if (!currentUser) {
      bar.classList.remove('glg-signed-in');
      bar.removeAttribute('role');
      bar.removeAttribute('title');

      const left = document.createElement('div');
      left.className = 'glg-bar-left';
      left.appendChild(createAvatarElement(null, ''));

      const info = document.createElement('div');
      info.className = 'glg-info';

      const nameRow = document.createElement('div');
      nameRow.className = 'glg-name-row';
      const nm = document.createElement('span');
      nm.className = 'glg-name';
      nm.textContent = 'เกสต์ (บัญชีทดลอง)';
      nameRow.appendChild(nm);

      const sub = document.createElement('div');
      sub.className = 'glg-sub-text';
      sub.textContent = 'เล่น Wi-Fi / กับเพื่อนได้ปกติ • ล็อกอินเพื่อเก็บ EXP และสกิน';
      info.append(nameRow, sub);
      left.appendChild(info);

      const loginBtn = document.createElement('button');
      loginBtn.type = 'button';
      loginBtn.className = 'glg-google-btn';
      loginBtn.id = 'glgSignInBtn';
      loginBtn.disabled = isBusy;
      loginBtn.innerHTML = `${GOOGLE_SVG}<span>${isBusy ? 'กำลังเปิด...' : 'เข้าสู่ระบบ'}</span>`;
      loginBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        e.preventDefault();
        startGoogleSignIn();
      });

      bar.append(left, loginBtn);
      return;
    }

    // สถานะเข้าสู่ระบบ Google แล้ว — กดที่แถบด้านล่างเพื่อขึ้นถามออกจากระบบ
    bar.classList.add('glg-signed-in');
    bar.setAttribute('role', 'button');
    bar.setAttribute('title', 'แตะเพื่อออกจากระบบ Google');

    const left = document.createElement('div');
    left.className = 'glg-bar-left';
    left.appendChild(createAvatarElement(currentUser.photoURL, currentUser.displayName));

    const info = document.createElement('div');
    info.className = 'glg-info';

    const nameRow = document.createElement('div');
    nameRow.className = 'glg-name-row';

    const nm = document.createElement('span');
    nm.className = 'glg-name';
    nm.textContent = currentUser.displayName;

    const pill = document.createElement('span');
    pill.className = 'glg-status-pill glg-ok';
    pill.textContent = isSyncing ? 'กำลังซิงก์...' : 'Google';

    nameRow.append(nm, pill);

    const chips = document.createElement('div');
    chips.className = 'glg-chips';

    const chipXmas = document.createElement('span');
    chipXmas.className = 'glg-chip glg-chip-xmas';
    chipXmas.textContent = `🎄 ${sum.expText}`;

    const chipSkin = document.createElement('span');
    chipSkin.className = 'glg-chip';
    chipSkin.textContent = `👕 ${sum.outfitText}`;

    const chipHouse = document.createElement('span');
    chipHouse.className = 'glg-chip';
    chipHouse.textContent = `🏠 ${sum.houseText}`;

    const chipDisc = document.createElement('span');
    chipDisc.className = 'glg-chip';
    chipDisc.textContent = `🎵 ${sum.discText}`;

    const chipOwned = document.createElement('span');
    chipOwned.className = 'glg-chip';
    chipOwned.textContent = `สกิน ${sum.unlockedCount}`;

    chips.append(chipXmas, chipSkin, chipHouse, chipDisc, chipOwned);
    info.append(nameRow, chips);
    left.appendChild(info);

    const hint = document.createElement('span');
    hint.className = 'glg-logout-hint';
    hint.textContent = 'ออก';

    bar.append(left, hint);
  }

  // ===================== Modal ยืนยันออกจากระบบ & แจ้งเตือน =====================
  function ensureModalOverlay() {
    if (modalOverlayEl) return modalOverlayEl;
    injectStyles();
    modalOverlayEl = document.createElement('div');
    modalOverlayEl.id = 'glgModalOverlay';
    ['pointerdown', 'touchstart', 'click', 'wheel'].forEach((ev) => {
      modalOverlayEl.addEventListener(ev, (e) => e.stopPropagation(), { passive: ev === 'wheel' });
    });
    modalOverlayEl.addEventListener('click', (e) => {
      if (e.target === modalOverlayEl) closeModal();
    });
    document.body.appendChild(modalOverlayEl);
    return modalOverlayEl;
  }

  function closeModal() {
    if (!modalOverlayEl) return;
    modalOverlayEl.classList.remove('glg-open');
    modalOverlayEl.innerHTML = '';
    window.__granachiLoginModalOpen = false;
  }

  function showSignOutConfirmModal(saveFailedBefore) {
    const ov = ensureModalOverlay();
    ov.innerHTML = '';
    window.__granachiLoginModalOpen = true;

    const box = document.createElement('div');
    box.className = 'glg-modal';

    const head = document.createElement('div');
    head.className = 'glg-modal-head';
    if (currentUser) head.appendChild(createAvatarElement(currentUser.photoURL, currentUser.displayName, 36));
    const title = document.createElement('h3');
    title.className = 'glg-modal-title';
    title.textContent = 'คุณจะออกสู่ระบบไหม';
    head.appendChild(title);

    const body = document.createElement('p');
    body.className = 'glg-modal-body';
    body.textContent = saveFailedBefore
      ? 'ตอนนี้บันทึกข้อมูลล่าสุดขึ้นบัญชี Google ไม่สำเร็จ (อาจไม่มีอินเทอร์เน็ตหรือยังไม่ได้เปิดสิทธิ์ฐานข้อมูล) หากออกตอนนี้ EXP ล่าสุดที่ยังไม่ถูกซิงก์อาจหายไป'
      : `หากออกจากบัญชี "${currentUser ? currentUser.displayName : ''}" ข้อมูล EXP คริสต์มาสและสกินในเครื่องนี้จะหายไป (กลับเป็นเกสต์บัญชีทดลอง) แต่ข้อมูลที่บันทึกไว้ในบัญชี Google จะยังอยู่ครบ และจะกลับมาเมื่อเข้าสู่ระบบอีกครั้ง`;

    const actions = document.createElement('div');
    actions.className = 'glg-modal-actions';

    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.className = 'glg-mbtn glg-mbtn-cancel';
    cancelBtn.textContent = 'ยกเลิก';
    cancelBtn.addEventListener('click', closeModal);

    const okBtn = document.createElement('button');
    okBtn.type = 'button';
    okBtn.className = 'glg-mbtn glg-mbtn-confirm';
    okBtn.textContent = saveFailedBefore ? 'ออกโดยไม่บันทึก' : 'ตกลง';
    okBtn.addEventListener('click', async () => {
      okBtn.disabled = true;
      okBtn.textContent = 'กำลังออก...';
      await performSignOut(saveFailedBefore);
    });

    actions.append(cancelBtn, okBtn);
    box.append(head, body, actions);
    ov.appendChild(box);
    ov.classList.add('glg-open');
  }

  function showSetupGuideModal(reason) {
    const ov = ensureModalOverlay();
    ov.innerHTML = '';
    window.__granachiLoginModalOpen = true;

    const box = document.createElement('div');
    box.className = 'glg-modal';

    const title = document.createElement('h3');
    title.className = 'glg-modal-title';
    title.style.marginBottom = '10px';
    title.textContent = 'ยังเปิดหน้าเข้าสู่ระบบ Google ไม่ได้';

    const body = document.createElement('p');
    body.className = 'glg-modal-body';

    const messages = {
      file_protocol: 'Google ไม่อนุญาตให้ล็อกอินผ่านไฟล์ในเครื่อง (file://) กรุณาเปิดเกมผ่านเว็บจริง เช่น Cloudflare Pages (.pages.dev) หรือ http://localhost — ระหว่างนี้เล่นเป็นเกสต์กับเพื่อนได้ตามปกติครับ',
      no_firebase: 'ไม่พบ Firebase (window.firebase) จาก online.js — ถ้า online.js ใช้ Firebase แบบ type="module" ให้ใส่ค่า firebaseConfig ใน window.GRANACHI_FIREBASE_CONFIG ที่ต้นไฟล์ login.js หรือส่งออก window.firebase จาก online.js',
      no_firebase_app: 'พบไฟล์ Firebase แล้ว แต่ยังไม่ได้เรียก initializeApp() — ตรวจสอบลำดับสคริปต์ให้ online.js โหลดก่อน login.js หรือใส่ค่า firebaseConfig ใน CONFIG.firebaseConfig',
      load_auth_failed: 'โหลดโมดูล Firebase Auth ไม่สำเร็จ — กรุณาเช็กอินเทอร์เน็ต หรือเพิ่มสคริปต์ firebase-auth-compat.js ใน index.html',
      load_sdk_failed: 'โหลดสคริปต์ Firebase จากอินเทอร์เน็ตไม่สำเร็จ — เช็กการเชื่อมต่อ Wi-Fi/เน็ต แล้วลองใหม่ครับ',
    };
    body.textContent = messages[reason] || 'เกิดข้อผิดพลาดในการเชื่อมต่อ Firebase';

    const actions = document.createElement('div');
    actions.className = 'glg-modal-actions';
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'glg-mbtn glg-mbtn-ok';
    closeBtn.textContent = 'ตกลง';
    closeBtn.addEventListener('click', closeModal);
    actions.appendChild(closeBtn);

    box.append(title, body, actions);
    ov.appendChild(box);
    ov.classList.add('glg-open');
  }

  function showAuthErrorModal(err) {
    const code = (err && err.code) || '';
    const map = {
      'auth/unauthorized-domain': `โดเมน "${window.location.hostname}" ยังไม่ได้รับอนุญาตใน Firebase Console — เข้าไปที่ Authentication > Settings > Authorized domains แล้วเพิ่มโดเมนนี้ครับ`,
      'auth/operation-not-allowed': 'ยังไม่ได้เปิดใช้งาน Google Sign-In ใน Firebase Console — เข้าไปที่ Authentication > Sign-in method > เปิด Google ครับ',
      'auth/operation-not-supported-in-this-environment': 'สภาพแวดล้อมนี้ไม่รองรับการล็อกอิน Google โดยตรง (เช่น เปิดผ่าน file:// หรือ WebView ในแอป) ลองเปิดผ่านเบราว์เซอร์ Chrome หรือ Safari ครับ',
      'auth/network-request-failed': 'เชื่อมต่ออินเทอร์เน็ตไม่ได้ — ยังเล่นโหมดเกสต์กับเพื่อนใน Wi-Fi ได้ตามปกติครับ',
    };
    const msg = map[code] || `เข้าสู่ระบบไม่สำเร็จ (${code || (err && err.message) || 'unknown'})`;

    const ov = ensureModalOverlay();
    ov.innerHTML = '';
    window.__granachiLoginModalOpen = true;

    const box = document.createElement('div');
    box.className = 'glg-modal';

    const title = document.createElement('h3');
    title.className = 'glg-modal-title';
    title.style.marginBottom = '10px';
    title.textContent = 'เข้าสู่ระบบ Google ไม่สำเร็จ';

    const body = document.createElement('p');
    body.className = 'glg-modal-body';
    body.textContent = msg;

    const actions = document.createElement('div');
    actions.className = 'glg-modal-actions';
    const okBtn = document.createElement('button');
    okBtn.type = 'button';
    okBtn.className = 'glg-mbtn glg-mbtn-ok';
    okBtn.textContent = 'ตกลง';
    okBtn.addEventListener('click', closeModal);
    actions.appendChild(okBtn);

    box.append(title, body, actions);
    ov.appendChild(box);
    ov.classList.add('glg-open');
  }

  // ===================== เริ่มทำงาน & ดักเหตุการณ์ =====================
  function consumePendingToast() {
    const t = safeSSGet(SS_PENDING_TOAST);
    if (!t) return;
    safeSSRemove(SS_PENDING_TOAST);
    if (t === 'logout') {
      showToast('ออกสู่ระบบแล้ว • EXP ถูกรีเซ็ตกลับเป็นเกสต์บัญชีทดลอง', '#93c5fd', 3600);
    } else if (t.startsWith('login:')) {
      const name = t.slice(6);
      showToast(`เข้าสู่ระบบเป็น ${name} แล้ว • คืนค่า EXP และสกินครบ`, '#4ade80', 3600);
    }
  }

  ensureBottomBar();
  renderBottomBar(true);
  consumePendingToast();

  // เชื่อม Firebase แบบไม่บล็อกหน้าเกม
  ensureFirebaseReady().then((res) => {
    if (!res.ok) {
      // ลองใหม่เบาๆ เผื่อ online.js มาโหลดทีหลัง
      setTimeout(() => { ensureFirebaseReady(); }, 1800);
    }
  });

  window.addEventListener('granachi-skin-changed', () => {
    renderBottomBar(false);
    scheduleAutoSave();
  });

  window.addEventListener('granachi-christmas-changed', () => {
    renderBottomBar(false);
    scheduleAutoSave();
  });

  window.addEventListener('storage', () => {
    renderBottomBar(false);
    scheduleAutoSave();
  });

  window.addEventListener('beforeunload', () => {
    if (currentUser && dbAdapter) {
      const snap = buildLocalSnapshot();
      if (computeSnapshotHash(snap) !== lastSyncedHash) {
        writeSnapshotToCloud(currentUser, snap);
      }
    }
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && currentUser && dbAdapter) {
      saveNow();
    }
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modalOverlayEl && modalOverlayEl.classList.contains('glg-open')) {
      closeModal();
    }
  });

  // ตรวจจับการเปิด/ปิดหน้าเมนูหลัก และอัปเดตชื่อลง online.js
  setInterval(() => {
    renderBottomBar(false);
    updateOnlineNameInputs();
  }, 260);

  // ตรวจจับการเปลี่ยน localStorage เงียบๆ จาก christmas.js / skin.js เพื่อบันทึกขึ้นบัญชี Google อัตโนมัติ
  setInterval(() => {
    if (!currentUser || !dbAdapter) return;
    const snap = buildLocalSnapshot();
    const h = computeSnapshotHash(snap);
    if (h !== lastSyncedHash) {
      lastLocalHash = h;
      scheduleAutoSave();
    }
  }, CONFIG.autoSyncIntervalMs);

  // ปิดไว้ให้ทุกไฟล์เรียกใช้ร่วมกันได้
  window.GranachiLogin = {
    __initialized: true,
    signIn: startGoogleSignIn,
    signOutPrompt: () => showSignOutConfirmModal(false),
    signOutNow: (skipSave) => performSignOut(!!skipSave),
    saveNow,
    getUser: () => currentUser,
    isLoggedIn: () => !!currentUser,
    isGuest: () => !currentUser,
    getPlayerName: getActivePlayerName,
    getProfile: getPublicProfile,
    getFirebaseAuth: () => fbAuth,
    getDatabaseType: () => (dbAdapter ? dbAdapter.type : null),
    refreshUI: () => {
      renderBottomBar(true);
      updateOnlineNameInputs();
    },
    getDebugInfo() {
      return {
        isLoggedIn: !!currentUser,
        displayName: getActivePlayerName(),
        firebaseReady: !!fbAuth,
        databaseType: dbAdapter ? dbAdapter.type : null,
        trackedKeys: Object.keys(readTrackedStorage()),
        summary: buildSummaryLabels(),
        barVisible: !!(bottomBarEl && bottomBarEl.classList.contains('glg-visible')),
      };
    },
  };
})();