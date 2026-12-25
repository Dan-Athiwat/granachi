/* =========================================================================
 * menuskin.js — หน้าต่าง UI คลังสกิน (เชื่อมกับ skin.js เท่านั้น)
 *
 * - เพิ่มปุ่ม "สกิน" มุมขวาบนของหน้าเมนูหลัก (ทรง bevel เดียวกับ PLAY / EXIT)
 * - ซ่อนปุ่มอัตโนมัติเมื่อเข้า PLAY ONLINE / อีเวนต์คริสต์มาส / หน้าล็อกอิน / ระหว่างเล่นเกม
 * - หน้าต่าง UI สไตล์กระจกมืดเดียวกับ PLAY ONLINE:
 *   • แถบซ้ายชิดขอบ (มือถือแนวตั้งย้ายขึ้นด้านบนและตรึงไว้): ปุ่มกลับหน้าหลัก + หมวดหมู่ 3 ปุ่ม
 *   • ฝั่งขวา: ปุ่มไอคอนสี่เหลี่ยม — กดเลือกแล้วจะขึ้นปุ่ม ใช้/สวมใส่ หรือ ถอด ใต้ปุ่มนั้น
 *   • สกินชุดผู้เล่น: พรีวิวตัวละคร 3D หมุนได้ (ดูตัวอย่างชิ้นที่เลือก + สวมใส่จริงทันที)
 *   • สกินแผ่นเพลง: มีได้ทีละแผ่นเดียว แผ่นต้นฉบับถอดออกไม่ได้จนกว่าจะเปลี่ยนไปแผ่นอื่น
 *
 * ปรับแก้สำหรับมือถือทุกรุ่น (คงเลย์เอาต์กว้างของ iPad / คอมไว้เหมือนเดิม):
 *   • ใช้ 100dvh + env(safe-area-inset-*) กันติ่งหน้าจอ/แถบ Safari บังปุ่มทั้งแนวตั้งและแนวนอน
 *   • แยกโหมดมือถือแนวนอน (@media max-height: 500px) ไม่ให้แถบข้างหรือพรีวิว 3D ล้นจอ
 *   • มือถือแนวตั้งย้ายพรีวิวมาด้านบน (โหมดชุดผู้เล่นเห็นตัวละคร 3D เปลี่ยนชุดสดๆ ด้านบนการ์ด)
 *   • จอแคบ 320–420px เรียงไอคอนแท็บไว้เหนือข้อความ ไม่ตัดคำ และลดขนาดปุ่มหน้าหลักไม่ให้ชนปุ่มคริสต์มาส
 *   • ตรึงปุ่มกลับหน้าหลักและแท็บไว้ตลอดเวลา เลื่อนเฉพาะตารางการ์ดได้ลื่น
 *   • รองรับ ResizeObserver ปรับขนาดและระยะกล้อง 3D อัตโนมัติตอนหมุนจอ
 * ========================================================================= */
