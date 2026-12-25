/* =========================================================================
 * voice.js — ระบบไมค์คุยออนไลน์ + ลดเสียงเกม + ปิดเพลงหน้าเมนูในโหมดออนไลน์
 * - ไม่ต้องแก้ online.js หรือ game.js (แค่ใส่ <script src="voice.js"></script>)
 * - ปุ่มสี่เหลี่ยมขอบสี่เหลี่ยมมีไอคอนไมค์ วางข้างแถบ "ห้องของ Player ... | ID: ..."
 * - ปิดไมค์ = ขีดสีแดง / เปิดไมค์ = ไม่มีขีดสีแดง (รับเสียงเพื่อนได้ตลอด)
 * - เมื่อมีคนพูด เสียงเกมจะลดลงมาก (~14%) แล้วค่อย ๆ คืนเมื่อเงียบ
 * - ปิดเสียงเพลงหน้าเมนู (menuBgm) ทั้งในหน้าล็อบบี้และขณะเล่นออนไลน์
 * ========================================================================= */
(function () {
  'use strict';

  if (window.GranachiVoice && window.GranachiVoice.__initialized) return;

  // ===================== ตั้งค่าปรับแต่งได้ =====================
  const CFG = {
    DUCK_FACTOR: 0.14,          // ระดับเสียงเกมตอนมีคนพูด (0.14 = เหลือ 14%)
    DUCK_HOLD_MS: 650,          // ค้างเสียงเกมให้เบาหลังเพื่อนหยุดพูด (ms)
    SPEAK_THRESHOLD: 0.028,     // ความไวตรวจจับเสียงพูด (ลดลงถ้าไมค์เบา)
    BUTTON_GAP: 8,              // ระยะห่างระหว่างปุ่มไมค์กับแถบห้องของ Player (px)
    BUTTON_RADIUS: 3,           // ขอบสี่เหลี่ยมคมชัด
    POLL_MS: 850,               // รอบเช็กสัญญาณเมื่อใช้ Firebase REST
    HEARTBEAT_MS: 4000,         // รอบอัปเดตสถานะออนไลน์
    PEER_TTL_MS: 16000,         // ตัด peer เก่าที่ไม่ส่ง heartbeat
    FIREBASE_DB_URL: '',        // เว้นว่างได้ (ระบบจะหาจาก online.js เอง)
    ICE_SERVERS: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
    ],
  };

  // ===================== สถานะภายในระบบ =====================
  const myPeerId = 'v_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8);
  let myDisplayName = '';

  let btnEl = null;
  let toastEl = null;
  let toastTimer = null;
  let speakPillEl = null;
  let cachedBadgeEl = null;

  let currentRoomId = null;
  let micEnabled = false;
  let isRequestingMic = false;
  let localStream = null;
  let localMicTrack = null;
  let localVad = null;
  let voiceCtx = null;

  let lastRemoteSpeakAt = 0;
  let simSpeakUntil = 0;
  let currentDuckGain = 1.0;
  let targetDuckGain = 1.0;
  let wasOnlineContext = false;

  // WebRTC & Signaling
  const peers = new Map();               // remoteId -> PeerRecord
  const seenSignalIds = new Set();       // กันประมวลผล signal ซ้ำ
  const blockedAudioEls = new Set();     // <audio> ฝั่งรับที่รอปลดล็อก autoplay
  const remoteSpeakingIds = new Map();   // remoteId -> name

  let bc = null;                         // BroadcastChannel (ทดสอบ 2 แท็บบนเครื่องเดียว)
  let fbMode = 'none';                   // 'compat' | 'rest' | 'none'
  let fbBasePath = 'granachi_voice';
  let fbRestRootBlocked = false;
  let fbRestRoomBlocked = false;
  let fbDbUrl = CFG.FIREBASE_DB_URL ? normalizeDbUrl(CFG.FIREBASE_DB_URL) : '';
  let fbCompatRef = null;
  let fbCompatCleanups = [];
  let pollTimer = null;
  let heartbeatTimer = null;
  let pollInFlight = false;
  let probingDbUrl = false;
  const probedUrls = new Set();

  // Audio ducking & menu silencer tracking
  const trackedMedia = new Set();
  const baseVolumes = new WeakMap();
  const lastWrittenVols = new WeakMap();
  const savedMenuState = new WeakMap();
  const capturedDuckNodes = new Set();   // { ctx, gainNode }
  const ctxToDuckNode = new WeakMap();
  let knownMenuBgmRef = null;

  // เก็บ native function ก่อนห่อ
  const origFetch = typeof window.fetch === 'function' ? window.fetch.bind(window) : null;
  const OrigWebSocket = window.WebSocket;
  const origMediaPlay = typeof HTMLMediaElement !== 'undefined' ? HTMLMediaElement.prototype.play : null;
  const origAudioConnect = typeof AudioNode !== 'undefined' ? AudioNode.prototype.connect : null;

  // ===================== SVG ไอคอนไมค์ (สี่เหลี่ยม/คมชัด) =====================
  const SVG_MIC_ON = [
    '<svg viewBox="0 0 24 24" width="66%" height="66%" fill="none" stroke="#ffffff" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">',
    '<rect x="9" y="2.8" width="6" height="10.8" rx="3" fill="#22c55e" stroke="#eafff1"/>',
    '<path d="M5.5 11.2a6.5 6.5 0 0 0 13 0"/>',
    '<line x1="12" y1="17.7" x2="12" y2="21.2"/>',
    '<line x1="8.8" y1="21.2" x2="15.2" y2="21.2"/>',
    '</svg>',
  ].join('');

  const SVG_MIC_OFF = [
    '<svg viewBox="0 0 24 24" width="66%" height="66%" fill="none" stroke="#e5e7eb" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">',
    '<rect x="9" y="2.8" width="6" height="10.8" rx="3" fill="rgba(229,231,235,0.22)" stroke="#e5e7eb"/>',
    '<path d="M5.5 11.2a6.5 6.5 0 0 0 13 0"/>',
    '<line x1="12" y1="17.7" x2="12" y2="21.2"/>',
    '<line x1="8.8" y1="21.2" x2="15.2" y2="21.2"/>',
    '<line x1="3.4" y1="3.4" x2="20.6" y2="20.6" stroke="#ef4444" stroke-width="2.8"/>',
    '</svg>',
  ].join('');

  // ===================== ช่วยเหลือพื้นฐาน =====================
  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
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

  function safeGetState() {
    try { if (typeof state !== 'undefined' && state && typeof state === 'object') return state; } catch (_) {}
    return window.state || null;
  }

  function safeGetOnline() {
    try { if (typeof getActiveOnline === 'function') { const o = getActiveOnline(); if (o) return o; } } catch (_) {}
    try { if (typeof Online !== 'undefined' && Online) return Online; } catch (_) {}
    return window.Online || window.online || null;
  }

  function findMenuBgmRef() {
    if (knownMenuBgmRef) return knownMenuBgmRef;
    try { if (typeof menuBgm !== 'undefined' && menuBgm && typeof menuBgm.pause === 'function') { knownMenuBgmRef = menuBgm; return knownMenuBgmRef; } } catch (_) {}
    if (window.menuBgm && typeof window.menuBgm.pause === 'function') {
      knownMenuBgmRef = window.menuBgm;
      return knownMenuBgmRef;
    }
    const domEl = document.getElementById('menuBgm') || document.getElementById('menuMusic') || document.getElementById('lobbyBgm');
    if (domEl) {
      knownMenuBgmRef = domEl;
      return domEl;
    }
    return null;
  }

  function isMenuAudioElement(el) {
    if (!el || (el.dataset && el.dataset.granachiVoice === '1')) return false;
    const ref = findMenuBgmRef();
    if (ref && el === ref) return true;
    const id = String(el.id || '');
    const cls = String(el.className || '');
    const src = String(el.currentSrc || el.src || '');
    const hay = (id + ' ' + cls + ' ' + src).toLowerCase();
    if (/(chase|step|foot|hit|attack|jump|door|key|scream|granny|granachi|sfx|voice|alarm)/.test(hay)) {
      return false;
    }
    return /(menu|lobby|title|cover|main[_-]?bgm|theme)/.test(hay);
  }

  function isOnlineLobbyVisible() {
    const el = document.getElementById('onlineMenu') || document.getElementById('onlineLobby') || document.getElementById('multiplayerMenu');
    return isElementVisible(el);
  }

  function isOfflineMainMenuVisible() {
    const main = document.getElementById('mainMenu');
    const mode = document.getElementById('modeMenu');
    const s = safeGetState();
    return (isElementVisible(main) || isElementVisible(mode)) &&
           !isOnlineLobbyVisible() &&
           !currentRoomId &&
           !(s && s.isOnline);
  }

  function findRoomBadge() {
    if (isOnlineLobbyVisible()) return null;
    const main = document.getElementById('mainMenu');
    const mode = document.getElementById('modeMenu');
    if (isElementVisible(main) || isElementVisible(mode)) return null;

    if (cachedBadgeEl && isElementVisible(cachedBadgeEl)) {
      const t = (cachedBadgeEl.textContent || '').trim();
      const r = cachedBadgeEl.getBoundingClientRect();
      if (t.length < 140 && /ห้องของ/i.test(t) && /ID\s*:/i.test(t) && r.height >= 16 && r.height <= 90) {
        return cachedBadgeEl;
      }
    }

    const candidates = document.querySelectorAll('div, span, p, section, header, aside');
    let best = null;
    let bestArea = Infinity;
    for (let i = 0; i < candidates.length; i++) {
      const el = candidates[i];
      if (el.id === 'granachiVoiceBtn' || el.id === 'granachiVoiceToast' || el.id === 'granachiVoiceSpeaker') continue;
      const t = (el.textContent || '').trim();
      if (!t || t.length > 140) continue;
      if (!/ห้องของ/i.test(t) || !/ID\s*:\s*[A-Za-z0-9_-]{3,24}/i.test(t)) continue;
      if (!isElementVisible(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 70 || r.height < 16 || r.height > 90 || r.top > 160 || r.bottom < 0) continue;
      const area = r.width * r.height;
      if (area < bestArea) {
        bestArea = area;
        best = el;
      }
    }
    cachedBadgeEl = best;
    return best;
  }

  function extractRoomId(badgeEl) {
    if (badgeEl) {
      const m = (badgeEl.textContent || '').match(/ID\s*:\s*([A-Za-z0-9_-]{3,24})/i);
      if (m && m[1]) return m[1];
    }
    const o = safeGetOnline();
    if (o) {
      const cand = o.roomId || o.currentRoomId || o.roomCode || (o.room && (o.room.id || o.room.code)) || null;
      if (cand && typeof cand === 'string' && cand.length >= 3) return cand;
      if (typeof o.getRoomId === 'function') {
        try { const v = o.getRoomId(); if (v) return String(v); } catch (_) {}
      }
    }
    const s = safeGetState();
    if (s && s.isOnline && s.roomId) return String(s.roomId);
    return null;
  }

  function getLocalDisplayName() {
    if (myDisplayName) return myDisplayName;
    const o = safeGetOnline();
    try {
      if (o) {
        if (typeof o.getMyName === 'function') { const n = o.getMyName(); if (n) { myDisplayName = String(n); return myDisplayName; } }
        const n = o.myName || o.playerName || o.username || o.name || null;
        if (n && typeof n === 'string') { myDisplayName = n; return myDisplayName; }
      }
    } catch (_) {}
    const s = safeGetState();
    if (s && (s.playerName || s.myName)) {
      myDisplayName = String(s.playerName || s.myName);
      return myDisplayName;
    }
    myDisplayName = 'Player ' + myPeerId.slice(-4).toUpperCase();
    return myDisplayName;
  }

  function isOnlineContext() {
    const s = safeGetState();
    const o = safeGetOnline();
    if (isOnlineLobbyVisible()) return true;
    if (currentRoomId) return true;
    if (s && s.isOnline) return true;
    if (o && (o.roomId || o.currentRoomId || o.roomCode || (typeof o.isInRoom === 'function' && o.isInRoom()))) return true;
    return false;
  }

  // ===================== 1. ปิดเสียงเพลงหน้าเมนูในโหมดออนไลน์ =====================
  function silenceSingleElement(el, resetTime) {
    if (!el) return;
    try {
      if (!savedMenuState.has(el)) {
        savedMenuState.set(el, { muted: !!el.muted, volume: typeof el.volume === 'number' ? el.volume : 1 });
      }
      if (!el.paused) el.pause();
      if (!el.muted) el.muted = true;
      if (el.volume !== 0) el.volume = 0;
      if (resetTime && el.currentTime > 0.01) {
        try { el.currentTime = 0; } catch (_) {}
      }
    } catch (_) {}
  }

  function restoreMenuElement(el) {
    if (!el || !savedMenuState.has(el)) return;
    const prev = savedMenuState.get(el);
    savedMenuState.delete(el);
    try {
      el.muted = prev.muted;
      el.volume = prev.volume;
    } catch (_) {}
  }

  function enforceMenuSilence() {
    const online = isOnlineContext();
    const lobby = isOnlineLobbyVisible();

    if (online) {
      if (!wasOnlineContext) {
        try { if (typeof stopMenuMusic === 'function') stopMenuMusic(); } catch (_) {}
      }
      wasOnlineContext = true;

      const ref = findMenuBgmRef();
      if (ref) silenceSingleElement(ref, true);

      const allAudio = document.querySelectorAll('audio');
      for (let i = 0; i < allAudio.length; i++) trackedMedia.add(allAudio[i]);

      for (const el of trackedMedia) {
        if (!el || (el.dataset && el.dataset.granachiVoice === '1')) continue;
        if (isMenuAudioElement(el)) {
          silenceSingleElement(el, true);
        } else if (lobby && el.loop && !el.paused) {
          // ตอนยังอยู่หน้าล็อบบี้ออนไลน์ ยังไม่เริ่มเล่น -> ปิดเพลงที่ loop ทิ้งไว้ทั้งหมด
          try { el.pause(); el.currentTime = 0; } catch (_) {}
        }
      }
    } else if (isOfflineMainMenuVisible()) {
      if (wasOnlineContext) {
        wasOnlineContext = false;
        const ref = findMenuBgmRef();
        if (ref) restoreMenuElement(ref);
        for (const el of trackedMedia) {
          if (isMenuAudioElement(el)) restoreMenuElement(el);
        }
      }
    }
  }

  function installMenuAndMediaHooks() {
    // ดัก HTMLMediaElement.prototype.play() กัน menuBgm ดังหลุดแม้ไม่ได้อยู่ใน DOM
    if (origMediaPlay) {
      HTMLMediaElement.prototype.play = function () {
        if (this.dataset && this.dataset.granachiVoice === '1') {
          return origMediaPlay.apply(this, arguments);
        }
        trackedMedia.add(this);
        if (isOnlineContext() && isMenuAudioElement(this)) {
          silenceSingleElement(this, true);
          return Promise.resolve();
        }
        if (isOnlineLobbyVisible() && this.loop) {
          try { this.pause(); this.currentTime = 0; } catch (_) {}
          return Promise.resolve();
        }
        return origMediaPlay.apply(this, arguments);
      };
    }

    // ดัก event play แบบ capture เผื่อไฟล์เริ่มเล่นก่อนเข้าลูปตรวจ
    document.addEventListener('play', (ev) => {
      const el = ev.target;
      if (!el || !(el instanceof HTMLMediaElement)) return;
      if (el.dataset && el.dataset.granachiVoice === '1') return;
      trackedMedia.add(el);
      if (isOnlineContext() && isMenuAudioElement(el)) {
        silenceSingleElement(el, true);
      } else if (isOnlineLobbyVisible() && el.loop) {
        try { el.pause(); el.currentTime = 0; } catch (_) {}
      }
    }, true);

    // ครอบ window.tryPlayMenuMusic ถ้า game.js ประกาศเป็นฟังก์ชันโกลบอล
    try {
      if (typeof window.tryPlayMenuMusic === 'function' && !window.tryPlayMenuMusic.__granachiWrapped) {
        const origTry = window.tryPlayMenuMusic;
        const wrapped = function () {
          if (isOnlineContext()) {
            enforceMenuSilence();
            return;
          }
          return origTry.apply(this, arguments);
        };
        wrapped.__granachiWrapped = true;
        window.tryPlayMenuMusic = wrapped;
      }
    } catch (_) {}

    // รีเช็กทันทีหลัง click/touch/pointerdown/keydown เพราะ game.js ชอบเรียก play ในอีเวนต์นี้
    ['pointerdown', 'touchstart', 'click', 'keydown'].forEach((evName) => {
      window.addEventListener(evName, () => {
        unlockAudioOnGesture();
        setTimeout(enforceMenuSilence, 0);
        setTimeout(enforceMenuSilence, 80);
      }, { passive: true });
    });
  }

  // ===================== 2. ลดเสียงเกม (Ducking) ตอนมีคนพูด =====================
  function getOrCreateDuckNode(ctx) {
    if (!ctx) return null;
    let gainNode = ctxToDuckNode.get(ctx);
    if (gainNode) return gainNode;
    try {
      gainNode = ctx.createGain();
      gainNode.__granachiVoiceNode = true;
      gainNode.gain.value = currentDuckGain;
      origAudioConnect.call(gainNode, ctx.destination);
      ctxToDuckNode.set(ctx, gainNode);
      capturedDuckNodes.add({ ctx, gainNode });
      return gainNode;
    } catch (_) {
      return null;
    }
  }

  function installWebAudioDuckHook() {
    if (!origAudioConnect || typeof AudioDestinationNode === 'undefined') return;
    AudioNode.prototype.connect = function (dest) {
      try {
        const isDest = dest && (dest instanceof AudioDestinationNode);
        const isOffline = typeof OfflineAudioContext !== 'undefined' && this.context instanceof OfflineAudioContext;
        if (isDest && !isOffline && !this.__granachiVoiceNode) {
          const duckNode = getOrCreateDuckNode(this.context);
          if (duckNode) {
            const args = Array.prototype.slice.call(arguments);
            args[0] = duckNode;
            return origAudioConnect.apply(this, args);
          }
        }
      } catch (_) {}
      return origAudioConnect.apply(this, arguments);
    };
  }

  function updateAudioDucking(dt) {
    const now = performance.now();
    const isRemoteTalking = (now - lastRemoteSpeakAt < CFG.DUCK_HOLD_MS) || (now < simSpeakUntil);
    targetDuckGain = isRemoteTalking ? CFG.DUCK_FACTOR : 1.0;

    // ลดลงเร็ว (0.04s) คืนช้าเนียน ๆ (0.28s) ไม่ให้เสียงเด้งไปมา
    const rate = targetDuckGain < currentDuckGain ? 18.0 : 4.2;
    const prevGain = currentDuckGain;
    currentDuckGain += (targetDuckGain - currentDuckGain) * Math.min(1, dt * rate);
    if (Math.abs(currentDuckGain - targetDuckGain) < 0.004) currentDuckGain = targetDuckGain;

    // ปรับ Web Audio API (เสียงเดิน/ตี/ตกใจ/เอฟเฟกต์ใน game.js)
    const tc = targetDuckGain < prevGain ? 0.03 : 0.16;
    for (const entry of capturedDuckNodes) {
      try {
        if (entry.ctx.state !== 'closed') {
          entry.gainNode.gain.setTargetAtTime(targetDuckGain, entry.ctx.currentTime, tc);
        }
      } catch (_) {}
    }

    // ปรับ HTML <audio> (เสียงเพลงไล่ล่า ฯลฯ — ยกเว้นเสียงเพื่อนและ menuBgm ที่ปิดอยู่)
    const online = isOnlineContext();
    for (const el of trackedMedia) {
      if (!el || (el.dataset && el.dataset.granachiVoice === '1')) continue;
      if (online && isMenuAudioElement(el)) continue;
      try {
        const curVol = el.volume;
        const lastW = lastWrittenVols.get(el);
        if (!baseVolumes.has(el) || (lastW != null && Math.abs(curVol - lastW) > 0.015)) {
          baseVolumes.set(el, curVol);
        }
        const base = baseVolumes.get(el);
        const desired = clamp(base * currentDuckGain, 0, 1);
        if (Math.abs(curVol - desired) > 0.005) {
          el.volume = desired;
          lastWrittenVols.set(el, desired);
        }
      } catch (_) {}
    }

    // แสดงแถบชื่อคนกำลังพูดเล็ก ๆ ใต้ปุ่มไมค์
    if (speakPillEl) {
      const names = Array.from(remoteSpeakingIds.values());
      if (isRemoteTalking && (names.length > 0 || now < simSpeakUntil)) {
        speakPillEl.textContent = names.length > 0 ? ('🔊 ' + names.join(', ')) : '🔊 ทดสอบเสียงพูด';
        speakPillEl.style.display = 'flex';
      } else {
        speakPillEl.style.display = 'none';
      }
    }
  }

  // ===================== 3. ตรวจจับเสียงพูด (VAD) =====================
  function ensureVoiceCtx() {
    if (voiceCtx && voiceCtx.state !== 'closed') return voiceCtx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      voiceCtx = new AC();
      return voiceCtx;
    } catch (_) {
      return null;
    }
  }

  function createVad(stream) {
    const ctx = ensureVoiceCtx();
    if (!ctx || !stream) return null;
    try {
      const src = ctx.createMediaStreamSource(stream);
      src.__granachiVoiceNode = true;
      const analyser = ctx.createAnalyser();
      analyser.__granachiVoiceNode = true;
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.3;
      origAudioConnect.call(src, analyser);
      return {
        src,
        analyser,
        data: new Uint8Array(analyser.fftSize),
        dispose() {
          try { src.disconnect(); } catch (_) {}
          try { analyser.disconnect(); } catch (_) {}
        },
      };
    } catch (_) {
      return null;
    }
  }

  function measureRms(vad) {
    if (!vad) return 0;
    try {
      vad.analyser.getByteTimeDomainData(vad.data);
      let sum = 0;
      const d = vad.data;
      for (let i = 0; i < d.length; i++) {
        const v = (d[i] - 128) / 128;
        sum += v * v;
      }
      return Math.sqrt(sum / d.length);
    } catch (_) {
      return 0;
    }
  }

  function unlockAudioOnGesture() {
    if (voiceCtx && voiceCtx.state === 'suspended') {
      voiceCtx.resume().catch(() => {});
    }
    if (blockedAudioEls.size > 0) {
      for (const a of Array.from(blockedAudioEls)) {
        a.play().then(() => blockedAudioEls.delete(a)).catch(() => {});
      }
    }
  }

  // ===================== 4. สร้าง UI ปุ่มไมค์สี่เหลี่ยมขอบสี่เหลี่ยม =====================
  function ensureUI() {
    if (btnEl) return;

    btnEl = document.createElement('button');
    btnEl.id = 'granachiVoiceBtn';
    btnEl.type = 'button';
    btnEl.title = 'เปิด/ปิดไมค์คุยออนไลน์';
    btnEl.setAttribute('aria-label', 'เปิดหรือปิดไมค์คุยออนไลน์');
    Object.assign(btnEl.style, {
      position: 'fixed',
      top: '12px',
      left: '12px',
      width: '36px',
      height: '36px',
      padding: '0',
      margin: '0',
      display: 'none',
      alignItems: 'center',
      justifyContent: 'center',
      boxSizing: 'border-box',
      borderRadius: CFG.BUTTON_RADIUS + 'px',
      border: '2px solid #ef4444',
      background: 'rgba(18, 22, 30, 0.86)',
      cursor: 'pointer',
      zIndex: '99990',
      outline: 'none',
      userSelect: 'none',
      WebkitUserSelect: 'none',
      WebkitTapHighlightColor: 'transparent',
      boxShadow: '0 2px 6px rgba(0,0,0,0.45)',
      transition: 'border-color 0.15s, background 0.15s, box-shadow 0.15s, transform 0.08s',
    });
    btnEl.innerHTML = SVG_MIC_OFF;

    // กันคลิกปุ่มไมค์ไปโดนเกม/กล้อง/จอย
    ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'touchstart', 'touchend'].forEach((ev) => {
      btnEl.addEventListener(ev, (e) => {
        e.stopPropagation();
      }, { passive: true });
    });
    btnEl.addEventListener('click', (e) => {
      e.stopPropagation();
      e.preventDefault();
      unlockAudioOnGesture();
      toggleMic();
    });

    document.body.appendChild(btnEl);

    // แถบแสดงชื่อเพื่อนที่กำลังพูด
    speakPillEl = document.createElement('div');
    speakPillEl.id = 'granachiVoiceSpeaker';
    Object.assign(speakPillEl.style, {
      position: 'fixed',
      display: 'none',
      alignItems: 'center',
      gap: '4px',
      padding: '3px 8px',
      borderRadius: '3px',
      border: '1px solid rgba(34,197,94,0.75)',
      background: 'rgba(12, 32, 20, 0.88)',
      color: '#dcfce7',
      fontSize: '12px',
      fontFamily: 'system-ui, -apple-system, sans-serif',
      whiteSpace: 'nowrap',
      pointerEvents: 'none',
      zIndex: '99989',
    });
    document.body.appendChild(speakPillEl);

    // แจ้งเตือนเล็ก ๆ เฉพาะกรณีไมค์เปิดไม่ได้
    toastEl = document.createElement('div');
    toastEl.id = 'granachiVoiceToast';
    Object.assign(toastEl.style, {
      position: 'fixed',
      display: 'none',
      padding: '5px 10px',
      borderRadius: '3px',
      border: '1px solid rgba(255,255,255,0.28)',
      background: 'rgba(15, 19, 26, 0.92)',
      color: '#f8fafc',
      fontSize: '12px',
      fontFamily: 'system-ui, -apple-system, sans-serif',
      maxWidth: '280px',
      textAlign: 'center',
      pointerEvents: 'none',
      zIndex: '99991',
    });
    document.body.appendChild(toastEl);
  }

  function showToast(msg, ms = 3200) {
    ensureUI();
    toastEl.textContent = msg;
    const r = btnEl.getBoundingClientRect();
    if (btnEl.style.display !== 'none') {
      toastEl.style.top = Math.round(r.bottom + 8) + 'px';
      toastEl.style.right = Math.max(8, Math.round(window.innerWidth - r.right)) + 'px';
      toastEl.style.left = 'auto';
    } else {
      toastEl.style.top = '58px';
      toastEl.style.right = '16px';
      toastEl.style.left = 'auto';
    }
    toastEl.style.display = 'block';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastEl.style.display = 'none'; }, ms);
  }

  function renderMicButtonVisual(isSelfTalking) {
    if (!btnEl) return;
    if (micEnabled) {
      btnEl.innerHTML = SVG_MIC_ON;
      btnEl.style.borderColor = '#22c55e';
      btnEl.style.background = 'rgba(14, 46, 26, 0.9)';
      btnEl.style.boxShadow = isSelfTalking
        ? '0 0 12px rgba(34, 197, 94, 0.85)'
        : '0 2px 6px rgba(0,0,0,0.45)';
      btnEl.title = 'ไมค์เปิดอยู่ (แตะเพื่อปิด)';
    } else {
      btnEl.innerHTML = SVG_MIC_OFF;
      btnEl.style.borderColor = '#ef4444';
      btnEl.style.background = 'rgba(20, 22, 28, 0.88)';
      btnEl.style.boxShadow = remoteSpeakingIds.size > 0
        ? '0 0 10px rgba(34, 197, 94, 0.7)'
        : '0 2px 6px rgba(0,0,0,0.45)';
      btnEl.title = 'ไมค์ปิดอยู่ (แตะเพื่อเปิด — ยังได้ยินเพื่อนพูด)';
    }
  }

  function syncButtonLayout(badgeEl) {
    ensureUI();
    if (!badgeEl) {
      btnEl.style.display = 'none';
      if (speakPillEl) speakPillEl.style.display = 'none';
      return;
    }
    const r = badgeEl.getBoundingClientRect();
    const size = clamp(Math.round(r.height), 32, 46);
    let left = Math.round(r.left - size - CFG.BUTTON_GAP);
    let top = Math.round(r.top + (r.height - size) / 2);

    // กันหลุดขอบซ้ายบนจอเล็ก
    if (left < 6) {
      left = Math.round(r.left);
      top = Math.round(r.bottom + 6);
    }

    btnEl.style.width = size + 'px';
    btnEl.style.height = size + 'px';
    btnEl.style.left = left + 'px';
    btnEl.style.top = top + 'px';
    btnEl.style.display = 'flex';

    if (speakPillEl) {
      speakPillEl.style.top = Math.round(top + size + 5) + 'px';
      speakPillEl.style.right = Math.max(8, Math.round(window.innerWidth - (left + size))) + 'px';
      speakPillEl.style.left = 'auto';
    }
  }

  // ===================== 5. จัดการไมโครโฟนฝั่งเรา =====================
  async function enableMic() {
    if (isRequestingMic) return;
    if (localMicTrack && localMicTrack.readyState === 'live') {
      localMicTrack.enabled = true;
      micEnabled = true;
      renderMicButtonVisual(false);
      publishPresence();
      return;
    }
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
      showToast(
        location.protocol === 'file:'
          ? 'เปิดไฟล์ผ่าน file:// เบราว์เซอร์อาจบล็อกไมค์ ลองเปิดผ่าน localhost / HTTPS / APK'
          : 'อุปกรณ์หรือเบราว์เซอร์นี้ไม่รองรับการใช้ไมค์',
        4500
      );
      return;
    }

    isRequestingMic = true;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: false,
      });
      localStream = stream;
      localMicTrack = stream.getAudioTracks()[0] || null;
      if (!localMicTrack) {
        showToast('ไม่พบไมโครโฟนบนเครื่องนี้');
        return;
      }
      localMicTrack.enabled = true;
      micEnabled = true;
      if (localVad) localVad.dispose();
      localVad = createVad(stream);

      // ใส่เสียงไมค์เข้าท่อ sendrecv ของเพื่อนทุกคนที่เชื่อมต่ออยู่แล้วทันที
      for (const rec of peers.values()) {
        attachLocalTrackToPeer(rec);
      }

      renderMicButtonVisual(false);
      publishPresence();
      showToast('เปิดไมค์แล้ว', 1600);
    } catch (err) {
      micEnabled = false;
      renderMicButtonVisual(false);
      const name = err && err.name ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        showToast('ยังไม่ได้อนุญาตสิทธิ์ไมค์ กรุณากดอนุญาตในเบราว์เซอร์', 4000);
      } else if (name === 'NotFoundError') {
        showToast('ไม่พบอุปกรณ์ไมโครโฟน', 3500);
      } else {
        showToast('เปิดไมค์ไม่สำเร็จ (' + (name || 'error') + ')', 3500);
      }
    } finally {
      isRequestingMic = false;
    }
  }

  function disableMic(stopHardware) {
    micEnabled = false;
    if (localMicTrack) {
      if (stopHardware) {
        try { localMicTrack.stop(); } catch (_) {}
        localMicTrack = null;
        localStream = null;
        if (localVad) { localVad.dispose(); localVad = null; }
      } else {
        localMicTrack.enabled = false;
      }
    }
    renderMicButtonVisual(false);
    publishPresence();
  }

  function toggleMic() {
    if (micEnabled) disableMic(false);
    else enableMic();
  }

  function attachLocalTrackToPeer(rec) {
    if (!rec || !rec.pc || !localMicTrack || localMicTrack.readyState !== 'live') return;
    try {
      const t = rec.pc.getTransceivers().find((tr) =>
        (tr.receiver && tr.receiver.track && tr.receiver.track.kind === 'audio') ||
        (tr.sender && tr.sender.track && tr.sender.track.kind === 'audio') ||
        tr.mid === '0'
      );
      if (t && t.sender && typeof t.sender.replaceTrack === 'function') {
        t.sender.replaceTrack(localMicTrack).catch(() => {});
      }
    } catch (_) {}
  }

  // ===================== 6. Auto-discover Firebase จาก online.js =====================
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
    if (currentRoomId && fbMode === 'none') {
      startFirebaseSignaling(currentRoomId);
    }
  }

  function maybeProbeWsUrl(wsUrl) {
    if (!wsUrl || fbDbUrl || probingDbUrl || !origFetch) return;
    try {
      const u = new URL(wsUrl);
      const host = u.hostname;
      if (!/(firebaseio\.com|firebasedatabase\.app)$/i.test(host)) return;
      if (!host.startsWith('s-')) {
        setDiscoveredDbUrl('https://' + host);
        return;
      }
      const ns = u.searchParams.get('ns');
      if (!ns) return;
      let candidate = '';
      if (host.endsWith('.firebaseio.com')) {
        candidate = 'https://' + ns + '.firebaseio.com';
      } else if (host.endsWith('.firebasedatabase.app')) {
        const region = /apse1/i.test(host) ? 'asia-southeast1'
          : (/euw1/i.test(host) ? 'europe-west1'
          : (/usw1/i.test(host) ? 'us-west1' : 'asia-southeast1'));
        candidate = 'https://' + ns + '.' + region + '.firebasedatabase.app';
      }
      if (!candidate || probedUrls.has(candidate)) return;
      probedUrls.add(candidate);
      probingDbUrl = true;
      origFetch(candidate + '/.json?shallow=true')
        .then((res) => {
          if (res && (res.ok || res.status === 401 || res.status === 403)) {
            setDiscoveredDbUrl(candidate);
          }
        })
        .catch(() => {})
        .finally(() => { probingDbUrl = false; });
    } catch (_) {}
  }

  function installNetworkDiscoveryHooks() {
    // ดัก URL Firebase RTDB จาก WebSocket/fetch ของ online.js แบบ passive
    if (typeof OrigWebSocket === 'function' && !OrigWebSocket.__granachiWrapped) {
      const WrappedWS = function (url, protocols) {
        try { maybeProbeWsUrl(String(url)); } catch (_) {}
        return protocols !== undefined ? new OrigWebSocket(url, protocols) : new OrigWebSocket(url);
      };
      WrappedWS.prototype = OrigWebSocket.prototype;
      WrappedWS.CONNECTING = OrigWebSocket.CONNECTING;
      WrappedWS.OPEN = OrigWebSocket.OPEN;
      WrappedWS.CLOSING = OrigWebSocket.CLOSING;
      WrappedWS.CLOSED = OrigWebSocket.CLOSED;
      WrappedWS.__granachiWrapped = true;
      window.WebSocket = WrappedWS;
    }

    if (origFetch) {
      window.fetch = function (input) {
        try {
          const url = typeof input === 'string' ? input : (input && input.url ? input.url : '');
          if (url && /(firebaseio\.com|firebasedatabase\.app)/i.test(url)) {
            setDiscoveredDbUrl(url);
          }
        } catch (_) {}
        return origFetch.apply(this, arguments);
      };
    }

    scanExistingFirebaseInfo();
  }

  function scanExistingFirebaseInfo() {
    if (fbDbUrl) return;
    // 1. จาก Firebase Compat SDK / ตัวแปรโกลบอล
    try {
      if (window.firebase && typeof window.firebase.app === 'function') {
        const opts = window.firebase.app().options;
        if (opts && opts.databaseURL) { setDiscoveredDbUrl(opts.databaseURL); return; }
      }
    } catch (_) {}
    const cfgCandidates = [window.firebaseConfig, window.ONLINE_CONFIG, safeGetOnline()];
    for (const c of cfgCandidates) {
      if (c && typeof c.databaseURL === 'string') { setDiscoveredDbUrl(c.databaseURL); return; }
      if (c && c.config && typeof c.config.databaseURL === 'string') { setDiscoveredDbUrl(c.config.databaseURL); return; }
    }
    // 2. จาก inline <script>
    const scripts = document.querySelectorAll('script:not([src])');
    for (let i = 0; i < scripts.length; i++) {
      const m = (scripts[i].textContent || '').match(/databaseURL\s*:\s*['"](https:\/\/[^'"]+)['"]/i);
      if (m && m[1]) { setDiscoveredDbUrl(m[1]); return; }
    }
    // 3. จาก performance resource entries
    try {
      const entries = performance.getEntriesByType('resource');
      for (let i = 0; i < entries.length; i++) {
        const n = entries[i].name || '';
        if (/(firebaseio\.com|firebasedatabase\.app)/i.test(n)) {
          if (/\.ws/i.test(n)) maybeProbeWsUrl(n);
          else setDiscoveredDbUrl(n);
        }
      }
    } catch (_) {}
  }

  // ===================== 7. WebRTC Peer Connection (Mesh) =====================
  function ensurePeer(remoteId, remoteName) {
    if (!remoteId || remoteId === myPeerId) return null;
    if (peers.has(remoteId)) {
      const existing = peers.get(remoteId);
      if (remoteName) existing.name = remoteName;
      return existing;
    }

    const pc = new RTCPeerConnection({ iceServers: CFG.ICE_SERVERS });
    const rec = {
      id: remoteId,
      name: remoteName || ('Player ' + remoteId.slice(-4).toUpperCase()),
      pc,
      audioEl: null,
      vad: null,
      pendingCandidates: [],
      makingOffer: false,
      ignoreOffer: false,
      polite: myPeerId < remoteId,
      connectedOnce: false,
    };

    // เตรียมช่องเสียงรับ-ส่งทันทีตั้งแต่เชื่อม เพื่อเปิด/ปิดไมค์ทีหลังได้แบบไม่หลุด
    try {
      const tr = pc.addTransceiver('audio', { direction: 'sendrecv' });
      if (localMicTrack && localMicTrack.readyState === 'live' && tr.sender) {
        tr.sender.replaceTrack(localMicTrack).catch(() => {});
      }
    } catch (_) {}

    pc.onicecandidate = (ev) => {
      if (ev.candidate) {
        sendSignal(remoteId, { type: 'candidate', candidate: ev.candidate.toJSON ? ev.candidate.toJSON() : ev.candidate });
      }
    };

    pc.ontrack = (ev) => {
      const stream = (ev.streams && ev.streams[0]) ? ev.streams[0] : new MediaStream([ev.track]);
      if (!rec.audioEl) {
        const a = document.createElement('audio');
        a.autoplay = true;
        a.playsInline = true;
        a.muted = false;
        a.volume = 1.0;
        a.dataset.granachiVoice = '1';
        Object.assign(a.style, {
          position: 'fixed',
          left: '-9999px',
          width: '0',
          height: '0',
          opacity: '0',
          pointerEvents: 'none',
        });
        document.body.appendChild(a);
        rec.audioEl = a;
      }
      if (rec.audioEl.srcObject !== stream) {
        rec.audioEl.srcObject = stream;
      }
      rec.audioEl.play().catch(() => { blockedAudioEls.add(rec.audioEl); });
      if (rec.vad) rec.vad.dispose();
      rec.vad = createVad(stream);
    };

    pc.onconnectionstatechange = () => {
      const st = pc.connectionState;
      if (st === 'connected') rec.connectedOnce = true;
      if (st === 'failed' || st === 'closed') {
        if (st === 'closed') removePeer(remoteId);
      }
    };

    peers.set(remoteId, rec);
    return rec;
  }

  async function initiateOffer(rec) {
    if (!rec || !rec.pc || rec.makingOffer) return;
    if (rec.pc.signalingState !== 'stable') return;
    try {
      rec.makingOffer = true;
      const offer = await rec.pc.createOffer({ offerToReceiveAudio: true });
      await rec.pc.setLocalDescription(offer);
      sendSignal(rec.id, { type: 'offer', sdp: rec.pc.localDescription });
    } catch (_) {}
    finally { rec.makingOffer = false; }
  }

  async function flushCandidates(rec) {
    while (rec.pendingCandidates.length > 0 && rec.pc.remoteDescription) {
      const c = rec.pendingCandidates.shift();
      try { await rec.pc.addIceCandidate(new RTCIceCandidate(c)); } catch (_) {}
    }
  }

  async function handleIncomingSignal(msg) {
    if (!msg || !msg.from || msg.from === myPeerId) return;
    if (msg.to && msg.to !== myPeerId && msg.to !== '*') return;
    if (msg.id) {
      if (seenSignalIds.has(msg.id)) return;
      seenSignalIds.add(msg.id);
      if (seenSignalIds.size > 400) {
        const first = seenSignalIds.values().next().value;
        seenSignalIds.delete(first);
      }
    }

    if (msg.type === 'bye') {
      removePeer(msg.from);
      return;
    }

    if (msg.type === 'hello') {
      const rec = ensurePeer(msg.from, msg.name);
      if (rec && myPeerId > msg.from && rec.pc.signalingState === 'stable' && !rec.connectedOnce) {
        initiateOffer(rec);
      }
      return;
    }

    const rec = ensurePeer(msg.from, msg.name);
    if (!rec) return;
    const pc = rec.pc;

    try {
      if (msg.type === 'offer' && msg.sdp) {
        const offerCollision = rec.makingOffer || pc.signalingState !== 'stable';
        rec.ignoreOffer = !rec.polite && offerCollision;
        if (rec.ignoreOffer) return;

        await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
        // บังคับ sendrecv ฝั่งรับเพื่อให้เปิดไมค์ทีหลังส่งเสียงได้ทันที
        for (const tr of pc.getTransceivers()) {
          if (tr.receiver && tr.receiver.track && tr.receiver.track.kind === 'audio') {
            try { tr.direction = 'sendrecv'; } catch (_) {}
          }
        }
        attachLocalTrackToPeer(rec);
        await flushCandidates(rec);
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        sendSignal(rec.id, { type: 'answer', sdp: pc.localDescription });
      } else if (msg.type === 'answer' && msg.sdp) {
        if (pc.signalingState === 'have-local-offer') {
          await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
          attachLocalTrackToPeer(rec);
          await flushCandidates(rec);
        }
      } else if (msg.type === 'candidate' && msg.candidate) {
        if (pc.remoteDescription) {
          await pc.addIceCandidate(new RTCIceCandidate(msg.candidate)).catch(() => {});
        } else {
          rec.pendingCandidates.push(msg.candidate);
        }
      }
    } catch (_) {}
  }

  function removePeer(remoteId) {
    const rec = peers.get(remoteId);
    if (!rec) return;
    peers.delete(remoteId);
    remoteSpeakingIds.delete(remoteId);
    if (rec.vad) rec.vad.dispose();
    if (rec.audioEl) {
      blockedAudioEls.delete(rec.audioEl);
      try { rec.audioEl.pause(); rec.audioEl.srcObject = null; rec.audioEl.remove(); } catch (_) {}
    }
    try { rec.pc.close(); } catch (_) {}
  }

  // ===================== 8. Signaling (BroadcastChannel + Firebase Auto) =====================
  function sendSignal(to, payload) {
    if (!currentRoomId) return;
    const msg = Object.assign({}, payload, {
      id: myPeerId.slice(-4) + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6),
      from: myPeerId,
      name: getLocalDisplayName(),
      to: to || '*',
      ts: Date.now(),
    });

    // 1. Bridge บน online.js (ถ้ามี)
    const o = safeGetOnline();
    if (o && typeof o.sendVoiceSignal === 'function') {
      try { o.sendVoiceSignal(msg); } catch (_) {}
    }

    // 2. BroadcastChannel (2 แท็บบนเครื่องเดียวกัน)
    if (bc) {
      try { bc.postMessage(msg); } catch (_) {}
    }

    // 3. Firebase Realtime DB (compat)
    if (fbMode === 'compat' && fbCompatRef && to && to !== '*') {
      try { fbCompatRef.child('signals').child(to).push(msg); } catch (_) {}
    }

    // 4. Firebase Realtime DB (REST)
    if (fbMode === 'rest' && fbDbUrl && origFetch && to && to !== '*') {
      const url = fbDbUrl + '/' + fbBasePath + '/' + encodeURIComponent(currentRoomId) + '/signals/' + encodeURIComponent(to) + '.json';
      origFetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(msg),
      }).catch(() => {});
    }
  }

  function publishPresence() {
    if (!currentRoomId) return;
    const data = {
      id: myPeerId,
      name: getLocalDisplayName(),
      mic: micEnabled,
      ts: Date.now(),
    };

    if (bc) {
      try { bc.postMessage({ id: 'h_' + Date.now() + Math.random(), from: myPeerId, to: '*', type: 'hello', name: data.name, ts: data.ts }); } catch (_) {}
    }
    if (fbMode === 'compat' && fbCompatRef) {
      try { fbCompatRef.child('peers').child(myPeerId).set(data); } catch (_) {}
    }
    if (fbMode === 'rest' && fbDbUrl && origFetch) {
      const url = fbDbUrl + '/' + fbBasePath + '/' + encodeURIComponent(currentRoomId) + '/peers/' + encodeURIComponent(myPeerId) + '.json';
      origFetch(url, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      }).then((res) => {
        if (res && (res.status === 401 || res.status === 403)) handleRestDenied();
      }).catch(() => {});
    }
  }

  function handleRestDenied() {
    if (fbBasePath === 'granachi_voice' && !fbRestRootBlocked) {
      fbRestRootBlocked = true;
      fbBasePath = 'rooms';
      // ใช้ rooms/<roomId>/__voice เผื่อ Firebase Rules ล็อกไว้เฉพาะ path rooms/
      console.info('[voice.js] สลับใช้ path สำรองสำหรับสัญญาณเสียง');
    } else {
      fbRestRoomBlocked = true;
      stopRestPolling();
      fbMode = 'none';
      console.warn('[voice.js] Firebase Rules ไม่อนุญาตให้เขียนข้อมูลสัญญาณเสียง (ข้ามไปใช้ BroadcastChannel)');
    }
  }

  function getRestRoomPrefix() {
    if (fbBasePath === 'rooms') {
      return fbDbUrl + '/rooms/' + encodeURIComponent(currentRoomId) + '/__voice';
    }
    return fbDbUrl + '/' + fbBasePath + '/' + encodeURIComponent(currentRoomId);
  }

  function processPeerMap(peerMap) {
    const now = Date.now();
    const aliveIds = new Set();
    if (peerMap && typeof peerMap === 'object') {
      for (const key of Object.keys(peerMap)) {
        const info = peerMap[key];
        if (!info || key === myPeerId) continue;
        if (now - (info.ts || 0) > CFG.PEER_TTL_MS) continue;
        aliveIds.add(key);
        const rec = ensurePeer(key, info.name);
        if (rec && myPeerId > key && rec.pc.signalingState === 'stable' && !rec.connectedOnce) {
          initiateOffer(rec);
        }
      }
    }
    for (const pid of Array.from(peers.keys())) {
      if (!aliveIds.has(pid) && peers.get(pid).connectedOnce === false) {
        // คงไว้เผื่อมาจาก BroadcastChannel ที่ไม่อยู่ใน Firebase
      }
    }
  }

  function startRestPolling() {
    stopRestPolling();
    if (!origFetch || !fbDbUrl || !currentRoomId || fbRestRoomBlocked) return;
    fbMode = 'rest';

    const pollOnce = () => {
      if (pollInFlight || !currentRoomId || fbMode !== 'rest') return;
      pollInFlight = true;
      const prefix = getRestRoomPrefix();

      Promise.all([
        origFetch(prefix + '/peers.json').then((r) => (r.ok ? r.json() : (r.status === 401 || r.status === 403 ? (handleRestDenied(), null) : null))),
        origFetch(prefix + '/signals/' + encodeURIComponent(myPeerId) + '.json').then((r) => (r.ok ? r.json() : null)),
      ])
        .then(([peerMap, sigMap]) => {
          if (peerMap) processPeerMap(peerMap);
          if (sigMap && typeof sigMap === 'object') {
            for (const sKey of Object.keys(sigMap)) {
              const msg = sigMap[sKey];
              if (msg) handleIncomingSignal(msg);
              origFetch(prefix + '/signals/' + encodeURIComponent(myPeerId) + '/' + encodeURIComponent(sKey) + '.json', {
                method: 'DELETE',
              }).catch(() => {});
            }
          }
        })
        .catch(() => {})
        .finally(() => { pollInFlight = false; });
    };

    publishPresence();
    pollOnce();
    pollTimer = setInterval(pollOnce, CFG.POLL_MS);
  }

  function stopRestPolling() {
    if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
    pollInFlight = false;
  }

  function startFirebaseSignaling(roomId) {
    stopFirebaseSignaling();

    // 1. ลองใช้ Firebase Compat SDK ของ online.js ก่อน (เร็วที่สุดแบบเรียลไทม์)
    try {
      if (window.firebase && window.firebase.apps && window.firebase.apps.length > 0 && typeof window.firebase.database === 'function') {
        fbMode = 'compat';
        fbCompatRef = window.firebase.database().ref('granachi_voice/' + roomId);

        const myPeerRef = fbCompatRef.child('peers').child(myPeerId);
        myPeerRef.set({ id: myPeerId, name: getLocalDisplayName(), mic: micEnabled, ts: Date.now() });
        try { myPeerRef.onDisconnect().remove(); } catch (_) {}

        const peersRef = fbCompatRef.child('peers');
        const onPeers = (snap) => processPeerMap(snap.val());
        peersRef.on('value', onPeers);

        const mySigRef = fbCompatRef.child('signals').child(myPeerId);
        const onSig = (snap) => {
          const val = snap.val();
          if (val) handleIncomingSignal(val);
          try { snap.ref.remove(); } catch (_) {}
        };
        mySigRef.on('child_added', onSig);

        fbCompatCleanups.push(() => {
          try { peersRef.off('value', onPeers); } catch (_) {}
          try { mySigRef.off('child_added', onSig); } catch (_) {}
          try { myPeerRef.remove(); } catch (_) {}
        });
        return;
      }
    } catch (_) {
      fbMode = 'none';
      fbCompatRef = null;
    }

    // 2. ถ้าไม่มี compat global (เช่น online.js ใช้ modular SDK) ลองหา URL แล้วต่อผ่าน REST
    scanExistingFirebaseInfo();
    if (fbDbUrl && !fbRestRoomBlocked) {
      startRestPolling();
    }
  }

  function stopFirebaseSignaling() {
    stopRestPolling();
    for (const fn of fbCompatCleanups) { try { fn(); } catch (_) {} }
    fbCompatCleanups = [];
    if (fbMode === 'rest' && fbDbUrl && origFetch && currentRoomId) {
      const url = getRestRoomPrefix() + '/peers/' + encodeURIComponent(myPeerId) + '.json';
      origFetch(url, { method: 'DELETE' }).catch(() => {});
    }
    fbCompatRef = null;
    fbMode = 'none';
  }

  function joinRoom(roomId) {
    if (currentRoomId === roomId) return;
    if (currentRoomId) leaveRoom();

    currentRoomId = roomId;
    fbRestRoomBlocked = false;
    renderMicButtonVisual(false);

    // ฟังสัญญาณจาก online.js bridge (ถ้ามี)
    const o = safeGetOnline();
    if (o && typeof o.onVoiceSignal === 'function' && !o.__granachiVoiceBound) {
      try {
        o.__granachiVoiceBound = true;
        o.onVoiceSignal(handleIncomingSignal);
      } catch (_) {}
    }

    // เปิด BroadcastChannel เสมอ (ทดสอบเปิด 2 แท็บบนเครื่องเดียวได้ทันที)
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        bc = new BroadcastChannel('granachi_voice_' + roomId);
        bc.onmessage = (ev) => handleIncomingSignal(ev.data);
      } catch (_) { bc = null; }
    }

    startFirebaseSignaling(roomId);
    publishPresence();

    clearInterval(heartbeatTimer);
    heartbeatTimer = setInterval(publishPresence, CFG.HEARTBEAT_MS);
  }

  function leaveRoom() {
    if (!currentRoomId) return;
    try { sendSignal('*', { type: 'bye' }); } catch (_) {}
    clearInterval(heartbeatTimer);
    heartbeatTimer = null;

    disableMic(true);
    stopFirebaseSignaling();

    if (bc) {
      try { bc.close(); } catch (_) {}
      bc = null;
    }
    for (const id of Array.from(peers.keys())) removePeer(id);
    remoteSpeakingIds.clear();
    lastRemoteSpeakAt = 0;
    currentRoomId = null;
  }

  // ===================== 9. ลูปหลักอัปเดต UI + เสียง + ปิดเพลงเมนู =====================
  let lastTick = performance.now();
  let lastScanAt = 0;
  let lastVadAt = 0;

  function mainLoop(now) {
    requestAnimationFrame(mainLoop);
    const dt = Math.min(0.1, Math.max(0.001, (now - lastTick) / 1000));
    lastTick = now;

    // ตรวจหาแถบห้องของ Player & วางปุ่มไมค์
    const badgeEl = findRoomBadge();
    const detectedRoom = badgeEl ? extractRoomId(badgeEl) : null;

    if (detectedRoom && detectedRoom !== currentRoomId) {
      joinRoom(detectedRoom);
    } else if (!detectedRoom && currentRoomId && now - lastScanAt > 600) {
      // กันกะพริบช่วง UI เปลี่ยนฉาก
      const fallbackRoom = extractRoomId(null);
      if (!fallbackRoom && !isElementVisible(document.getElementById('hud'))) {
        leaveRoom();
      }
    }
    if (detectedRoom) lastScanAt = now;

    syncButtonLayout(badgeEl);
    enforceMenuSilence();

    // วัดความดังเสียงพูดทุก ~60ms
    let selfTalking = false;
    if (now - lastVadAt >= 60) {
      lastVadAt = now;
      if (micEnabled && localVad) {
        selfTalking = measureRms(localVad) > CFG.SPEAK_THRESHOLD;
      }
      for (const [id, rec] of peers.entries()) {
        if (!rec.vad) continue;
        const rms = measureRms(rec.vad);
        if (rms > CFG.SPEAK_THRESHOLD) {
          lastRemoteSpeakAt = now;
          remoteSpeakingIds.set(id, rec.name);
        } else if (now - lastRemoteSpeakAt > CFG.DUCK_HOLD_MS) {
          remoteSpeakingIds.delete(id);
        }
      }
      renderMicButtonVisual(selfTalking);
    }

    updateAudioDucking(dt);
  }

  // ===================== 10. เริ่มทำงาน & API ตรวจเช็กใน Console =====================
  installWebAudioDuckHook();
  installMenuAndMediaHooks();
  installNetworkDiscoveryHooks();
  ensureUI();

  window.addEventListener('beforeunload', leaveRoom);
  window.addEventListener('pagehide', leaveRoom);
  window.addEventListener('resize', () => syncButtonLayout(findRoomBadge()));

  setInterval(enforceMenuSilence, 120);
  requestAnimationFrame(mainLoop);

  window.GranachiVoice = {
    __initialized: true,
    CFG,
    toggleMic,
    mute: () => disableMic(false),
    unmute: () => enableMic(),
    setFirebaseUrl(url) {
      fbDbUrl = normalizeDbUrl(url);
      fbRestRoomBlocked = false;
      if (currentRoomId && fbDbUrl && fbMode === 'none') startFirebaseSignaling(currentRoomId);
    },
    simulateRemoteSpeaking(ms = 3000) {
      simSpeakUntil = performance.now() + ms;
    },
    getDebugInfo() {
      return {
        roomId: currentRoomId,
        myPeerId,
        micEnabled,
        signalingMode: fbMode,
        firebaseDbUrl: fbDbUrl || '(not detected)',
        firebasePath: fbBasePath,
        peerCount: peers.size,
        duckGain: Number(currentDuckGain.toFixed(2)),
        capturedAudioContexts: capturedDuckNodes.size,
        onlineContext: isOnlineContext(),
        menuBgmFound: !!findMenuBgmRef(),
      };
    },
  };
})();