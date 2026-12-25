/* =========================================================================
 * christmas.js — Winter Snow Event 2026 (แบบแยกไฟล์ ไม่ต้องแก้ game.js)
 *
 * เชื่อมต่ออัตโนมัติ:
 * - เชื่อมกับ game.js เอง เพื่อจับการชนะออกจากบ้าน (Easy/Normal/Hard/Extreme)
 * - เชื่อมกับ skin.js เอง เพื่อส่งของรางวัลที่กดรับเข้าคลังสกินอย่างปลอดภัย
 *   (ถ้ายังไม่ได้โหลด skin.js จะบันทึกรอไว้ใน storage กลางที่ตรวจสอบความถูกต้องได้)
 *
 * หมายเหตุเรื่องไฟล์เพลงถาวร:
 * - ระบบแผ่นเสียงถาวรจะอยู่ที่ skin.js (song/BGM_Christmas.mp3) เพื่อเก็บไว้ได้ตลอดไป
 *   แม้ลบ christmas.js หลังจบอีเวนต์
 * - ในหน้าอีเวนต์นี้ จะเรียกผ่าน skin.js ถ้ามี หรือเล่น preview ชั่วคราวระหว่างเปิดหน้านี้อยู่เท่านั้น
 * ========================================================================= */
(function () {
  'use strict';

  if (window.GranachiChristmas && window.GranachiChristmas.__initialized) return;

  // ===================== ตั้งค่าอีเวนต์ =====================
  const CFG = {
    EVENT_NAME: 'Winter Snow Event 2026',
    EVENT_BUTTON_TEXT: 'christmas',
    MAX_LEVEL: 50,
    EXP_PER_LEVEL_STEP: 100, // Lv.1 = 100, Lv.2 = 200, Lv.3 = 300 ... Lv.L = L * 100
    BG_PATH: 'texture/BG_Christmas.jpg',
    PREVIEW_BGM_PATH: 'song/BGM_Christmas.mp3', // ใช้พรีวิวเฉพาะตอน skin.js ยังไม่โหลด
    PREVIEW_BGM_VOLUME: 0.72,
    BLUR_PX: 11,
    EVENT_START_ISO: '2026-12-24T20:00:00+07:00',
    TARGET_LABEL: '24 ธ.ค. 2026 • 20:00 น.',

    EXP_BY_DIFFICULTY: {
      easy: 10,
      normal: 30,
      hard: 50,
      extreme: 100,
    },

    // คีย์จัดเก็บข้อมูลและ Salt ร่วมกับ skin.js (ป้องกันการแก้ค่าเองใน DevTools)
    STORAGE_KEY: 'granachi_winter_snow_2026_v1',
    SHARED_INVENTORY_KEY: 'granachi_skin_inventory_v1',
    INTEGRITY_SALT: 'GRN_2026_WSE_SALT_#91X',
    ONLINE_PROBE_URL: 'https://www.gstatic.com/generate_204',
    ONLINE_CACHE_MS: 15000,
  };

  // ===================== รายการของรางวัลประจำเลเวล =====================
  // หากต้องการใช้ภาพ PNG/JPG ที่โหลดเอง ให้ใส่ path ในช่อง iconUrl ได้เลย เช่น 'texture/xmas_shirt.png'
  const REWARDS = {
    5: {
      level: 5,
      itemId: 'xmas_shirt',
      category: 'character',
      slot: 'shirt',
      name: 'เสื้อคริสต์มาส',
      sub: 'ลายถักคริสต์มาส',
      iconUrl: '',
      svg: `
        <svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <defs>
            <linearGradient id="gxShirtRed" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#dc2626"/>
              <stop offset="100%" stop-color="#8b141b"/>
            </linearGradient>
            <linearGradient id="gxShirtGreen" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#1f8a4c"/>
              <stop offset="100%" stop-color="#125530"/>
            </linearGradient>
          </defs>
          <path d="M36 22 L48 16 Q60 25 72 16 L84 22 L106 42 L92 58 L81 48 L81 102 L39 102 L39 48 L28 58 L14 42 Z"
                fill="url(#gxShirtRed)" stroke="#ffe5e5" stroke-opacity="0.5" stroke-width="2" stroke-linejoin="round"/>
          <rect x="39" y="53" width="42" height="17" fill="url(#gxShirtGreen)"/>
          <rect x="39" y="51" width="42" height="4" fill="#f8fafc"/>
          <rect x="39" y="69" width="42" height="4" fill="#f8fafc"/>
          <path d="M40 59 L45 64 L50 59 L55 64 L60 59 L65 64 L70 59 L75 64 L80 59"
                fill="none" stroke="#facc15" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
          <g fill="#ffffff" opacity="0.95">
            <circle cx="60" cy="38" r="3"/><circle cx="52" cy="40" r="2"/><circle cx="68" cy="40" r="2"/>
            <path d="M60 80 L60 92 M54 86 L66 86 M56 82 L64 90 M64 82 L56 90" stroke="#fff7ed" stroke-width="2" stroke-linecap="round"/>
            <circle cx="48" cy="86" r="2.2"/><circle cx="72" cy="86" r="2.2"/>
          </g>
          <path d="M46 18 Q60 29 74 18" fill="none" stroke="#f8fafc" stroke-width="4.5" stroke-linecap="round"/>
          <rect x="39" y="96" width="42" height="6" rx="2" fill="#f8fafc" opacity="0.92"/>
          <path d="M24 52 L17 45" stroke="#f8fafc" stroke-width="4" stroke-linecap="round"/>
          <path d="M96 52 L103 45" stroke="#f8fafc" stroke-width="4" stroke-linecap="round"/>
        </svg>`,
    },
    15: {
      level: 15,
      itemId: 'xmas_house_theme',
      category: 'house',
      slot: 'theme',
      name: 'ธีมบ้านคริสต์มาส',
      sub: 'สโนว์แมน & ของตกแต่ง',
      iconUrl: '',
      svg: `
        <svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <defs>
            <linearGradient id="gxSky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#172554"/>
              <stop offset="100%" stop-color="#1e3a5f"/>
            </linearGradient>
            <linearGradient id="gxWood" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#8b5a3c"/>
              <stop offset="100%" stop-color="#5c3621"/>
            </linearGradient>
          </defs>
          <rect x="10" y="12" width="100" height="96" rx="14" fill="url(#gxSky)" stroke="#93c5fd" stroke-opacity="0.35" stroke-width="2"/>
          <rect x="10" y="88" width="100" height="20" rx="6" fill="#e2e8f0"/>
          <rect x="26" y="49" width="54" height="44" rx="2" fill="url(#gxWood)" stroke="#3e2415" stroke-width="1.5"/>
          <path d="M18 52 L53 24 L88 52 Z" fill="#b91c1c" stroke="#f8fafc" stroke-width="2" stroke-linejoin="round"/>
          <path d="M19 52 Q36 44 53 28 Q70 44 87 52" fill="none" stroke="#f8fafc" stroke-width="4.5" stroke-linecap="round"/>
          <rect x="33" y="58" width="13" height="13" rx="2" fill="#fde68a" stroke="#451a03" stroke-width="1.5"/>
          <rect x="61" y="58" width="13" height="13" rx="2" fill="#fde68a" stroke="#451a03" stroke-width="1.5"/>
          <rect x="47" y="72" width="12" height="21" rx="2" fill="#7c2d12" stroke="#facc15" stroke-width="1.4"/>
          <circle cx="53" cy="80" r="3" fill="#16a34a" stroke="#ef4444" stroke-width="1"/>
          <g>
            <circle cx="29" cy="54" r="2.2" fill="#facc15"/>
            <circle cx="40" cy="56" r="2.2" fill="#ef4444"/>
            <circle cx="53" cy="57" r="2.2" fill="#22c55e"/>
            <circle cx="66" cy="56" r="2.2" fill="#38bdf8"/>
            <circle cx="77" cy="54" r="2.2" fill="#facc15"/>
          </g>
          <g transform="translate(89, 76)">
            <circle cx="0" cy="11" r="10" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1"/>
            <circle cx="0" cy="-2" r="7" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1"/>
            <circle cx="-2.4" cy="-3.5" r="1.1" fill="#0f172a"/>
            <circle cx="2.4" cy="-3.5" r="1.1" fill="#0f172a"/>
            <path d="M0 -1 L6 0.4 L0 1.6 Z" fill="#f97316"/>
            <rect x="-5.5" y="4" width="11" height="3" rx="1" fill="#dc2626"/>
            <rect x="-5" y="-11" width="10" height="4" rx="1" fill="#1e293b"/>
            <rect x="-3.2" y="-15" width="6.4" height="5" fill="#1e293b"/>
          </g>
          <g fill="#ffffff" opacity="0.9">
            <circle cx="24" cy="24" r="2"/><circle cx="88" cy="26" r="1.8"/><circle cx="96" cy="40" r="1.5"/>
          </g>
        </svg>`,
    },
    25: {
      level: 25,
      itemId: 'xmas_santa_mask',
      category: 'character',
      slot: 'mask',
      name: 'หน้ากากซานต้า',
      sub: 'หน้ากากพร้อมหนวด',
      iconUrl: '',
      svg: `
        <svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <defs>
            <linearGradient id="gxBeard" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#ffffff"/>
              <stop offset="100%" stop-color="#cbd5e1"/>
            </linearGradient>
            <linearGradient id="gxSkinMask" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#fcd9bd"/>
              <stop offset="100%" stop-color="#f1b58e"/>
            </linearGradient>
          </defs>
          <path d="M24 34 Q60 18 96 34 L96 60 Q96 76 60 76 Q24 76 24 60 Z"
                fill="url(#gxSkinMask)" stroke="#e5a078" stroke-width="2"/>
          <path d="M22 49 Q16 74 30 92 Q44 108 60 108 Q76 108 90 92 Q104 74 98 49 Q88 64 76 64 Q68 64 60 58 Q52 64 44 64 Q32 64 22 49 Z"
                fill="url(#gxBeard)" stroke="#94a3b8" stroke-width="1.5" stroke-linejoin="round"/>
          <ellipse cx="44" cy="45" rx="6.5" ry="5" fill="#1e293b"/>
          <ellipse cx="76" cy="45" rx="6.5" ry="5" fill="#1e293b"/>
          <path d="M35 35 Q44 29 53 36" fill="none" stroke="#f8fafc" stroke-width="5" stroke-linecap="round"/>
          <path d="M67 36 Q76 29 85 35" fill="none" stroke="#f8fafc" stroke-width="5" stroke-linecap="round"/>
          <circle cx="38" cy="54" r="5" fill="#f87171" opacity="0.45"/>
          <circle cx="82" cy="54" r="5" fill="#f87171" opacity="0.45"/>
          <path d="M60 61 Q44 54 34 67 Q44 73 59 68 Q75 73 86 67 Q76 54 60 61 Z"
                fill="#ffffff" stroke="#94a3b8" stroke-width="1.5" stroke-linejoin="round"/>
          <circle cx="60" cy="55" r="7.5" fill="#ef4444" stroke="#991b1b" stroke-width="1.2"/>
          <circle cx="57.5" cy="52.5" r="2.2" fill="#fecaca" opacity="0.85"/>
        </svg>`,
    },
    35: {
      level: 35,
      itemId: 'xmas_santa_hat',
      category: 'character',
      slot: 'hat',
      name: 'หมวกคริสต์มาส',
      sub: 'หมวกซานต้าสีแดง',
      iconUrl: '',
      svg: `
        <svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <defs>
            <linearGradient id="gxHatRed" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#ef4444"/>
              <stop offset="55%" stop-color="#c81e1e"/>
              <stop offset="100%" stop-color="#7f1d1d"/>
            </linearGradient>
            <linearGradient id="gxHatFur" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#ffffff"/>
              <stop offset="100%" stop-color="#cbd5e1"/>
            </linearGradient>
          </defs>
          <path d="M22 80 Q28 24 68 24 Q90 24 98 62 L85 66 Q79 44 64 44 Q58 44 56 48 Q75 62 84 80 Z"
                fill="url(#gxHatRed)" stroke="#fca5a5" stroke-opacity="0.45" stroke-width="2" stroke-linejoin="round"/>
          <path d="M36 68 Q46 39 67 34" fill="none" stroke="#ffffff" stroke-opacity="0.28" stroke-width="4" stroke-linecap="round"/>
          <rect x="14" y="74" width="76" height="22" rx="11" fill="url(#gxHatFur)" stroke="#94a3b8" stroke-width="1.5"/>
          <circle cx="96" cy="68" r="12" fill="url(#gxHatFur)" stroke="#94a3b8" stroke-width="1.5"/>
          <circle cx="92" cy="64" r="3" fill="#ffffff" opacity="0.9"/>
        </svg>`,
    },
    45: {
      level: 45,
      itemId: 'xmas_menu_disc',
      category: 'music',
      slot: 'disc',
      name: 'แผ่นเพลงคริสต์มาส',
      sub: 'เพลงหน้าเมนูหลัก',
      iconUrl: '',
      svg: `
        <svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <defs>
            <linearGradient id="gxDiscMetal" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#475569"/>
              <stop offset="28%" stop-color="#e2e8f0"/>
              <stop offset="52%" stop-color="#334155"/>
              <stop offset="76%" stop-color="#93c5fd"/>
              <stop offset="100%" stop-color="#1e293b"/>
            </linearGradient>
            <radialGradient id="gxDiscLabel" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stop-color="#dc2626"/>
              <stop offset="100%" stop-color="#7f1d1d"/>
            </radialGradient>
          </defs>
          <circle cx="60" cy="60" r="46" fill="url(#gxDiscMetal)" stroke="#f8fafc" stroke-opacity="0.7" stroke-width="2.2"/>
          <circle cx="60" cy="60" r="39" fill="none" stroke="#ffffff" stroke-opacity="0.22" stroke-width="1"/>
          <circle cx="60" cy="60" r="33" fill="none" stroke="#0f172a" stroke-opacity="0.25" stroke-width="1.5"/>
          <path d="M60 60 L27 28 A46 46 0 0 1 52 15 Z" fill="#fef08a" opacity="0.28"/>
          <path d="M60 60 L92 92 A46 46 0 0 1 68 105 Z" fill="#f472b6" opacity="0.24"/>
          <circle cx="60" cy="60" r="22" fill="url(#gxDiscLabel)" stroke="#facc15" stroke-width="2.2"/>
          <path d="M60 44 L51 58 L55 58 L48 67 L72 67 L65 58 L69 58 Z" fill="#22c55e" stroke="#dcfce7" stroke-width="0.9"/>
          <circle cx="60" cy="60" r="6" fill="#18181b" stroke="#f8fafc" stroke-width="1.5"/>
          <path d="M88 22 L88 40 A5 5 0 1 1 85 35.6 L85 25 L98 21 L98 37 A5 5 0 1 1 95 32.6 L95 19 Z"
                fill="#fde047" stroke="#713f12" stroke-width="1"/>
        </svg>`,
    },
  };

  // ===================== ระบบเช็กความถูกต้องของข้อมูล (กันโกงพื้นฐาน) =====================
  function hashPair(str) {
    let h1 = 0x811c9dc5;
    let h2 = 0x1b873593;
    for (let i = 0; i < str.length; i++) {
      const c = str.charCodeAt(i);
      h1 ^= c;
      h1 = Math.imul(h1, 0x01000193);
      h2 ^= (c + i * 31);
      h2 = Math.imul(h2, 0x85ebca6b);
    }
    return (h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0');
  }

  function signPayload(obj) {
    return hashPair(CFG.INTEGRITY_SALT + '|' + JSON.stringify(obj));
  }

  function readSigned(key, fallbackObj) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallbackObj;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || !parsed.data || typeof parsed.sig !== 'string') {
        return fallbackObj;
      }
      if (signPayload(parsed.data) !== parsed.sig) {
        console.warn('[christmas.js] ตรวจพบข้อมูลไม่ตรงลายเซ็นใน', key, '— รีเซ็ตกลับค่าเริ่มต้น');
        return fallbackObj;
      }
      return parsed.data;
    } catch (_) {
      return fallbackObj;
    }
  }

  function writeSigned(key, dataObj) {
    try {
      const wrapped = { data: dataObj, sig: signPayload(dataObj) };
      localStorage.setItem(key, JSON.stringify(wrapped));
    } catch (_) {}
  }

  function defaultEventData() {
    return {
      v: 1,
      level: 1,
      exp: 0,
      claimed: [],
      rewardedRuns: [],
      totalWins: 0,
    };
  }

  function defaultInventoryData() {
    return {
      v: 1,
      unlocked: ['original_menu_disc'],
      equipped: {
        houseTheme: null,
        shirt: null,
        mask: null,
        hat: null,
        disc: 'original_menu_disc',
      },
      unlockMeta: {},
    };
  }

  let evData = defaultEventData();

  function loadEventData() {
    const loaded = readSigned(CFG.STORAGE_KEY, defaultEventData());
    const lvl = Math.max(1, Math.min(CFG.MAX_LEVEL, Math.floor(Number(loaded.level) || 1)));
    const expCap = getExpCap(lvl);
    const exp = lvl >= CFG.MAX_LEVEL
      ? 0
      : Math.max(0, Math.min(expCap - 1, Math.floor(Number(loaded.exp) || 0)));
    const claimed = Array.isArray(loaded.claimed)
      ? Array.from(new Set(loaded.claimed.map(Number).filter((n) => !!REWARDS[n] && n <= lvl)))
      : [];
    const rewardedRuns = Array.isArray(loaded.rewardedRuns) ? loaded.rewardedRuns.slice(-40) : [];
    evData = {
      v: 1,
      level: lvl,
      exp,
      claimed,
      rewardedRuns,
      totalWins: Math.max(0, Math.floor(Number(loaded.totalWins) || 0)),
    };
  }

  function saveEventData() {
    writeSigned(CFG.STORAGE_KEY, evData);
  }

  function getExpCap(level) {
    return Math.max(1, Math.floor(level)) * CFG.EXP_PER_LEVEL_STEP;
  }

  // ส่งของที่กดรับเข้า skin.js (และ storage กลางเผื่อ skin.js โหลดทีหลัง)
  function grantRewardToInventory(reward) {
    // 1. บันทึกลง storage กลางแบบมีลายเซ็น
    const inv = readSigned(CFG.SHARED_INVENTORY_KEY, defaultInventoryData());
    if (!Array.isArray(inv.unlocked)) inv.unlocked = ['original_menu_disc'];
    if (!inv.unlocked.includes('original_menu_disc')) inv.unlocked.push('original_menu_disc');
    if (!inv.unlocked.includes(reward.itemId)) inv.unlocked.push(reward.itemId);
    if (!inv.unlockMeta || typeof inv.unlockMeta !== 'object') inv.unlockMeta = {};
    inv.unlockMeta[reward.itemId] = {
      source: 'winter_snow_2026',
      level: reward.level,
      claimedAt: Date.now(),
    };
    if (!inv.equipped || typeof inv.equipped !== 'object') {
      inv.equipped = { houseTheme: null, shirt: null, mask: null, hat: null, disc: 'original_menu_disc' };
    }
    writeSigned(CFG.SHARED_INVENTORY_KEY, inv);

    // 2. แจ้ง skin.js แบบเรียลไทม์ถ้าโหลดแล้ว
    try {
      if (window.GranachiSkin && typeof window.GranachiSkin.unlock === 'function') {
        window.GranachiSkin.unlock(reward.itemId, {
          source: 'winter_snow_2026',
          level: reward.level,
          name: reward.name,
        });
      }
    } catch (_) {}
  }

  // ===================== ตรวจอินเทอร์เน็ตจริงก่อนนับ EXP =====================
  let cachedOnlineState = navigator.onLine !== false;
  let lastOnlineProbeAt = 0;
  let onlineProbePromise = null;

  async function verifyInternetOnline(force) {
    if (navigator.onLine === false) {
      cachedOnlineState = false;
      lastOnlineProbeAt = Date.now();
      return false;
    }

    // ถ้าอยู่ในห้องออนไลน์ของเกมอยู่แล้วถือว่ามีเน็ตแน่นอน
    const s = safeGetState();
    if (s && s.isOnline && isRoomConnected()) {
      cachedOnlineState = true;
      lastOnlineProbeAt = Date.now();
      return true;
    }

    if (!force && Date.now() - lastOnlineProbeAt < CFG.ONLINE_CACHE_MS) {
      return cachedOnlineState;
    }
    if (onlineProbePromise) return onlineProbePromise;

    onlineProbePromise = (async () => {
      let ctrl = null;
      let timer = null;
      try {
        ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
        if (ctrl) timer = setTimeout(() => ctrl.abort(), 3200);
        await fetch(CFG.ONLINE_PROBE_URL, {
          mode: 'no-cors',
          cache: 'no-store',
          signal: ctrl ? ctrl.signal : undefined,
        });
        cachedOnlineState = true;
      } catch (_) {
        cachedOnlineState = false;
      } finally {
        if (timer) clearTimeout(timer);
        lastOnlineProbeAt = Date.now();
        onlineProbePromise = null;
      }
      updateNetBadge();
      return cachedOnlineState;
    })();

    return onlineProbePromise;
  }

  function isRoomConnected() {
    try {
      const o = (typeof getActiveOnline === 'function' ? getActiveOnline() : null) || window.Online || window.online;
      if (!o) return false;
      if (o.roomId || o.currentRoomId || o.roomCode) return true;
      if (typeof o.isInRoom === 'function' && o.isInRoom()) return true;
    } catch (_) {}
    return false;
  }

  // ===================== ตัวแปรระบบ UI & เสียง =====================
  let isOpen = false;
  let menuBtnEl = null;
  let overlayEl = null;
  let trackEl = null;
  let scrollRangeEl = null;
  let toastEl = null;
  let toastTimer = null;
  let soundBtnEl = null;
  let netDotEl = null;
  let netTextEl = null;
  let countdownPillEl = null;
  let summaryLvEl = null;
  let summaryExpEl = null;
  let barFillEl = null;
  let barLvLeftEl = null;
  let barExpRightEl = null;
  let barNextEl = null;
  let headerBadgeEl = null;
  let nextBtnEl = null;

  const cardEls = new Map();
  let previewBgm = null;
  let previewMuted = false;
  let usingSkinPreview = false;

  const savedMenuStates = new WeakMap();
  const trackedAudios = new Set();
  const origMediaPlay = typeof HTMLMediaElement !== 'undefined' ? HTMLMediaElement.prototype.play : null;

  // ตัวช่วยเลื่อนแถวแบบรองรับเบราว์เซอร์มือถือรุ่นเก่า (เช่น iOS 12–14 / Android WebView)
  function safeScrollTo(el, left, smooth) {
    if (!el) return;
    const target = Math.max(0, left);
    if (smooth && typeof el.scrollTo === 'function') {
      try {
        el.scrollTo({ left: target, behavior: 'smooth' });
        return;
      } catch (_) {}
    }
    try { el.scrollLeft = target; } catch (_) {}
  }

  function safeScrollBy(el, dx) {
    if (!el) return;
    if (typeof el.scrollBy === 'function') {
      try {
        el.scrollBy({ left: dx, behavior: 'smooth' });
        return;
      } catch (_) {}
    }
    try { el.scrollLeft += dx; } catch (_) {}
  }

  function syncScrollRange() {
    if (!trackEl || !scrollRangeEl) return;
    const maxScroll = Math.max(0, trackEl.scrollWidth - trackEl.clientWidth);
    scrollRangeEl.value = maxScroll > 0
      ? String(Math.round((trackEl.scrollLeft / maxScroll) * 1000))
      : '0';
  }

  // ===================== เชื่อมตัวแปร game.js =====================
  function safeGetState() {
    try { if (typeof state !== 'undefined' && state && typeof state === 'object') return state; } catch (_) {}
    return window.state || null;
  }

  function getDirectMenuBgm() {
    try {
      if (typeof menuBgm !== 'undefined' && menuBgm && typeof menuBgm.pause === 'function') {
        trackedAudios.add(menuBgm);
        return menuBgm;
      }
    } catch (_) {}
    if (window.menuBgm && typeof window.menuBgm.pause === 'function') {
      trackedAudios.add(window.menuBgm);
      return window.menuBgm;
    }
    const domEl = document.getElementById('menuBgm') || document.getElementById('menuMusic') || document.getElementById('lobbyBgm');
    if (domEl && typeof domEl.pause === 'function') {
      trackedAudios.add(domEl);
      return domEl;
    }
    return null;
  }

  function isMenuAudio(el) {
    if (!el || typeof el.pause !== 'function') return false;
    if (el === previewBgm) return false;
    if (el.dataset && (el.dataset.granachiChristmas === '1' || el.dataset.granachiVoice === '1' || el.dataset.granachiSkin === '1')) {
      return false;
    }
    const direct = getDirectMenuBgm();
    if (direct && el === direct) return true;
    const hay = [el.id || '', el.className || '', el.currentSrc || '', el.src || ''].join(' ').toLowerCase();
    if (/(christmas|xmas|chase|step|foot|hit|attack|jump|door|scream|sfx|voice)/.test(hay)) return false;
    if (/(menu|lobby|title|cover|main[_-]?bgm|granachi)/.test(hay)) return true;
    return !!el.loop;
  }

  function silenceAllMenuAudio() {
    const els = document.querySelectorAll('audio');
    for (let i = 0; i < els.length; i++) {
      if (els[i] !== previewBgm) trackedAudios.add(els[i]);
    }
    getDirectMenuBgm();

    try { if (typeof stopMenuMusic === 'function') stopMenuMusic(); } catch (_) {}
    try { if (window.GranachiSkin && typeof window.GranachiSkin.pauseMenuMusic === 'function') window.GranachiSkin.pauseMenuMusic(); } catch (_) {}

    for (const el of trackedAudios) {
      if (!isMenuAudio(el)) continue;
      if (!savedMenuStates.has(el)) {
        savedMenuStates.set(el, {
          muted: !!el.muted,
          volume: typeof el.volume === 'number' ? el.volume : 1,
        });
      }
      try {
        if (!el.paused) el.pause();
        el.muted = true;
      } catch (_) {}
    }
  }

  function resumeEquippedOrOriginalMenuAudio() {
    // 1. ถ้ามี skin.js ให้ skin.js เป็นคนเลือกเปิดแผ่นเพลงที่สวมใส่อยู่ (ต้นฉบับ หรือ คริสต์มาส)
    try {
      if (window.GranachiSkin && typeof window.GranachiSkin.applyMenuMusic === 'function') {
        window.GranachiSkin.applyMenuMusic(true);
        return true;
      }
    } catch (_) {}

    // 2. Fallback กรณี skin.js ยังไม่โหลด: เปิดเพลงต้นฉบับของ GranAchi กลับตามเดิม
    let resumed = false;
    for (const el of trackedAudios) {
      if (!isMenuAudio(el)) continue;
      const prev = savedMenuStates.get(el);
      savedMenuStates.delete(el);
      try {
        el.muted = false;
        el.loop = true;
        el.volume = (prev && prev.volume > 0) ? prev.volume : 1;
        el.currentTime = 0;
        const p = el.play();
        if (p && typeof p.catch === 'function') p.catch(() => {});
        resumed = true;
      } catch (_) {}
    }
    try {
      if (typeof window.tryPlayMenuMusic === 'function') { window.tryPlayMenuMusic(); resumed = true; }
      else if (typeof tryPlayMenuMusic === 'function') { tryPlayMenuMusic(); resumed = true; }
    } catch (_) {}
    return resumed;
  }

  // เล่นเพลงคริสต์มาสในหน้าอีเวนต์ (ส่งผ่าน skin.js ถ้ามี เพื่อไม่ให้ไฟล์เพลงผูกติดใน christmas.js)
  function startEventBgm() {
    updateSoundBtn();
    if (previewMuted) return;

    try {
      if (window.GranachiSkin && typeof window.GranachiSkin.playEventTrack === 'function') {
        usingSkinPreview = true;
        window.GranachiSkin.playEventTrack('xmas_menu_disc', CFG.PREVIEW_BGM_VOLUME);
        return;
      }
    } catch (_) {}

    usingSkinPreview = false;
    if (!previewBgm) {
      previewBgm = new Audio(CFG.PREVIEW_BGM_PATH);
      previewBgm.loop = true;
      previewBgm.preload = 'auto';
      previewBgm.dataset.granachiChristmas = '1';
      previewBgm.dataset.granachiVoice = '1';
    }
    previewBgm.volume = CFG.PREVIEW_BGM_VOLUME;
    previewBgm.muted = previewMuted;
    try { previewBgm.currentTime = 0; } catch (_) {}
    const p = previewBgm.play();
    if (p && typeof p.catch === 'function') p.catch(() => {});
  }

  function stopEventBgm() {
    if (usingSkinPreview) {
      try {
        if (window.GranachiSkin && typeof window.GranachiSkin.stopEventTrack === 'function') {
          window.GranachiSkin.stopEventTrack();
        }
      } catch (_) {}
      usingSkinPreview = false;
    }
    if (previewBgm) {
      try { previewBgm.pause(); previewBgm.currentTime = 0; } catch (_) {}
    }
  }

  function installAudioGuards() {
    if (origMediaPlay) {
      HTMLMediaElement.prototype.play = function () {
        if (this !== previewBgm && !(this.dataset && this.dataset.granachiChristmas === '1') && !(this.dataset && this.dataset.granachiSkin === '1')) {
          trackedAudios.add(this);
          if (isOpen && isMenuAudio(this)) {
            try { this.pause(); this.muted = true; } catch (_) {}
            return Promise.resolve();
          }
        }
        return origMediaPlay.apply(this, arguments);
      };
    }

    document.addEventListener('play', (ev) => {
      const el = ev.target;
      if (!el || !(el instanceof HTMLMediaElement) || el === previewBgm) return;
      trackedAudios.add(el);
      if (isOpen && isMenuAudio(el)) {
        try { el.pause(); el.muted = true; } catch (_) {}
      }
    }, true);
  }

  // ===================== ตรวจจับชนะออกจากบ้าน + แจก EXP =====================
  let runActive = false;
  let currentRunId = '';
  let currentRunDifficulty = 'easy';
  let currentRunRewarded = false;
  let lastEndScreenCheckText = '';

  function normalizeDifficulty(raw) {
    if (!raw) return null;
    const s = String(raw).trim().toLowerCase();
    if (/(extreme|insane|nightmare|สุดโหด|โหดสุด|เอ็กซ์ตรีม)/.test(s)) return 'extreme';
    if (/(hard|ยาก|ฮาร์ด)/.test(s)) return 'hard';
    if (/(normal|medium|ปกติ|กลาง|นอร์มอล)/.test(s)) return 'normal';
    if (/(easy|ง่าย|อีซี่)/.test(s)) return 'easy';
    return null;
  }

  function detectCurrentDifficulty() {
    const s = safeGetState();
    const cands = [
      s && s.difficulty,
      s && s.diff,
      s && s.gameMode,
      s && s.mode,
      window.difficulty,
      window.currentDifficulty,
      (() => { try { return typeof difficulty !== 'undefined' ? difficulty : null; } catch (_) { return null; } })(),
    ];
    for (const c of cands) {
      const n = normalizeDifficulty(c);
      if (n) return n;
    }
    // fallback จาก UI ปุ่มหรือข้อความโหมด
    const modeNodes = document.querySelectorAll('.selected, .active, [aria-pressed="true"], #difficultyLabel, #modeLabel');
    for (let i = 0; i < modeNodes.length; i++) {
      const n = normalizeDifficulty(modeNodes[i].textContent || modeNodes[i].dataset?.diff || modeNodes[i].dataset?.mode || '');
      if (n) return n;
    }
    return 'easy'; // กันโกง: ถ้าจับระดับความยากไม่ได้ให้ขั้นต่ำ Easy
  }

  function isWinScreenVisibleFallback() {
    const ids = ['endScreen', 'winScreen', 'gameOver', 'resultScreen', 'escapeScreen'];
    for (const id of ids) {
      const el = document.getElementById(id);
      if (!el || el.classList.contains('hidden')) continue;
      const cs = window.getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden') continue;
      const txt = (el.textContent || '').trim().toLowerCase();
      if (txt && txt !== lastEndScreenCheckText && /(หลบหนีสำเร็จ|หนีรอด|คุณรอด|you escaped|escaped!|victory|ชนะแล้ว|escaped successfully)/.test(txt)) {
        lastEndScreenCheckText = txt;
        return true;
      }
    }
    return false;
  }

  async function awardWinExp(runId, diffKey) {
    if (!runId || evData.rewardedRuns.includes(runId)) return;

    const online = await verifyInternetOnline(true);
    if (!online) {
      showGlobalToast('ไม่มีอินเทอร์เน็ต — รอบนี้ไม่ได้รับ EXP อีเวนต์', '#f87171', 4200);
      return;
    }

    const gain = CFG.EXP_BY_DIFFICULTY[diffKey] || CFG.EXP_BY_DIFFICULTY.easy;
    const prevLevel = evData.level;

    evData.rewardedRuns.push(runId);
    if (evData.rewardedRuns.length > 40) evData.rewardedRuns.shift();
    evData.totalWins += 1;

    if (evData.level < CFG.MAX_LEVEL) {
      let total = evData.exp + gain;
      while (evData.level < CFG.MAX_LEVEL) {
        const cap = getExpCap(evData.level);
        if (total >= cap) {
          total -= cap;
          evData.level += 1;
        } else {
          break;
        }
      }
      evData.exp = evData.level >= CFG.MAX_LEVEL ? 0 : total;
    }

    saveEventData();
    refreshAllUI();

    const diffLabel = diffKey.charAt(0).toUpperCase() + diffKey.slice(1);
    if (evData.level > prevLevel) {
      showGlobalToast(`หนีสำเร็จ (${diffLabel}) +${gain} EXP! เลื่อนเป็น Lv.${evData.level}`, '#fde047', 4600);
    } else {
      showGlobalToast(`หนีสำเร็จ (${diffLabel}) +${gain} EXP (${evData.eventLabel || 'Winter Snow Event'})`, '#4ade80', 4000);
    }
  }

  function pollGameWinState() {
    const s = safeGetState();
    const phase = s ? String(s.phase || '').toLowerCase() : '';

    if (phase === 'playing' || phase === 'game' || phase === 'in_game') {
      if (!runActive) {
        runActive = true;
        currentRunRewarded = false;
        currentRunId = 'run_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
        lastEndScreenCheckText = '';
      }
      const d = detectCurrentDifficulty();
      if (d) currentRunDifficulty = d;
      if (isOpen) closeScreen(false);
    }

    if (runActive && !currentRunRewarded) {
      const wonByState = !!(
        s && (
          s.playerEscaped === true ||
          s.escaped === true ||
          s.won === true ||
          s.victory === true ||
          s.result === 'escape' ||
          s.result === 'win' ||
          phase === 'escaped' ||
          phase === 'win' ||
          phase === 'victory'
        )
      );
      const wonByDom = (phase === 'end' || phase === 'gameover' || !phase) && isWinScreenVisibleFallback();

      if (wonByState || wonByDom) {
        currentRunRewarded = true;
        const finishedRunId = currentRunId;
        const finishedDiff = currentRunDifficulty || detectCurrentDifficulty();
        runActive = false;
        awardWinExp(finishedRunId, finishedDiff);
      } else if (phase === 'end' || phase === 'gameover' || phase === 'menu' || phase === 'lobby') {
        runActive = false;
      }
    }
  }

  // ===================== Toast แจ้งเตือนสั้น ๆ =====================
  function ensureGlobalToast() {
    if (toastEl) return toastEl;
    injectStyles();
    toastEl = document.createElement('div');
    toastEl.id = 'gwseToast';
    document.body.appendChild(toastEl);
    return toastEl;
  }

  function showGlobalToast(msg, borderColor = 'rgba(255,255,255,0.3)', ms = 3200) {
    const el = ensureGlobalToast();
    el.textContent = msg;
    el.style.borderColor = borderColor;
    el.style.display = 'block';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.style.display = 'none'; }, ms);
  }

  // ===================== CSS สไตล์ให้ตรงกับหน้าเมนูหลัก & PLAY ONLINE (รองรับมือถือทุกรุ่น) =====================
  function injectStyles() {
    if (document.getElementById('gwseStyles')) return;
    const style = document.createElement('style');
    style.id = 'gwseStyles';
    style.textContent = `
      /* Toast รองรับ Safe Area และจอแคบทุกรุ่น */
      #gwseToast {
        position: fixed;
        top: 16px;
        top: max(14px, env(safe-area-inset-top));
        left: 50%;
        transform: translateX(-50%);
        z-index: 100020;
        display: none;
        padding: 10px 16px;
        border-radius: 10px;
        background: rgba(18, 20, 24, 0.94);
        border: 1.5px solid rgba(255, 255, 255, 0.28);
        color: #f8fafc;
        font-size: 13.5px;
        font-weight: 700;
        line-height: 1.35;
        font-family: system-ui, -apple-system, sans-serif;
        box-shadow: 0 10px 28px rgba(0, 0, 0, 0.55);
        pointer-events: none;
        text-align: center;
        max-width: 92vw;
        max-width: calc(100vw - 24px);
        box-sizing: border-box;
        overflow-wrap: anywhere;
      }

      /* ปุ่มหน้าเมนูหลัก: รูปทรง bevel และสัดส่วนเดียวกับ PLAY / PLAY ONLINE / EXIT */
      .gwse-main-btn {
        display: flex;
        align-items: center;
        justify-content: flex-start;
        gap: 8px;
        margin-top: 10px;
        padding: 0 20px;
        height: 48px;
        max-width: calc(100vw - 24px);
        border-radius: 7px;
        border: 1.5px solid rgba(255, 255, 255, 0.62);
        background: linear-gradient(180deg, #982b33 0%, #7c1f27 49%, #5f161d 50%, #4b1016 100%);
        color: #f8fafc;
        font-size: 16px;
        font-weight: 800;
        letter-spacing: 0.4px;
        text-shadow: 0 2px 3px rgba(0, 0, 0, 0.65);
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.34), 0 4px 12px rgba(0, 0, 0, 0.48);
        cursor: pointer;
        box-sizing: border-box;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        touch-action: manipulation;
        transition: filter 0.14s ease, transform 0.08s ease;
        user-select: none;
        -webkit-tap-highlight-color: transparent;
      }
      .gwse-main-btn:hover {
        filter: brightness(1.12);
      }
      .gwse-main-btn:active {
        transform: scale(0.98);
      }

      #gwseOverlay,
      #gwseOverlay *,
      #gwseOverlay *::before,
      #gwseOverlay *::after {
        box-sizing: border-box;
      }

      /* หน้าต่างหลัก Winter Snow Event 2026 — สไตล์กระจกมืดเหมือนหน้า PLAY ONLINE */
      #gwseOverlay {
        position: fixed;
        top: 0;
        right: 0;
        bottom: 0;
        left: 0;
        inset: 0;
        width: 100%;
        height: 100vh;
        height: 100dvh;
        max-height: 100dvh;
        z-index: 99995;
        display: none;
        align-items: stretch;
        justify-content: center;
        overflow: hidden;
        background: #0c0f14;
        color: #f8fafc;
        font-family: system-ui, -apple-system, 'Segoe UI', sans-serif;
        user-select: none;
        -webkit-user-select: none;
      }
      #gwseOverlay.gwse-open {
        display: flex;
        animation: gwseFade 0.22s ease-out;
      }
      @keyframes gwseFade {
        from { opacity: 0; }
        to { opacity: 1; }
      }

      .gwse-bg {
        position: absolute;
        top: -24px;
        right: -24px;
        bottom: -24px;
        left: -24px;
        inset: -24px;
        background-position: center;
        background-size: cover;
        background-repeat: no-repeat;
        filter: blur(${CFG.BLUR_PX}px) brightness(0.72) saturate(1.05);
        transform: scale(1.07);
        z-index: 0;
      }
      .gwse-scrim {
        position: absolute;
        top: 0;
        right: 0;
        bottom: 0;
        left: 0;
        inset: 0;
        background: linear-gradient(180deg, rgba(10, 10, 14, 0.56) 0%, rgba(12, 11, 14, 0.68) 100%);
        z-index: 1;
      }

      .gwse-shell {
        position: relative;
        z-index: 2;
        width: 100%;
        height: 100%;
        min-width: 0;
        min-height: 0;
        display: flex;
        gap: 16px;
        padding: 22px;
        padding: max(22px, env(safe-area-inset-top)) max(22px, env(safe-area-inset-right)) max(22px, env(safe-area-inset-bottom)) max(22px, env(safe-area-inset-left));
      }

      .gwse-panel {
        background: rgba(24, 21, 22, 0.84);
        border: 1.5px solid rgba(255, 255, 255, 0.24);
        border-radius: 15px;
        backdrop-filter: blur(12px);
        -webkit-backdrop-filter: blur(12px);
        box-shadow: 0 18px 42px rgba(0, 0, 0, 0.58), inset 0 1px 0 rgba(255, 255, 255, 0.08);
        min-width: 0;
        min-height: 0;
      }

      /* แผงซ้ายสไตล์ PLAY ONLINE */
      .gwse-sidebar {
        width: 268px;
        flex: 0 0 268px;
        display: flex;
        flex-direction: column;
        padding: 20px 18px 18px;
        gap: 12px;
        overflow-y: auto;
        -webkit-overflow-scrolling: touch;
      }
      .gwse-event-title {
        margin: 0;
        font-size: 22px;
        font-weight: 900;
        line-height: 1.12;
        letter-spacing: 0.4px;
        color: #ffffff;
        text-transform: uppercase;
        text-shadow: 0 2px 6px rgba(0,0,0,0.65);
      }
      .gwse-net-row {
        display: flex;
        align-items: center;
        gap: 8px;
        font-size: 13px;
        color: rgba(241, 245, 249, 0.9);
      }
      .gwse-net-dot {
        width: 9px;
        height: 9px;
        border-radius: 50%;
        background: #4ade80;
        box-shadow: 0 0 8px rgba(74, 222, 128, 0.85);
        flex-shrink: 0;
      }
      .gwse-net-dot.offline {
        background: #f87171;
        box-shadow: 0 0 8px rgba(248, 113, 113, 0.85);
      }

      .gwse-pill-card {
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 8px 12px;
        border-radius: 999px;
        background: rgba(14, 14, 18, 0.65);
        border: 1px solid rgba(255, 255, 255, 0.16);
        font-size: 13px;
        font-weight: 600;
        color: #f1f5f9;
      }
      .gwse-pill-dot {
        width: 10px;
        height: 10px;
        border-radius: 50%;
        background: #f59e0b;
        flex-shrink: 0;
      }

      .gwse-info-box {
        padding: 11px 12px;
        border-radius: 10px;
        background: rgba(14, 13, 16, 0.56);
        border: 1px solid rgba(255, 255, 255, 0.12);
        font-size: 12.5px;
        line-height: 1.55;
        color: rgba(226, 232, 240, 0.88);
      }
      .gwse-info-title {
        font-weight: 800;
        color: #fde68a;
        margin-bottom: 4px;
        font-size: 12.5px;
      }
      .gwse-exp-grid {
        display: grid;
        grid-template-columns: 1fr auto;
        gap: 2px 8px;
      }
      .gwse-exp-val {
        color: #86efac;
        font-weight: 800;
        font-variant-numeric: tabular-nums;
      }

      .gwse-countdown-mini {
        padding: 8px 10px;
        border-radius: 9px;
        background: rgba(15, 23, 42, 0.55);
        border: 1px solid rgba(147, 197, 253, 0.25);
        font-size: 12px;
        color: #dbeafe;
        text-align: center;
      }

      .gwse-side-spacer {
        flex: 1;
      }

      /* ปุ่มสไตล์ PLAY ONLINE (ด้านขวา/ซ้าย) */
      .gwse-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        height: 42px;
        padding: 0 16px;
        border-radius: 8px;
        border: 1.5px solid rgba(255, 255, 255, 0.42);
        color: #ffffff;
        font-size: 14px;
        font-weight: 800;
        text-shadow: 0 1px 2px rgba(0,0,0,0.6);
        box-shadow: inset 0 1px 0 rgba(255,255,255,0.22), 0 4px 10px rgba(0,0,0,0.35);
        cursor: pointer;
        white-space: nowrap;
        touch-action: manipulation;
        transition: filter 0.14s, transform 0.08s;
        -webkit-tap-highlight-color: transparent;
      }
      .gwse-btn:hover { filter: brightness(1.12); }
      .gwse-btn:active { transform: scale(0.97); }

      .gwse-btn-green {
        background: linear-gradient(180deg, #4b8255 0%, #376640 52%, #294e31 100%);
        border-color: rgba(187, 247, 208, 0.6);
      }
      .gwse-btn-gray {
        background: linear-gradient(180deg, #5d5e64 0%, #44454a 52%, #323338 100%);
        border-color: rgba(255, 255, 255, 0.38);
      }
      .gwse-btn-gold {
        background: linear-gradient(180deg, #c9a145 0%, #a9812f 52%, #876321 100%);
        border-color: rgba(254, 240, 138, 0.72);
      }
      .gwse-btn-back {
        background: linear-gradient(180deg, #6b3c3c 0%, #4e2a2b 52%, #3c1f20 100%);
        border-color: rgba(254, 202, 202, 0.45);
      }
      .gwse-side-row {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 8px;
      }

      /* แผงขวาหลัก: EXP Bar + แถวตารางเลเวล 1–50 */
      .gwse-main {
        flex: 1;
        min-width: 0;
        min-height: 0;
        display: flex;
        flex-direction: column;
        padding: 18px 20px 16px;
        gap: 14px;
      }
      .gwse-main-head {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 12px;
        flex-wrap: wrap;
        flex-shrink: 0;
      }
      .gwse-head-title {
        margin: 0;
        font-size: 20px;
        font-weight: 800;
        color: #ffffff;
      }
      .gwse-head-sub {
        margin: 3px 0 0;
        font-size: 13px;
        color: rgba(226, 232, 240, 0.75);
      }
      .gwse-head-actions {
        display: flex;
        align-items: center;
        gap: 10px;
      }
      .gwse-badge-pill {
        display: inline-flex;
        align-items: center;
        padding: 7px 14px;
        border-radius: 999px;
        border: 1px solid rgba(255, 255, 255, 0.25);
        background: rgba(15, 15, 18, 0.55);
        font-size: 13px;
        font-weight: 700;
        color: #f8fafc;
        white-space: nowrap;
      }

      /* แถบ EXP ความสำเร็จด้านบน */
      .gwse-exp-wrap {
        padding: 12px 14px;
        border-radius: 12px;
        border: 1px solid rgba(255, 255, 255, 0.14);
        background: rgba(12, 12, 16, 0.52);
        display: flex;
        flex-direction: column;
        gap: 7px;
        flex-shrink: 0;
      }
      .gwse-exp-meta {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        flex-wrap: wrap;
        font-size: 13.5px;
        font-weight: 700;
      }
      .gwse-exp-left { color: #fde68a; white-space: nowrap; }
      .gwse-exp-mid { color: rgba(226, 232, 240, 0.8); font-size: 12.5px; font-weight: 600; }
      .gwse-exp-right { color: #e2e8f0; font-variant-numeric: tabular-nums; white-space: nowrap; }
      .gwse-bar-bg {
        width: 100%;
        height: 14px;
        border-radius: 999px;
        background: rgba(255, 255, 255, 0.12);
        overflow: hidden;
        border: 1px solid rgba(255, 255, 255, 0.15);
      }
      .gwse-bar-fill {
        height: 100%;
        width: 0%;
        border-radius: 999px;
        background: linear-gradient(90deg, #38bdf8 0%, #facc15 65%, #fb923c 100%);
        box-shadow: 0 0 12px rgba(250, 204, 21, 0.45);
        transition: width 0.3s ease;
      }

      /* พื้นที่แถวตาราง 1 แถว เลื่อนซ้าย-ขวาได้ */
      .gwse-track-outer {
        position: relative;
        flex: 1;
        min-width: 0;
        min-height: 230px;
        display: flex;
        align-items: stretch;
        gap: 8px;
      }
      .gwse-arrow {
        flex: 0 0 38px;
        align-self: center;
        height: 92px;
        border-radius: 9px;
        border: 1.5px solid rgba(255, 255, 255, 0.3);
        background: rgba(32, 32, 38, 0.82);
        color: #f8fafc;
        font-size: 24px;
        font-weight: 900;
        cursor: pointer;
        display: flex;
        align-items: center;
        justify-content: center;
        touch-action: manipulation;
        transition: background 0.14s, transform 0.08s;
      }
      .gwse-arrow:hover { background: rgba(64, 66, 74, 0.92); }
      .gwse-arrow:active { transform: scale(0.95); }

      .gwse-track {
        position: relative;
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: row;
        align-items: stretch;
        gap: 12px;
        overflow-x: auto;
        overflow-y: hidden;
        padding: 8px 4px 12px;
        scroll-behavior: smooth;
        -webkit-overflow-scrolling: touch;
        overscroll-behavior-x: contain;
        touch-action: pan-x pan-y;
        cursor: grab;
      }
      .gwse-track.gwse-dragging {
        cursor: grabbing;
        scroll-behavior: auto;
      }
      .gwse-track::-webkit-scrollbar {
        height: 8px;
      }
      .gwse-track::-webkit-scrollbar-track {
        background: rgba(255, 255, 255, 0.08);
        border-radius: 999px;
      }
      .gwse-track::-webkit-scrollbar-thumb {
        background: rgba(255, 255, 255, 0.28);
        border-radius: 999px;
      }

      /* กล่องแต่ละเลเวล */
      .gwse-card {
        flex: 0 0 158px;
        display: flex;
        flex-direction: column;
        border-radius: 12px;
        border: 1.5px solid rgba(255, 255, 255, 0.16);
        background: rgba(15, 15, 20, 0.68);
        overflow: hidden;
        transition: border-color 0.2s, box-shadow 0.2s, transform 0.15s;
      }
      .gwse-card.has-reward {
        background: linear-gradient(180deg, rgba(46, 36, 26, 0.85) 0%, rgba(20, 19, 25, 0.9) 100%);
        border-color: rgba(250, 204, 21, 0.45);
      }
      .gwse-card.unlocked {
        border-color: rgba(74, 222, 128, 0.48);
      }
      .gwse-card.has-reward.claimable {
        border-color: #facc15;
        box-shadow: 0 0 18px rgba(250, 204, 21, 0.34);
      }
      .gwse-card.current {
        box-shadow: 0 0 0 2px rgba(56, 189, 248, 0.72), 0 8px 20px rgba(0,0,0,0.45);
      }
      .gwse-card.pulse {
        animation: gwsePulse 0.8s ease-in-out 2;
      }
      @keyframes gwsePulse {
        0%, 100% { transform: translateY(0); }
        50% { transform: translateY(-6px); }
      }

      .gwse-card-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 8px 11px;
        background: rgba(255, 255, 255, 0.06);
        border-bottom: 1px solid rgba(255, 255, 255, 0.1);
        font-size: 13px;
        font-weight: 900;
        color: #cbd5e1;
        flex-shrink: 0;
      }
      .gwse-card.unlocked .gwse-card-head {
        background: rgba(34, 197, 94, 0.18);
        color: #dcfce7;
      }
      .gwse-card.has-reward.claimable .gwse-card-head {
        background: rgba(234, 179, 8, 0.25);
        color: #fef08a;
      }
      .gwse-card-cap {
        font-size: 10.5px;
        font-weight: 600;
        opacity: 0.72;
      }

      .gwse-card-body {
        flex: 1;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        padding: 12px 10px 8px;
        gap: 6px;
        min-height: 150px;
      }
      .gwse-card.empty-slot .gwse-card-body {
        opacity: 0.35;
      }
      .gwse-empty-frame {
        width: 78px;
        height: 78px;
        border-radius: 10px;
        border: 1.5px dashed rgba(255, 255, 255, 0.28);
        background: rgba(0, 0, 0, 0.18);
      }

      .gwse-icon-box {
        width: 96px;
        height: 96px;
        border-radius: 12px;
        border: 1px solid rgba(255, 255, 255, 0.2);
        background: rgba(10, 12, 18, 0.55);
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 8px;
        flex-shrink: 0;
      }
      .gwse-icon-box svg,
      .gwse-icon-box img {
        width: 100%;
        height: 100%;
        object-fit: contain;
        display: block;
      }
      .gwse-card.locked .gwse-icon-box {
        filter: grayscale(0.28) brightness(0.82);
      }
      .gwse-r-name {
        font-size: 13.5px;
        font-weight: 800;
        color: #f8fafc;
        text-align: center;
        line-height: 1.25;
      }
      .gwse-r-sub {
        font-size: 11px;
        color: rgba(226, 232, 240, 0.72);
        text-align: center;
      }

      /* พื้นที่ปุ่มด้านล่าง: ถ้ายังไม่ถึงเลเวลจะไม่มีปุ่มใดๆ เลย */
      .gwse-card-foot {
        min-height: 50px;
        padding: 6px 10px 10px;
        display: flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
      }
      .gwse-claim-btn {
        width: 100%;
        height: 34px;
        border-radius: 7px;
        border: 1.5px solid rgba(254, 240, 138, 0.85);
        background: linear-gradient(180deg, #eab308 0%, #ca8a04 52%, #a16207 100%);
        color: #ffffff;
        font-size: 13.5px;
        font-weight: 900;
        text-shadow: 0 1px 2px rgba(0, 0, 0, 0.65);
        box-shadow: 0 3px 10px rgba(234, 179, 8, 0.35);
        cursor: pointer;
        touch-action: manipulation;
        transition: filter 0.14s, transform 0.08s;
      }
      .gwse-claim-btn:hover { filter: brightness(1.1); }
      .gwse-claim-btn:active { transform: scale(0.96); }

      .gwse-claimed-pill {
        width: 100%;
        height: 32px;
        border-radius: 7px;
        border: 1px solid rgba(74, 222, 128, 0.55);
        background: rgba(20, 83, 45, 0.55);
        color: #bbf7d0;
        font-size: 12.5px;
        font-weight: 800;
        display: flex;
        align-items: center;
        justify-content: center;
      }

      /* แถบสไลเดอร์เลื่อนเร็วด้านล่าง */
      .gwse-footer-nav {
        display: flex;
        align-items: center;
        gap: 12px;
        font-size: 12.5px;
        font-weight: 700;
        color: rgba(226, 232, 240, 0.8);
        flex-shrink: 0;
      }
      .gwse-slider {
        flex: 1;
        min-height: 28px;
        accent-color: #eab308;
        cursor: pointer;
        touch-action: pan-x;
      }

      /* ===================== รองรับโทรศัพท์แนวตั้ง & จอเล็ก (<= 820px) ===================== */
      @media (max-width: 820px) {
        .gwse-shell {
          flex-direction: column;
          padding: 10px;
          padding: max(10px, env(safe-area-inset-top)) max(10px, env(safe-area-inset-right)) max(12px, env(safe-area-inset-bottom)) max(10px, env(safe-area-inset-left));
          gap: 8px;
          overflow-y: auto;
          overflow-x: hidden;
          -webkit-overflow-scrolling: touch;
        }
        .gwse-sidebar {
          width: 100%;
          flex: 0 0 auto;
          display: grid;
          grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
          gap: 6px;
          padding: 10px;
          overflow: visible;
        }
        .gwse-event-title,
        .gwse-net-row,
        .gwse-pill-card,
        .gwse-info-box,
        .gwse-countdown-mini {
          grid-column: 1 / -1;
        }
        .gwse-event-title {
          font-size: 17px;
          line-height: 1.15;
        }
        .gwse-net-row {
          font-size: 11.5px;
          gap: 6px;
        }
        .gwse-pill-card {
          padding: 6px 10px;
          font-size: 11.5px;
          flex-wrap: wrap;
        }
        .gwse-info-box {
          padding: 7px 9px;
          font-size: 11px;
          line-height: 1.38;
        }
        .gwse-info-title {
          font-size: 11.5px;
          margin-bottom: 3px;
        }
        .gwse-info-box > div:last-child {
          font-size: 10px !important;
          margin-top: 3px !important;
          line-height: 1.25;
        }
        .gwse-countdown-mini {
          padding: 5px 8px;
          font-size: 11px;
        }
        .gwse-side-row {
          gap: 4px;
          min-width: 0;
        }
        .gwse-sidebar .gwse-btn {
          height: 36px;
          padding: 0 6px;
          font-size: 11.5px;
          min-width: 0;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .gwse-side-spacer { display: none; }

        .gwse-main {
          flex: 0 0 auto;
          padding: 11px 10px 10px;
          gap: 8px;
        }
        .gwse-main-head {
          gap: 6px;
        }
        .gwse-head-title { font-size: 16px; }
        .gwse-head-sub {
          font-size: 11.5px;
          line-height: 1.3;
        }
        .gwse-head-actions {
          width: 100%;
          justify-content: space-between;
          gap: 8px;
        }
        .gwse-badge-pill {
          padding: 5px 10px;
          font-size: 11.5px;
        }
        .gwse-head-actions .gwse-btn {
          height: 34px;
          padding: 0 12px;
          font-size: 12px;
        }
        .gwse-exp-wrap {
          padding: 8px 10px;
          gap: 5px;
        }
        .gwse-exp-meta {
          font-size: 12px;
          gap: 3px 8px;
        }
        .gwse-exp-mid {
          order: 3;
          width: 100%;
          font-size: 11px;
        }
        .gwse-bar-bg { height: 11px; }
        .gwse-track-outer {
          min-height: 204px;
          gap: 0;
        }
        .gwse-arrow { display: none; }
        .gwse-track {
          gap: 9px;
          padding: 5px 2px 8px;
        }
        .gwse-card { flex: 0 0 132px; }
        .gwse-card-head {
          padding: 6px 8px;
          font-size: 11.5px;
        }
        .gwse-card-cap { font-size: 9.5px; }
        .gwse-card-body {
          min-height: 126px;
          padding: 9px 7px 6px;
          gap: 4px;
        }
        .gwse-icon-box {
          width: 78px;
          height: 78px;
          padding: 6px;
        }
        .gwse-empty-frame {
          width: 64px;
          height: 64px;
        }
        .gwse-r-name { font-size: 12px; }
        .gwse-r-sub { font-size: 10px; }
        .gwse-card-foot {
          min-height: 42px;
          padding: 4px 8px 8px;
        }
        .gwse-claim-btn {
          height: 31px;
          font-size: 12px;
        }
        .gwse-claimed-pill {
          height: 29px;
          font-size: 11.5px;
        }
        .gwse-footer-nav {
          font-size: 11px;
          gap: 8px;
        }
      }

      /* ===================== รองรับมือถือจอแคบมาก (320px–390px) ===================== */
      @media (max-width: 390px) {
        .gwse-event-title { font-size: 15.5px; }
        .gwse-sidebar .gwse-btn {
          height: 35px;
          font-size: 11px;
          padding: 0 4px;
        }
        .gwse-head-title { font-size: 15px; }
        .gwse-head-actions .gwse-btn {
          font-size: 11.5px;
          padding: 0 10px;
        }
        .gwse-card { flex: 0 0 122px; }
        .gwse-icon-box {
          width: 70px;
          height: 70px;
        }
      }

      /* ===================== รองรับโทรศัพท์แนวนอนความสูงน้อย (<= 520px) ===================== */
      @media (max-height: 520px) {
        .gwse-shell {
          flex-direction: row;
          padding: 6px 10px;
          padding: max(6px, env(safe-area-inset-top)) max(10px, env(safe-area-inset-right)) max(6px, env(safe-area-inset-bottom)) max(10px, env(safe-area-inset-left));
          gap: 8px;
          overflow: hidden;
        }
        .gwse-sidebar {
          display: flex;
          flex-direction: column;
          width: 210px;
          flex: 0 0 210px;
          height: 100%;
          padding: 8px 9px;
          gap: 4px;
          overflow-y: auto;
          overflow-x: hidden;
          -webkit-overflow-scrolling: touch;
        }
        .gwse-event-title {
          font-size: 13px;
          line-height: 1.15;
        }
        .gwse-net-row {
          font-size: 10px;
          gap: 5px;
        }
        .gwse-net-dot {
          width: 7px;
          height: 7px;
        }
        .gwse-pill-card {
          padding: 3px 8px;
          font-size: 10px;
          gap: 5px;
          flex-wrap: nowrap;
        }
        .gwse-pill-dot {
          width: 7px;
          height: 7px;
        }
        .gwse-info-box {
          padding: 5px 7px;
          font-size: 9.5px;
          line-height: 1.28;
        }
        .gwse-info-title {
          font-size: 10px;
          margin-bottom: 2px;
        }
        .gwse-info-box > div:last-child {
          font-size: 9px !important;
          margin-top: 2px !important;
          line-height: 1.2;
        }
        .gwse-countdown-mini {
          padding: 4px 6px;
          font-size: 9.5px;
          line-height: 1.2;
        }
        .gwse-side-row {
          gap: 4px;
          width: 100%;
        }
        .gwse-sidebar .gwse-btn {
          height: 29px;
          padding: 0 6px;
          font-size: 10.5px;
          flex-shrink: 0;
        }
        .gwse-side-spacer { display: none; }

        .gwse-main {
          flex: 1 1 auto;
          min-width: 0;
          min-height: 0;
          height: 100%;
          padding: 8px 10px 7px;
          gap: 6px;
          overflow: hidden;
        }
        .gwse-main-head {
          flex-wrap: nowrap;
          align-items: center;
          gap: 8px;
        }
        .gwse-main-head > div:first-child {
          min-width: 0;
          flex: 1 1 auto;
        }
        .gwse-head-title {
          font-size: 14px;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .gwse-head-sub { display: none; }
        .gwse-head-actions {
          width: auto;
          justify-content: flex-end;
          gap: 6px;
          flex-shrink: 0;
        }
        .gwse-badge-pill {
          padding: 3px 8px;
          font-size: 10px;
        }
        .gwse-head-actions .gwse-btn {
          height: 29px;
          padding: 0 9px;
          font-size: 10.5px;
        }
        .gwse-exp-wrap {
          padding: 5px 9px;
          gap: 4px;
        }
        .gwse-exp-meta {
          font-size: 10.5px;
          flex-wrap: nowrap;
          gap: 6px;
        }
        .gwse-exp-mid {
          order: 0;
          width: auto;
          flex: 1 1 auto;
          min-width: 0;
          font-size: 10px;
          text-align: center;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .gwse-bar-bg { height: 9px; }
        .gwse-track-outer {
          flex: 1 1 auto;
          min-height: 0;
          gap: 0;
        }
        .gwse-arrow { display: none; }
        .gwse-track {
          gap: 8px;
          padding: 3px 2px 5px;
        }
        .gwse-card { flex: 0 0 122px; }
        .gwse-card-head {
          padding: 5px 7px;
          font-size: 11px;
        }
        .gwse-card-cap { font-size: 9px; }
        .gwse-card-body {
          flex: 1 1 auto;
          min-height: 0;
          padding: 6px 6px 3px;
          gap: 3px;
        }
        .gwse-icon-box {
          width: 58px;
          height: 58px;
          padding: 4px;
        }
        .gwse-empty-frame {
          width: 48px;
          height: 48px;
        }
        .gwse-r-name {
          font-size: 11px;
          line-height: 1.18;
        }
        .gwse-r-sub {
          font-size: 9px;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          max-width: 100%;
        }
        .gwse-card-foot {
          min-height: 34px;
          padding: 3px 6px 6px;
        }
        .gwse-claim-btn {
          height: 26px;
          font-size: 11px;
        }
        .gwse-claimed-pill {
          height: 25px;
          font-size: 10.5px;
        }
        .gwse-footer-nav {
          font-size: 10px;
          gap: 8px;
        }
        .gwse-slider { min-height: 22px; }
      }

      /* มือถือแนวนอนจอเล็กพิเศษ (เช่น 568×320 / 640×360) */
      @media (max-height: 520px) and (max-width: 660px) {
        .gwse-sidebar {
          width: 176px;
          flex: 0 0 176px;
          padding: 6px 7px;
        }
        .gwse-exp-mid { display: none; }
        .gwse-head-title { font-size: 12.5px; }
        .gwse-card { flex: 0 0 112px; }
      }
    `;
    document.head.appendChild(style);
  }

  // ===================== สร้างหน้า UI Winter Snow Event 2026 =====================
  function ensureOverlay() {
    if (overlayEl) return overlayEl;
    injectStyles();

    overlayEl = document.createElement('div');
    overlayEl.id = 'gwseOverlay';
    overlayEl.innerHTML = `
      <div class="gwse-bg" id="gwseBgLayer"></div>
      <div class="gwse-scrim"></div>

      <div class="gwse-shell">
        <aside class="gwse-panel gwse-sidebar">
          <h1 class="gwse-event-title">${CFG.EVENT_NAME}</h1>

          <div class="gwse-net-row">
            <span class="gwse-net-dot" id="gwseNetDot"></span>
            <span id="gwseNetText">กำลังตรวจสอบเน็ต...</span>
          </div>

          <div class="gwse-pill-card">
            <span class="gwse-pill-dot"></span>
            <span id="gwseSummaryLv">Lv. 1 / ${CFG.MAX_LEVEL}</span>
            <span style="opacity:.45">•</span>
            <span id="gwseSummaryExp">0 / 100</span>
          </div>

          <div class="gwse-info-box">
            <div class="gwse-info-title">กติกาการรับ EXP (ต้องมีเน็ต)</div>
            <div class="gwse-exp-grid">
              <span>หนีสำเร็จโหมด Easy</span><span class="gwse-exp-val">+10 EXP</span>
              <span>หนีสำเร็จโหมด Normal</span><span class="gwse-exp-val">+30 EXP</span>
              <span>หนีสำเร็จโหมด Hard</span><span class="gwse-exp-val">+50 EXP</span>
              <span>หนีสำเร็จโหมด Extreme</span><span class="gwse-exp-val">+100 EXP</span>
            </div>
            <div style="margin-top:5px;opacity:.76;font-size:11.5px;">ได้ทั้ง Play Online และ Offline (หากต่อเน็ต)</div>
          </div>

          <div class="gwse-countdown-mini" id="gwseCountdownPill">${CFG.TARGET_LABEL}</div>

          <button type="button" class="gwse-btn gwse-btn-green" id="gwseJumpCurrentBtn">ไปยังเลเวลปัจจุบัน</button>
          <div class="gwse-side-row">
            <button type="button" class="gwse-btn gwse-btn-gray" id="gwseJumpStartBtn">เลเวล 1</button>
            <button type="button" class="gwse-btn gwse-btn-gray" id="gwseJumpEndBtn">เลเวล ${CFG.MAX_LEVEL}</button>
          </div>
          <button type="button" class="gwse-btn gwse-btn-gray" id="gwseSoundBtn">🔊 เพลงอีเวนต์</button>

          <div class="gwse-side-spacer"></div>
          <button type="button" class="gwse-btn gwse-btn-back" id="gwseBackBtn">กลับหน้าหลัก</button>
        </aside>

        <section class="gwse-panel gwse-main">
          <div class="gwse-main-head">
            <div>
              <h2 class="gwse-head-title">รางวัลประจำเลเวล 1 – ${CFG.MAX_LEVEL}</h2>
              <p class="gwse-head-sub">เลื่อนซ้าย-ขวาเพื่อดูของรางวัลทั้งหมด (ปุ่มกดรับจะแสดงเมื่อถึงเลเวลเท่านั้น)</p>
            </div>
            <div class="gwse-head-actions">
              <div class="gwse-badge-pill" id="gwseHeaderBadge">Lv. 1 / ${CFG.MAX_LEVEL}</div>
              <button type="button" class="gwse-btn gwse-btn-gold" id="gwseNextRewardBtn">ไปรางวัลถัดไป</button>
            </div>
          </div>

          <div class="gwse-exp-wrap">
            <div class="gwse-exp-meta">
              <span class="gwse-exp-left" id="gwseBarLvLeft">LV. 1</span>
              <span class="gwse-exp-mid" id="gwseBarNext">รางวัลถัดไป: Lv. 5 เสื้อคริสต์มาส</span>
              <span class="gwse-exp-right" id="gwseBarExpRight">0 / 100 EXP</span>
            </div>
            <div class="gwse-bar-bg">
              <div class="gwse-bar-fill" id="gwseBarFill"></div>
            </div>
          </div>

          <div class="gwse-track-outer">
            <button type="button" class="gwse-arrow" id="gwseArrowLeft" aria-label="เลื่อนซ้ายไปเลเวลต่ำกว่า">‹</button>
            <div class="gwse-track" id="gwseTrack"></div>
            <button type="button" class="gwse-arrow" id="gwseArrowRight" aria-label="เลื่อนขวาไปเลเวลสูงขึ้น">›</button>
          </div>

          <div class="gwse-footer-nav">
            <span>LV.1</span>
            <input type="range" min="0" max="1000" value="0" class="gwse-slider" id="gwseScrollRange" aria-label="เลื่อนแถบเลเวล">
            <span>LV.${CFG.MAX_LEVEL}</span>
          </div>
        </section>
      </div>
    `;
    document.body.appendChild(overlayEl);

    overlayEl.querySelector('#gwseBgLayer').style.backgroundImage = `url("${CFG.BG_PATH}")`;

    netDotEl = overlayEl.querySelector('#gwseNetDot');
    netTextEl = overlayEl.querySelector('#gwseNetText');
    countdownPillEl = overlayEl.querySelector('#gwseCountdownPill');
    summaryLvEl = overlayEl.querySelector('#gwseSummaryLv');
    summaryExpEl = overlayEl.querySelector('#gwseSummaryExp');
    barLvLeftEl = overlayEl.querySelector('#gwseBarLvLeft');
    barNextEl = overlayEl.querySelector('#gwseBarNext');
    barExpRightEl = overlayEl.querySelector('#gwseBarExpRight');
    barFillEl = overlayEl.querySelector('#gwseBarFill');
    headerBadgeEl = overlayEl.querySelector('#gwseHeaderBadge');
    nextBtnEl = overlayEl.querySelector('#gwseNextRewardBtn');
    soundBtnEl = overlayEl.querySelector('#gwseSoundBtn');
    trackEl = overlayEl.querySelector('#gwseTrack');
    scrollRangeEl = overlayEl.querySelector('#gwseScrollRange');

    buildLevelCards();
    bindTrackInteractions();

    // กันคลิกทะลุไป game.js (ใช้ passive กับ touchstart เพื่อให้เลื่อนบนมือถือลื่น)
    ['pointerdown', 'touchstart', 'click'].forEach((ev) => {
      overlayEl.addEventListener(ev, (e) => {
        if (e.target.closest('#gwseBackBtn')) return;
        e.stopPropagation();
      }, ev === 'touchstart' ? { passive: true } : false);
    });

    overlayEl.querySelector('#gwseBackBtn').addEventListener('click', (e) => {
      const resumed = closeScreen(true);
      if (resumed) e.stopPropagation();
    });

    soundBtnEl.addEventListener('click', () => {
      previewMuted = !previewMuted;
      updateSoundBtn();
      if (previewMuted) stopEventBgm();
      else startEventBgm();
    });

    overlayEl.querySelector('#gwseJumpCurrentBtn').addEventListener('click', () => scrollToLevel(evData.level, true));
    overlayEl.querySelector('#gwseJumpStartBtn').addEventListener('click', () => scrollToLevel(1, false));
    overlayEl.querySelector('#gwseJumpEndBtn').addEventListener('click', () => scrollToLevel(CFG.MAX_LEVEL, false));
    nextBtnEl.addEventListener('click', jumpToNextReward);

    overlayEl.querySelector('#gwseArrowLeft').addEventListener('click', () => {
      safeScrollBy(trackEl, -480);
    });
    overlayEl.querySelector('#gwseArrowRight').addEventListener('click', () => {
      safeScrollBy(trackEl, 480);
    });

    return overlayEl;
  }

  function buildLevelCards() {
    trackEl.innerHTML = '';
    cardEls.clear();

    for (let lv = 1; lv <= CFG.MAX_LEVEL; lv++) {
      const reward = REWARDS[lv] || null;
      const card = document.createElement('div');
      card.className = 'gwse-card ' + (reward ? 'has-reward' : 'empty-slot');
      card.dataset.level = String(lv);

      const head = document.createElement('div');
      head.className = 'gwse-card-head';
      head.innerHTML = `<span>LV. ${lv}</span><span class="gwse-card-cap">${lv < CFG.MAX_LEVEL ? getExpCap(lv) + ' EXP' : 'MAX'}</span>`;
      card.appendChild(head);

      const body = document.createElement('div');
      body.className = 'gwse-card-body';

      if (reward) {
        const iconBox = document.createElement('div');
        iconBox.className = 'gwse-icon-box';
        if (reward.iconUrl) {
          const img = document.createElement('img');
          img.src = reward.iconUrl;
          img.alt = reward.name;
          img.onerror = () => { iconBox.innerHTML = reward.svg; };
          iconBox.appendChild(img);
        } else {
          iconBox.innerHTML = reward.svg;
        }
        const nameEl = document.createElement('div');
        nameEl.className = 'gwse-r-name';
        nameEl.textContent = reward.name;
        const subEl = document.createElement('div');
        subEl.className = 'gwse-r-sub';
        subEl.textContent = reward.sub;
        body.append(iconBox, nameEl, subEl);
      } else {
        const blank = document.createElement('div');
        blank.className = 'gwse-empty-frame';
        body.appendChild(blank);
      }
      card.appendChild(body);

      const foot = document.createElement('div');
      foot.className = 'gwse-card-foot';
      card.appendChild(foot);

      trackEl.appendChild(card);
      cardEls.set(lv, { card, foot, reward });
    }
  }

  function bindTrackInteractions() {
    // 1. ลากด้วยเมาส์ไปทางซ้าย-ขวาได้ลื่น ๆ
    let isDown = false;
    let startX = 0;
    let startScroll = 0;
    let moved = false;

    trackEl.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      if (e.target.closest('button')) return;
      isDown = true;
      moved = false;
      startX = e.clientX;
      startScroll = trackEl.scrollLeft;
      trackEl.classList.add('gwse-dragging');
    });
    window.addEventListener('pointermove', (e) => {
      if (!isDown) return;
      const dx = e.clientX - startX;
      if (Math.abs(dx) > 5) moved = true;
      if (moved) trackEl.scrollLeft = startScroll - dx * 1.15;
    });
    window.addEventListener('pointerup', () => {
      if (!isDown) return;
      isDown = false;
      trackEl.classList.remove('gwse-dragging');
    });

    // 2. หมุนลูกกลิ้งเมาส์ขึ้น-ลง เพื่อเลื่อนตารางซ้าย-ขวา
    trackEl.addEventListener('wheel', (e) => {
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        e.preventDefault();
        trackEl.scrollLeft += e.deltaY * 1.2;
      }
    }, { passive: false });

    // 3. ซิงก์กับสไลเดอร์ด้านล่าง
    trackEl.addEventListener('scroll', syncScrollRange, { passive: true });
    const applyRangeScroll = () => {
      const maxScroll = Math.max(0, trackEl.scrollWidth - trackEl.clientWidth);
      trackEl.scrollLeft = (Number(scrollRangeEl.value) / 1000) * maxScroll;
    };
    scrollRangeEl.addEventListener('input', applyRangeScroll);
    scrollRangeEl.addEventListener('change', applyRangeScroll);
  }

  function refreshAllUI() {
    if (!overlayEl) return;

    const lv = evData.level;
    const isMax = lv >= CFG.MAX_LEVEL;
    const cap = getExpCap(lv);
    const pct = isMax ? 100 : Math.max(0, Math.min(100, (evData.exp / cap) * 100));

    summaryLvEl.textContent = `Lv. ${lv} / ${CFG.MAX_LEVEL}`;
    summaryExpEl.textContent = isMax ? 'MAX' : `${evData.exp} / ${cap}`;
    headerBadgeEl.textContent = `Lv. ${lv} / ${CFG.MAX_LEVEL}`;
    barLvLeftEl.textContent = `LV. ${lv}`;
    barExpRightEl.textContent = isMax ? 'MAX LEVEL' : `${evData.exp} / ${cap} EXP`;
    barFillEl.style.width = pct.toFixed(2) + '%';

    const rewardLevels = Object.keys(REWARDS).map(Number).sort((a, b) => a - b);
    const claimableLv = rewardLevels.find((rLv) => rLv <= lv && !evData.claimed.includes(rLv));
    const nextLockedLv = rewardLevels.find((rLv) => rLv > lv);

    if (claimableLv != null) {
      barNextEl.textContent = `พร้อมกดรับ! Lv.${claimableLv} ${REWARDS[claimableLv].name}`;
      nextBtnEl.textContent = `ไปรับ Lv.${claimableLv}`;
    } else if (nextLockedLv != null) {
      barNextEl.textContent = `รางวัลถัดไป: Lv.${nextLockedLv} ${REWARDS[nextLockedLv].name}`;
      nextBtnEl.textContent = `ดู Lv.${nextLockedLv}`;
    } else {
      barNextEl.textContent = 'รับของรางวัลครบทุกชิ้นแล้ว!';
      nextBtnEl.textContent = 'ดูรางวัลครบแล้ว';
    }

    // อัปเดตสถานะทุกช่อง 1–50
    for (let i = 1; i <= CFG.MAX_LEVEL; i++) {
      const rec = cardEls.get(i);
      if (!rec) continue;
      const { card, foot, reward } = rec;
      const unlocked = i <= lv;
      const claimed = reward && evData.claimed.includes(i);
      const claimable = reward && unlocked && !claimed;

      card.classList.toggle('unlocked', unlocked);
      card.classList.toggle('locked', !unlocked);
      card.classList.toggle('current', i === lv);
      card.classList.toggle('claimable', !!claimable);

      // กฎสำคัญ: ถ้ายังไม่ถึงเลเวล ห้ามมีปุ่ม "กดรับ" ขึ้นข้างล่างรูปภาพเด็ดขาด!
      foot.innerHTML = '';
      if (!reward) continue;

      if (claimed) {
        const badge = document.createElement('div');
        badge.className = 'gwse-claimed-pill';
        badge.textContent = 'รับแล้ว ✓';
        foot.appendChild(badge);
      } else if (unlocked) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'gwse-claim-btn';
        btn.textContent = 'กดรับ';
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          claimReward(i);
        });
        foot.appendChild(btn);
      }
    }

    updateNetBadge();
    updateCountdownText();
    syncScrollRange();
  }

  function claimReward(level) {
    // ตรวจสอบซ้ำเพื่อป้องกันการโกง
    loadEventData();
    const reward = REWARDS[level];
    if (!reward) return false;
    if (evData.level < reward.level) {
      showGlobalToast(`ต้องถึงเลเวล ${reward.level} ก่อนจึงจะกดรับได้`, '#f87171', 2600);
      return false;
    }
    if (evData.claimed.includes(reward.level)) return false;

    evData.claimed.push(reward.level);
    saveEventData();
    grantRewardToInventory(reward);
    refreshAllUI();

    showGlobalToast(`ได้รับ "${reward.name}" แล้ว! เข้าคลังสกินเรียบร้อย`, '#fde047', 3500);
    return true;
  }

  function scrollToLevel(level, pulse) {
    const rec = cardEls.get(Math.max(1, Math.min(CFG.MAX_LEVEL, level)));
    if (!rec || !trackEl) return;
    const cardLeft = rec.card.offsetLeft;
    const targetScroll = cardLeft - (trackEl.clientWidth / 2) + (rec.card.offsetWidth / 2);
    safeScrollTo(trackEl, targetScroll, true);
    if (pulse) {
      rec.card.classList.remove('pulse');
      void rec.card.offsetWidth;
      rec.card.classList.add('pulse');
    }
  }

  function jumpToNextReward() {
    const rewardLevels = Object.keys(REWARDS).map(Number).sort((a, b) => a - b);
    const claimableLv = rewardLevels.find((rLv) => rLv <= evData.level && !evData.claimed.includes(rLv));
    if (claimableLv != null) { scrollToLevel(claimableLv, true); return; }
    const nextLockedLv = rewardLevels.find((rLv) => rLv > evData.level);
    scrollToLevel(nextLockedLv != null ? nextLockedLv : 45, true);
  }

  function updateNetBadge() {
    if (!netDotEl || !netTextEl) return;
    if (cachedOnlineState) {
      netDotEl.classList.remove('offline');
      netTextEl.textContent = 'เชื่อมต่อเน็ตแล้ว • นับ EXP';
    } else {
      netDotEl.classList.add('offline');
      netTextEl.textContent = 'ไม่มีเน็ต • เล่น Offline จะไม่นับ EXP';
    }
  }

  function updateCountdownText() {
    if (!countdownPillEl) return;
    const startMs = new Date(CFG.EVENT_START_ISO).getTime();
    const diff = startMs - Date.now();
    if (diff <= 0) {
      countdownPillEl.textContent = '🎄 อีเวนต์เริ่มแล้ว! • Winter Snow 2026';
      return;
    }
    const sec = Math.floor(diff / 1000);
    const h = String(Math.floor(sec / 3600)).padStart(2, '0');
    const m = String(Math.floor((sec % 3600) / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    countdownPillEl.textContent = `เริ่มใน ${h}:${m}:${s} (${CFG.TARGET_LABEL})`;
  }

  function updateSoundBtn() {
    if (!soundBtnEl) return;
    soundBtnEl.textContent = previewMuted ? '🔇 ปิดเพลงอีเวนต์' : '🔊 เพลงอีเวนต์';
  }

  // ===================== เปิด / ปิดหน้าต่างอีเวนต์ =====================
  let countdownTimer = null;
  let audioWatchTimer = null;

  function openScreen() {
    loadEventData();
    ensureOverlay();
    if (isOpen) return;

    isOpen = true;
    window.__granachiChristmasOpen = true;
    silenceAllMenuAudio();
    startEventBgm();

    refreshAllUI();
    overlayEl.classList.add('gwse-open');
    verifyInternetOnline(true);

    requestAnimationFrame(() => scrollToLevel(evData.level, false));

    clearInterval(countdownTimer);
    countdownTimer = setInterval(updateCountdownText, 1000);

    clearInterval(audioWatchTimer);
    audioWatchTimer = setInterval(() => {
      if (!isOpen) return;
      const onlineMenu = document.getElementById('onlineMenu');
      const s = safeGetState();
      if ((onlineMenu && !onlineMenu.classList.contains('hidden')) || (s && s.phase === 'playing')) {
        closeScreen(false);
        return;
      }
      silenceAllMenuAudio();
    }, 180);
  }

  function closeScreen(resumeMusic = true) {
    if (!isOpen) return false;
    isOpen = false;
    window.__granachiChristmasOpen = false;

    clearInterval(countdownTimer); countdownTimer = null;
    clearInterval(audioWatchTimer); audioWatchTimer = null;

    if (overlayEl) overlayEl.classList.remove('gwse-open');
    stopEventBgm();

    if (resumeMusic) return resumeEquippedOrOriginalMenuAudio();
    return true;
  }

  // ===================== วางปุ่มอีเวนต์ใต้ EXIT ให้ทรงเหมือน PLAY / PLAY ONLINE / EXIT =====================
  function findExitButton(mainMenu) {
    const byId = mainMenu.querySelector('#exitBtn, #btnExit, #exitButton, #quitBtn, [data-action="exit"]');
    if (byId) return byId;
    const btns = mainMenu.querySelectorAll('button, a, [role="button"]');
    for (let i = 0; i < btns.length; i++) {
      const el = btns[i];
      if (el.id === 'granachiChristmasBtn') continue;
      const t = (el.textContent || '').trim().toLowerCase();
      if (t === 'exit' || t === 'quit' || t === 'ออกจากเกม' || /^exit\b/.test(t)) return el;
    }
    return null;
  }

  function syncMenuButtonLook(btn, refBtn) {
    if (!btn || !refBtn) return;
    const cs = window.getComputedStyle(refBtn);
    const rect = refBtn.getBoundingClientRect();

    // เลียนแบบขนาด ฟอนต์ ขอบ และระยะชิดซ้ายจากปุ่ม EXIT / PLAY เป๊ะ ๆ (ไม่ให้ล้นจอแคบ)
    const maxW = Math.max(100, window.innerWidth - 24);
    if (rect.width >= 100) btn.style.width = Math.min(Math.round(rect.width), maxW) + 'px';
    if (rect.height >= 34) btn.style.height = Math.round(rect.height) + 'px';
    if (cs.borderRadius) btn.style.borderRadius = cs.borderRadius;
    if (cs.fontFamily) btn.style.fontFamily = cs.fontFamily;
    if (cs.fontSize) btn.style.fontSize = cs.fontSize;
    if (cs.fontWeight) btn.style.fontWeight = cs.fontWeight;
    if (cs.letterSpacing) btn.style.letterSpacing = cs.letterSpacing;
    if (cs.paddingLeft) btn.style.paddingLeft = cs.paddingLeft;
    if (cs.paddingRight) btn.style.paddingRight = cs.paddingRight;
    if (cs.justifyContent && cs.justifyContent !== 'normal') btn.style.justifyContent = cs.justifyContent;
    if (cs.textAlign) btn.style.textAlign = cs.textAlign;

    // ระยะห่างแนวตั้งให้เท่ากับปุ่ม PLAY ONLINE -> EXIT
    const prevEl = refBtn.previousElementSibling;
    if (prevEl) {
      const gap = Math.round(rect.top - prevEl.getBoundingClientRect().bottom);
      if (gap >= 4 && gap <= 26) btn.style.marginTop = gap + 'px';
    }
  }

  function mountMenuButton() {
    const mainMenu = document.getElementById('mainMenu');
    if (!mainMenu) return false;

    const exitBtn = findExitButton(mainMenu);
    if (!exitBtn) return false;

    injectStyles();

    const existing = mainMenu.querySelector('#granachiChristmasBtn');
    if (existing) {
      menuBtnEl = existing;
      syncMenuButtonLook(menuBtnEl, exitBtn);
      return true;
    }

    menuBtnEl = document.createElement('button');
    menuBtnEl.id = 'granachiChristmasBtn';
    menuBtnEl.type = 'button';
    menuBtnEl.className = 'gwse-main-btn';
    menuBtnEl.textContent = '🎄 ' + CFG.EVENT_BUTTON_TEXT;

    ['pointerdown', 'touchstart'].forEach((ev) => {
      menuBtnEl.addEventListener(ev, (e) => e.stopPropagation(), { passive: true });
    });
    menuBtnEl.addEventListener('click', (e) => {
      e.stopPropagation();
      e.preventDefault();
      openScreen();
    });

    let anchor = exitBtn;
    const parent = exitBtn.parentElement;
    if (parent && parent !== mainMenu) {
      const pcs = window.getComputedStyle(parent);
      if (pcs.display.includes('flex') && !pcs.flexDirection.includes('column') && !pcs.flexWrap.includes('wrap')) {
        anchor = parent;
      }
    }
    anchor.insertAdjacentElement('afterend', menuBtnEl);
    syncMenuButtonLook(menuBtnEl, exitBtn);
    return true;
  }

  // ===================== เริ่มระบบอัตโนมัติ =====================
  loadEventData();
  installAudioGuards();

  const tryMount = () => mountMenuButton();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', tryMount);
  else tryMount();
  window.addEventListener('load', tryMount);

  const handleViewportChange = () => {
    const mainMenu = document.getElementById('mainMenu');
    if (mainMenu && menuBtnEl) {
      const exitBtn = findExitButton(mainMenu);
      if (exitBtn) syncMenuButtonLook(menuBtnEl, exitBtn);
    }
    if (isOpen) {
      requestAnimationFrame(() => syncScrollRange());
    }
  };
  window.addEventListener('resize', handleViewportChange);
  window.addEventListener('orientationchange', () => setTimeout(handleViewportChange, 120));

  window.addEventListener('online', () => verifyInternetOnline(true));
  window.addEventListener('offline', () => { cachedOnlineState = false; updateNetBadge(); });
  window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && isOpen) closeScreen(true); });

  let mountTries = 0;
  const mountPoll = setInterval(() => {
    mountTries++;
    if (mountMenuButton() && mountTries > 4) clearInterval(mountPoll);
    if (mountTries > 40) clearInterval(mountPoll);
  }, 250);

  setInterval(pollGameWinState, 260);
  verifyInternetOnline(true);

  // API ปลอดภัย (ไม่มีฟังก์ชันโกงเสก EXP หรือปลดล็อกฟรี)
  window.GranachiChristmas = {
    __initialized: true,
    REWARDS,
    CFG: {
      EVENT_NAME: CFG.EVENT_NAME,
      MAX_LEVEL: CFG.MAX_LEVEL,
      STORAGE_KEY: CFG.STORAGE_KEY,
      SHARED_INVENTORY_KEY: CFG.SHARED_INVENTORY_KEY,
      INTEGRITY_SALT: CFG.INTEGRITY_SALT,
    },
    open: openScreen,
    close: () => closeScreen(true),
    claim: claimReward,
    getProgress() {
      return {
        level: evData.level,
        exp: evData.exp,
        expCap: evData.level >= CFG.MAX_LEVEL ? 0 : getExpCap(evData.level),
        claimed: evData.claimed.slice(),
        totalWins: evData.totalWins,
        online: cachedOnlineState,
      };
    },
    getDebugInfo() {
      return {
        isOpen,
        level: evData.level,
        exp: evData.exp,
        expCap: getExpCap(evData.level),
        claimed: evData.claimed.slice(),
        online: cachedOnlineState,
        buttonMounted: !!document.getElementById('granachiChristmasBtn'),
        skinConnected: !!(window.GranachiSkin && window.GranachiSkin.__initialized),
        runActive,
        currentRunDifficulty,
      };
    },
  };
})();