(function () {
  'use strict';

  if (window.GranachiMenuSkin && window.GranachiMenuSkin.__initialized) return;

  // ===================== ไอคอน UI แถบซ้าย & ปุ่มหน้าหลัก =====================
  const ICONS = {
    hanger: `
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M12 6a2 2 0 1 0-2-2c0 1.4 2 2 2 3.6V9"/>
        <path d="M12 9 3.5 15.2A1.5 1.5 0 0 0 4.4 18h15.2a1.5 1.5 0 0 0 .9-2.8L12 9Z"/>
      </svg>`,
    house: `
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M3 10.5 12 3l9 7.5"/>
        <path d="M5.5 9.5V20a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1V9.5"/>
        <path d="M9.5 21v-6h5v6"/>
      </svg>`,
    character: `
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M8.5 3.5 4.5 6 2 9.5l3 2.5 2-1.8V20a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1v-9.8l2 1.8 3-2.5L19.5 6l-4-2.5a3.5 3.5 0 0 1-7 0Z"/>
      </svg>`,
    music: `
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <circle cx="12" cy="12" r="9"/>
        <circle cx="12" cy="12" r="2.6"/>
        <path d="M12 6a6 6 0 0 1 6 6"/>
      </svg>`,
    lock: `
      <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <rect x="4" y="11" width="16" height="10" rx="2"/>
        <path d="M8 11V7a4 4 0 0 1 8 0v4"/>
      </svg>`,
  };

  const TABS = [
    {
      key: 'house',
      label: 'สกินบ้าน',
      title: 'สกินบ้าน',
      desc: 'เลือกธีมตกแต่งบ้านแกรนอชิ (กดที่รูปธีมเพื่อแสดงปุ่มใช้/ถอดด้านล่าง)',
      icon: ICONS.house,
    },
    {
      key: 'character',
      label: 'สกินชุดผู้เล่น',
      title: 'สกินชุดผู้เล่น',
      desc: 'เลือกเสื้อ หน้ากาก หรือหมวก เพื่อนออนไลน์จะเห็นชุดที่เราใส่ด้วย',
      icon: ICONS.character,
    },
    {
      key: 'music',
      label: 'สกินแผ่นเพลง',
      title: 'สกินแผ่นเพลงหน้าเมนู',
      desc: 'เปิดได้ทีละแผ่นเดียวเท่านั้น (แผ่นเพลงต้นฉบับถอดไม่ได้จนกว่าจะเปลี่ยนไปแผ่นอื่น)',
      icon: ICONS.music,
    },
  ];

  // ===================== สถานะภายในระบบ =====================
  let isOpen = false;
  let activeTab = 'house';
  let shouldRevealAction = false;
  const selectedByTab = {
    house: null,
    character: null,
    music: null,
  };

  let launchBtnEl = null;
  let overlayEl = null;
  let toastEl = null;
  let toastTimer = null;
  let missingSkinNoticeEl = null;

  let headTitleEl = null;
  let headDescEl = null;
  let headBadgeEl = null;
  let hostBannerEl = null;
  let gridScrollEl = null;
  let gridEl = null;
  let previewColEl = null;
  let summaryEl = null;
  const tabBtnMap = new Map();

  // พรีวิวตัวละคร 3D (สร้างเฉพาะตอนอยู่แท็บสกินชุดผู้เล่น และคืนทรัพยากรเมื่อปิด)
  let previewState = null;

  // ===================== Helper =====================
  function getSkinAPI() {
    return (window.GranachiSkin && window.GranachiSkin.__initialized) ? window.GranachiSkin : null;
  }

  function safeGetInventory(skin) {
    try {
      const inv = skin && typeof skin.getInventory === 'function' ? skin.getInventory() : null;
      return {
        unlocked: inv && Array.isArray(inv.unlocked) ? inv.unlocked : [],
        equipped: inv && inv.equipped && typeof inv.equipped === 'object' ? inv.equipped : {},
      };
    } catch (_) {
      return { unlocked: [], equipped: {} };
    }
  }

  function safeGetCatalog(skin, cat) {
    try {
      const list = skin && typeof skin.getCatalog === 'function' ? skin.getCatalog(cat) : [];
      return Array.isArray(list) ? list : [];
    } catch (_) {
      return [];
    }
  }

  function getTHREE() {
    try { if (typeof THREE !== 'undefined' && THREE) return THREE; } catch (_) {}
    return window.THREE || null;
  }

  function getGameState() {
    try { if (typeof state !== 'undefined' && state && typeof state === 'object') return state; } catch (_) {}
    return (window.state && typeof window.state === 'object') ? window.state : null;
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
    if (isOpen || window.__granachiChristmasOpen || window.__granachiLoginModalOpen) return false;
    const hideIds = ['onlineMenu', 'onlineLobby', 'multiplayerMenu', 'modeMenu', 'gwseOverlay'];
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

  function ensureToast() {
    if (toastEl) return toastEl;
    toastEl = document.createElement('div');
    toastEl.id = 'gmsToast';
    Object.assign(toastEl.style, {
      position: 'fixed',
      top: 'max(14px, env(safe-area-inset-top))',
      left: '50%',
      transform: 'translateX(-50%)',
      zIndex: '100025',
      display: 'none',
      padding: '9px 16px',
      borderRadius: '10px',
      background: 'rgba(18, 20, 24, 0.95)',
      border: '1.5px solid rgba(255, 255, 255, 0.28)',
      color: '#f8fafc',
      fontSize: '13.5px',
      fontWeight: '700',
      fontFamily: 'system-ui, -apple-system, sans-serif',
      boxShadow: '0 10px 28px rgba(0, 0, 0, 0.55)',
      pointerEvents: 'none',
      textAlign: 'center',
      maxWidth: 'calc(100vw - 24px)',
      boxSizing: 'border-box',
      overflowWrap: 'anywhere',
    });
    document.body.appendChild(toastEl);
    return toastEl;
  }

  function showToast(msg, borderColor = 'rgba(255,255,255,0.32)', ms = 2800) {
    const el = ensureToast();
    el.textContent = msg;
    el.style.borderColor = borderColor;
    el.style.display = 'block';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.style.display = 'none'; }, ms);
  }

  // ===================== CSS สไตล์เดียวกับ PLAY ONLINE & รองรับมือถือทุกรุ่น =====================
  function injectStyles() {
    if (document.getElementById('gmsStyles')) return;
    const style = document.createElement('style');
    style.id = 'gmsStyles';
    style.textContent = `
      /* ปุ่ม "สกิน" มุมขวาบนของหน้าเมนูหลัก (bevel เดียวกับ PLAY / PLAY ONLINE / EXIT) */
      #granachiSkinMenuBtn {
        position: fixed;
        top: max(18px, env(safe-area-inset-top));
        right: max(18px, env(safe-area-inset-right));
        z-index: 9000;
        display: none;
        align-items: center;
        justify-content: center;
        gap: 8px;
        height: 44px;
        min-width: 108px;
        padding: 0 18px;
        border-radius: 7px;
        border: 1.5px solid rgba(255, 255, 255, 0.65);
        background: linear-gradient(180deg, #b88c34 0%, #997124 49%, #785617 50%, #5f4210 100%);
        color: #fffaf0;
        font-family: system-ui, -apple-system, 'Segoe UI', sans-serif;
        font-size: 16px;
        font-weight: 800;
        letter-spacing: 0.3px;
        text-shadow: 0 2px 3px rgba(0, 0, 0, 0.65);
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.36), 0 4px 14px rgba(0, 0, 0, 0.52);
        cursor: pointer;
        box-sizing: border-box;
        transition: filter 0.14s ease, transform 0.08s ease;
        user-select: none;
        white-space: nowrap;
        touch-action: manipulation;
        -webkit-tap-highlight-color: transparent;
      }
      #granachiSkinMenuBtn.gms-visible {
        display: inline-flex;
      }
      #granachiSkinMenuBtn:hover {
        filter: brightness(1.12);
      }
      #granachiSkinMenuBtn:active {
        transform: scale(0.96);
      }
      .gms-notif-dot {
        position: absolute;
        top: -4px;
        right: -4px;
        width: 11px;
        height: 11px;
        border-radius: 50%;
        background: #ef4444;
        border: 1.5px solid #ffffff;
        box-shadow: 0 0 8px rgba(239, 68, 68, 0.85);
        display: none;
      }

      /* บังคับ box-sizing ภายในหน้าต่างกัน flex / grid ล้นจอ */
      #gmsOverlay,
      #gmsOverlay *,
      #gmsOverlay *::before,
      #gmsOverlay *::after {
        box-sizing: border-box;
      }

      /* หน้าต่างหลักคลังสกิน — สไตล์กระจกมืดเดียวกับหน้า PLAY ONLINE */
      #gmsOverlay {
        position: fixed;
        inset: 0;
        width: 100%;
        height: 100vh;
        height: 100dvh;
        max-height: 100dvh;
        z-index: 99996;
        display: none;
        align-items: stretch;
        justify-content: center;
        overflow: hidden;
        background: rgba(8, 8, 12, 0.42);
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
        color: #f8fafc;
        font-family: system-ui, -apple-system, 'Segoe UI', sans-serif;
        user-select: none;
        -webkit-user-select: none;
      }
      #gmsOverlay.gms-open {
        display: flex;
        animation: gmsFadeIn 0.2s ease-out;
      }
      @keyframes gmsFadeIn {
        from { opacity: 0; }
        to { opacity: 1; }
      }

      .gms-shell {
        width: 100%;
        height: 100%;
        min-width: 0;
        min-height: 0;
        display: flex;
        gap: 16px;
        padding: max(22px, env(safe-area-inset-top)) max(22px, env(safe-area-inset-right)) max(22px, env(safe-area-inset-bottom)) max(22px, env(safe-area-inset-left));
        overflow: hidden;
      }

      .gms-panel {
        background: rgba(24, 21, 22, 0.86);
        border: 1.5px solid rgba(255, 255, 255, 0.24);
        border-radius: 15px;
        backdrop-filter: blur(14px);
        -webkit-backdrop-filter: blur(14px);
        box-shadow: 0 18px 42px rgba(0, 0, 0, 0.58), inset 0 1px 0 rgba(255, 255, 255, 0.08);
        min-width: 0;
        min-height: 0;
      }

      /* แถบซ้ายชิดขอบ: ปุ่มกลับหน้าหลักด้านบนซ้าย + ปุ่มหมวดหมู่ 3 ปุ่ม */
      .gms-sidebar {
        width: 256px;
        flex: 0 0 256px;
        display: flex;
        flex-direction: column;
        padding: 18px 16px 16px;
        gap: 12px;
        overflow-y: auto;
        -webkit-overflow-scrolling: touch;
      }

      .gms-btn {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 7px;
        height: 42px;
        padding: 0 16px;
        border-radius: 8px;
        border: 1.5px solid rgba(255, 255, 255, 0.42);
        color: #ffffff;
        font-family: inherit;
        font-size: 14px;
        font-weight: 800;
        text-shadow: 0 1px 2px rgba(0, 0, 0, 0.65);
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.24), 0 4px 10px rgba(0, 0, 0, 0.35);
        cursor: pointer;
        white-space: nowrap;
        touch-action: manipulation;
        transition: filter 0.14s, transform 0.08s;
        -webkit-tap-highlight-color: transparent;
      }
      .gms-btn:hover { filter: brightness(1.12); }
      .gms-btn:active { transform: scale(0.97); }
      .gms-btn:disabled {
        opacity: 0.68;
        cursor: default;
        filter: none;
        transform: none;
      }

      .gms-btn-back {
        width: 100%;
        justify-content: flex-start;
        background: linear-gradient(180deg, #6b3c3c 0%, #4e2a2b 52%, #3c1f20 100%);
        border-color: rgba(254, 202, 202, 0.48);
        flex-shrink: 0;
      }
      .gms-btn-green {
        background: linear-gradient(180deg, #4b8255 0%, #376640 52%, #294e31 100%);
        border-color: rgba(187, 247, 208, 0.68);
      }
      .gms-btn-remove {
        background: linear-gradient(180deg, #8b3636 0%, #682525 52%, #4d1b1b 100%);
        border-color: rgba(252, 165, 165, 0.6);
      }
      .gms-btn-muted {
        background: linear-gradient(180deg, #474a52 0%, #35373d 52%, #27292e 100%);
        border-color: rgba(255, 255, 255, 0.25);
        color: #cbd5e1;
      }

      .gms-brand-block {
        padding: 4px 4px 8px;
        border-bottom: 1px solid rgba(255, 255, 255, 0.12);
        flex-shrink: 0;
      }
      .gms-title {
        margin: 0;
        font-size: 22px;
        font-weight: 900;
        color: #ffffff;
        letter-spacing: 0.4px;
        text-shadow: 0 2px 6px rgba(0, 0, 0, 0.6);
      }
      .gms-sub {
        margin: 2px 0 0;
        font-size: 12px;
        font-weight: 700;
        color: rgba(226, 232, 240, 0.68);
        letter-spacing: 0.9px;
      }

      .gms-tabs {
        display: flex;
        flex-direction: column;
        gap: 9px;
        min-width: 0;
        flex-shrink: 0;
      }
      .gms-tab-btn {
        width: 100%;
        min-width: 0;
        display: flex;
        align-items: center;
        justify-content: flex-start;
        gap: 10px;
        height: 46px;
        padding: 0 14px;
        border-radius: 9px;
        border: 1.5px solid rgba(255, 255, 255, 0.26);
        background: linear-gradient(180deg, #47484e 0%, #34353a 52%, #27282d 100%);
        color: #e2e8f0;
        font-family: inherit;
        font-size: 15px;
        font-weight: 800;
        text-shadow: 0 1px 2px rgba(0, 0, 0, 0.55);
        cursor: pointer;
        touch-action: manipulation;
        transition: border-color 0.15s, background 0.15s, filter 0.15s, transform 0.08s;
        -webkit-tap-highlight-color: transparent;
      }
      .gms-tab-btn svg { flex-shrink: 0; }
      .gms-tab-btn > span:not(.gms-tab-count) {
        min-width: 0;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .gms-tab-btn:hover { filter: brightness(1.12); }
      .gms-tab-btn:active { transform: scale(0.98); }
      .gms-tab-btn.gms-active {
        background: linear-gradient(180deg, #3c6998 0%, #2a4e73 52%, #1e3b58 100%);
        border-color: rgba(191, 219, 254, 0.85);
        color: #ffffff;
        box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.3), 0 0 14px rgba(59, 130, 246, 0.28);
      }
      .gms-tab-count {
        margin-left: auto;
        font-size: 11.5px;
        font-weight: 700;
        padding: 2px 7px;
        border-radius: 999px;
        background: rgba(0, 0, 0, 0.32);
        color: rgba(241, 245, 249, 0.86);
        flex-shrink: 0;
      }

      .gms-side-spacer { flex: 1; }

      .gms-summary-box {
        padding: 11px 12px;
        border-radius: 10px;
        background: rgba(12, 12, 16, 0.58);
        border: 1px solid rgba(255, 255, 255, 0.12);
        font-size: 12px;
        line-height: 1.65;
        color: rgba(226, 232, 240, 0.86);
        flex-shrink: 0;
      }
      .gms-summary-title {
        font-size: 12px;
        font-weight: 800;
        color: #fde68a;
        margin-bottom: 4px;
      }
      .gms-summary-row {
        display: flex;
        justify-content: space-between;
        gap: 8px;
      }
      .gms-summary-val {
        font-weight: 700;
        color: #ffffff;
        text-align: right;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        max-width: 136px;
      }

      /* พื้นที่ฝั่งขวาหลัก */
      .gms-main {
        flex: 1 1 auto;
        min-width: 0;
        min-height: 0;
        display: flex;
        flex-direction: column;
        padding: 20px 22px 18px;
        gap: 14px;
        overflow: hidden;
      }
      .gms-main-head {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 12px;
        border-bottom: 1px solid rgba(255, 255, 255, 0.1);
        padding-bottom: 12px;
        flex-shrink: 0;
        min-width: 0;
      }
      .gms-head-text {
        min-width: 0;
        flex: 1 1 auto;
      }
      .gms-head-title {
        margin: 0;
        font-size: 21px;
        font-weight: 900;
        color: #ffffff;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .gms-head-desc {
        margin: 3px 0 0;
        font-size: 13px;
        color: rgba(226, 232, 240, 0.76);
        line-height: 1.35;
      }
      .gms-badge-pill {
        display: inline-flex;
        align-items: center;
        padding: 6px 14px;
        border-radius: 999px;
        border: 1px solid rgba(255, 255, 255, 0.25);
        background: rgba(15, 15, 19, 0.55);
        font-size: 12.5px;
        font-weight: 700;
        color: #f8fafc;
        white-space: nowrap;
        flex-shrink: 0;
      }

      .gms-host-banner {
        display: none;
        align-items: center;
        gap: 8px;
        padding: 9px 13px;
        border-radius: 10px;
        border: 1px solid rgba(147, 197, 253, 0.34);
        background: rgba(23, 37, 84, 0.45);
        color: #dbeafe;
        font-size: 12.5px;
        line-height: 1.45;
        flex-shrink: 0;
      }
      .gms-host-banner.gms-show {
        display: flex;
      }

      .gms-content-split {
        flex: 1 1 auto;
        min-width: 0;
        min-height: 0;
        display: flex;
        gap: 16px;
        overflow: hidden;
      }

      /* ตารางปุ่มไอคอนสี่เหลี่ยม */
      .gms-grid-scroll {
        flex: 1 1 auto;
        min-width: 0;
        min-height: 0;
        overflow-y: auto;
        overflow-x: hidden;
        padding: 4px 6px 14px 2px;
        -webkit-overflow-scrolling: touch;
        overscroll-behavior: contain;
      }
      .gms-grid-scroll::-webkit-scrollbar { width: 7px; }
      .gms-grid-scroll::-webkit-scrollbar-thumb {
        background: rgba(255, 255, 255, 0.24);
        border-radius: 999px;
      }

      .gms-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(156px, 1fr));
        gap: 16px;
        align-items: start;
      }

      .gms-item-wrap {
        display: flex;
        flex-direction: column;
        gap: 8px;
        min-width: 0;
      }

      .gms-square-card {
        position: relative;
        width: 100%;
        aspect-ratio: 1 / 1;
        min-height: 132px;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: space-between;
        padding: 20px 10px 11px;
        border-radius: 13px;
        border: 2px solid rgba(255, 255, 255, 0.18);
        background: linear-gradient(180deg, rgba(44, 42, 48, 0.72) 0%, rgba(18, 17, 22, 0.88) 100%);
        color: #f8fafc;
        font-family: inherit;
        cursor: pointer;
        touch-action: manipulation;
        transition: border-color 0.16s, box-shadow 0.16s, transform 0.1s, background 0.16s;
        -webkit-tap-highlight-color: transparent;
      }
      .gms-square-card:hover {
        border-color: rgba(255, 255, 255, 0.48);
        transform: translateY(-2px);
      }
      .gms-square-card:active { transform: scale(0.97); }
      .gms-square-card.gms-equipped {
        border-color: rgba(74, 222, 128, 0.78);
        background: linear-gradient(180deg, rgba(24, 62, 40, 0.76) 0%, rgba(15, 28, 22, 0.92) 100%);
      }
      .gms-square-card.gms-selected {
        border-color: #facc15;
        box-shadow: 0 0 0 2px rgba(250, 204, 21, 0.35), 0 8px 22px rgba(0, 0, 0, 0.48);
      }
      .gms-square-card.gms-locked .gms-card-icon {
        filter: grayscale(0.55) brightness(0.68);
        opacity: 0.75;
      }
      .gms-square-card.gms-soon .gms-card-icon { opacity: 0.55; }

      .gms-card-status {
        position: absolute;
        top: 7px;
        right: 7px;
        display: inline-flex;
        align-items: center;
        gap: 3px;
        padding: 2px 7px;
        border-radius: 999px;
        font-size: 10.5px;
        font-weight: 800;
        z-index: 2;
      }
      .gms-status-eq {
        background: rgba(22, 163, 74, 0.88);
        color: #f0fdf4;
        border: 1px solid rgba(187, 247, 208, 0.72);
      }
      .gms-status-lock {
        background: rgba(15, 23, 42, 0.88);
        color: #cbd5e1;
        border: 1px solid rgba(148, 163, 184, 0.45);
      }
      .gms-status-soon {
        background: rgba(51, 65, 85, 0.82);
        color: #cbd5e1;
        border: 1px dashed rgba(148, 163, 184, 0.5);
      }

      .gms-card-icon {
        flex: 1 1 auto;
        width: 100%;
        min-height: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 4px 6px 4px;
      }
      .gms-card-icon svg,
      .gms-card-icon img {
        width: 82%;
        height: 82%;
        max-width: 104px;
        max-height: 104px;
        object-fit: contain;
        display: block;
      }
      .gms-spin svg {
        animation: gmsDiscSpin 7s linear infinite;
      }
      @keyframes gmsDiscSpin {
        from { transform: rotate(0deg); }
        to { transform: rotate(360deg); }
      }

      .gms-card-name {
        width: 100%;
        font-size: 13px;
        font-weight: 800;
        color: #f8fafc;
        text-align: center;
        line-height: 1.25;
        display: -webkit-box;
        -webkit-line-clamp: 2;
        -webkit-box-orient: vertical;
        overflow: hidden;
        word-break: break-word;
      }

      /* พื้นที่ปุ่ม ใช้ / สวมใส่ / ถอด ใต้การ์ดสี่เหลี่ยมที่ถูกกดเลือก */
      .gms-card-action {
        display: none;
        flex-direction: column;
        gap: 4px;
        animation: gmsSlideDown 0.16s ease-out;
      }
      .gms-card-action.gms-show { display: flex; }
      @keyframes gmsSlideDown {
        from { opacity: 0; transform: translateY(-5px); }
        to { opacity: 1; transform: translateY(0); }
      }
      .gms-card-action .gms-btn {
        width: 100%;
        height: 38px;
        font-size: 13.5px;
        padding: 0 10px;
      }
      .gms-lock-note {
        padding: 7px 8px;
        border-radius: 8px;
        border: 1px solid rgba(148, 163, 184, 0.35);
        background: rgba(15, 23, 42, 0.72);
        color: #cbd5e1;
        font-size: 11.5px;
        font-weight: 700;
        text-align: center;
        overflow-wrap: anywhere;
      }

      /* คอลัมน์พรีวิวด้านขวา */
      .gms-preview-col {
        width: 274px;
        flex: 0 0 274px;
        min-height: 0;
        display: flex;
        flex-direction: column;
        padding: 14px;
        border-radius: 13px;
        border: 1px solid rgba(255, 255, 255, 0.14);
        background: rgba(12, 12, 16, 0.56);
        gap: 10px;
        overflow-y: auto;
        -webkit-overflow-scrolling: touch;
      }
      .gms-preview-stage {
        position: relative;
        width: 100%;
        height: 224px;
        border-radius: 11px;
        border: 1px solid rgba(255, 255, 255, 0.14);
        background: radial-gradient(circle at 50% 38%, rgba(56, 70, 96, 0.45) 0%, rgba(12, 14, 19, 0.92) 78%);
        display: flex;
        align-items: center;
        justify-content: center;
        overflow: hidden;
        flex-shrink: 0;
      }
      .gms-preview-stage canvas {
        width: 100% !important;
        height: 100% !important;
        display: block;
        cursor: grab;
        touch-action: none;
      }
      .gms-preview-stage canvas:active { cursor: grabbing; }
      .gms-preview-stage svg,
      .gms-preview-stage img {
        width: 72%;
        height: 72%;
        max-width: 158px;
        max-height: 158px;
        object-fit: contain;
      }
      .gms-stage-tag {
        position: absolute;
        left: 8px;
        bottom: 8px;
        padding: 3px 8px;
        border-radius: 999px;
        background: rgba(10, 12, 16, 0.8);
        border: 1px solid rgba(255, 255, 255, 0.18);
        color: #e2e8f0;
        font-size: 10.5px;
        font-weight: 700;
        pointer-events: none;
        max-width: calc(100% - 16px);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .gms-stage-tag.gms-warn {
        border-color: rgba(250, 204, 21, 0.6);
        color: #fde68a;
      }
      .gms-prev-meta {
        display: flex;
        flex-direction: column;
        gap: 6px;
        min-width: 0;
      }
      .gms-prev-name {
        margin: 0;
        font-size: 16px;
        font-weight: 900;
        color: #ffffff;
        overflow-wrap: anywhere;
      }
      .gms-prev-sub {
        margin: 0;
        font-size: 12.5px;
        line-height: 1.45;
        color: rgba(226, 232, 240, 0.8);
        overflow-wrap: anywhere;
      }
      .gms-prev-source {
        padding: 6px 10px;
        border-radius: 8px;
        background: rgba(255, 255, 255, 0.06);
        border: 1px solid rgba(255, 255, 255, 0.12);
        font-size: 11.5px;
        font-weight: 700;
        color: #fde68a;
        overflow-wrap: anywhere;
      }
      .gms-missing-skin {
        padding: 16px;
        border-radius: 12px;
        border: 1.5px solid rgba(248, 113, 113, 0.6);
        background: rgba(127, 29, 29, 0.42);
        color: #fee2e2;
        font-size: 14px;
        font-weight: 700;
        text-align: center;
      }

      /* ===================== มือถือแนวตั้ง & iPad แนวตั้ง (<= 880px) ===================== */
      @media (max-width: 880px) {
        .gms-shell {
          flex-direction: column;
          padding: max(8px, env(safe-area-inset-top)) max(8px, env(safe-area-inset-right)) max(8px, env(safe-area-inset-bottom)) max(8px, env(safe-area-inset-left));
          gap: 8px;
          overflow: hidden;
        }
        .gms-sidebar {
          width: 100%;
          flex: 0 0 auto;
          padding: 10px;
          gap: 8px;
          overflow: visible;
        }
        .gms-btn-back {
          height: 36px;
          font-size: 13px;
          padding: 0 12px;
        }
        .gms-brand-block,
        .gms-side-spacer,
        .gms-summary-box {
          display: none;
        }
        .gms-tabs {
          flex-direction: row;
          flex-wrap: nowrap;
          gap: 6px;
        }
        .gms-tab-btn {
          flex: 1 1 0;
          min-width: 0;
          height: 40px;
          padding: 0 6px;
          font-size: 12px;
          justify-content: center;
          gap: 5px;
        }
        .gms-tab-btn svg {
          width: 16px;
          height: 16px;
        }
        .gms-tab-count { display: none; }

        .gms-main {
          padding: 11px 11px 10px;
          gap: 9px;
          overflow: hidden;
        }
        .gms-main-head {
          padding-bottom: 8px;
          align-items: center;
          flex-wrap: nowrap;
          gap: 8px;
        }
        .gms-head-title { font-size: 16.5px; }
        .gms-head-desc {
          font-size: 11.5px;
          display: -webkit-box;
          -webkit-line-clamp: 1;
          -webkit-box-orient: vertical;
          overflow: hidden;
        }
        .gms-badge-pill {
          padding: 4px 10px;
          font-size: 11px;
        }
        .gms-host-banner {
          padding: 7px 10px;
          font-size: 11.5px;
          line-height: 1.35;
        }

        .gms-content-split {
          flex-direction: column;
          gap: 9px;
          overflow: hidden;
        }

        /* พรีวิวขึ้นด้านบนแบบกะทัดรัด (เห็นตัวละคร/ไอคอนเปลี่ยนทันทีเวลาแตะการ์ด) */
        .gms-preview-col {
          order: -1;
          width: 100%;
          flex: 0 0 auto;
          flex-direction: row;
          align-items: center;
          padding: 8px 10px;
          gap: 10px;
          overflow: hidden;
        }
        .gms-preview-stage {
          width: 82px;
          height: 82px;
          flex: 0 0 82px;
        }
        .gms-preview-stage svg,
        .gms-preview-stage img {
          width: 80%;
          height: 80%;
        }
        #gmsOverlay:not([data-tab="character"]) .gms-stage-tag {
          display: none;
        }
        .gms-prev-meta {
          flex: 1 1 auto;
          gap: 3px;
        }
        .gms-prev-name { font-size: 14px; }
        .gms-prev-sub {
          font-size: 11.5px;
          line-height: 1.3;
          display: -webkit-box;
          -webkit-line-clamp: 2;
          -webkit-box-orient: vertical;
          overflow: hidden;
        }
        .gms-prev-source {
          font-size: 10.5px;
          padding: 3px 7px;
          align-self: flex-start;
        }

        /* แท็บชุดผู้เล่น: พรีวิว 3D เต็มกว้างให้ใช้นิ้วหมุนง่าย */
        #gmsOverlay[data-tab="character"] .gms-preview-col {
          flex-direction: column;
          align-items: stretch;
          gap: 6px;
        }
        #gmsOverlay[data-tab="character"] .gms-preview-stage {
          width: 100%;
          height: 158px;
          flex: 0 0 auto;
        }

        .gms-grid-scroll {
          flex: 1 1 auto;
          min-height: 0;
          overflow-y: auto;
          padding: 2px 3px 10px 1px;
        }
        .gms-grid {
          grid-template-columns: repeat(auto-fill, minmax(118px, 1fr));
          gap: 10px;
        }
        .gms-square-card {
          min-height: 120px;
          padding: 19px 7px 9px;
          border-radius: 11px;
        }
        .gms-card-status {
          top: 5px;
          right: 5px;
          font-size: 9.5px;
          padding: 1.5px 6px;
        }
        .gms-card-name { font-size: 12px; }
        .gms-card-action .gms-btn {
          height: 35px;
          font-size: 12.5px;
        }
      }

      /* ===================== มือถือจอแคบมาก (320px–420px) ===================== */
      @media (max-width: 420px) {
        #granachiSkinMenuBtn {
          top: max(12px, env(safe-area-inset-top));
          right: max(10px, env(safe-area-inset-right));
          height: 36px;
          min-width: 0;
          padding: 0 11px;
          font-size: 12.5px;
          gap: 5px;
        }
        #granachiSkinMenuBtn svg { width: 15px; height: 15px; }

        .gms-tab-btn {
          flex-direction: column;
          height: 48px;
          padding: 4px 2px;
          gap: 2px;
          font-size: 10.5px;
        }
        .gms-tab-btn > span:not(.gms-tab-count) {
          white-space: nowrap;
          text-overflow: ellipsis;
          max-width: 100%;
        }
        .gms-head-desc { display: none; }
        .gms-preview-stage {
          width: 72px;
          height: 72px;
          flex: 0 0 72px;
        }
        #gmsOverlay[data-tab="character"] .gms-preview-stage {
          height: 132px;
        }
        #gmsOverlay[data-tab="character"] .gms-prev-sub {
          -webkit-line-clamp: 1;
        }
        .gms-grid {
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 9px;
        }
      }

      /* ===================== มือถือแนวนอนความสูงน้อย (<= 500px) ===================== */
      @media (max-height: 500px) {
        #granachiSkinMenuBtn {
          top: max(10px, env(safe-area-inset-top));
          right: max(10px, env(safe-area-inset-right));
          height: 36px;
          min-width: 0;
          padding: 0 12px;
          font-size: 13px;
          gap: 6px;
        }
        .gms-shell {
          flex-direction: row;
          gap: 8px;
          padding: max(6px, env(safe-area-inset-top)) max(10px, env(safe-area-inset-right)) max(6px, env(safe-area-inset-bottom)) max(10px, env(safe-area-inset-left));
          overflow: hidden;
        }
        .gms-sidebar {
          width: 148px;
          flex: 0 0 148px;
          padding: 8px;
          gap: 6px;
          overflow-y: auto;
        }
        .gms-brand-block,
        .gms-side-spacer,
        .gms-summary-box,
        .gms-tab-count {
          display: none;
        }
        .gms-btn-back {
          height: 34px;
          font-size: 12px;
          padding: 0 10px;
        }
        .gms-tabs {
          flex-direction: column;
          flex-wrap: nowrap;
          gap: 6px;
        }
        .gms-tab-btn {
          flex: 0 0 auto;
          flex-direction: row;
          justify-content: flex-start;
          height: 36px;
          padding: 0 9px;
          font-size: 11.5px;
          gap: 6px;
        }
        .gms-tab-btn svg { width: 15px; height: 15px; }

        .gms-main {
          flex: 1 1 auto;
          padding: 9px 11px;
          gap: 7px;
          overflow: hidden;
        }
        .gms-main-head {
          padding-bottom: 6px;
          flex-wrap: nowrap;
          align-items: center;
          gap: 8px;
        }
        .gms-head-title { font-size: 15px; }
        .gms-head-desc { display: none; }
        .gms-badge-pill {
          padding: 3px 9px;
          font-size: 10.5px;
        }
        .gms-host-banner {
          padding: 5px 9px;
          font-size: 10.5px;
          line-height: 1.3;
        }

        .gms-content-split {
          flex-direction: row;
          gap: 10px;
          overflow: hidden;
        }
        .gms-grid-scroll {
          flex: 1 1 auto;
          min-width: 0;
          min-height: 0;
          overflow-y: auto;
          padding: 2px 4px 8px 2px;
        }
        .gms-grid {
          grid-template-columns: repeat(auto-fill, minmax(106px, 1fr));
          gap: 9px;
        }
        .gms-square-card {
          min-height: 106px;
          padding: 18px 6px 8px;
          border-radius: 10px;
        }
        .gms-card-status {
          top: 4px;
          right: 4px;
          font-size: 9px;
          padding: 1px 5px;
        }
        .gms-card-icon { padding: 2px 4px; }
        .gms-card-name { font-size: 11px; }
        .gms-card-action .gms-btn {
          height: 31px;
          font-size: 11.5px;
          padding: 0 6px;
        }

        /* คงพรีวิวไว้ฝั่งขวาในโหมดแนวนอน */
        .gms-preview-col,
        #gmsOverlay[data-tab="character"] .gms-preview-col {
          order: 0;
          width: 176px;
          flex: 0 0 176px;
          flex-direction: column;
          align-items: stretch;
          padding: 8px;
          gap: 5px;
          overflow-y: auto;
        }
        .gms-preview-stage,
        #gmsOverlay[data-tab="character"] .gms-preview-stage {
          width: 100%;
          height: 140px;
          flex: 0 0 auto;
        }
        .gms-stage-tag,
        #gmsOverlay:not([data-tab="character"]) .gms-stage-tag {
          display: inline-block;
          font-size: 9.5px;
          padding: 2px 6px;
          left: 5px;
          bottom: 5px;
        }
        .gms-prev-name { font-size: 13px; }
        .gms-prev-sub {
          font-size: 11px;
          line-height: 1.3;
          display: block;
          overflow: visible;
        }
        .gms-prev-source {
          font-size: 10px;
          padding: 4px 7px;
        }
      }
    `;
    document.head.appendChild(style);
  }

  // ===================== ปุ่ม "สกิน" มุมขวาบนหน้าเมนูหลัก =====================
  function ensureLaunchButton() {
    if (launchBtnEl) return launchBtnEl;
    injectStyles();

    launchBtnEl = document.createElement('button');
    launchBtnEl.id = 'granachiSkinMenuBtn';
    launchBtnEl.type = 'button';
    launchBtnEl.setAttribute('aria-label', 'เปิดคลังสกิน');
    launchBtnEl.innerHTML = `${ICONS.hanger}<span>สกิน</span><span class="gms-notif-dot" id="gmsNotifDot"></span>`;

    // ปรับฟอนต์ให้กลมกลืนกับปุ่ม PLAY / EXIT ของเกม
    const playBtn = document.querySelector('#mainMenu button, #mainMenu [role="button"]');
    if (playBtn) {
      const cs = window.getComputedStyle(playBtn);
      if (cs.fontFamily) launchBtnEl.style.fontFamily = cs.fontFamily;
    }

    ['pointerdown', 'touchstart'].forEach((ev) => {
      launchBtnEl.addEventListener(ev, (e) => e.stopPropagation(), { passive: true });
    });
    launchBtnEl.addEventListener('click', (e) => {
      e.stopPropagation();
      e.preventDefault();
      openMenu();
    });

    document.body.appendChild(launchBtnEl);
    return launchBtnEl;
  }

  function updateLaunchButtonVisibility() {
    const btn = ensureLaunchButton();
    const show = isMainMenuVisible();
    btn.classList.toggle('gms-visible', show);

    // แสดงจุดแดงแจ้งเตือนเมื่อมีของรางวัลใหม่ที่เพิ่งปลดล็อกแต่ยังไม่ได้เปิดดู
    const dot = btn.querySelector('#gmsNotifDot');
    const skin = getSkinAPI();
    if (dot && skin) {
      const inv = safeGetInventory(skin);
      const seen = readSeenSet();
      const hasNew = inv.unlocked.some((id) => id !== 'original_menu_disc' && !seen.has(id));
      dot.style.display = hasNew ? 'block' : 'none';
    }
  }

  const SEEN_KEY = 'granachi_menuskin_seen_v1';
  function readSeenSet() {
    try {
      const arr = JSON.parse(localStorage.getItem(SEEN_KEY) || '[]');
      return new Set(Array.isArray(arr) ? arr : []);
    } catch (_) {
      return new Set();
    }
  }
  function markAllCurrentSeen() {
    const skin = getSkinAPI();
    if (!skin) return;
    try {
      localStorage.setItem(SEEN_KEY, JSON.stringify(safeGetInventory(skin).unlocked));
    } catch (_) {}
  }

  // ===================== สร้างหน้าต่างคลังสกิน =====================
  function ensureOverlay() {
    if (overlayEl) return overlayEl;
    injectStyles();

    overlayEl = document.createElement('div');
    overlayEl.id = 'gmsOverlay';
    overlayEl.dataset.tab = activeTab;
    overlayEl.innerHTML = `
      <div class="gms-shell">
        <aside class="gms-panel gms-sidebar">
          <button type="button" class="gms-btn gms-btn-back" id="gmsBackBtn">← กลับหน้าหลัก</button>

          <div class="gms-brand-block">
            <h1 class="gms-title">คลังสกิน</h1>
            <p class="gms-sub">GRANACHI LOCKER</p>
          </div>

          <div class="gms-tabs" id="gmsTabs"></div>

          <div class="gms-side-spacer"></div>

          <div class="gms-summary-box" id="gmsSummaryBox"></div>
        </aside>

        <section class="gms-panel gms-main">
          <div class="gms-main-head">
            <div class="gms-head-text">
              <h2 class="gms-head-title" id="gmsHeadTitle"></h2>
              <p class="gms-head-desc" id="gmsHeadDesc"></p>
            </div>
            <div class="gms-badge-pill" id="gmsHeadBadge">0 / 0</div>
          </div>

          <div class="gms-host-banner" id="gmsHostBanner"></div>

          <div class="gms-missing-skin" id="gmsMissingSkin" style="display:none;">
            ไม่พบไฟล์ skin.js — กรุณาเพิ่ม &lt;script src="skin.js"&gt;&lt;/script&gt; ใน index.html
          </div>

          <div class="gms-content-split" id="gmsContentSplit">
            <div class="gms-grid-scroll" id="gmsGridScroll">
              <div class="gms-grid" id="gmsGrid"></div>
            </div>
            <aside class="gms-preview-col" id="gmsPreviewCol"></aside>
          </div>
        </section>
      </div>
    `;
    document.body.appendChild(overlayEl);

    headTitleEl = overlayEl.querySelector('#gmsHeadTitle');
    headDescEl = overlayEl.querySelector('#gmsHeadDesc');
    headBadgeEl = overlayEl.querySelector('#gmsHeadBadge');
    hostBannerEl = overlayEl.querySelector('#gmsHostBanner');
    missingSkinNoticeEl = overlayEl.querySelector('#gmsMissingSkin');
    gridScrollEl = overlayEl.querySelector('#gmsGridScroll');
    gridEl = overlayEl.querySelector('#gmsGrid');
    previewColEl = overlayEl.querySelector('#gmsPreviewCol');
    summaryEl = overlayEl.querySelector('#gmsSummaryBox');

    const tabsWrap = overlayEl.querySelector('#gmsTabs');
    TABS.forEach((t) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'gms-tab-btn';
      btn.dataset.tab = t.key;
      btn.innerHTML = `${t.icon}<span>${t.label}</span><span class="gms-tab-count" data-count="${t.key}">0/0</span>`;
      btn.addEventListener('click', () => setTab(t.key));
      tabsWrap.appendChild(btn);
      tabBtnMap.set(t.key, btn);
    });

    // กันคลิกภายในหน้าต่างทะลุไป game.js
    ['pointerdown', 'touchstart', 'click', 'wheel'].forEach((ev) => {
      overlayEl.addEventListener(ev, (e) => e.stopPropagation(), { passive: ev === 'wheel' });
    });

    overlayEl.querySelector('#gmsBackBtn').addEventListener('click', (e) => {
      e.stopPropagation();
      closeMenu();
    });

    return overlayEl;
  }

  // ===================== พรีวิวตัวละคร 3D หมุนได้ (เฉพาะแท็บสกินชุดผู้เล่น) =====================
  function disposeAvatarPreview() {
    if (!previewState) return;
    if (previewState.rafId) cancelAnimationFrame(previewState.rafId);
    if (previewState.ro) {
      try { previewState.ro.disconnect(); } catch (_) {}
    }
    if (previewState.onResize) window.removeEventListener('resize', previewState.onResize);
    if (previewState.pedestal) {
      try { previewState.pedestal.geometry.dispose(); } catch (_) {}
      try { previewState.pedestal.material.dispose(); } catch (_) {}
    }
    if (previewState.renderer) {
      try { previewState.renderer.dispose(); } catch (_) {}
      if (previewState.renderer.domElement && previewState.renderer.domElement.parentNode) {
        previewState.renderer.domElement.parentNode.removeChild(previewState.renderer.domElement);
      }
    }
    previewState = null;
  }

  function resizeAvatarPreview() {
    if (!previewState || !previewState.stageEl || !previewState.stageEl.isConnected) return;
    const rect = previewState.stageEl.getBoundingClientRect();
    const nw = Math.max(80, Math.round(rect.width || previewState.stageEl.clientWidth || 220));
    const nh = Math.max(80, Math.round(rect.height || previewState.stageEl.clientHeight || 160));
    const aspect = nw / nh;
    previewState.camera.aspect = aspect;
    // ถอยกล้องเล็กน้อยถ้าจอพรีวิวแคบในแนวตั้ง ป้องกันแขนตัวละครหลุดขอบ
    previewState.camera.position.z = aspect < 0.9 ? 2.95 / (aspect / 0.9) : 2.95;
    previewState.camera.updateProjectionMatrix();
    previewState.renderer.setSize(nw, nh, false);
  }

  function ensureAvatarPreview(stageEl, skin, previewSkinObj) {
    const T = getTHREE();
    if (!T || !skin || typeof skin.buildPreviewAvatar !== 'function') return false;

    if (previewState && previewState.stageEl === stageEl && previewState.renderer) {
      skin.applyCharacterSkinToRoot(previewState.avatarRoot, previewSkinObj);
      resizeAvatarPreview();
      return true;
    }

    disposeAvatarPreview();
    let renderer = null;
    try {
      renderer = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    } catch (_) {
      return false;
    }

    const rect = stageEl.getBoundingClientRect();
    const w = Math.max(80, Math.round(rect.width || stageEl.clientWidth || 220));
    const h = Math.max(80, Math.round(rect.height || stageEl.clientHeight || 160));
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(w, h, false);
    if (T.SRGBColorSpace && 'outputColorSpace' in renderer) {
      renderer.outputColorSpace = T.SRGBColorSpace;
    }

    const scene = new T.Scene();
    const aspect = w / h;
    const camera = new T.PerspectiveCamera(34, aspect, 0.1, 30);
    camera.position.set(0, 1.08, aspect < 0.9 ? 2.95 / (aspect / 0.9) : 2.95);
    camera.lookAt(0, 0.92, 0);

    const hemi = new T.HemisphereLight(0xfff4e6, 0x334155, 1.05);
    const key = new T.DirectionalLight(0xffffff, 1.05);
    key.position.set(2.5, 4.0, 3.2);
    const rim = new T.DirectionalLight(0x93c5fd, 0.5);
    rim.position.set(-2.5, 2.0, -2.5);
    scene.add(hemi, key, rim);

    const pedestal = new T.Mesh(
      new T.CylinderGeometry(0.62, 0.68, 0.06, 24),
      new T.MeshStandardMaterial({ color: 0x262a33, roughness: 0.72, metalness: 0.25 })
    );
    pedestal.position.y = -0.03;
    scene.add(pedestal);

    const pivot = new T.Group();
    // โมเดลจาก avatar.js หันหน้าทาง -Z -> หมุน ~180° เพื่อให้หันหน้าหากล้องเอียงเล็กน้อย
    pivot.rotation.y = Math.PI - 0.34;
    const avatarRoot = skin.buildPreviewAvatar(T);
    pivot.add(avatarRoot);
    scene.add(pivot);

    skin.applyCharacterSkinToRoot(avatarRoot, previewSkinObj);

    stageEl.innerHTML = '';
    stageEl.appendChild(renderer.domElement);

    const stateObj = {
      stageEl,
      renderer,
      scene,
      camera,
      pivot,
      pedestal,
      avatarRoot,
      dragging: false,
      lastX: 0,
      lastInteractAt: 0,
      rafId: 0,
      ro: null,
      onResize: resizeAvatarPreview,
    };

    const canvas = renderer.domElement;
    canvas.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      stateObj.dragging = true;
      stateObj.lastX = e.clientX;
      stateObj.lastInteractAt = performance.now();
      try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!stateObj.dragging) return;
      e.stopPropagation();
      const dx = e.clientX - stateObj.lastX;
      stateObj.lastX = e.clientX;
      stateObj.pivot.rotation.y += dx * 0.015;
      stateObj.lastInteractAt = performance.now();
    });
    const endDrag = () => { stateObj.dragging = false; };
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);

    window.addEventListener('resize', stateObj.onResize);
    if (typeof ResizeObserver !== 'undefined') {
      try {
        stateObj.ro = new ResizeObserver(() => resizeAvatarPreview());
        stateObj.ro.observe(stageEl);
      } catch (_) {}
    }

    const renderLoop = (now) => {
      if (!previewState || previewState !== stateObj) return;
      stateObj.rafId = requestAnimationFrame(renderLoop);
      if (!stateObj.dragging && now - stateObj.lastInteractAt > 2500) {
        stateObj.pivot.rotation.y += 0.0045;
      }
      stateObj.renderer.render(stateObj.scene, stateObj.camera);
    };
    stateObj.rafId = requestAnimationFrame(renderLoop);

    previewState = stateObj;
    return true;
  }

  // ===================== วาดข้อมูลในแต่ละหน้า =====================
  function setTab(tabKey) {
    if (!TABS.some((t) => t.key === tabKey)) return;
    if (activeTab !== tabKey) {
      if (tabKey !== 'character') disposeAvatarPreview();
      activeTab = tabKey;
      if (gridScrollEl) gridScrollEl.scrollTop = 0;
    }
    if (overlayEl) overlayEl.dataset.tab = activeTab;
    render();
  }

  function renderSidebarSummary(skin, inv) {
    const houseItem = inv.equipped.houseTheme ? skin.getItem(inv.equipped.houseTheme) : null;
    const discItem = skin.getItem(inv.equipped.disc || 'original_menu_disc');
    const eqCharCount = ['shirt', 'mask', 'hat'].filter((k) => !!inv.equipped[k]).length;

    summaryEl.innerHTML = '';
    const title = document.createElement('div');
    title.className = 'gms-summary-title';
    title.textContent = 'กำลังใช้งานตอนนี้';
    summaryEl.appendChild(title);

    const rows = [
      ['บ้าน', houseItem ? houseItem.name : 'ปกติ'],
      ['ชุดผู้เล่น', eqCharCount > 0 ? `${eqCharCount} ชิ้น` : 'ค่าเริ่มต้น'],
      ['เพลงเมนู', discItem ? discItem.name : 'เพลงหลัก GranAchi'],
    ];
    rows.forEach(([k, v]) => {
      const r = document.createElement('div');
      r.className = 'gms-summary-row';
      const kl = document.createElement('span');
      kl.textContent = k;
      const vl = document.createElement('span');
      vl.className = 'gms-summary-val';
      vl.textContent = v;
      r.append(kl, vl);
      summaryEl.appendChild(r);
    });
  }

  function renderPreviewPanel(skin, inv, items, selectedItem) {
    const item = selectedItem || items[0] || null;
    if (!item) {
      disposeAvatarPreview();
      previewColEl.innerHTML = '';
      return;
    }

    const unlocked = skin.isUnlocked(item.id);
    const isEquipped = inv.equipped[item.slot] === item.id;

    if (activeTab === 'character') {
      // สร้างกล่องพรีวิวแค่ครั้งแรกเพื่อไม่ให้กระพริบ canvas 3D ตอนกดสลับการ์ด
      let stage = previewColEl.querySelector('#gmsAvatarStage');
      let tagEl = null;
      let nameEl = previewColEl.querySelector('#gmsPrevName');
      let subEl = previewColEl.querySelector('#gmsPrevSub');
      let srcEl = previewColEl.querySelector('#gmsPrevSource');

      if (!stage) {
        previewColEl.innerHTML = `
          <div class="gms-preview-stage" id="gmsAvatarStage"></div>
          <div class="gms-prev-meta">
            <div class="gms-prev-name" id="gmsPrevName"></div>
            <p class="gms-prev-sub" id="gmsPrevSub"></p>
            <div class="gms-prev-source" id="gmsPrevSource"></div>
          </div>
        `;
        stage = previewColEl.querySelector('#gmsAvatarStage');
        nameEl = previewColEl.querySelector('#gmsPrevName');
        subEl = previewColEl.querySelector('#gmsPrevSub');
        srcEl = previewColEl.querySelector('#gmsPrevSource');
      }

      // ถ้ากดดูชิ้นที่ยังไม่ใส่/ยังล็อก ให้ลองสวมในพรีวิว 3D ชั่วคราว (ไม่กระทบตัวละครจริง)
      const previewOutfit = {
        shirt: inv.equipped.shirt || null,
        mask: inv.equipped.mask || null,
        hat: inv.equipped.hat || null,
      };
      if (selectedItem && selectedItem.slot && ['shirt', 'mask', 'hat'].includes(selectedItem.slot)) {
        previewOutfit[selectedItem.slot] = selectedItem.id;
      }

      const ok3D = ensureAvatarPreview(stage, skin, previewOutfit);
      if (!ok3D) {
        stage.innerHTML = item.svg || '';
      }

      tagEl = stage.querySelector('#gmsStageTag');
      if (!tagEl) {
        tagEl = document.createElement('div');
        tagEl.id = 'gmsStageTag';
        tagEl.className = 'gms-stage-tag';
        stage.appendChild(tagEl);
      }
      if (!unlocked) {
        tagEl.textContent = 'ดูตัวอย่าง • ยังไม่ได้รับ';
        tagEl.classList.add('gms-warn');
      } else if (isEquipped) {
        tagEl.textContent = 'กำลังสวมใส่ • ลากหมุนได้';
        tagEl.classList.remove('gms-warn');
      } else {
        tagEl.textContent = 'ดูตัวอย่าง • ลากหมุนได้';
        tagEl.classList.add('gms-warn');
      }

      nameEl.textContent = item.name;
      subEl.textContent = item.sub || '';
      srcEl.textContent = item.source || (item.comingSoon ? 'Coming Soon' : 'คลังสกิน');
      return;
    }

    // แท็บสกินบ้าน และ สกินแผ่นเพลง
    disposeAvatarPreview();
    previewColEl.innerHTML = '';

    const stage = document.createElement('div');
    stage.className = 'gms-preview-stage';
    if (activeTab === 'music' && isEquipped) stage.classList.add('gms-spin');
    stage.innerHTML = item.svg || '';

    const tag = document.createElement('div');
    tag.className = 'gms-stage-tag';
    if (activeTab === 'music') {
      tag.textContent = isEquipped ? 'กำลังเล่นในหน้าเมนู' : (unlocked ? 'พร้อมเปลี่ยนแผ่น' : 'ยังไม่ได้รับ');
    } else {
      tag.textContent = isEquipped ? 'กำลังใช้งานธีมนี้' : (item.comingSoon ? 'รออัปเดต' : (unlocked ? 'พร้อมใช้งาน' : 'ยังไม่ได้รับ'));
    }
    if (!unlocked && !item.comingSoon) tag.classList.add('gms-warn');
    stage.appendChild(tag);

    const meta = document.createElement('div');
    meta.className = 'gms-prev-meta';

    const nameEl = document.createElement('h3');
    nameEl.className = 'gms-prev-name';
    nameEl.textContent = item.name;

    const subEl = document.createElement('p');
    subEl.className = 'gms-prev-sub';
    subEl.textContent = item.sub || '';

    const srcEl = document.createElement('div');
    srcEl.className = 'gms-prev-source';
    srcEl.textContent = item.source || (item.comingSoon ? 'Coming Soon' : 'คลังสกิน');

    meta.append(nameEl, subEl, srcEl);
    previewColEl.append(stage, meta);
  }

  function handleActionClick(skin, item) {
    if (!item || item.comingSoon) return;
    if (!skin.isUnlocked(item.id)) {
      showToast(`ยังไม่ได้รับ "${item.name}" — ปลดล็อกได้จาก ${item.source || 'อีเวนต์'}`, '#f87171', 3000);
      return;
    }

    const inv = safeGetInventory(skin);
    const isEq = inv.equipped[item.slot] === item.id;

    if (isEq) {
      if (item.removable === false || item.id === 'original_menu_disc') {
        showToast('ต้องเลือกแผ่นเพลงไว้อย่างน้อย 1 แผ่น (ถอดเพลงต้นฉบับไม่ได้)', '#fde047', 3000);
        return;
      }
      const res = skin.unequip(item.slot);
      if (res && res.ok) {
        if (item.slot === 'disc') {
          showToast('ถอดแผ่นเพลงคริสต์มาสแล้ว • กลับเป็นเพลงหลัก GranAchi', '#93c5fd', 3200);
        } else if (item.slot === 'houseTheme') {
          showToast(`ถอด "${item.name}" แล้ว • บ้านกลับเป็นแบบปกติ`, '#93c5fd', 3000);
        } else {
          showToast(`ถอด "${item.name}" เรียบร้อย`, '#93c5fd', 2600);
        }
      }
    } else {
      const res = skin.equip(item.id);
      if (res && res.ok) {
        if (item.slot === 'disc') {
          showToast(`เปลี่ยนเพลงหน้าเมนูเป็น "${item.name}" แล้ว`, '#4ade80', 3200);
        } else if (item.slot === 'houseTheme') {
          showToast(`เปิดใช้ "${item.name}" แล้ว`, '#4ade80', 3000);
        } else {
          showToast(`สวมใส่ "${item.name}" แล้ว`, '#4ade80', 2600);
        }
      }
    }
    render();
  }

  function render() {
    if (!overlayEl) return;
    overlayEl.dataset.tab = activeTab;

    const skin = getSkinAPI();
    const splitEl = overlayEl.querySelector('#gmsContentSplit');

    if (!skin) {
      missingSkinNoticeEl.style.display = 'block';
      splitEl.style.display = 'none';
      return;
    }
    missingSkinNoticeEl.style.display = 'none';
    splitEl.style.display = 'flex';

    const inv = safeGetInventory(skin);
    const tabMeta = TABS.find((t) => t.key === activeTab) || TABS[0];

    // อัปเดตแถบหมวดหมู่ซ้าย + จำนวนที่มี
    TABS.forEach((t) => {
      const btn = tabBtnMap.get(t.key);
      if (!btn) return;
      btn.classList.toggle('gms-active', t.key === activeTab);
      const list = safeGetCatalog(skin, t.key).filter((i) => !i.comingSoon);
      const ownedCount = list.filter((i) => skin.isUnlocked(i.id)).length;
      const badge = btn.querySelector(`[data-count="${t.key}"]`);
      if (badge) badge.textContent = `${ownedCount}/${list.length}`;
    });

    headTitleEl.textContent = tabMeta.title;
    headDescEl.textContent = tabMeta.desc;

    const allItems = safeGetCatalog(skin, activeTab);
    const realItems = allItems.filter((i) => !i.comingSoon);
    const ownedItems = realItems.filter((i) => skin.isUnlocked(i.id));
    headBadgeEl.textContent = `มีแล้ว ${ownedItems.length} / ${realItems.length}`;

    // แถบอธิบายกฎธีมบ้านออนไลน์ (ใช้ธีมของคนสร้างห้อง)
    if (activeTab === 'house') {
      hostBannerEl.textContent = '🌐 โหมด Play Online: ระบบจะใช้ธีมบ้านของ "คนสร้างห้อง (Host)" เป็นหลัก — ถ้าคนสร้างห้องเปิดใช้ธีมคริสต์มาส ทุกคนในห้องจะเห็นเหมือนกันหมด';
      hostBannerEl.classList.add('gms-show');
    } else {
      hostBannerEl.classList.remove('gms-show');
    }

    // วาดปุ่มไอคอนสี่เหลี่ยมทั้งหมด
    gridEl.innerHTML = '';
    const currentSelectedId = selectedByTab[activeTab];
    let selectedItem = allItems.find((i) => i.id === currentSelectedId) || null;
    let actionToReveal = null;

    allItems.forEach((item) => {
      const unlocked = skin.isUnlocked(item.id);
      const isEquipped = inv.equipped[item.slot] === item.id;
      const isSelected = selectedItem && selectedItem.id === item.id;

      const wrap = document.createElement('div');
      wrap.className = 'gms-item-wrap';

      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'gms-square-card';
      if (isEquipped) card.classList.add('gms-equipped');
      if (isSelected) card.classList.add('gms-selected');
      if (item.comingSoon) card.classList.add('gms-soon');
      else if (!unlocked) card.classList.add('gms-locked');

      // ป้ายสถานะมุมขวาบนของการ์ด
      if (isEquipped) {
        const st = document.createElement('span');
        st.className = 'gms-card-status gms-status-eq';
        st.textContent = activeTab === 'character' ? 'สวมอยู่' : 'ใช้อยู่';
        card.appendChild(st);
      } else if (item.comingSoon) {
        const st = document.createElement('span');
        st.className = 'gms-card-status gms-status-soon';
        st.textContent = 'เร็วๆ นี้';
        card.appendChild(st);
      } else if (!unlocked) {
        const st = document.createElement('span');
        st.className = 'gms-card-status gms-status-lock';
        st.innerHTML = `${ICONS.lock}<span>ล็อก</span>`;
        card.appendChild(st);
      }

      const iconWrap = document.createElement('div');
      iconWrap.className = 'gms-card-icon';
      if (activeTab === 'music' && isEquipped) iconWrap.classList.add('gms-spin');
      iconWrap.innerHTML = item.svg || '';

      const nameEl = document.createElement('div');
      nameEl.className = 'gms-card-name';
      nameEl.textContent = item.name;

      card.append(iconWrap, nameEl);
      card.addEventListener('click', () => {
        selectedByTab[activeTab] = item.id;
        shouldRevealAction = true;
        render();
      });
      wrap.appendChild(card);

      // ปุ่ม ใช้ / สวมใส่ / ถอด ขึ้นตรงด้านล่างของปุ่มไอคอนสี่เหลี่ยมเมื่อกดเลือกเท่านั้น
      const actionArea = document.createElement('div');
      actionArea.className = 'gms-card-action';
      if (isSelected) {
        actionArea.classList.add('gms-show');
        actionToReveal = actionArea;
        if (item.comingSoon) {
          const note = document.createElement('div');
          note.className = 'gms-lock-note';
          note.textContent = 'รออัปเดตในอนาคต';
          actionArea.appendChild(note);
        } else if (!unlocked) {
          const note = document.createElement('div');
          note.className = 'gms-lock-note';
          note.textContent = item.eventLevel ? `ปลดล็อกที่ Lv.${item.eventLevel}` : 'ยังไม่ได้รับ';
          actionArea.appendChild(note);
        } else if (isEquipped) {
          const btn = document.createElement('button');
          btn.type = 'button';
          if (item.removable === false || item.id === 'original_menu_disc') {
            btn.className = 'gms-btn gms-btn-muted';
            btn.disabled = true;
            btn.textContent = 'ใช้อยู่ (ถอดไม่ได้)';
          } else {
            btn.className = 'gms-btn gms-btn-remove';
            btn.textContent = 'ถอด';
            btn.addEventListener('click', (e) => {
              e.stopPropagation();
              handleActionClick(skin, item);
            });
          }
          actionArea.appendChild(btn);
        } else {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'gms-btn gms-btn-green';
          btn.textContent = activeTab === 'character' ? 'สวมใส่' : 'ใช้';
          btn.addEventListener('click', (e) => {
            e.stopPropagation();
            handleActionClick(skin, item);
          });
          actionArea.appendChild(btn);
        }
      }
      wrap.appendChild(actionArea);

      gridEl.appendChild(wrap);
    });

    if (shouldRevealAction && actionToReveal) {
      shouldRevealAction = false;
      requestAnimationFrame(() => {
        try { actionToReveal.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (_) {}
      });
    } else {
      shouldRevealAction = false;
    }

    renderPreviewPanel(skin, inv, allItems, selectedItem);
    renderSidebarSummary(skin, inv);
  }

  // ===================== เปิด / ปิดหน้าต่างคลังสกิน =====================
  function openMenu(initialTab) {
    ensureOverlay();
    if (initialTab && TABS.some((t) => t.key === initialTab)) activeTab = initialTab;
    overlayEl.dataset.tab = activeTab;
    isOpen = true;
    window.__granachiMenuSkinOpen = true;
    markAllCurrentSeen();
    updateLaunchButtonVisibility();

    overlayEl.classList.add('gms-open');
    render();
  }

  function closeMenu() {
    if (!isOpen) return;
    isOpen = false;
    window.__granachiMenuSkinOpen = false;
    disposeAvatarPreview();
    if (overlayEl) overlayEl.classList.remove('gms-open');
    updateLaunchButtonVisibility();

    const skin = getSkinAPI();
    if (skin && typeof skin.applyMenuMusic === 'function') {
      skin.applyMenuMusic(false);
    }
  }

  // ===================== เริ่มทำงานอัตโนมัติ =====================
  ensureLaunchButton();
  updateLaunchButtonVisibility();

  window.addEventListener('granachi-skin-changed', () => {
    updateLaunchButtonVisibility();
    if (isOpen) render();
  });

  window.addEventListener('granachi-auth-changed', () => {
    updateLaunchButtonVisibility();
    if (isOpen) render();
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && isOpen) closeMenu();
  });

  // ซิงก์การแสดงปุ่ม "สกิน" ให้ตรงกับหน้าเมนูหลักตลอดเวลา
  setInterval(() => {
    updateLaunchButtonVisibility();
    const s = getGameState();
    const phase = s ? String(s.phase || '').toLowerCase() : '';
    if (isOpen && (window.__granachiChristmasOpen || phase === 'playing' || phase === 'attack')) {
      closeMenu();
    }
  }, 220);

  window.GranachiMenuSkin = {
    __initialized: true,
    open: openMenu,
    close: closeMenu,
    setTab,
    getDebugInfo() {
      return {
        isOpen,
        activeTab,
        launchBtnVisible: !!(launchBtnEl && launchBtnEl.classList.contains('gms-visible')),
        skinConnected: !!getSkinAPI(),
        has3DPreview: !!previewState,
      };
    },
  };
})();