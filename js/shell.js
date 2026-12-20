/* Family Money — shell.js: formatting, the top bar, the phone tab bar, the add-transaction sheet (P10). */
(function () {
  'use strict';
  const FM = window.FM;
  const UI = (window.UI = {});

  /* ---------- format ---------- */
  const MS = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
  const ML = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
  const DS = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];
  const DL = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'];
  const parts = (iso) => iso.split('-').map(Number);
  const dow = (iso) => { const [y, m, d] = parts(iso); return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); };
  UI.MS = MS; UI.ML = ML;
  UI.date = (iso, o = {}) => { const [y, m, d] = parts(iso); return `${o.day ? DS[dow(iso)] + ' ' : ''}${d} ${MS[m - 1]}${o.noYear ? '' : ' ' + y}`; };
  UI.dateLong = (iso) => { const [y, m, d] = parts(iso); return `${DL[dow(iso)]} ${d} ${MS[m - 1]} ${y}`; };
  UI.dayMonth = (iso) => { const [, m, d] = parts(iso); return `${d} ${MS[m - 1]}`; };
  UI.monthLong = (ym) => { const [y, m] = ym.split('-').map(Number); return `${ML[m - 1]} ${y}`; };
  UI.range = (a, b) => { const [ya, ma, da] = parts(a), [yb, mb, db] = parts(b); return ya === yb && ma === mb ? `${da}–${db} ${MS[mb - 1]} ${yb}` : `${UI.date(a, { noYear: ya === yb })} – ${UI.date(b)}`; };
  UI.addDays = (iso, n) => { const [y, m, d] = parts(iso); const t = new Date(Date.UTC(y, m - 1, d + n)); return t.toISOString().slice(0, 10); };
  UI.diffDays = (a, b) => { const [y1, m1, d1] = parts(a), [y2, m2, d2] = parts(b); return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000); };
  UI.dow = dow;
  UI.esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

  const MINUS = '−';
  UI.n2 = (v) => Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  UI.n0 = (v) => Math.abs(v).toLocaleString('en-US', { maximumFractionDigits: 0 });
  // money: "12,345.00 ฿"; sign: 'auto' puts + or − in the text (colour is the caller's choice)
  UI.money = (v, o = {}) => {
    const sign = o.sign ? (v > 0 ? '+' : v < 0 ? MINUS : '') : v < 0 ? MINUS : '';
    return `<span class="money${o.bold ? ' b' : ''}${o.cls ? ' ' + o.cls : ''}">${sign}${UI.n2(v)}<span class="u">฿</span></span>`;
  };
  UI.moneyText = (v, o = {}) => `${o.sign && v > 0 ? '+' : v < 0 ? MINUS : ''}${UI.n2(v)} ฿`;

  // ค่าสีมาจาก server: รับเฉพาะรูปแบบ #hex กันหลุดเข้า attribute style
  const hex = (c, d) => (/^#[0-9a-fA-F]{3,8}$/.test(String(c)) ? c : d);
  UI.av = (owner, lg) => {
    const p = FM.people[owner] || { name: String(owner || ''), initial: '?', tint: '#ececec', ink: '#3d3d3d' };
    return `<span class="av${lg ? ' lg' : ''}" style="background:${hex(p.tint, '#ececec')};color:${hex(p.ink, '#3d3d3d')}" title="${UI.esc(p.name)}" aria-hidden="true">${UI.esc(p.initial)}</span>`;
  };
  UI.who = (owner) => (FM.people[owner] ? FM.people[owner].name : owner === 'system' ? 'ระบบ' : String(owner || ''));
  UI.ownerLine = (owner) => (owner === 'SHARED' ? 'ส่วนกลาง' : `ของ${UI.who(owner)}`);
  // สร้าง element ด้วย textContent (ไม่ผ่าน innerHTML): UI.el('p', {class:'muted'}, 'ข้อความ', childEl)
  UI.el = (tag, attrs, ...kids) => {
    const e = document.createElement(tag);
    Object.keys(attrs || {}).forEach((k) => { if (attrs[k] === false || attrs[k] == null) return; if (k === 'text') e.textContent = attrs[k]; else e.setAttribute(k, attrs[k] === true ? '' : attrs[k]); });
    kids.forEach((c) => { if (c == null || c === false) return; e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return e;
  };

  /* ---------- icons: one outline set, 1.5px, grey ---------- */
  const I = (p) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  UI.icon = {
    home: I('<path d="M3 10.5 12 4l9 6.5"/><path d="M5.5 9v10.5h13V9"/><path d="M10 19.5v-5h4v5"/>'),
    list: I('<path d="M8 6h12M8 12h12M8 18h12"/><path d="M4 6h.01M4 12h.01M4 18h.01"/>'),
    card: I('<rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="M3 10h18M7 15h4"/>'),
    gear: I('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
    search: I('<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>'),
    plus: I('<path d="M12 5v14M5 12h14"/>'),
    close: I('<path d="M6 6l12 12M18 6 6 18"/>'),
    back: I('<path d="M15 5l-7 7 7 7"/>'),
    alert: I('<circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.5h.01"/>'),
    chat: I('<path d="M4 5.5h16v10H9l-5 4z"/>'),
    image: I('<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="m20.5 16-5-5-8 8.5"/>'),
    refresh: I('<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 5v6h-6"/>'),
    kebab: I('<path d="M12 6h.01M12 12h.01M12 18h.01"/>'),
  };

  // the product's mark: two rings (the couple) over one ledger rule, in ink
  UI.mark = '<svg viewBox="0 0 24 24" fill="none" stroke="#141414" stroke-width="1.7" aria-hidden="true"><circle cx="9" cy="10" r="5.2"/><circle cx="15" cy="10" r="5.2"/><path d="M4 20.5h16" stroke-linecap="round"/></svg>';

  const PAGES = [
    { href: 'index.html', key: 'home', label: 'ภาพรวม', icon: 'home' },
    { href: 'transactions.html', key: 'tx', label: 'รายการ', icon: 'list' },
    { href: 'cards.html', key: 'cards', label: 'บัตรและผ่อน', icon: 'card' },
    { href: 'settings.html', key: 'settings', label: 'ตั้งค่า', icon: 'gear' },
  ];

  // เรียกได้สองครั้ง (ก่อนโหลดข้อมูล = เมนูล้วน, หลังโหลด = ครบ) สร้างใหม่ทับของเดิม
  let scrollBound = false;
  UI.shell = (key) => {
    document.querySelectorAll('header.topbar, nav.tabbar').forEach((n) => n.remove());
    const loaded = !!FM.meta.today;
    const me = FM.meta.me;
    const top = document.createElement('header');
    top.className = 'topbar';
    top.innerHTML = `<div class="wrap">
      <a class="brand" href="index.html" aria-label="Family Money หน้าแรก">${UI.mark}<span>Family Money</span>${loaded ? `<span class="scope">${UI.esc(FM.meta.household)}</span>` : ''}</a>
      <nav class="nav" aria-label="เมนูหลัก">${PAGES.map((p) => `<a href="${p.href}"${p.key === key ? ' aria-current="page"' : ''}>${p.label}</a>`).join('')}</nav>
      <div class="right">${loaded ? `<span class="stamp">อัปเดต ${UI.date(FM.meta.today)} ${UI.esc(FM.meta.nowTime)}</span>` : ''}${loaded && me ? `<span class="me-chip">${UI.av(me, true)}<span class="hide-phone">${UI.esc(UI.who(me))}</span></span>` : ''}</div>
    </div>`;
    document.body.prepend(top);
    const tab = document.createElement('nav');
    tab.className = 'tabbar';
    tab.setAttribute('aria-label', 'เมนูหลัก');
    tab.innerHTML = PAGES.map((p) => `<a href="${p.href}"${p.key === key ? ' aria-current="page"' : ''}>${UI.icon[p.icon]}<span>${p.label}</span></a>`).join('');
    document.body.appendChild(tab);
    if (!scrollBound) { scrollBound = true; window.addEventListener('scroll', () => { const t = document.querySelector('header.topbar'); if (t) t.classList.toggle('scrolled', window.scrollY > 4); }, { passive: true }); }
    if (loaded && UI.addSheet) UI.addSheet(); // P10 อยู่ใน pages/add.js
  };

  // ท้ายหน้า: เวลาของข้อมูล (โหมดทดลอง ?mock=1 บอกชัดว่าเป็นข้อมูลตัวอย่าง) ไม่ลิงก์ flex.html (ไฟล์ออกแบบของ prototype ไม่ deploy)
  UI.foot = (extra = '') => `<footer class="foot"><span>${window.FMApi && FMApi.isMock() ? 'โหมดทดลอง ข้อมูลตัวอย่างไม่ถูกบันทึกจริง · ' : ''}ข้อมูล ณ ${UI.dateLong(FM.meta.today)} ${UI.esc(FM.meta.nowTime)}</span>${extra}</footer>`;

  let toastTimer;
  UI.toast = (msg) => {
    let t = document.querySelector('.toast');
    if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2400);
  };

  // บัญชีที่เลือกได้: ยังใช้งานอยู่ (ถ้าเป็นค่าที่เลือกอยู่แล้วแม้ปิดแล้วก็ยังแสดง เพื่อไม่ให้ค่าเดิมหาย)
  UI.accountOptions = (sel, filter = () => true) => FM.accounts.filter((a) => !a.system && filter(a) && (a.active || a.id === sel)).map((a) => `<option value="${UI.esc(a.id)}"${a.id === sel ? ' selected' : ''}>${UI.esc(a.name)}${a.active ? '' : ' (ปิดแล้ว)'}</option>`).join('');
  UI.categoryOptions = (type, sel) => FM.categories.filter((c) => c.type === type && (c.active || c.id === sel)).map((c) => `<option value="${UI.esc(c.id)}"${c.id === sel ? ' selected' : ''}>${UI.esc(c.name)}${c.active ? '' : ' (ปิดแล้ว)'}</option>`).join('');
  UI.seg = (name, opts, sel, cls = '') => `<div class="seg ${cls}" role="group" data-seg="${UI.esc(name)}">${opts.map(([v, l]) => `<button type="button" data-v="${UI.esc(v)}" aria-pressed="${v === sel}">${UI.esc(l)}</button>`).join('')}</div>`;
  UI.segVal = (root, name) => { const b = root.querySelector(`.seg[data-seg="${name}"] button[aria-pressed="true"]`); return b ? b.dataset.v : ''; };
  document.addEventListener('click', (e) => {
    const b = e.target.closest('.seg[data-seg] button');
    if (!b || b.closest('[data-own]')) return;
    b.parentElement.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  });

  /* ---------- ช่วยหน้าโหลดข้อมูล / ฟอร์ม ---------- */
  UI.skel = (w, h) => `<span class="skel" style="width:${w};height:${h}px"></span>`;
  UI.skelRows = (n, avatar = true) => `<div class="rows ruled">${Array.from({ length: n }, () => `<div class="row">${avatar ? '<span class="av" style="background:var(--raised)"></span>' : ''}<span class="grow">${UI.skel('60%', 14)}<br>${UI.skel('40%', 12)}</span>${UI.skel('72px', 14)}</div>`).join('')}</div>`;
  // แถบข้อความผิดพลาดพร้อมปุ่มลองใหม่ (ข้อความใส่ด้วย textContent)
  UI.errBox = (msg, onRetry) => {
    const box = UI.el('div', { class: 'err', role: 'alert' });
    box.insertAdjacentHTML('beforeend', UI.icon.alert);
    const body = UI.el('div', {}, UI.el('p', { text: msg }));
    if (onRetry) { const b = UI.el('button', { class: 'link', type: 'button', text: 'ลองอีกครั้ง' }); b.addEventListener('click', onRetry); body.appendChild(b); }
    box.appendChild(body);
    return box;
  };
  // โหลดหน้า: init -> bootstrap -> render; ผิดพลาดแสดงแถบ + ลองใหม่
  // opts: {key, range: () => {from,to}|undefined (เรียกหลัง init), skeleton(), render()}
  UI.boot = async (opts) => {
    const main = document.getElementById('main');
    const old = document.getElementById('boot-err'); if (old) old.remove();
    main.setAttribute('aria-busy', 'true');
    UI.shell(opts.key);
    if (opts.skeleton) opts.skeleton();
    try {
      await FMApi.init();
      FM.load(await FMApi.call('app.bootstrap', (opts.range && opts.range()) || {}));
      if (opts.afterLoad) await opts.afterLoad();
    } catch (e) {
      main.removeAttribute('aria-busy');
      const card = UI.el('section', { class: 'card', id: 'boot-err' }, UI.errBox((e && e.message) || 'โหลดข้อมูลไม่สำเร็จ', () => UI.boot(opts)));
      main.prepend(card);
      return false;
    }
    UI.shell(opts.key);
    main.removeAttribute('aria-busy');
    opts.render();
    return true;
  };
  // ข้อความใต้ช่อง (validation) ผูกกับ input ด้วย id: UI.fieldError('e-amt', 'ข้อความ')
  UI.fieldError = (id, msg) => {
    const inp = document.getElementById(id); if (!inp) return;
    const eid = id + '-err';
    let m = document.getElementById(eid);
    if (!msg) { if (m) m.remove(); inp.removeAttribute('aria-invalid'); inp.removeAttribute('aria-describedby'); return; }
    if (!m) { m = UI.el('span', { class: 'ferr', id: eid, role: 'alert' }); inp.insertAdjacentElement('afterend', m); }
    m.textContent = msg; inp.setAttribute('aria-invalid', 'true'); inp.setAttribute('aria-describedby', eid);
  };
  UI.clearErrors = (root) => { root.querySelectorAll('.ferr').forEach((m) => m.remove()); root.querySelectorAll('[aria-invalid]').forEach((i) => { i.removeAttribute('aria-invalid'); i.removeAttribute('aria-describedby'); }); };
  // เรียก API ระหว่างนั้นปิดปุ่ม; ผิดพลาด -> แสดงข้อความในกล่อง msgEl (textContent) และคืน undefined
  // busyText (ถ้าให้) เปลี่ยนข้อความปุ่มทันทีระหว่างรอ แล้วคืนค่าเดิม (ใช้กับปุ่มที่มีแต่ข้อความล้วน)
  UI.run = async (btn, msgEl, fn, busyText) => {
    if (msgEl) msgEl.textContent = '';
    const prev = btn ? btn.disabled : false; if (btn) { btn.disabled = true; btn.setAttribute('aria-busy', 'true'); }
    const prevText = btn && busyText ? btn.textContent : null; if (prevText !== null) btn.textContent = busyText;
    try { return await fn(); } catch (e) { if (msgEl) msgEl.textContent = (e && e.message) || 'เกิดข้อผิดพลาด'; else UI.toast((e && e.message) || 'เกิดข้อผิดพลาด'); return undefined; } finally { if (btn) { btn.disabled = prev; btn.removeAttribute('aria-busy'); if (prevText !== null && btn.isConnected) btn.textContent = prevText; } }
  };
  // ยืนยันในหน้า (แทน window.confirm ที่ LINE in-app browser บางรุ่นปิดเงียบ ๆ แล้วคืน false) -> Promise<boolean>
  UI.confirm = (title, message, okLabel = 'ยืนยัน', danger = true) => new Promise((resolve) => {
    const d = UI.dialog('confirm-dlg', title, `<p style="margin-bottom:16px;overflow-wrap:anywhere">${UI.esc(message)}</p><div class="form-actions"><button class="btn ghost" type="button" data-no>ยกเลิก</button><button class="btn ${danger ? 'danger' : 'primary'}" type="button" data-yes>${UI.esc(okLabel)}</button></div>`);
    let done = false;
    const fin = (v) => { if (done) return; done = true; if (d.open) d.close(); resolve(v); }; // ไม่พึ่งอีเวนต์ close (บางเบราว์เซอร์ส่งช้า/ไม่ส่ง)
    d.querySelector('[data-yes]').addEventListener('click', () => fin(true));
    d.querySelector('[data-no]').addEventListener('click', () => fin(false));
    d.querySelector('[data-close]').addEventListener('click', () => fin(false));
    d.addEventListener('close', () => fin(false)); // Esc / ปุ่มปิด
    d.showModal();
  });
  // dialog แบบ sheet: UI.dialog(id, title, bodyHtml) (bodyHtml ต้อง esc ข้อมูลมาแล้ว) มีปุ่ม [data-close]
  UI.dialog = (id, title, bodyHtml) => {
    const old = document.getElementById(id); if (old) old.remove();
    const d = UI.el('dialog', { class: 'sheet', id, 'aria-labelledby': id + '-t' });
    d.innerHTML = `<form novalidate><div class="sheet-head"><h2 id="${id}-t">${UI.esc(title)}</h2><button class="icon-btn" type="button" data-close aria-label="ปิด">${UI.icon.close}</button></div><div class="sheet-body">${bodyHtml}</div></form>`;
    document.body.appendChild(d);
    d.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => d.close()));
    d.addEventListener('close', () => d.remove());
    return d;
  };
  UI.b64Blob = (b64, mime) => { const bin = atob(b64); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new Blob([u], { type: mime }); };
})();
