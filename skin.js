/* =========================================================================
 * skin.js — ระบบคลังสกิน, ชุดตัวละคร (เชื่อม avatar.js), ธีมบ้านคริสต์มาส
 *           และระบบแผ่นเสียงเพลงหน้าเมนูถาวร (song/BGM_Christmas.mp3)
 *
 * - ไม่ต้องแก้ game.js, online.js, avatar.js หรือ christmas.js
 * - เชื่อมกับ christmas.js ผ่าน window.GranachiSkin และคีย์ storage เดียวกัน
 * - เก็บไฟล์เพลง BGM_Christmas.mp3 ไว้ถาวรในไฟล์นี้ แม้ลบ christmas.js หลังจบอีเวนต์
 * - มีฟังก์ชันให้ menuskin.js เรียกใช้ครบทั้ง สกินบ้าน / สกินชุดผู้เล่น / แผ่นเพลง
 * ========================================================================= */
(function () {
  'use strict';

  if (window.GranachiSkin && window.GranachiSkin.__initialized) return;

  // ===================== ตั้งค่าคงที่ (ตรงกับ christmas.js) =====================
  const CFG = {
    SHARED_INVENTORY_KEY: 'granachi_skin_inventory_v1',
    EVENT_STORAGE_KEY: 'granachi_winter_snow_2026_v1',
    INTEGRITY_SALT: 'GRN_2026_WSE_SALT_#91X',
    XMAS_BGM_PATH: 'song/BGM_Christmas.mp3',
    MENU_BGM_VOLUME: 0.72,
    DEFAULT_DISC_ID: 'original_menu_disc',

    // ตั้งค่าซิงก์สกิน & ธีมบ้านออนไลน์ (Auto-discover Firebase RTDB จาก online.js)
    FIREBASE_DB_URL: '',
    SYNC_POLL_MS: 1800,
    SYNC_HEARTBEAT_MS: 5500,
    PEER_TTL_MS: 22000,
  };

  // รายการของรางวัลจาก Winter Snow Event 2026 สำหรับตรวจสอบความถูกต้อง (กันโกง)
  const WSE_REQUIRED_LEVEL = {
    xmas_shirt: 5,
    xmas_house_theme: 15,
    xmas_santa_mask: 25,
    xmas_santa_hat: 35,
    xmas_menu_disc: 45,
  };

  // ===================== แคตตาล็อกสกินทั้งหมด (ใช้ร่วมกับ menuskin.js) =====================
  const CATALOG = {
    house: [
      {
        id: 'xmas_house_theme',
        category: 'house',
        slot: 'houseTheme',
        name: 'ธีมคริสต์มาส',
        sub: 'สโนว์แมน ต้นคริสต์มาส ไฟประดับ และหิมะตก',
        source: 'Winter Snow Event 2026 • Lv.15',
        eventLevel: 15,
        removable: true,
        svg: `
          <svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <rect x="8" y="10" width="104" height="100" rx="14" fill="#172554" stroke="#93c5fd" stroke-opacity="0.4" stroke-width="2"/>
            <rect x="8" y="88" width="104" height="22" rx="6" fill="#e2e8f0"/>
            <rect x="24" y="50" width="54" height="44" rx="2" fill="#7c4a2d" stroke="#3e2415" stroke-width="1.5"/>
            <path d="M16 53 L51 24 L86 53 Z" fill="#b91c1c" stroke="#f8fafc" stroke-width="2" stroke-linejoin="round"/>
            <path d="M17 53 Q34 45 51 29 Q68 45 85 53" fill="none" stroke="#f8fafc" stroke-width="4.5" stroke-linecap="round"/>
            <rect x="31" y="59" width="13" height="13" rx="2" fill="#fde68a" stroke="#451a03" stroke-width="1.4"/>
            <rect x="59" y="59" width="13" height="13" rx="2" fill="#fde68a" stroke="#451a03" stroke-width="1.4"/>
            <rect x="45" y="73" width="12" height="21" rx="2" fill="#7c2d12" stroke="#facc15" stroke-width="1.4"/>
            <circle cx="51" cy="81" r="3" fill="#16a34a" stroke="#ef4444" stroke-width="1"/>
            <g>
              <circle cx="28" cy="55" r="2.2" fill="#facc15"/><circle cx="39" cy="57" r="2.2" fill="#ef4444"/>
              <circle cx="51" cy="58" r="2.2" fill="#22c55e"/><circle cx="64" cy="57" r="2.2" fill="#38bdf8"/>
              <circle cx="75" cy="55" r="2.2" fill="#facc15"/>
            </g>
            <g transform="translate(89, 76)">
              <circle cx="0" cy="11" r="10" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1"/>
              <circle cx="0" cy="-2" r="7" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1"/>
              <circle cx="-2.4" cy="-3.5" r="1.1" fill="#0f172a"/><circle cx="2.4" cy="-3.5" r="1.1" fill="#0f172a"/>
              <path d="M0 -1 L6 0.4 L0 1.6 Z" fill="#f97316"/>
              <rect x="-5.5" y="4" width="11" height="3" rx="1" fill="#dc2626"/>
              <rect x="-5" y="-11" width="10" height="4" rx="1" fill="#1e293b"/>
              <rect x="-3.2" y="-15" width="6.4" height="5" fill="#1e293b"/>
            </g>
          </svg>`,
      },
      {
        id: 'upcoming_house_theme',
        category: 'house',
        slot: 'houseTheme',
        name: 'ธีมใหม่เร็วๆ นี้',
        sub: 'รออัปเดตในอีเวนต์ถัดไป',
        source: 'Coming Soon',
        comingSoon: true,
        removable: true,
        svg: `
          <svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <rect x="10" y="12" width="100" height="96" rx="14" fill="#1f2937" stroke="#64748b" stroke-dasharray="6 4" stroke-width="2"/>
            <text x="60" y="71" text-anchor="middle" fill="#94a3b8" font-size="40" font-weight="900" font-family="system-ui,sans-serif">?</text>
          </svg>`,
      },
    ],
    character: [
      {
        id: 'xmas_shirt',
        category: 'character',
        slot: 'shirt',
        name: 'เสื้อคริสต์มาส',
        sub: 'ลายถักสีแดง-เขียวพร้อมเกล็ดหิมะ',
        source: 'Winter Snow Event 2026 • Lv.5',
        eventLevel: 5,
        removable: true,
        textureUrl: '', // ถ้ามีไฟล์ PNG ลายเสื้อ สามารถใส่ path เช่น 'texture/shirt_xmas.png' ได้เลย
        svg: `
          <svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <path d="M36 22 L48 16 Q60 25 72 16 L84 22 L106 42 L92 58 L81 48 L81 102 L39 102 L39 48 L28 58 L14 42 Z"
                  fill="#b91c1c" stroke="#ffe5e5" stroke-opacity="0.55" stroke-width="2" stroke-linejoin="round"/>
            <rect x="39" y="53" width="42" height="17" fill="#15803d"/>
            <rect x="39" y="51" width="42" height="4" fill="#f8fafc"/>
            <rect x="39" y="69" width="42" height="4" fill="#f8fafc"/>
            <path d="M40 59 L45 64 L50 59 L55 64 L60 59 L65 64 L70 59 L75 64 L80 59"
                  fill="none" stroke="#facc15" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
            <circle cx="60" cy="38" r="3" fill="#fff"/>
            <path d="M60 80 L60 92 M54 86 L66 86 M56 82 L64 90 M64 82 L56 90" stroke="#fff7ed" stroke-width="2" stroke-linecap="round"/>
            <path d="M46 18 Q60 29 74 18" fill="none" stroke="#f8fafc" stroke-width="4.5" stroke-linecap="round"/>
            <rect x="39" y="96" width="42" height="6" rx="2" fill="#f8fafc"/>
          </svg>`,
      },
      {
        id: 'xmas_santa_mask',
        category: 'character',
        slot: 'mask',
        name: 'หน้ากากซานต้า',
        sub: 'หน้ากากพร้อมหนวดเคราสีขาว',
        source: 'Winter Snow Event 2026 • Lv.25',
        eventLevel: 25,
        removable: true,
        svg: `
          <svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <path d="M24 34 Q60 18 96 34 L96 60 Q96 76 60 76 Q24 76 24 60 Z" fill="#f8c8a0" stroke="#e5a078" stroke-width="2"/>
            <path d="M22 49 Q16 74 30 92 Q44 108 60 108 Q76 108 90 92 Q104 74 98 49 Q88 64 76 64 Q68 64 60 58 Q52 64 44 64 Q32 64 22 49 Z"
                  fill="#f8fafc" stroke="#94a3b8" stroke-width="1.5" stroke-linejoin="round"/>
            <ellipse cx="44" cy="45" rx="6.5" ry="5" fill="#1e293b"/>
            <ellipse cx="76" cy="45" rx="6.5" ry="5" fill="#1e293b"/>
            <path d="M35 35 Q44 29 53 36" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/>
            <path d="M67 36 Q76 29 85 35" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/>
            <path d="M60 61 Q44 54 34 67 Q44 73 59 68 Q75 73 86 67 Q76 54 60 61 Z"
                  fill="#fff" stroke="#94a3b8" stroke-width="1.5" stroke-linejoin="round"/>
            <circle cx="60" cy="55" r="7.5" fill="#ef4444" stroke="#991b1b" stroke-width="1.2"/>
          </svg>`,
      },
      {
        id: 'xmas_santa_hat',
        category: 'character',
        slot: 'hat',
        name: 'หมวกคริสต์มาส',
        sub: 'หมวกซานต้าสีแดงปลายพู่ขาว',
        source: 'Winter Snow Event 2026 • Lv.35',
        eventLevel: 35,
        removable: true,
        svg: `
          <svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <path d="M22 80 Q28 24 68 24 Q90 24 98 62 L85 66 Q79 44 64 44 Q58 44 56 48 Q75 62 84 80 Z"
                  fill="#dc2626" stroke="#fca5a5" stroke-opacity="0.45" stroke-width="2" stroke-linejoin="round"/>
            <rect x="14" y="74" width="76" height="22" rx="11" fill="#f8fafc" stroke="#94a3b8" stroke-width="1.5"/>
            <circle cx="96" cy="68" r="12" fill="#f8fafc" stroke="#94a3b8" stroke-width="1.5"/>
          </svg>`,
      },
    ],
    music: [
      {
        id: 'original_menu_disc',
        category: 'music',
        slot: 'disc',
        name: 'เพลงหลัก GranAchi',
        sub: 'แผ่นซีดีเพลงหน้าเมนูต้นฉบับของเกม',
        source: 'เพลงติดตัวเริ่มต้น',
        defaultOwned: true,
        removable: false,
        trackPath: null,
        svg: `
          <svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <defs>
              <linearGradient id="gsOrigCd" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stop-color="#475569"/>
                <stop offset="32%" stop-color="#e2e8f0"/>
                <stop offset="60%" stop-color="#334155"/>
                <stop offset="82%" stop-color="#cbd5e1"/>
                <stop offset="100%" stop-color="#1e293b"/>
              </linearGradient>
            </defs>
            <circle cx="60" cy="60" r="46" fill="url(#gsOrigCd)" stroke="#f8fafc" stroke-opacity="0.65" stroke-width="2"/>
            <path d="M60 60 L26 30 A46 46 0 0 1 54 15 Z" fill="#38bdf8" opacity="0.22"/>
            <path d="M60 60 L92 90 A46 46 0 0 1 66 105 Z" fill="#e2e8f0" opacity="0.25"/>
            <circle cx="60" cy="60" r="21" fill="#1e293b" stroke="#94a3b8" stroke-width="2"/>
            <circle cx="60" cy="60" r="7" fill="#09090b" stroke="#f8fafc" stroke-width="1.5"/>
          </svg>`,
      },
      {
        id: 'xmas_menu_disc',
        category: 'music',
        slot: 'disc',
        name: 'แผ่นเพลงคริสต์มาส',
        sub: 'BGM_Christmas.mp3 (เก็บถาวรใน skin.js)',
        source: 'Winter Snow Event 2026 • Lv.45',
        eventLevel: 45,
        removable: true,
        trackPath: CFG.XMAS_BGM_PATH,
        svg: `
          <svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
            <defs>
              <linearGradient id="gsXmasCd" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stop-color="#334155"/>
                <stop offset="28%" stop-color="#e2e8f0"/>
                <stop offset="56%" stop-color="#1e293b"/>
                <stop offset="80%" stop-color="#93c5fd"/>
                <stop offset="100%" stop-color="#0f172a"/>
              </linearGradient>
            </defs>
            <circle cx="60" cy="60" r="46" fill="url(#gsXmasCd)" stroke="#f8fafc" stroke-opacity="0.7" stroke-width="2"/>
            <circle cx="60" cy="60" r="22" fill="#991b1b" stroke="#facc15" stroke-width="2.2"/>
            <path d="M60 44 L51 58 L55 58 L48 67 L72 67 L65 58 L69 58 Z" fill="#22c55e" stroke="#dcfce7" stroke-width="0.9"/>
            <circle cx="60" cy="60" r="6" fill="#18181b" stroke="#f8fafc" stroke-width="1.5"/>
          </svg>`,
      },
    ],
  };

  const FLAT_CATALOG = {};
  Object.keys(CATALOG).forEach((cat) => {
    CATALOG[cat].forEach((item) => { FLAT_CATALOG[item.id] = item; });
  });

  // ===================== ระบบตรวจสอบลายเซ็นข้อมูล & กันโกง =====================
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

  function makeClaimSeal(itemId, claimedAt, level) {
    return hashPair(CFG.INTEGRITY_SALT + '|CLAIM_SEAL|' + itemId + '|' + String(claimedAt || 0) + '|' + String(level || 0));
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
        console.warn('[skin.js] ตรวจพบข้อมูลไม่ตรงลายเซ็นใน', key, '— รีเซ็ตกลับค่าปลอดภัย');
        return fallbackObj;
      }
      return parsed.data;
    } catch (_) {
      return fallbackObj;
    }
  }

  function writeSigned(key, dataObj) {
    try {
      localStorage.setItem(key, JSON.stringify({ data: dataObj, sig: signPayload(dataObj) }));
    } catch (_) {}
  }

  function defaultInventory() {
    return {
      v: 1,
      unlocked: [CFG.DEFAULT_DISC_ID],
      equipped: {
        houseTheme: null,
        shirt: null,
        mask: null,
        hat: null,
        disc: CFG.DEFAULT_DISC_ID,
      },
      unlockMeta: {},
    };
  }

  let inventory = defaultInventory();

  function verifyEventClaim(itemId) {
    const reqLv = WSE_REQUIRED_LEVEL[itemId];
    if (!reqLv) return { ok: true, level: 0 }; // ไอเทมนอกอีเวนต์ WSE 2026
    const ev = readSigned(CFG.EVENT_STORAGE_KEY, null);
    if (!ev || typeof ev !== 'object') return { ok: false, reason: 'no_event_record' };
    const lv = Math.floor(Number(ev.level) || 1);
    const claimed = Array.isArray(ev.claimed) ? ev.claimed.map(Number) : [];
    if (lv >= reqLv && claimed.includes(reqLv)) {
      return { ok: true, level: reqLv };
    }
    return { ok: false, reason: 'not_claimed_in_event' };
  }

  function loadAndVerifyInventory() {
    const raw = readSigned(CFG.SHARED_INVENTORY_KEY, defaultInventory());
    const unlockedSet = new Set([CFG.DEFAULT_DISC_ID]);
    const meta = (raw.unlockMeta && typeof raw.unlockMeta === 'object') ? Object.assign({}, raw.unlockMeta) : {};

    const candidates = Array.isArray(raw.unlocked) ? raw.unlocked : [];
    for (const id of candidates) {
      if (!FLAT_CATALOG[id] || FLAT_CATALOG[id].comingSoon) continue;
      if (id === CFG.DEFAULT_DISC_ID) {
        unlockedSet.add(id);
        continue;
      }
      const m = meta[id];
      const hasValidSeal = !!(m && m.seal && m.seal === makeClaimSeal(id, m.claimedAt, m.level));
      if (hasValidSeal) {
        // มีตราประทับถาวร -> เก็บไว้ได้ตลอดไปแม้ในอนาคตจะลบ christmas.js
        unlockedSet.add(id);
        continue;
      }
      // กรณีกดรับจาก christmas.js ก่อนไฟล์ skin.js โหลด -> ตรวจยืนยันจาก storage อีเวนต์แล้วออกตราประทับถาวร
      const evCheck = verifyEventClaim(id);
      if (evCheck.ok) {
        const claimedAt = (m && m.claimedAt) ? m.claimedAt : Date.now();
        meta[id] = {
          source: (m && m.source) || 'winter_snow_2026',
          level: evCheck.level,
          claimedAt,
          seal: makeClaimSeal(id, claimedAt, evCheck.level),
        };
        unlockedSet.add(id);
      }
    }

    const eqRaw = (raw.equipped && typeof raw.equipped === 'object') ? raw.equipped : {};
    const sanitizeSlot = (slotKey, fallback) => {
      const id = eqRaw[slotKey];
      if (id && unlockedSet.has(id) && FLAT_CATALOG[id] && FLAT_CATALOG[id].slot === slotKey) return id;
      return fallback;
    };

    inventory = {
      v: 1,
      unlocked: Array.from(unlockedSet),
      equipped: {
        houseTheme: sanitizeSlot('houseTheme', null),
        shirt: sanitizeSlot('shirt', null),
        mask: sanitizeSlot('mask', null),
        hat: sanitizeSlot('hat', null),
        disc: sanitizeSlot('disc', CFG.DEFAULT_DISC_ID),
      },
      unlockMeta: meta,
    };
    writeSigned(CFG.SHARED_INVENTORY_KEY, inventory);
  }

  function saveInventory() {
    writeSigned(CFG.SHARED_INVENTORY_KEY, inventory);
    emitChange();
  }

  function emitChange() {
    try {
      window.dispatchEvent(new CustomEvent('granachi-skin-changed', { detail: getSnapshot() }));
    } catch (_) {}
  }

  function getSnapshot() {
    return {
      unlocked: inventory.unlocked.slice(),
      equipped: Object.assign({}, inventory.equipped),
      effectiveHouseTheme: getEffectiveHouseTheme(),
      isOnline: isOnlineRoomActive(),
      isHost: isLocalPlayerHost(),
    };
  }

  // ===================== Helper อ่านตัวแปรจาก game.js / online.js =====================
  function getTHREE() {
    try { if (typeof THREE !== 'undefined' && THREE) return THREE; } catch (_) {}
    return window.THREE || null;
  }

  function getScene() {
    try { if (typeof scene !== 'undefined' && scene && scene.isScene) return scene; } catch (_) {}
    return (window.scene && window.scene.isScene) ? window.scene : null;
  }

  function getPlayer() {
    try { if (typeof player !== 'undefined' && player && typeof player.x === 'number') return player; } catch (_) {}
    return (window.player && typeof window.player.x === 'number') ? window.player : null;
  }

  function getState() {
    try { if (typeof state !== 'undefined' && state && typeof state === 'object') return state; } catch (_) {}
    return (window.state && typeof window.state === 'object') ? window.state : null;
  }

  function getFloor1Y() {
    try { if (typeof FLOOR1_Y !== 'undefined' && typeof FLOOR1_Y === 'number') return FLOOR1_Y; } catch (_) {}
    return typeof window.FLOOR1_Y === 'number' ? window.FLOOR1_Y : 0;
  }

  function getFloor2Y() {
    try { if (typeof FLOOR2_Y !== 'undefined' && typeof FLOOR2_Y === 'number') return FLOOR2_Y; } catch (_) {}
    return typeof window.FLOOR2_Y === 'number' ? window.FLOOR2_Y : null;
  }

  function getOnlineBridge() {
    try { if (typeof getActiveOnline === 'function') { const o = getActiveOnline(); if (o) return o; } } catch (_) {}
    try { if (typeof Online !== 'undefined' && Online) return Online; } catch (_) {}
    return window.Online || window.online || null;
  }

  function isElementVisible(el) {
    if (!el || !el.isConnected) return false;
    if (el.classList && el.classList.contains('hidden')) return false;
    const cs = window.getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity || '1') <= 0.01) return false;
    const r = el.getBoundingClientRect();
    return r.width > 1 && r.height > 1;
  }

  function isOnlineLobbyVisible() {
    return isElementVisible(document.getElementById('onlineMenu')) ||
           isElementVisible(document.getElementById('onlineLobby')) ||
           isElementVisible(document.getElementById('multiplayerMenu'));
  }

  function isMainMenuContext() {
    if (window.__granachiChristmasOpen) return false;
    if (isOnlineLobbyVisible()) return false;
    if (isOnlineRoomActive()) return false;
    const s = getState();
    const phase = s ? String(s.phase || '').toLowerCase() : '';
    if (phase === 'playing' || phase === 'attack' || phase === 'end' || phase === 'gameover' || phase === 'win') {
      return false;
    }
    const main = document.getElementById('mainMenu');
    const mode = document.getElementById('modeMenu');
    return isElementVisible(main) || isElementVisible(mode) || !!window.__granachiMenuSkinOpen;
  }

  function findRoomBadgeInfo() {
    if (isOnlineLobbyVisible()) return null;
    const main = document.getElementById('mainMenu');
    if (isElementVisible(main)) return null;
    const els = document.querySelectorAll('div, span, p, section, header, aside');
    let best = null;
    let bestArea = Infinity;
    for (let i = 0; i < els.length; i++) {
      const el = els[i];
      const t = (el.textContent || '').trim();
      if (!t || t.length > 140) continue;
      if (!/ห้องของ/i.test(t) || !/ID\s*:/i.test(t)) continue;
      if (!isElementVisible(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.top > 160 || r.height > 90 || r.width < 60) continue;
      const area = r.width * r.height;
      if (area < bestArea) {
        bestArea = area;
        best = { text: t, el };
      }
    }
    if (!best) return null;
    const idMatch = best.text.match(/ID\s*:\s*([A-Za-z0-9_-]{3,24})/i);
    const hostMatch = best.text.match(/ห้องของ\s+([^|]+?)(?:\s*\||$)/i);
    return {
      roomId: idMatch ? idMatch[1].trim() : null,
      hostName: hostMatch ? hostMatch[1].trim() : '',
      text: best.text,
    };
  }

  function isOnlineRoomActive() {
    return !!currentRoomId;
  }

  function getMyOnlineId() {
    const o = getOnlineBridge();
    try {
      if (o) {
        if (typeof o.getMyId === 'function') { const v = o.getMyId(); if (v != null) return String(v); }
        if (typeof o.getPlayerId === 'function') { const v = o.getPlayerId(); if (v != null) return String(v); }
        const id = o.myId ?? o.playerId ?? o.uid ?? null;
        if (id != null) return String(id);
      }
    } catch (_) {}
    const s = getState();
    if (s && (s.myId || s.playerId || s.uid)) return String(s.myId || s.playerId || s.uid);
    return mySkinPeerId;
  }

  function getMyDisplayName() {
    const o = getOnlineBridge();
    try {
      if (o) {
        if (typeof o.getMyName === 'function') { const n = o.getMyName(); if (n) return String(n).trim(); }
        const n = o.myName || o.playerName || o.username || o.name || null;
        if (n && typeof n === 'string') return n.trim();
      }
    } catch (_) {}
    const s = getState();
    if (s && (s.playerName || s.myName)) return String(s.playerName || s.myName).trim();
    // ดึงชื่อจากแถบในหน้า onlineMenu เช่น "Player 2027 • เสื้อสีส้ม"
    const pEls = document.querySelectorAll('#onlineMenu div, #onlineMenu span, #onlineLobby div, #onlineLobby span');
    for (let i = 0; i < pEls.length; i++) {
      const m = (pEls[i].textContent || '').trim().match(/^(Player\s+[A-Za-z0-9_-]+)/i);
      if (m) {
        cachedOnlineName = m[1].trim();
        return cachedOnlineName;
      }
    }
    return cachedOnlineName;
  }

  let cachedOnlineName = '';
  let lastCreatedRoomClickAt = 0;

  function isLocalPlayerHost() {
    const o = getOnlineBridge();
    const myId = getMyOnlineId();
    try {
      if (o) {
        if (typeof o.isRoomHost === 'function') return !!o.isRoomHost();
        if (typeof o.isHost === 'function') return !!o.isHost();
        if (typeof o.isHost === 'boolean') return o.isHost;
        if (o.hostId != null && myId) return String(o.hostId) === String(myId);
        if (o.room && o.room.hostId != null && myId) return String(o.room.hostId) === String(myId);
      }
    } catch (_) {}
    const s = getState();
    if (s && typeof s.isHost === 'boolean') return s.isHost;
    if (s && s.hostId != null && myId) return String(s.hostId) === String(myId);

    const badge = findRoomBadgeInfo();
    const myName = getMyDisplayName();
    if (badge && badge.hostName && myName) {
      return badge.hostName.toLowerCase() === myName.toLowerCase();
    }
    if (currentRoomId && Date.now() - lastCreatedRoomClickAt < 20000) {
      return true;
    }
    return false;
  }

  // ดักปุ่ม "+ สร้างห้อง" เพื่อช่วยระบุโฮสต์กรณี online.js ไม่เปิดเผย flag isHost
  document.addEventListener('click', (e) => {
    const btn = e.target && e.target.closest ? e.target.closest('button, [role="button"]') : null;
    if (!btn) return;
    const t = (btn.textContent || '').trim();
    if (/สร้างห้อง|create\s*room/i.test(t)) {
      lastCreatedRoomClickAt = Date.now();
    }
  }, true);

  // ===================== 1. ระบบแผ่นเสียงเพลงหน้าเมนูถาวร =====================
  const origMediaPlay = typeof HTMLMediaElement !== 'undefined' ? HTMLMediaElement.prototype.play : null;
  const trackedMenuAudios = new Set();
  const savedOriginalMenuVol = new WeakMap();
  let knownMenuBgmRef = null;
  let customDiscAudio = null;
  let eventPreviewAudio = null;
  let eventPreviewActive = false;
  let menuMusicPausedExternal = false;

  function findOriginalMenuBgm() {
    if (knownMenuBgmRef) return knownMenuBgmRef;
    try {
      if (typeof menuBgm !== 'undefined' && menuBgm && typeof menuBgm.pause === 'function') {
        knownMenuBgmRef = menuBgm;
        trackedMenuAudios.add(menuBgm);
        return menuBgm;
      }
    } catch (_) {}
    if (window.menuBgm && typeof window.menuBgm.pause === 'function') {
      knownMenuBgmRef = window.menuBgm;
      trackedMenuAudios.add(window.menuBgm);
      return window.menuBgm;
    }
    const domEl = document.getElementById('menuBgm') || document.getElementById('menuMusic') || document.getElementById('lobbyBgm');
    if (domEl && typeof domEl.pause === 'function') {
      knownMenuBgmRef = domEl;
      trackedMenuAudios.add(domEl);
      return domEl;
    }
    return null;
  }

  function isOriginalMenuAudio(el) {
    if (!el || typeof el.pause !== 'function') return false;
    if (el === customDiscAudio || el === eventPreviewAudio) return false;
    if (el.dataset && (el.dataset.granachiSkin === '1' || el.dataset.granachiChristmas === '1' || el.dataset.granachiVoice === '1')) {
      return false;
    }
    const direct = findOriginalMenuBgm();
    if (direct && el === direct) return true;
    const hay = [el.id || '', el.className || '', el.currentSrc || '', el.src || ''].join(' ').toLowerCase();
    if (/(christmas|xmas|chase|step|foot|hit|attack|jump|door|scream|sfx|voice)/.test(hay)) return false;
    if (/(menu|lobby|title|cover|main[_-]?bgm|granachi)/.test(hay)) return true;
    return false;
  }

  function ensureCustomDiscAudio(trackPath) {
    if (!customDiscAudio) {
      customDiscAudio = new Audio(trackPath);
      customDiscAudio.loop = true;
      customDiscAudio.preload = 'auto';
      customDiscAudio.dataset.granachiSkin = '1';
      customDiscAudio.addEventListener('error', () => {
        console.warn('[skin.js] โหลดเพลงแผ่นเสียงไม่สำเร็จ กรุณาเช็กไฟล์:', trackPath);
      });
    } else if (customDiscAudio.dataset.trackPath !== trackPath) {
      customDiscAudio.src = trackPath;
      customDiscAudio.load();
    }
    customDiscAudio.dataset.trackPath = trackPath;
    return customDiscAudio;
  }

  function pauseOriginalMenuAudio() {
    const els = document.querySelectorAll('audio');
    for (let i = 0; i < els.length; i++) trackedMenuAudios.add(els[i]);
    findOriginalMenuBgm();

    for (const el of trackedMenuAudios) {
      if (!isOriginalMenuAudio(el)) continue;
      if (!savedOriginalMenuVol.has(el) && el.volume > 0) {
        savedOriginalMenuVol.set(el, el.volume);
      }
      try {
        if (!el.paused) el.pause();
        el.muted = true;
      } catch (_) {}
    }
  }

  function resumeOriginalMenuAudio(restart) {
    const els = document.querySelectorAll('audio');
    for (let i = 0; i < els.length; i++) trackedMenuAudios.add(els[i]);
    findOriginalMenuBgm();

    let played = false;
    for (const el of trackedMenuAudios) {
      if (!isOriginalMenuAudio(el)) continue;
      try {
        el.muted = false;
        el.loop = true;
        const v = savedOriginalMenuVol.get(el);
        el.volume = (v && v > 0) ? v : 1;
        if (restart) {
          try { el.currentTime = 0; } catch (_) {}
        }
        const p = el.play();
        if (p && typeof p.catch === 'function') p.catch(() => {});
        played = true;
      } catch (_) {}
    }

    if (!played) {
      try {
        if (typeof window.tryPlayMenuMusic === 'function') window.tryPlayMenuMusic();
        else if (typeof tryPlayMenuMusic === 'function') tryPlayMenuMusic();
      } catch (_) {}
    }
  }

  function pauseCustomDiscAudio(resetTime) {
    if (!customDiscAudio) return;
    try {
      customDiscAudio.pause();
      if (resetTime) customDiscAudio.currentTime = 0;
    } catch (_) {}
  }

  function pauseMenuMusic() {
    menuMusicPausedExternal = true;
    pauseCustomDiscAudio(false);
    pauseOriginalMenuAudio();
  }

  function applyMenuMusic(restartIfSwitched) {
    menuMusicPausedExternal = false;
    if (eventPreviewActive || window.__granachiChristmasOpen) {
      pauseCustomDiscAudio(false);
      pauseOriginalMenuAudio();
      return;
    }

    if (!isMainMenuContext()) {
      pauseCustomDiscAudio(false);
      return;
    }

    const discId = inventory.equipped.disc || CFG.DEFAULT_DISC_ID;
    const item = FLAT_CATALOG[discId] || FLAT_CATALOG[CFG.DEFAULT_DISC_ID];

    if (item && item.trackPath) {
      // แผ่นเพลงใหม่ (เช่น คริสต์มาส): ปิดเพลงต้นฉบับ 100% กันเพลงซ้อน
      pauseOriginalMenuAudio();
      const a = ensureCustomDiscAudio(item.trackPath);
      a.loop = true;
      a.muted = false;
      a.volume = CFG.MENU_BGM_VOLUME;
      if (restartIfSwitched) {
        try { a.currentTime = 0; } catch (_) {}
      }
      if (a.paused) {
        const p = a.play();
        if (p && typeof p.catch === 'function') p.catch(() => {});
      }
    } else {
      // แผ่นเพลงต้นฉบับ GranAchi: ปิดเพลงคริสต์มาส 100% แล้วเปิดเพลงเดิม
      pauseCustomDiscAudio(true);
      resumeOriginalMenuAudio(!!restartIfSwitched);
    }
  }

  function playEventTrack(discId, volume) {
    const item = FLAT_CATALOG[discId] || FLAT_CATALOG.xmas_menu_disc;
    const path = (item && item.trackPath) ? item.trackPath : CFG.XMAS_BGM_PATH;
    eventPreviewActive = true;
    pauseCustomDiscAudio(false);
    pauseOriginalMenuAudio();

    if (!eventPreviewAudio) {
      eventPreviewAudio = new Audio(path);
      eventPreviewAudio.loop = true;
      eventPreviewAudio.preload = 'auto';
      eventPreviewAudio.dataset.granachiSkin = '1';
      eventPreviewAudio.dataset.granachiChristmas = '1';
      eventPreviewAudio.dataset.granachiVoice = '1';
    } else if (eventPreviewAudio.dataset.trackPath !== path) {
      eventPreviewAudio.src = path;
      eventPreviewAudio.load();
    }
    eventPreviewAudio.dataset.trackPath = path;
    eventPreviewAudio.volume = typeof volume === 'number' ? volume : CFG.MENU_BGM_VOLUME;
    eventPreviewAudio.muted = false;
    try { eventPreviewAudio.currentTime = 0; } catch (_) {}
    const p = eventPreviewAudio.play();
    if (p && typeof p.catch === 'function') p.catch(() => {});
  }

  function stopEventTrack() {
    eventPreviewActive = false;
    if (eventPreviewAudio) {
      try {
        eventPreviewAudio.pause();
        eventPreviewAudio.currentTime = 0;
      } catch (_) {}
    }
  }

  function installMenuMusicGuards() {
    if (origMediaPlay) {
      HTMLMediaElement.prototype.play = function () {
        if (this.dataset && (this.dataset.granachiSkin === '1' || this.dataset.granachiChristmas === '1' || this.dataset.granachiVoice === '1')) {
          return origMediaPlay.apply(this, arguments);
        }
        trackedMenuAudios.add(this);
        if (isOriginalMenuAudio(this)) {
          if (eventPreviewActive || window.__granachiChristmasOpen || (inventory.equipped.disc && inventory.equipped.disc !== CFG.DEFAULT_DISC_ID)) {
            try { this.pause(); this.muted = true; } catch (_) {}
            return Promise.resolve();
          }
        }
        return origMediaPlay.apply(this, arguments);
      };
    }

    document.addEventListener('play', (ev) => {
      const el = ev.target;
      if (!el || !(el instanceof HTMLMediaElement)) return;
      if (el.dataset && (el.dataset.granachiSkin === '1' || el.dataset.granachiChristmas === '1' || el.dataset.granachiVoice === '1')) return;
      trackedMenuAudios.add(el);
      if (isOriginalMenuAudio(el) && (eventPreviewActive || window.__granachiChristmasOpen || inventory.equipped.disc !== CFG.DEFAULT_DISC_ID)) {
        try { el.pause(); el.muted = true; } catch (_) {}
      }
    }, true);

    try {
      if (typeof window.tryPlayMenuMusic === 'function' && !window.tryPlayMenuMusic.__granachiSkinWrapped) {
        const origTry = window.tryPlayMenuMusic;
        const wrapped = function () {
          if (eventPreviewActive || window.__granachiChristmasOpen) return;
          if (inventory.equipped.disc && inventory.equipped.disc !== CFG.DEFAULT_DISC_ID) {
            if (isMainMenuContext()) applyMenuMusic(false);
            return;
          }
          return origTry.apply(this, arguments);
        };
        wrapped.__granachiSkinWrapped = true;
        window.tryPlayMenuMusic = wrapped;
      }
    } catch (_) {}

    // ปลดล็อกเสียงอัตโนมัติหลังผู้ใช้แตะหน้าจอ
    ['pointerdown', 'touchstart', 'click'].forEach((ev) => {
      window.addEventListener(ev, () => {
        setTimeout(() => {
          if (!menuMusicPausedExternal && !eventPreviewActive && isMainMenuContext() && inventory.equipped.disc !== CFG.DEFAULT_DISC_ID) {
            if (!customDiscAudio || customDiscAudio.paused) applyMenuMusic(false);
          }
        }, 20);
      }, { passive: true });
    });
  }

  // ===================== 2. ระบบสกินชุดตัวละครเชื่อม avatar.js =====================
  let cachedSweaterMat = null;
  let cachedSweaterTex = null;
  let cachedCosmeticMats = null;
  let avatarSkinCache = new WeakMap(); // root -> { sig, hatObj, maskObj }

  function getChristmasSweaterMaterial(T) {
    if (cachedSweaterMat) return cachedSweaterMat;

    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');

    // พื้นเสื้อแดงถักคริสต์มาส
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#c81e24');
    grad.addColorStop(0.5, '#a8181e');
    grad.addColorStop(1, '#7f1217');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    // ลายผ้าถักละเอียด
    ctx.fillStyle = 'rgba(255,255,255,0.05)';
    for (let y = 0; y < 256; y += 8) {
      for (let x = 0; x < 256; x += 8) {
        if ((x + y) % 16 === 0) ctx.fillRect(x, y, 4, 4);
      }
    }

    // คอเสื้อและชายเสื้อสีขาวขนปุย
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(0, 0, 256, 20);
    ctx.fillRect(0, 232, 256, 24);

    // แถบกลางอกสีเขียวคริสต์มาส + ขอบขาว + ลายซิกแซกทอง
    ctx.fillStyle = '#145a32';
    ctx.fillRect(0, 96, 256, 66);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 90, 256, 9);
    ctx.fillRect(0, 159, 256, 9);

    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 6;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let x = -16; x <= 272; x += 32) {
      ctx.moveTo(x, 144);
      ctx.lineTo(x + 16, 114);
      ctx.lineTo(x + 32, 144);
    }
    ctx.stroke();

    // เกล็ดหิมะสีขาวด้านบนและด้านล่าง
    const drawFlake = (cx, cy, r) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.strokeStyle = 'rgba(255,255,255,0.92)';
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 4);
        ctx.beginPath();
        ctx.moveTo(-r, 0);
        ctx.lineTo(r, 0);
        ctx.stroke();
      }
      ctx.restore();
    };
    [32, 96, 160, 224].forEach((x) => {
      drawFlake(x, 56, 12);
      drawFlake(x + 16, 200, 11);
    });

    // จุดประดับเล็ก ๆ สีทอง
    ctx.fillStyle = '#fef08a';
    [64, 128, 192].forEach((x) => {
      ctx.beginPath(); ctx.arc(x, 56, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(x - 16, 200, 4, 0, Math.PI * 2); ctx.fill();
    });

    cachedSweaterTex = new T.CanvasTexture(canvas);
    cachedSweaterTex.needsUpdate = true;

    cachedSweaterMat = new T.MeshStandardMaterial({
      map: cachedSweaterTex,
      roughness: 0.85,
      metalness: 0.04,
    });

    // หากมีการตั้ง textureUrl รูปภาพจริงไว้ ให้โหลดทับเมื่อพร้อม
    const shirtMeta = FLAT_CATALOG.xmas_shirt;
    if (shirtMeta && shirtMeta.textureUrl) {
      const loader = new T.TextureLoader();
      loader.load(shirtMeta.textureUrl, (tex) => {
        cachedSweaterMat.map = tex;
        cachedSweaterMat.needsUpdate = true;
      });
    }
    return cachedSweaterMat;
  }

  function getCosmeticMats(T) {
    if (cachedCosmeticMats) return cachedCosmeticMats;
    cachedCosmeticMats = {
      hatRed: new T.MeshStandardMaterial({ color: 0xcc1d23, roughness: 0.82, metalness: 0.03 }),
      furWhite: new T.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.96, metalness: 0.0 }),
      maskSkin: new T.MeshStandardMaterial({ color: 0xf5caa6, roughness: 0.72, metalness: 0.02 }),
      blush: new T.MeshStandardMaterial({ color: 0xea7c7c, roughness: 0.85, metalness: 0.0 }),
      noseRed: new T.MeshStandardMaterial({ color: 0xd92626, roughness: 0.42, metalness: 0.08 }),
      eyeDark: new T.MeshStandardMaterial({ color: 0x16181d, roughness: 0.5, metalness: 0.1 }),
      strap: new T.MeshStandardMaterial({ color: 0x26292e, roughness: 0.85, metalness: 0.0 }),
    };
    return cachedCosmeticMats;
  }

  function buildSantaHatMesh(T) {
    const m = getCosmeticMats(T);
    const g = new T.Group();
    g.name = 'GranachiSkin_SantaHat';

    // ขอบขนปุยสีขาวรอบศีรษะ
    const brim = new T.Mesh(new T.BoxGeometry(0.305, 0.072, 0.305), m.furWhite);
    brim.position.set(0, 0.232, 0);
    brim.castShadow = true;
    g.add(brim);

    const puffGeo = new T.SphereGeometry(0.044, 8, 8);
    for (let sx = -1; sx <= 1; sx += 2) {
      for (let sz = -1; sz <= 1; sz += 2) {
        const puff = new T.Mesh(puffGeo, m.furWhite);
        puff.position.set(sx * 0.138, 0.232, sz * 0.138);
        g.add(puff);
      }
    }

    // ตัวหมวกสีแดง 3 ปล้องโค้งตกไปด้านหลัง (+Z) และเอียงข้างเล็กน้อย
    const cone1 = new T.Mesh(new T.CylinderGeometry(0.105, 0.155, 0.16, 12), m.hatRed);
    cone1.position.set(0, 0.33, 0.015);
    cone1.rotation.x = -0.22;
    cone1.castShadow = true;
    g.add(cone1);

    const cone2 = new T.Mesh(new T.CylinderGeometry(0.062, 0.108, 0.16, 12), m.hatRed);
    cone2.position.set(0.02, 0.445, 0.085);
    cone2.rotation.x = -0.68;
    cone2.rotation.z = -0.18;
    g.add(cone2);

    const cone3 = new T.Mesh(new T.ConeGeometry(0.064, 0.14, 12), m.hatRed);
    cone3.position.set(0.055, 0.46, 0.19);
    cone3.rotation.x = -1.65;
    cone3.rotation.z = -0.25;
    g.add(cone3);

    // ลูกปอมปอมสีขาวปลายหมวก
    const pom = new T.Mesh(new T.SphereGeometry(0.058, 10, 10), m.furWhite);
    pom.position.set(0.072, 0.435, 0.265);
    g.add(pom);

    return g;
  }

  function buildSantaMaskMesh(T) {
    const m = getCosmeticMats(T);
    const g = new T.Group();
    g.name = 'GranachiSkin_SantaMask';

    // หน้าหันไปทาง -Z ตามโครงสร้างของ avatar.js
    const facePlate = new T.Mesh(new T.BoxGeometry(0.264, 0.20, 0.026), m.maskSkin);
    facePlate.position.set(0, 0.125, -0.128);
    g.add(facePlate);

    // สายรัดหน้ากากรอบหัว
    const strap = new T.Mesh(new T.BoxGeometry(0.266, 0.022, 0.266), m.strap);
    strap.position.set(0, 0.12, 0.005);
    g.add(strap);

    // คิ้วขาวดก
    const browGeo = new T.BoxGeometry(0.078, 0.026, 0.024);
    const lBrow = new T.Mesh(browGeo, m.furWhite);
    lBrow.position.set(-0.06, 0.172, -0.145);
    lBrow.rotation.z = 0.14;
    const rBrow = new T.Mesh(browGeo, m.furWhite);
    rBrow.position.set(0.06, 0.172, -0.145);
    rBrow.rotation.z = -0.14;
    g.add(lBrow, rBrow);

    // ดวงตาหน้ากาก
    const eyeGeo = new T.BoxGeometry(0.044, 0.036, 0.016);
    const lEye = new T.Mesh(eyeGeo, m.eyeDark);
    lEye.position.set(-0.056, 0.132, -0.144);
    const rEye = new T.Mesh(eyeGeo, m.eyeDark);
    rEye.position.set(0.056, 0.132, -0.144);
    g.add(lEye, rEye);

    // แก้มแดง
    const blushGeo = new T.SphereGeometry(0.026, 8, 8);
    const lBlush = new T.Mesh(blushGeo, m.blush);
    lBlush.scale.set(1.2, 0.75, 0.4);
    lBlush.position.set(-0.09, 0.095, -0.142);
    const rBlush = new T.Mesh(blushGeo, m.blush);
    rBlush.scale.set(1.2, 0.75, 0.4);
    rBlush.position.set(0.09, 0.095, -0.142);
    g.add(lBlush, rBlush);

    // จมูกกลมแดง
    const nose = new T.Mesh(new T.SphereGeometry(0.033, 10, 10), m.noseRed);
    nose.position.set(0, 0.105, -0.162);
    g.add(nose);

    // หนวดเฟิ้มโค้งสองข้าง
    const stacheGeo = new T.SphereGeometry(0.048, 10, 8);
    const lStache = new T.Mesh(stacheGeo, m.furWhite);
    lStache.scale.set(1.45, 0.65, 0.65);
    lStache.position.set(-0.056, 0.068, -0.156);
    lStache.rotation.z = 0.25;
    const rStache = new T.Mesh(stacheGeo, m.furWhite);
    rStache.scale.set(1.45, 0.65, 0.65);
    rStache.position.set(0.056, 0.068, -0.156);
    rStache.rotation.z = -0.25;
    g.add(lStache, rStache);

    // เคราสีขาวหนาห้อยลงถึงอกบน
    const beardTop = new T.Mesh(new T.BoxGeometry(0.258, 0.095, 0.075), m.furWhite);
    beardTop.position.set(0, 0.02, -0.132);
    const beardMid = new T.Mesh(new T.SphereGeometry(0.112, 10, 10), m.furWhite);
    beardMid.scale.set(1.12, 0.95, 0.62);
    beardMid.position.set(0, -0.025, -0.134);
    const beardTip = new T.Mesh(new T.SphereGeometry(0.072, 10, 10), m.furWhite);
    beardTip.scale.set(1.0, 0.92, 0.62);
    beardTip.position.set(0, -0.09, -0.128);
    g.add(beardTop, beardMid, beardTip);

    return g;
  }

  // ค้นหาชิ้นส่วนโครงกระดูกจาก root ของ avatar.js โดยไม่ต้องแก้ไฟล์ avatar.js
  function inspectAvatarRig(root) {
    let hipPivot = null;
    for (const c of root.children) {
      if (c && c.isGroup && c.children.length >= 4) {
        hipPivot = c;
        break;
      }
    }
    if (!hipPivot) return null;

    let torsoMesh = null;
    let upperArmMeshes = [];
    let headPitchPivot = null;

    for (const c of hipPivot.children) {
      if (!c || !c.isGroup) continue;
      // 1. ลำตัว
      if (!torsoMesh) {
        const hit = c.children.find((m) => m.isMesh && m.geometry && m.geometry.parameters &&
          m.geometry.parameters.width > 0.30 && m.geometry.parameters.height > 0.40);
        if (hit) { torsoMesh = hit; continue; }
      }
      // 2. คอ -> หัว
      if (!headPitchPivot && Math.abs(c.position.y - 0.50) < 0.08 && Math.abs(c.position.x) < 0.05) {
        c.traverse((sub) => {
          if (!headPitchPivot && sub.isGroup && Math.abs(sub.position.y - 0.085) < 0.04) {
            const hasHead = sub.children.some((m) => m.isMesh && m.geometry && m.geometry.parameters &&
              Math.abs((m.geometry.parameters.width || 0) - 0.25) < 0.04);
            if (hasHead) headPitchPivot = sub;
          }
        });
        continue;
      }
      // 3. แขนซ้าย/ขวา (ใช้เปลี่ยนลายแขนเสื้อคริสต์มาส)
      if (Math.abs(c.position.x) > 0.20) {
        const armMesh = c.children.find((m) => m.isMesh && m.geometry && m.geometry.parameters &&
          Math.abs((m.geometry.parameters.height || 0) - 0.28) < 0.04);
        if (armMesh) upperArmMeshes.push(armMesh);
      }
    }

    return { torsoMesh, upperArmMeshes, headPitchPivot };
  }

  function applyCharacterSkinToRoot(root, skinState) {
    const T = getTHREE();
    if (!T || !root) return;

    const shirtId = (skinState && skinState.shirt) || null;
    const maskId = (skinState && skinState.mask) || null;
    const hatId = (skinState && skinState.hat) || null;
    const sig = `${shirtId || ''}|${maskId || ''}|${hatId || ''}`;

    let rec = avatarSkinCache.get(root);
    if (rec && rec.sig === sig) return;

    const rig = inspectAvatarRig(root);
    if (!rig) return;
    if (!rec) {
      rec = { sig: '', hatObj: null, maskObj: null };
      avatarSkinCache.set(root, rec);
    }

    // 1. เสื้อคริสต์มาส (เปลี่ยน material ลำตัว + แขนท่อนบนทั้ง 2 ข้าง)
    const shirtTargets = [];
    if (rig.torsoMesh) shirtTargets.push(rig.torsoMesh);
    for (const am of rig.upperArmMeshes) shirtTargets.push(am);

    for (const mesh of shirtTargets) {
      if (!mesh.userData.__gxOrigMat) mesh.userData.__gxOrigMat = mesh.material;
      if (shirtId === 'xmas_shirt') {
        mesh.material = getChristmasSweaterMaterial(T);
      } else {
        mesh.material = mesh.userData.__gxOrigMat;
      }
    }

    // 2. หมวกซานต้า
    if (rec.hatObj && rec.hatObj.parent) {
      rec.hatObj.parent.remove(rec.hatObj);
      rec.hatObj = null;
    }
    if (hatId === 'xmas_santa_hat' && rig.headPitchPivot) {
      rec.hatObj = buildSantaHatMesh(T);
      rig.headPitchPivot.add(rec.hatObj);
    }

    // 3. หน้ากากซานต้า + หนวดเครา
    if (rec.maskObj && rec.maskObj.parent) {
      rec.maskObj.parent.remove(rec.maskObj);
      rec.maskObj = null;
    }
    if (maskId === 'xmas_santa_mask' && rig.headPitchPivot) {
      rec.maskObj = buildSantaMaskMesh(T);
      rig.headPitchPivot.add(rec.maskObj);
    }

    rec.sig = sig;
  }

  // สร้างโมเดลพรีวิว 3D สำหรับหน้า menuskin.js (สัดส่วนตรงกับ avatar.js)
  function buildPreviewAvatar(T) {
    const matShirt = new T.MeshStandardMaterial({ color: 0x2e86c1, roughness: 0.82 });
    const matPants = new T.MeshStandardMaterial({ color: 0x222934, roughness: 0.88 });
    const matHair = new T.MeshStandardMaterial({ color: 0x241a14, roughness: 0.9 });
    const matSkin = new T.MeshStandardMaterial({ color: 0xe8c39e, roughness: 0.72 });
    const matShoe = new T.MeshStandardMaterial({ color: 0x1a1c20, roughness: 0.78 });
    const matFace = new T.MeshStandardMaterial({ color: 0x141414, roughness: 0.6 });

    const root = new T.Group();
    const hipPivot = new T.Group();
    hipPivot.position.y = 0.82;
    root.add(hipPivot);

    const torsoGroup = new T.Group();
    hipPivot.add(torsoGroup);
    const torso = new T.Mesh(new T.BoxGeometry(0.38, 0.50, 0.21), matShirt);
    torso.position.y = 0.25;
    torsoGroup.add(torso);
    const hipBand = new T.Mesh(new T.BoxGeometry(0.39, 0.08, 0.22), matPants);
    hipBand.position.y = 0.01;
    torsoGroup.add(hipBand);

    const neckYawPivot = new T.Group();
    neckYawPivot.position.set(0, 0.50, 0);
    hipPivot.add(neckYawPivot);
    const neckPitchPivot = new T.Group();
    neckYawPivot.add(neckPitchPivot);
    const neck = new T.Mesh(new T.CylinderGeometry(0.06, 0.072, 0.11, 8), matSkin);
    neck.position.y = 0.045;
    neckPitchPivot.add(neck);
    const headPitchPivot = new T.Group();
    headPitchPivot.position.y = 0.085;
    neckPitchPivot.add(headPitchPivot);
    const head = new T.Mesh(new T.BoxGeometry(0.25, 0.25, 0.25), matSkin);
    head.position.y = 0.115;
    headPitchPivot.add(head);
    const hairTop = new T.Mesh(new T.BoxGeometry(0.27, 0.085, 0.27), matHair);
    hairTop.position.set(0, 0.228, 0);
    const hairBack = new T.Mesh(new T.BoxGeometry(0.27, 0.17, 0.07), matHair);
    hairBack.position.set(0, 0.135, 0.108);
    const hairBang = new T.Mesh(new T.BoxGeometry(0.27, 0.06, 0.06), matHair);
    hairBang.position.set(0, 0.195, -0.108);
    const lEye = new T.Mesh(new T.BoxGeometry(0.042, 0.036, 0.015), matFace);
    lEye.position.set(-0.055, 0.125, -0.126);
    const rEye = new T.Mesh(new T.BoxGeometry(0.042, 0.036, 0.015), matFace);
    rEye.position.set(0.055, 0.125, -0.126);
    const mouth = new T.Mesh(new T.BoxGeometry(0.07, 0.016, 0.012), matFace);
    mouth.position.set(0, 0.052, -0.126);
    headPitchPivot.add(hairTop, hairBack, hairBang, lEye, rEye, mouth);

    [-1, 1].forEach((side) => {
      const shoulder = new T.Group();
      shoulder.position.set(side * 0.252, 0.445, 0);
      hipPivot.add(shoulder);
      const upper = new T.Mesh(new T.BoxGeometry(0.115, 0.28, 0.115), matShirt);
      upper.position.y = -0.135;
      const fore = new T.Mesh(new T.BoxGeometry(0.102, 0.25, 0.102), matSkin);
      fore.position.y = -0.385;
      const hand = new T.Mesh(new T.BoxGeometry(0.095, 0.085, 0.095), matSkin);
      hand.position.y = -0.515;
      shoulder.add(upper, fore, hand);

      const hip = new T.Group();
      hip.position.set(side * 0.10, 0, 0);
      hipPivot.add(hip);
      const thigh = new T.Mesh(new T.BoxGeometry(0.145, 0.39, 0.145), matPants);
      thigh.position.y = -0.19;
      const shin = new T.Mesh(new T.BoxGeometry(0.132, 0.35, 0.132), matPants);
      shin.position.y = -0.555;
      const shoe = new T.Mesh(new T.BoxGeometry(0.145, 0.095, 0.235), matShoe);
      shoe.position.set(0, -0.77, -0.045);
      hip.add(thigh, shin, shoe);
    });

    return root;
  }

  function syncAllSceneAvatars() {
    const sceneRef = getScene();
    if (!sceneRef) return;

    const localSkin = {
      shirt: inventory.equipped.shirt,
      mask: inventory.equipped.mask,
      hat: inventory.equipped.hat,
    };

    for (let i = 0; i < sceneRef.children.length; i++) {
      const obj = sceneRef.children[i];
      if (!obj || !obj.userData || !obj.userData.__isGranachiAvatar) continue;
      if (obj.name === 'GranachiAvatar_Local') {
        applyCharacterSkinToRoot(obj, localSkin);
      } else {
        const remoteId = obj.name.replace(/^GranachiAvatar_/, '');
        const rSkin = lookupRemoteSkin(remoteId);
        applyCharacterSkinToRoot(obj, rSkin);
      }
    }
  }

  // ===================== 3. ธีมบ้านคริสต์มาส (ชั้น 1 / ชั้น 2 / หลังบ้าน) =====================
  let houseThemeRoot = null;
  let houseThemeScene = null;
  let houseThemeBuiltForKey = '';
  let houseBulbMats = [];
  let houseSnowPoints = null;
  let houseSnowBounds = null;
  let lastHouseBuildTryAt = 0;

  function createSnowflakeTexture(T) {
    const c = document.createElement('canvas');
    c.width = 32;
    c.height = 32;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(16, 16, 1, 16, 16, 15);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.55, 'rgba(240,248,255,0.78)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 32, 32);
    return new T.CanvasTexture(c);
  }

  function createSnowman(T, scale) {
    const g = new T.Group();
    const s = scale || 1.0;
    const snowMat = new T.MeshStandardMaterial({ color: 0xf4f7fb, roughness: 0.9, metalness: 0.0 });
    const coalMat = new T.MeshStandardMaterial({ color: 0x16181d, roughness: 0.85 });
    const carrotMat = new T.MeshStandardMaterial({ color: 0xf97316, roughness: 0.65 });
    const scarfMat = new T.MeshStandardMaterial({ color: 0xc81e24, roughness: 0.82 });
    const stickMat = new T.MeshStandardMaterial({ color: 0x5b3a22, roughness: 0.95 });

    // ก้อนหิมะรองฐาน + ลำตัว 3 ชั้น
    const mound = new T.Mesh(new T.CylinderGeometry(0.42, 0.56, 0.08, 12), snowMat);
    mound.position.y = 0.04;
    const b1 = new T.Mesh(new T.SphereGeometry(0.38, 14, 12), snowMat);
    b1.position.y = 0.34;
    const b2 = new T.Mesh(new T.SphereGeometry(0.27, 14, 12), snowMat);
    b2.position.y = 0.84;
    const b3 = new T.Mesh(new T.SphereGeometry(0.19, 14, 12), snowMat);
    b3.position.y = 1.22;
    g.add(mound, b1, b2, b3);

    // ตา จมูกแครอท ปุ่มถ่าน
    const lEye = new T.Mesh(new T.SphereGeometry(0.024, 8, 8), coalMat);
    lEye.position.set(-0.07, 1.27, 0.165);
    const rEye = new T.Mesh(new T.SphereGeometry(0.024, 8, 8), coalMat);
    rEye.position.set(0.07, 1.27, 0.165);
    const nose = new T.Mesh(new T.ConeGeometry(0.026, 0.16, 8), carrotMat);
    nose.rotation.x = Math.PI / 2;
    nose.position.set(0, 1.22, 0.24);
    g.add(lEye, rEye, nose);

    for (let i = -2; i <= 2; i++) {
      const smile = new T.Mesh(new T.SphereGeometry(0.015, 6, 6), coalMat);
      smile.position.set(i * 0.036, 1.155 + Math.abs(i) * 0.01, 0.172);
      g.add(smile);
    }

    [0.72, 0.84, 0.96].forEach((by) => {
      const btn = new T.Mesh(new T.SphereGeometry(0.028, 8, 8), coalMat);
      btn.position.set(0, by, 0.255);
      g.add(btn);
    });

    // ผ้าพันคอสีแดง
    const scarf = new T.Mesh(new T.TorusGeometry(0.205, 0.042, 8, 16), scarfMat);
    scarf.rotation.x = Math.PI / 2;
    scarf.position.y = 1.05;
    const tail = new T.Mesh(new T.BoxGeometry(0.085, 0.28, 0.035), scarfMat);
    tail.position.set(0.11, 0.92, 0.20);
    tail.rotation.z = -0.18;
    g.add(scarf, tail);

    // หมวกทรงสูงสีดำ + แถบแดง
    const hatBrim = new T.Mesh(new T.CylinderGeometry(0.23, 0.23, 0.032, 12), coalMat);
    hatBrim.position.y = 1.38;
    const hatBand = new T.Mesh(new T.CylinderGeometry(0.148, 0.148, 0.05, 12), scarfMat);
    hatBand.position.y = 1.42;
    const hatTop = new T.Mesh(new T.CylinderGeometry(0.145, 0.142, 0.22, 12), coalMat);
    hatTop.position.y = 1.54;
    g.add(hatBrim, hatBand, hatTop);

    // แขนกิ่งไม้
    [-1, 1].forEach((side) => {
      const arm = new T.Mesh(new T.CylinderGeometry(0.018, 0.024, 0.46, 6), stickMat);
      arm.position.set(side * 0.39, 0.93, 0.04);
      arm.rotation.z = side * -1.12;
      g.add(arm);
    });

    g.scale.setScalar(s);
    return g;
  }

  function createGiftBox(T, w, h, d, bodyCol, ribbonCol) {
    const g = new T.Group();
    const box = new T.Mesh(
      new T.BoxGeometry(w, h, d),
      new T.MeshStandardMaterial({ color: bodyCol, roughness: 0.55, metalness: 0.08 })
    );
    box.position.y = h / 2;
    const ribMat = new T.MeshStandardMaterial({ color: ribbonCol, roughness: 0.35, metalness: 0.35 });
    const r1 = new T.Mesh(new T.BoxGeometry(w * 1.04, h * 1.04, w * 0.16), ribMat);
    r1.position.y = h / 2;
    const r2 = new T.Mesh(new T.BoxGeometry(d * 0.16, h * 1.04, d * 1.04), ribMat);
    r2.position.y = h / 2;
    g.add(box, r1, r2);
    return g;
  }

  function createChristmasTree(T, scale, withGifts, bulbMatsOut) {
    const g = new T.Group();
    const s = scale || 1.0;

    const trunk = new T.Mesh(
      new T.CylinderGeometry(0.11, 0.14, 0.45, 8),
      new T.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.9 })
    );
    trunk.position.y = 0.22;
    g.add(trunk);

    const pineMat = new T.MeshStandardMaterial({ color: 0x155d2e, roughness: 0.88 });
    const snowTipMat = new T.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.95 });

    const tiers = [
      { y: 0.72, r: 0.78, h: 0.82 },
      { y: 1.24, r: 0.62, h: 0.74 },
      { y: 1.68, r: 0.46, h: 0.64 },
      { y: 2.04, r: 0.30, h: 0.52 },
    ];
    const ornColors = [0xdc2626, 0xfacc15, 0x38bdf8, 0xf472b6, 0xffffff];
    const ornGeo = new T.SphereGeometry(0.055, 8, 8);

    tiers.forEach((t, ti) => {
      const cone = new T.Mesh(new T.ConeGeometry(t.r, t.h, 12), pineMat);
      cone.position.y = t.y;
      g.add(cone);

      const cap = new T.Mesh(new T.ConeGeometry(t.r * 0.46, t.h * 0.24, 12), snowTipMat);
      cap.position.y = t.y + t.h * 0.38;
      g.add(cap);

      const count = 6 - ti;
      for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2 + ti * 0.65;
        const rr = t.r * 0.72;
        const mat = new T.MeshStandardMaterial({
          color: ornColors[(i + ti) % ornColors.length],
          emissive: ornColors[(i + ti) % ornColors.length],
          emissiveIntensity: 0.45,
          roughness: 0.25,
          metalness: 0.5,
        });
        const ball = new T.Mesh(ornGeo, mat);
        ball.position.set(Math.cos(ang) * rr, t.y - t.h * 0.22, Math.sin(ang) * rr);
        g.add(ball);
        if (bulbMatsOut) bulbMatsOut.push({ mat, phase: i * 1.1 + ti * 0.8 });
      }
    });

    // ดาวสีทองเรืองแสงบนยอด
    const starMat = new T.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xfacc15,
      emissiveIntensity: 0.9,
      roughness: 0.2,
      metalness: 0.7,
    });
    const star1 = new T.Mesh(new T.OctahedronGeometry(0.16, 0), starMat);
    star1.position.y = 2.40;
    const star2 = star1.clone();
    star2.rotation.y = Math.PI / 4;
    g.add(star1, star2);
    if (bulbMatsOut) bulbMatsOut.push({ mat: starMat, phase: 0, base: 0.85 });

    // กล่องของขวัญใต้ต้นคริสต์มาส
    if (withGifts) {
      const g1 = createGiftBox(T, 0.36, 0.26, 0.32, 0xc81e24, 0xfacc15);
      g1.position.set(0.55, 0, 0.22); g1.rotation.y = 0.4;
      const g2 = createGiftBox(T, 0.28, 0.34, 0.28, 0x16a34a, 0xef4444);
      g2.position.set(-0.48, 0, 0.36); g2.rotation.y = -0.35;
      const g3 = createGiftBox(T, 0.32, 0.22, 0.28, 0x2563eb, 0xffffff);
      g3.position.set(0.18, 0, 0.62); g3.rotation.y = 0.15;
      g.add(g1, g2, g3);
    }

    g.scale.setScalar(s);
    return g;
  }

  function createWreath(T, bulbMatsOut) {
    const g = new T.Group();
    const ring = new T.Mesh(
      new T.TorusGeometry(0.32, 0.085, 8, 18),
      new T.MeshStandardMaterial({ color: 0x166534, roughness: 0.9 })
    );
    g.add(ring);

    const bowMat = new T.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.55 });
    const bowL = new T.Mesh(new T.BoxGeometry(0.18, 0.10, 0.06), bowMat);
    bowL.position.set(-0.08, 0.32, 0.07); bowL.rotation.z = 0.35;
    const bowR = new T.Mesh(new T.BoxGeometry(0.18, 0.10, 0.06), bowMat);
    bowR.position.set(0.08, 0.32, 0.07); bowR.rotation.z = -0.35;
    g.add(bowL, bowR);

    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const col = i % 2 === 0 ? 0xfacc15 : 0xef4444;
      const mat = new T.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.55 });
      const b = new T.Mesh(new T.SphereGeometry(0.04, 6, 6), mat);
      b.position.set(Math.cos(ang) * 0.32, Math.sin(ang) * 0.32, 0.085);
      g.add(b);
      if (bulbMatsOut) bulbMatsOut.push({ mat, phase: i });
    }
    return g;
  }

  function createGarlandStrip(T, x1, z1, x2, z2, y, bulbMatsOut) {
    const g = new T.Group();
    const segs = 10;
    const pineMat = new T.MeshStandardMaterial({ color: 0x14532d, roughness: 0.92 });
    const cols = [0xfef08a, 0xef4444, 0x22c55e, 0x38bdf8];
    const bulbGeo = new T.SphereGeometry(0.055, 6, 6);

    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const px = x1 + (x2 - x1) * t;
      const pz = z1 + (z2 - z1) * t;
      const sag = Math.sin(t * Math.PI) * 0.24;
      const py = y - sag;

      const puff = new T.Mesh(new T.SphereGeometry(0.085, 6, 6), pineMat);
      puff.position.set(px, py, pz);
      g.add(puff);

      if (i > 0 && i < segs) {
        const col = cols[i % cols.length];
        const mat = new T.MeshStandardMaterial({
          color: col,
          emissive: col,
          emissiveIntensity: 0.78,
          roughness: 0.2,
        });
        const bulb = new T.Mesh(bulbGeo, mat);
        bulb.position.set(px, py - 0.11, pz);
        g.add(bulb);
        if (bulbMatsOut) bulbMatsOut.push({ mat, phase: i * 0.7 });
      }
    }
    return g;
  }

  function analyzeSceneHouse(T, sceneRef) {
    const wallMeshes = [];
    const floorMeshes = [];
    const f1 = getFloor1Y();
    const explicitF2 = getFloor2Y();
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    let maxY = f1 + 3;
    const upperFloorYs = [];
    const tmpBox = new T.Box3();

    sceneRef.traverse((obj) => {
      if (!obj || !obj.isMesh || obj.visible === false) return;
      if (obj.userData && (obj.userData.__isGranachiAvatar || obj.userData.__isGranachiHouseTheme)) return;
      if (obj.parent && obj.parent.userData && obj.parent.userData.__isGranachiHouseTheme) return;

      tmpBox.setFromObject(obj);
      const sx = tmpBox.max.x - tmpBox.min.x;
      const sy = tmpBox.max.y - tmpBox.min.y;
      const sz = tmpBox.max.z - tmpBox.min.z;

      // ข้ามแผ่นท้องฟ้าหรือพื้นหญ้าขนาดมหึมา
      if (sx > 65 || sz > 65 || sy > 20) return;

      if (sy >= 1.6 && (sx >= 1.0 || sz >= 1.0)) {
        wallMeshes.push(obj);
        if (tmpBox.min.x < minX) minX = tmpBox.min.x;
        if (tmpBox.max.x > maxX) maxX = tmpBox.max.x;
        if (tmpBox.min.z < minZ) minZ = tmpBox.min.z;
        if (tmpBox.max.z > maxZ) maxZ = tmpBox.max.z;
        if (tmpBox.max.y > maxY) maxY = tmpBox.max.y;
      } else if (sy <= 0.65 && sx >= 2.0 && sz >= 2.0) {
        floorMeshes.push(obj);
        if (tmpBox.max.y > f1 + 2.1 && tmpBox.max.y < f1 + 5.8) {
          upperFloorYs.push(tmpBox.max.y);
        }
      }
    });

    if (!Number.isFinite(minX)) return null;

    let f2 = explicitF2;
    if (f2 == null && upperFloorYs.length >= 1) {
      upperFloorYs.sort((a, b) => a - b);
      f2 = upperFloorYs[Math.floor(upperFloorYs.length / 2)];
    }

    return {
      minX, maxX, minZ, maxZ,
      centerX: (minX + maxX) / 2,
      centerZ: (minZ + maxZ) / 2,
      width: maxX - minX,
      depth: maxZ - minZ,
      f1,
      f2,
      maxY,
      wallMeshes,
      floorMeshes,
    };
  }

  function findClearSpotNear(T, info, floorY, seedX, seedZ, minDistFromPlayer, avoidX, avoidZ) {
    const ray = new T.Raycaster();
    const downDir = new T.Vector3(0, -1, 0);
    const dirs = [
      new T.Vector3(1, 0, 0), new T.Vector3(-1, 0, 0),
      new T.Vector3(0, 0, 1), new T.Vector3(0, 0, -1),
    ];

    const checkPoint = (x, z) => {
      if (Math.hypot(x - avoidX, z - avoidZ) < minDistFromPlayer) return false;
      // เช็กว่ามีพื้นรองรับจริง
      if (info.floorMeshes.length > 0) {
        ray.set(new T.Vector3(x, floorY + 1.2, z), downDir);
        ray.far = 2.0;
        const hits = ray.intersectObjects(info.floorMeshes, false);
        if (hits.length === 0) return false;
      }
      // เช็กว่าไม่ชนผนังทั้ง 4 ทิศ
      for (const d of dirs) {
        ray.set(new T.Vector3(x, floorY + 0.9, z), d);
        ray.far = 0.52;
        if (ray.intersectObjects(info.wallMeshes, false).length > 0) return false;
      }
      return true;
    };

    if (checkPoint(seedX, seedZ)) return { x: seedX, z: seedZ, y: floorY };
    for (let r = 0.9; r <= 6.5; r += 0.9) {
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2;
        const cx = seedX + Math.cos(ang) * r;
        const cz = seedZ + Math.sin(ang) * r;
        if (checkPoint(cx, cz)) return { x: cx, z: cz, y: floorY };
      }
    }
    return { x: seedX, z: seedZ, y: floorY };
  }

  function buildHouseThemeGroup(T, sceneRef) {
    const info = analyzeSceneHouse(T, sceneRef);
    if (!info || info.wallMeshes.length < 2) return null;

    const p = getPlayer();
    const px = p ? p.x : info.centerX;
    const pz = p ? p.z : info.centerZ;

    const root = new T.Group();
    root.name = 'GranachiSkin_HouseTheme_Xmas';
    root.userData.__isGranachiHouseTheme = true;
    houseBulbMats = [];

    // 1. ชั้น 1: ต้นคริสต์มาส + กล่องของขวัญ + สโนว์แมนในบ้าน
    const f1TreeSpot = findClearSpotNear(T, info, info.f1, px + 2.3, pz - 2.3, 1.9, px, pz);
    const f1Tree = createChristmasTree(T, 0.95, true, houseBulbMats);
    f1Tree.position.set(f1TreeSpot.x, f1TreeSpot.y, f1TreeSpot.z);
    root.add(f1Tree);

    // แสงอุ่นนวลรอบต้นคริสต์มาสชั้น 1
    const warmLight = new T.PointLight(0xffd28a, 0.85, 8.5, 1.8);
    warmLight.position.set(f1TreeSpot.x, f1TreeSpot.y + 1.8, f1TreeSpot.z);
    root.add(warmLight);

    const f1SnowmanSpot = findClearSpotNear(T, info, info.f1, info.centerX - 1.8, info.centerZ + 1.5, 1.8, px, pz);
    const f1Snowman = createSnowman(T, 0.88);
    f1Snowman.position.set(f1SnowmanSpot.x, f1SnowmanSpot.y, f1SnowmanSpot.z);
    f1Snowman.rotation.y = Math.atan2(px - f1SnowmanSpot.x, pz - f1SnowmanSpot.z);
    root.add(f1Snowman);

    // สายไฟประดับ + พวงมาลัยชั้น 1
    const gY1 = info.f1 + 2.75;
    const inset = 1.0;
    root.add(createGarlandStrip(T, info.minX + inset, info.minZ + inset, info.maxX - inset, info.minZ + inset, gY1, houseBulbMats));
    root.add(createGarlandStrip(T, info.minX + inset, info.maxZ - inset, info.maxX - inset, info.maxZ - inset, gY1, houseBulbMats));

    const wreath1 = createWreath(T, houseBulbMats);
    wreath1.position.set(info.centerX, info.f1 + 2.1, info.minZ + 0.35);
    root.add(wreath1);

    // 2. ชั้น 2 (ถ้าบ้านมี 2 ชั้น): สโนว์แมน + ต้นคริสต์มาสเล็ก + สายไฟประดับ
    if (info.f2 != null && info.f2 > info.f1 + 2.0) {
      const f2TreeSpot = findClearSpotNear(T, info, info.f2, info.centerX + 1.8, info.centerZ - 1.6, 1.5, px, pz);
      const f2Tree = createChristmasTree(T, 0.78, true, houseBulbMats);
      f2Tree.position.set(f2TreeSpot.x, f2TreeSpot.y, f2TreeSpot.z);
      root.add(f2Tree);

      const f2SnowmanSpot = findClearSpotNear(T, info, info.f2, info.centerX - 1.6, info.centerZ + 1.6, 1.5, px, pz);
      const f2Snowman = createSnowman(T, 0.82);
      f2Snowman.position.set(f2SnowmanSpot.x, f2SnowmanSpot.y, f2SnowmanSpot.z);
      root.add(f2Snowman);

      root.add(createGarlandStrip(T, info.minX + inset, info.centerZ, info.maxX - inset, info.centerZ, info.f2 + 2.6, houseBulbMats));
    }

    // 3. หลังบ้าน Granachi: สโนว์แมนตัวใหญ่ + ต้นสนหิมะ 2 ต้น + กล่องของขวัญ
    const backZ = info.minZ - 2.6;
    const backSnowman = createSnowman(T, 1.25);
    backSnowman.position.set(info.centerX, info.f1, backZ);
    root.add(backSnowman);

    const pineL = createChristmasTree(T, 1.15, true, houseBulbMats);
    pineL.position.set(info.centerX - 2.6, info.f1, backZ - 0.6);
    const pineR = createChristmasTree(T, 1.05, false, houseBulbMats);
    pineR.position.set(info.centerX + 2.6, info.f1, backZ - 0.4);
    root.add(pineL, pineR);

    // หิมะตกนวล ๆ ทั่วบ้านและหลังบ้าน (เบามาก ลื่นบนมือถือ)
    const flakeCount = 190;
    const positions = new Float32Array(flakeCount * 3);
    const padX = Math.max(8, info.width * 0.7);
    const padZ = Math.max(10, info.depth * 0.85);
    houseSnowBounds = {
      minX: info.centerX - padX,
      maxX: info.centerX + padX,
      minZ: info.centerZ - padZ,
      maxZ: info.centerZ + padZ,
      minY: info.f1,
      maxY: info.maxY + 3.5,
    };
    for (let i = 0; i < flakeCount; i++) {
      positions[i * 3] = houseSnowBounds.minX + Math.random() * (houseSnowBounds.maxX - houseSnowBounds.minX);
      positions[i * 3 + 1] = houseSnowBounds.minY + Math.random() * (houseSnowBounds.maxY - houseSnowBounds.minY);
      positions[i * 3 + 2] = houseSnowBounds.minZ + Math.random() * (houseSnowBounds.maxZ - houseSnowBounds.minZ);
    }
    const snowGeo = new T.BufferGeometry();
    snowGeo.setAttribute('position', new T.BufferAttribute(positions, 3));
    const snowMat = new T.PointsMaterial({
      size: 0.14,
      map: createSnowflakeTexture(T),
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
      color: 0xffffff,
    });
    houseSnowPoints = new T.Points(snowGeo, snowMat);
    root.add(houseSnowPoints);

    return root;
  }

  function removeHouseTheme() {
    if (houseThemeRoot) {
      try {
        if (houseThemeRoot.parent) houseThemeRoot.parent.remove(houseThemeRoot);
        houseThemeRoot.traverse((n) => {
          if (n.geometry && n.geometry.dispose) n.geometry.dispose();
          if (n.material) {
            if (Array.isArray(n.material)) n.material.forEach((m) => m && m.dispose && m.dispose());
            else if (n.material.dispose) n.material.dispose();
          }
        });
      } catch (_) {}
    }
    houseThemeRoot = null;
    houseThemeScene = null;
    houseThemeBuiltForKey = '';
    houseBulbMats = [];
    houseSnowPoints = null;
    houseSnowBounds = null;
  }

  function getEffectiveHouseTheme() {
    if (isOnlineRoomActive()) {
      // กฎโหมดออนไลน์: ใช้ธีมบ้านของ "คนสร้างห้อง (Host)" เท่านั้น!
      if (isLocalPlayerHost()) return inventory.equipped.houseTheme || null;
      const hostRec = findHostSkinRecord();
      return hostRec ? (hostRec.houseTheme || null) : null;
    }
    // โหมดออฟไลน์: ใช้ธีมบ้านของเราเอง
    return inventory.equipped.houseTheme || null;
  }

  function syncHouseTheme(now, dt) {
    const T = getTHREE();
    const sceneRef = getScene();
    const s = getState();
    const phase = s ? String(s.phase || '').toLowerCase() : '';
    const inGame = (phase === 'playing' || phase === 'attack' || phase === 'end' || !!findRoomBadgeInfo());
    const desiredTheme = inGame ? getEffectiveHouseTheme() : null;

    if (!T || !sceneRef || desiredTheme !== 'xmas_house_theme') {
      if (houseThemeRoot) removeHouseTheme();
      return;
    }

    const key = desiredTheme + '@' + (currentRoomId || 'offline');
    if (!houseThemeRoot || houseThemeScene !== sceneRef || houseThemeBuiltForKey !== key) {
      if (now - lastHouseBuildTryAt < 700) return;
      lastHouseBuildTryAt = now;
      removeHouseTheme();
      const built = buildHouseThemeGroup(T, sceneRef);
      if (built) {
        houseThemeRoot = built;
        houseThemeScene = sceneRef;
        houseThemeBuiltForKey = key;
        sceneRef.add(built);
      }
      return;
    }

    // แอนิเมชันไฟกระพริบ + หิมะตก
    const tSec = now * 0.0022;
    for (let i = 0; i < houseBulbMats.length; i++) {
      const b = houseBulbMats[i];
      const base = b.base != null ? b.base : 0.55;
      b.mat.emissiveIntensity = base + Math.sin(tSec + b.phase) * 0.35;
    }
    if (houseSnowPoints && houseSnowBounds) {
      const attr = houseSnowPoints.geometry.getAttribute('position');
      const arr = attr.array;
      for (let i = 0; i < attr.count; i++) {
        arr[i * 3 + 1] -= dt * 0.65;
        arr[i * 3] += Math.sin(tSec * 0.5 + i) * dt * 0.14;
        if (arr[i * 3 + 1] < houseSnowBounds.minY) {
          arr[i * 3 + 1] = houseSnowBounds.maxY;
        }
      }
      attr.needsUpdate = true;
    }
  }

  // ===================== 4. ซิงก์สกิน & ธีมบ้านออนไลน์อัตโนมัติ =====================
  const mySkinPeerId = 'sk_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
  const remoteSkins = new Map(); // skinPeerId -> { onlineId, name, isHost, shirt, mask, hat, houseTheme, ts }
  let currentRoomId = null;
  let bc = null;
  let fbMode = 'none';
  let fbDbUrl = CFG.FIREBASE_DB_URL ? normalizeDbUrl(CFG.FIREBASE_DB_URL) : '';
  let fbBasePath = 'granachi_skins';
  let fbRestRootBlocked = false;
  let fbRestDisabled = false;
  let fbCompatRef = null;
  let fbCompatCleanups = [];
  let syncPollTimer = null;
  let syncHeartbeatTimer = null;
  let pollBusy = false;

  const origFetch = typeof window.fetch === 'function' ? window.fetch.bind(window) : null;
  const OrigWebSocket = window.WebSocket;

  function normalizeDbUrl(url) {
    try {
      const u = new URL(url);
      if (!/(firebaseio\.com|firebasedatabase\.app)$/i.test(u.hostname)) return '';
      return 'https://' + u.hostname;
    } catch (_) {
      return '';
    }
  }

  function setDiscoveredDbUrl(url) {
    const norm = normalizeDbUrl(url);
    if (!norm || fbDbUrl) return;
    fbDbUrl = norm;
    if (currentRoomId && fbMode === 'none') startRoomFirebaseSync(currentRoomId);
  }

  function scanExistingDbUrl() {
    if (fbDbUrl) return;
    try {
      if (window.firebase && typeof window.firebase.app === 'function') {
        const opts = window.firebase.app().options;
        if (opts && opts.databaseURL) { setDiscoveredDbUrl(opts.databaseURL); return; }
      }
    } catch (_) {}
    const cands = [window.firebaseConfig, window.ONLINE_CONFIG, getOnlineBridge()];
    for (const c of cands) {
      if (c && typeof c.databaseURL === 'string') { setDiscoveredDbUrl(c.databaseURL); return; }
      if (c && c.config && typeof c.config.databaseURL === 'string') { setDiscoveredDbUrl(c.config.databaseURL); return; }
    }
    const scripts = document.querySelectorAll('script:not([src])');
    for (let i = 0; i < scripts.length; i++) {
      const m = (scripts[i].textContent || '').match(/databaseURL\s*:\s*['"](https:\/\/[^'"]+)['"]/i);
      if (m && m[1]) { setDiscoveredDbUrl(m[1]); return; }
    }
    try {
      const entries = performance.getEntriesByType('resource');
      for (let i = 0; i < entries.length; i++) {
        const n = entries[i].name || '';
        if (/(firebaseio\.com|firebasedatabase\.app)/i.test(n) && !/\.ws/i.test(n)) {
          setDiscoveredDbUrl(n);
          return;
        }
      }
    } catch (_) {}
  }

  function installDiscoveryHooks() {
    if (origFetch) {
      window.fetch = function (input) {
        try {
          const url = typeof input === 'string' ? input : (input && input.url ? input.url : '');
          if (url && /(firebaseio\.com|firebasedatabase\.app)/i.test(url)) setDiscoveredDbUrl(url);
        } catch (_) {}
        return origFetch.apply(this, arguments);
      };
    }
    if (typeof OrigWebSocket === 'function' && !OrigWebSocket.__granachiSkinWrapped) {
      const WrappedWS = function (url, protocols) {
        try {
          const s = String(url);
          if (/(firebaseio\.com|firebasedatabase\.app)/i.test(s) && !s.startsWith('wss://s-')) {
            setDiscoveredDbUrl(s);
          } else if (s.includes('ns=') && !fbDbUrl) {
            const u = new URL(s);
            const ns = u.searchParams.get('ns');
            if (ns) {
              if (u.hostname.endsWith('.firebaseio.com')) setDiscoveredDbUrl(`https://${ns}.firebaseio.com`);
              else if (u.hostname.endsWith('.firebasedatabase.app')) {
                const reg = /euw1/i.test(u.hostname) ? 'europe-west1' : (/usw1/i.test(u.hostname) ? 'us-west1' : 'asia-southeast1');
                setDiscoveredDbUrl(`https://${ns}.${reg}.firebasedatabase.app`);
              }
            }
          }
        } catch (_) {}
        return protocols !== undefined ? new OrigWebSocket(url, protocols) : new OrigWebSocket(url);
      };
      WrappedWS.prototype = OrigWebSocket.prototype;
      WrappedWS.CONNECTING = OrigWebSocket.CONNECTING;
      WrappedWS.OPEN = OrigWebSocket.OPEN;
      WrappedWS.CLOSING = OrigWebSocket.CLOSING;
      WrappedWS.CLOSED = OrigWebSocket.CLOSED;
      WrappedWS.__granachiSkinWrapped = true;
      window.WebSocket = WrappedWS;
    }
  }

  function buildMySyncPayload() {
    return {
      peerId: mySkinPeerId,
      onlineId: getMyOnlineId(),
      name: getMyDisplayName(),
      isHost: isLocalPlayerHost(),
      shirt: inventory.equipped.shirt || null,
      mask: inventory.equipped.mask || null,
      hat: inventory.equipped.hat || null,
      houseTheme: inventory.equipped.houseTheme || null,
      ts: Date.now(),
    };
  }

  function lookupRemoteSkin(avatarId) {
    const key = String(avatarId || '');
    for (const rec of remoteSkins.values()) {
      if (rec.onlineId && String(rec.onlineId) === key) return rec;
      if (rec.peerId && String(rec.peerId) === key) return rec;
    }
    return null;
  }

  function findHostSkinRecord() {
    const badge = findRoomBadgeInfo();
    const hostName = badge ? badge.hostName.toLowerCase() : '';
    const now = Date.now();
    for (const rec of remoteSkins.values()) {
      if (now - (rec.ts || 0) > CFG.PEER_TTL_MS) continue;
      if (rec.isHost) return rec;
      if (hostName && rec.name && rec.name.toLowerCase() === hostName) return rec;
    }
    return null;
  }

  function applyRemoteMap(mapObj) {
    const now = Date.now();
    if (!mapObj || typeof mapObj !== 'object') return;
    for (const k of Object.keys(mapObj)) {
      const rec = mapObj[k];
      if (!rec || k === mySkinPeerId || rec.peerId === mySkinPeerId) continue;
      if (now - (rec.ts || 0) > CFG.PEER_TTL_MS) {
        remoteSkins.delete(k);
        continue;
      }
      remoteSkins.set(k, rec);
    }
    emitChange();
  }

  function getRestPath() {
    if (fbBasePath === 'rooms') {
      return `${fbDbUrl}/rooms/${encodeURIComponent(currentRoomId)}/__skins`;
    }
    return `${fbDbUrl}/${fbBasePath}/${encodeURIComponent(currentRoomId)}`;
  }

  function publishSkinSync() {
    if (!currentRoomId) return;
    const payload = buildMySyncPayload();

    if (bc) {
      try { bc.postMessage(payload); } catch (_) {}
    }
    if (fbMode === 'compat' && fbCompatRef) {
      try { fbCompatRef.child(mySkinPeerId).set(payload); } catch (_) {}
    }
    if (fbMode === 'rest' && fbDbUrl && origFetch && !fbRestDisabled) {
      origFetch(`${getRestPath()}/${encodeURIComponent(mySkinPeerId)}.json`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }).then((r) => {
        if (r && (r.status === 401 || r.status === 403)) handleRestDenied();
      }).catch(() => {});
    }
  }

  function handleRestDenied() {
    if (!fbRestRootBlocked && fbBasePath === 'granachi_skins') {
      fbRestRootBlocked = true;
      fbBasePath = 'rooms';
    } else {
      fbRestDisabled = true;
      stopRoomFirebaseSync();
    }
  }

  function startRoomFirebaseSync(roomId) {
    stopRoomFirebaseSync();

    // 1. Firebase compat SDK ของ online.js (เรียลไทม์)
    try {
      if (window.firebase && window.firebase.apps && window.firebase.apps.length > 0 && typeof window.firebase.database === 'function') {
        fbMode = 'compat';
        fbCompatRef = window.firebase.database().ref('granachi_skins/' + roomId);
        const myRef = fbCompatRef.child(mySkinPeerId);
        myRef.set(buildMySyncPayload());
        try { myRef.onDisconnect().remove(); } catch (_) {}

        const onVal = (snap) => applyRemoteMap(snap.val());
        fbCompatRef.on('value', onVal);
        fbCompatCleanups.push(() => {
          try { fbCompatRef.off('value', onVal); } catch (_) {}
          try { myRef.remove(); } catch (_) {}
        });
        return;
      }
    } catch (_) {
      fbMode = 'none';
      fbCompatRef = null;
    }

    // 2. Fallback: REST polling
    scanExistingDbUrl();
    if (!fbDbUrl || !origFetch || fbRestDisabled) return;
    fbMode = 'rest';
    const pollOnce = () => {
      if (pollBusy || !currentRoomId || fbMode !== 'rest') return;
      pollBusy = true;
      origFetch(`${getRestPath()}.json`)
        .then((r) => (r.ok ? r.json() : (r.status === 401 || r.status === 403 ? (handleRestDenied(), null) : null)))
        .then((data) => { if (data) applyRemoteMap(data); })
        .catch(() => {})
        .finally(() => { pollBusy = false; });
    };
    publishSkinSync();
    pollOnce();
    syncPollTimer = setInterval(pollOnce, CFG.SYNC_POLL_MS);
  }

  function stopRoomFirebaseSync() {
    if (syncPollTimer) { clearInterval(syncPollTimer); syncPollTimer = null; }
    pollBusy = false;
    for (const fn of fbCompatCleanups) { try { fn(); } catch (_) {} }
    fbCompatCleanups = [];
    if (fbMode === 'rest' && fbDbUrl && origFetch && currentRoomId) {
      origFetch(`${getRestPath()}/${encodeURIComponent(mySkinPeerId)}.json`, { method: 'DELETE' }).catch(() => {});
    }
    fbCompatRef = null;
    fbMode = 'none';
  }

  function joinRoomSync(roomId) {
    if (currentRoomId === roomId) return;
    if (currentRoomId) leaveRoomSync();

    currentRoomId = roomId;
    fbRestDisabled = false;
    remoteSkins.clear();

    if (typeof BroadcastChannel !== 'undefined') {
      try {
        bc = new BroadcastChannel('granachi_skins_' + roomId);
        bc.onmessage = (ev) => {
          if (ev.data && ev.data.peerId && ev.data.peerId !== mySkinPeerId) {
            remoteSkins.set(ev.data.peerId, ev.data);
            emitChange();
          }
        };
      } catch (_) { bc = null; }
    }

    startRoomFirebaseSync(roomId);
    publishSkinSync();
    clearInterval(syncHeartbeatTimer);
    syncHeartbeatTimer = setInterval(publishSkinSync, CFG.SYNC_HEARTBEAT_MS);
    emitChange();
  }

  function leaveRoomSync() {
    if (!currentRoomId) return;
    clearInterval(syncHeartbeatTimer);
    syncHeartbeatTimer = null;
    stopRoomFirebaseSync();
    if (bc) { try { bc.close(); } catch (_) {} bc = null; }
    remoteSkins.clear();
    currentRoomId = null;
    emitChange();
  }

  // ===================== 5. การปลดล็อก & สวมใส่ / ถอด (API สำหรับ christmas.js และ menuskin.js) =====================
  function isUnlocked(itemId) {
    return inventory.unlocked.includes(itemId);
  }

  function unlockItem(itemId, meta) {
    const item = FLAT_CATALOG[itemId];
    if (!item || item.comingSoon) return { ok: false, reason: 'invalid_item' };
    if (isUnlocked(itemId)) return { ok: true, alreadyUnlocked: true };

    // กันโกง: ถ้าเป็นของรางวัลอีเวนต์ WSE 2026 ต้องมีการกดรับจริงใน storage อีเวนต์ก่อน
    const check = verifyEventClaim(itemId);
    if (!check.ok) {
      console.warn('[skin.js] ปฏิเสธการปลดล็อก', itemId, 'เนื่องจากยังไม่ได้รับจากอีเวนต์จริง');
      return { ok: false, reason: check.reason };
    }

    const claimedAt = Date.now();
    inventory.unlocked.push(itemId);
    inventory.unlockMeta[itemId] = {
      source: (meta && meta.source) || 'winter_snow_2026',
      level: check.level,
      claimedAt,
      seal: makeClaimSeal(itemId, claimedAt, check.level),
    };
    saveInventory();
    return { ok: true };
  }

  function equipItem(itemId) {
    const item = FLAT_CATALOG[itemId];
    if (!item || item.comingSoon) return { ok: false, reason: 'invalid_item' };
    if (!isUnlocked(itemId)) return { ok: false, reason: 'locked' };

    const slot = item.slot;
    inventory.equipped[slot] = itemId;
    saveInventory();

    if (slot === 'disc') {
      applyMenuMusic(true);
    } else if (slot === 'houseTheme') {
      houseThemeBuiltForKey = '';
      publishSkinSync();
    } else {
      syncAllSceneAvatars();
      publishSkinSync();
    }
    return { ok: true, slot, itemId };
  }

  function unequipSlot(slot) {
    if (slot === 'disc') {
      // แผ่นเสียงต้องเลือกอยู่ 1 แผ่นเสมอ: ถอดแผ่นพิเศษ -> สลับกลับไปเพลงต้นฉบับ GranAchi
      if (inventory.equipped.disc === CFG.DEFAULT_DISC_ID) {
        return { ok: false, reason: 'cannot_remove_default_disc' };
      }
      inventory.equipped.disc = CFG.DEFAULT_DISC_ID;
      saveInventory();
      applyMenuMusic(true);
      return { ok: true, slot: 'disc', itemId: CFG.DEFAULT_DISC_ID };
    }
    if (!['houseTheme', 'shirt', 'mask', 'hat'].includes(slot)) {
      return { ok: false, reason: 'invalid_slot' };
    }
    inventory.equipped[slot] = null;
    saveInventory();

    if (slot === 'houseTheme') {
      removeHouseTheme();
      publishSkinSync();
    } else {
      syncAllSceneAvatars();
      publishSkinSync();
    }
    return { ok: true, slot, itemId: null };
  }

  function toggleItem(itemId) {
    const item = FLAT_CATALOG[itemId];
    if (!item || item.comingSoon) return { ok: false, reason: 'invalid_item' };
    if (!isUnlocked(itemId)) return { ok: false, reason: 'locked' };
    if (inventory.equipped[item.slot] === itemId) {
      return unequipSlot(item.slot);
    }
    return equipItem(itemId);
  }

  // ===================== 6. ลูปหลักเชื่อมทุกอย่างอัตโนมัติ =====================
  let lastFrame = performance.now();
  let lastAvatarScanAt = 0;
  let lastRoomCheckAt = 0;
  let lastMenuMusicCheckAt = 0;

  function mainLoop(now) {
    requestAnimationFrame(mainLoop);
    const dt = Math.min(0.08, Math.max(0.001, (now - lastFrame) / 1000));
    lastFrame = now;

    // 1. ตรวจห้องออนไลน์
    if (now - lastRoomCheckAt > 450) {
      lastRoomCheckAt = now;
      const badge = findRoomBadgeInfo();
      const roomId = badge ? badge.roomId : null;
      if (roomId && roomId !== currentRoomId) joinRoomSync(roomId);
      else if (!roomId && currentRoomId) {
        const o = getOnlineBridge();
        const stillInRoom = o && (o.roomId || o.currentRoomId || (typeof o.isInRoom === 'function' && o.isInRoom()));
        if (!stillInRoom) leaveRoomSync();
      }
    }

    // 2. จัดการแผ่นเสียงเพลงหน้าเมนู
    if (now - lastMenuMusicCheckAt > 280) {
      lastMenuMusicCheckAt = now;
      if (!isMainMenuContext()) {
        pauseCustomDiscAudio(false);
      } else if (!menuMusicPausedExternal && !eventPreviewActive && !window.__granachiChristmasOpen) {
        if (inventory.equipped.disc !== CFG.DEFAULT_DISC_ID) {
          pauseOriginalMenuAudio();
        } else {
          pauseCustomDiscAudio(false);
        }
      }
    }

    // 3. สวมชุดตัวละครลงบนโมเดลใน avatar.js (เรา + เพื่อนออนไลน์)
    if (now - lastAvatarScanAt > 200) {
      lastAvatarScanAt = now;
      syncAllSceneAvatars();
    }

    // 4. ธีมบ้านคริสต์มาส (ชั้น 1 / ชั้น 2 / หลังบ้าน + ไฟกระพริบ + หิมะตก)
    syncHouseTheme(now, dt);
  }

  // ===================== เริ่มระบบอัตโนมัติ =====================
  loadAndVerifyInventory();
  installDiscoveryHooks();
  installMenuMusicGuards();

  window.addEventListener('beforeunload', leaveRoomSync);
  window.addEventListener('pagehide', leaveRoomSync);
  requestAnimationFrame(mainLoop);

  window.GranachiSkin = {
    __initialized: true,
    CATALOG,
    getCatalog: (category) => (category ? (CATALOG[category] || []).slice() : CATALOG),
    getItem: (id) => FLAT_CATALOG[id] || null,
    getInventory: () => getSnapshot(),
    isUnlocked,
    getEquipped: (slot) => (slot ? inventory.equipped[slot] : Object.assign({}, inventory.equipped)),
    getEffectiveHouseTheme,
    unlock: unlockItem,
    equip: equipItem,
    unequip: unequipSlot,
    toggle: toggleItem,

    // API จัดการแผ่นเสียง (เรียกโดย christmas.js และ menuskin.js)
    applyMenuMusic,
    pauseMenuMusic,
    playEventTrack,
    stopEventTrack,

    // API พรีวิว 3D (สำหรับ menuskin.js)
    buildPreviewAvatar,
    applyCharacterSkinToRoot,

    // API ซิงก์ออนไลน์ / Debug
    isLocalPlayerHost,
    getDebugInfo() {
      return {
        unlocked: inventory.unlocked.slice(),
        equipped: Object.assign({}, inventory.equipped),
        effectiveHouseTheme: getEffectiveHouseTheme(),
        roomId: currentRoomId,
        isHost: isLocalPlayerHost(),
        syncMode: fbMode,
        remoteCount: remoteSkins.size,
        houseThemeActive: !!houseThemeRoot,
        customDiscPlaying: !!(customDiscAudio && !customDiscAudio.paused),
      };
    },
  };
})();