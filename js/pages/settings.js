/* Family Money — P6 บัญชีและบัตร / P7 หมวด / P8 รายการประจำ / P9 ของฉัน (settings.html#accounts|#categories|#recurring|#me)
   accounts.upsert, adjust.create, categories.list/upsert/delete, recurring.upsert, me.update, settings.get
   ทุกข้อความที่มาจากข้อมูลผ่าน esc() หรือ textContent เสมอ */
(function () {
  'use strict';
  const esc = UI.esc;
  const $ = (id) => document.getElementById(id);
  const AREAS = [
    { id: 'accounts', label: 'บัญชีและบัตร' },
    { id: 'categories', label: 'หมวด' },
    { id: 'recurring', label: 'รายการประจำ' },
    { id: 'me', label: 'ของฉัน' },
  ];
  let selAcc = '', selRec = '', newAcc = false, newRec = false;
  let catStats = [], sched = null, savedAt = '';
  const today = () => FM.meta.today;
  const cn = (id) => (FM.cat(id) || {}).name || '—';
  const an = (id) => (FM.acc(id) || {}).name || '—';
  const sec = (title, desc, summary, panels) => `<section class="set-sec"><div class="about"><h2>${esc(title)}</h2><p>${esc(desc)}</p>${summary ? `<div class="summary">${summary}</div>` : ''}</div><div>${panels}</div></section>`;
  const val = (P, id) => P.money.concat(P.cards).find((a) => a.id === id);
  const clock = () => new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Bangkok' });
  const parseList = (s, sep) => String(s).split(sep).map((x) => x.trim()).filter(Boolean);
  const checkList = (items, max, len) => (items.length > max ? `ใส่ได้ไม่เกิน ${max} รายการ` : items.some((x) => x.length > len) ? `แต่ละรายการยาวไม่เกิน ${len} ตัวอักษร` : '');

  async function reload() {
    try { FM.load(await FMApi.call('app.bootstrap', {})); catStats = await FMApi.call('categories.list', {}); } catch (e) { UI.toast((e && e.message) || 'โหลดข้อมูลไม่สำเร็จ'); }
    UI.shell('settings'); route();
  }
  UI.onChanged = reload;
  async function loadExtra() {
    const [c, s] = await Promise.all([FMApi.call('categories.list', {}), FMApi.call('settings.get', {})]);
    catStats = c; sched = s;
  }
  const msgBox = (id) => `<p class="form-msg" id="${id}" role="alert"></p>`;
  const act = async (btn, msgId, fn, okText, busyText) => {
    const r = await UI.run(btn, $(msgId), async () => { await fn(); return true; }, busyText || 'กำลังบันทึก…');
    if (!r) return false;
    UI.toast(okText || 'บันทึกแล้ว'); await reload(); return true;
  };
  const showErrs = (root, errs) => { UI.clearErrors(root); Object.keys(errs).forEach((k) => UI.fieldError(k, errs[k])); const f = root.querySelector('[aria-invalid]'); if (f) f.focus(); return Object.keys(errs).length > 0; };

  /* ---------- P6 บัญชีและบัตร ---------- */
  function accountRow(P, a) {
    const v = val(P, a.id);
    const isCard = a.type === 'credit_card';
    return `<button type="button" class="row rowbtn" data-acc="${esc(a.id)}" aria-selected="${a.id === selAcc && !newAcc}">${UI.av(a.owner)}<span class="grow"><span class="t1">${esc(a.name)}</span><span class="t2">${esc(FM.accountTypeName[a.type] || a.type)} · ${esc(UI.ownerLine(a.owner))}${a.hint ? ' · ' + esc(a.hint) : ''}</span></span><span class="end">${v ? UI.money(v.value) : '<span class="t2">ปิดอยู่</span>'}<span class="t2">${isCard ? 'หนี้' : 'ยอด'}ตั้งต้น ${UI.moneyText(a.opening)}</span></span></button>`;
  }
  function accountEditor(a) {
    const isNew = !a.id;
    const isCard = a.type === 'credit_card';
    const alias = (a.aliases || [])[0] || '';
    return `<div class="panel" id="acc-ed"><h3>${isNew ? 'เพิ่มบัญชีหรือบัตร' : `แก้ไข ${esc(a.name)}`}</h3><div class="form-grid">
      <div class="field"><label for="a-name">ชื่อที่แสดง</label><input class="input" id="a-name" maxlength="60" value="${esc(a.name)}"></div>
      <div class="field"><label for="a-type">ประเภท</label><select class="input" id="a-type" ${isNew ? '' : 'disabled'}>${['bank', 'cash', 'ewallet', 'credit_card'].map((t) => `<option value="${t}"${t === a.type ? ' selected' : ''}>${esc(FM.accountTypeName[t])}</option>`).join('')}</select>${isNew ? '' : '<span class="hint">เปลี่ยนประเภทไม่ได้</span>'}</div>
      <div class="field full"><span class="flabel">ของใคร</span>${UI.seg('aown', FM.owners.map((o) => [o, UI.who(o)]), a.owner, 'full')}</div>
      <div class="field"><label for="a-inst">${isCard ? 'ผู้ออกบัตร' : 'ธนาคาร / ผู้ให้บริการ'}</label><input class="input" id="a-inst" maxlength="60" value="${esc(a.institution)}"></div>
      <div class="field"><label for="a-hint">${isCard ? 'เลขท้ายบัตร 4 หลัก' : 'เลขบัญชีบางส่วน'}</label><input class="input num" id="a-hint" maxlength="30" value="${esc(a.hint)}"><span class="hint">ใช้จับคู่กับสลิปและใบแจ้งหนี้</span></div>
      <div id="a-card-fields" style="display:contents">${isCard ? `<div class="field"><label for="a-limit">วงเงิน (฿)</label><input class="input num" id="a-limit" inputmode="decimal" value="${a.limit == null ? '' : UI.n2(a.limit)}"></div>
      <div class="field"><label for="a-sd">วันตัดรอบ</label><input class="input num" id="a-sd" inputmode="numeric" value="${esc(a.statementDay == null ? '' : a.statementDay)}"></div>
      <div class="field"><label for="a-dd">วันครบกำหนดชำระ</label><input class="input num" id="a-dd" inputmode="numeric" value="${esc(a.dueDay == null ? '' : a.dueDay)}"></div>` : ''}</div>
      <div class="field"><label for="a-open">${isCard ? 'ยอดหนี้ตั้งต้น' : 'ยอดตั้งต้น'} ณ ${UI.date(a.openingDate || FM.meta.goLive)} (฿)</label><input class="input num" id="a-open" inputmode="decimal" value="${isNew ? '0.00' : (a.opening < 0 ? '−' : '') + UI.n2(a.opening)}"><span class="hint">${isCard ? 'ใช้ยอดหนี้ตามใบแจ้งหนี้ล่าสุด ไม่ใช่ยอดในแอปธนาคาร (แอปมักรวมงวดผ่อนที่ยังไม่เรียกเก็บ)' : `ยอด ณ สิ้นวันก่อน ${UI.date(a.openingDate || FM.meta.goLive)}`}</span></div>
      <div class="field full"><label for="a-alias">คำเรียกในแชท</label><input class="input" id="a-alias" value="${esc((a.aliases || []).join(', '))}"><span class="hint">คั่นด้วยจุลภาค</span></div>
      </div>
      <div class="preview"><p class="cap">ผลในแชท</p>พิมพ์ "ข้าว 120 ${esc(alias)}" → บันทึกรายจ่าย 120.00 ฿ เข้า <b style="font-weight:500">${esc(a.name || 'บัญชีนี้')}</b></div>
      ${msgBox('a-msg')}
      <div class="form-actions">${isNew || isCard ? '' : '<button class="btn left" type="button" id="a-adjust">ปรับยอดให้ตรงแอปธนาคาร</button>'}${isNew ? '' : `<button class="btn ${isNew || isCard ? 'left' : ''} danger" type="button" id="a-close">ปิดบัญชีนี้</button>`}<button class="btn ghost" type="button" data-cancel>ยกเลิก</button><button class="btn primary" type="button" id="a-save">บันทึก</button></div></div>`;
  }
  function viewAccounts(P) {
    const act = FM.accounts.filter((a) => !a.system && a.active);
    const money = act.filter((a) => ['bank', 'cash', 'ewallet'].includes(a.type));
    const cards = act.filter((a) => a.type === 'credit_card');
    const closed = FM.accounts.filter((a) => !a.system && !a.active);
    const blank = { id: '', name: '', type: 'bank', owner: FM.meta.me || 'SHARED', institution: '', hint: '', aliases: [], opening: 0, openingDate: FM.meta.goLive, active: true };
    const sel = newAcc ? blank : FM.acc(selAcc);
    const showIn = (isCard) => (sel && (newAcc ? false : (sel.type === 'credit_card') === isCard) ? accountEditor(sel) : '');
    return sec('บัญชีเงิน', `ธนาคาร เงินสด และ e-wallet ที่ใช้จริง ยอดตั้งต้นคือยอด ณ สิ้นวันก่อน ${UI.date(FM.meta.goLive)}`, `<span>${money.length} บัญชี</span><span>ยอดรวมตอนนี้ ${UI.money(P.cashTotal)}</span><span class="small muted">แตะบัญชีเพื่อแก้ไข</span>`,
        `<div class="panel"><div class="rows ruled">${money.map((a) => accountRow(P, a)).join('') || '<div class="empty">ยังไม่มีบัญชีเงิน</div>'}</div></div>${newAcc ? accountEditor(blank) : ''}${showIn(false)}`)
      + sec('บัตรเครดิต', 'บัตรที่เพิ่มจากใบแจ้งหนี้ตอนเริ่มใช้ แก้วงเงินและรอบได้ที่นี่ ระบบอัปเดตให้เองเมื่อใบแจ้งหนี้รอบใหม่ต่างจากเดิม', `<span>${cards.length} ใบ</span><span>หนี้รวมตอนนี้ ${UI.money(P.debtTotal)}</span>`,
        `<div class="panel"><div class="rows ruled">${cards.map((a) => accountRow(P, a)).join('') || '<div class="empty">ยังไม่มีบัตร</div>'}</div></div>${showIn(true)}`)
      + sec('บัญชีที่ปิดแล้ว', 'บัญชีที่มีรายการแล้วลบไม่ได้ ปิดไว้เพื่อให้ประวัติยังครบ', '',
        `<div class="panel">${closed.length ? `<div class="rows ruled">${closed.map((a) => `<div class="row">${UI.av(a.owner)}<span class="grow"><span class="t1">${esc(a.name)}</span><span class="t2">${esc(FM.accountTypeName[a.type] || a.type)}</span></span><span class="end"><button class="btn sm" type="button" data-reopen="${esc(a.id)}">เปิดใช้อีกครั้ง</button></span></div>`).join('')}</div>` : '<div class="empty">ยังไม่มีบัญชีที่ปิด</div>'}</div>`);
  }
  function bindAccounts() {
    document.querySelectorAll('[data-acc]').forEach((b) => b.addEventListener('click', () => { selAcc = b.dataset.acc; newAcc = false; route(); }));
    document.querySelectorAll('[data-reopen]').forEach((b) => b.addEventListener('click', async () => { await UI.run(b, null, async () => { await FMApi.call('accounts.upsert', { account_id: b.dataset.reopen, active: true }); UI.toast('เปิดใช้แล้ว'); await reload(); }, 'กำลังเปิด…'); }));
    const ed = $('acc-ed'); if (!ed) return;
    const a = newAcc ? null : FM.acc(selAcc);
    const typeSel = $('a-type');
    if (newAcc) typeSel.addEventListener('change', () => { // เพิ่มช่องบัตรเมื่อเลือกบัตรเครดิต
      const box = $('a-card-fields');
      box.innerHTML = typeSel.value === 'credit_card' ? '<div class="field"><label for="a-limit">วงเงิน (฿)</label><input class="input num" id="a-limit" inputmode="decimal"></div><div class="field"><label for="a-sd">วันตัดรอบ</label><input class="input num" id="a-sd" inputmode="numeric"></div><div class="field"><label for="a-dd">วันครบกำหนดชำระ</label><input class="input num" id="a-dd" inputmode="numeric"></div>' : '';
    });
    $('a-save').addEventListener('click', async () => {
      const type = a ? a.type : typeSel.value, isCard = type === 'credit_card';
      const name = $('a-name').value.trim(), open = FM.parseAmount($('a-open').value);
      const aliases = parseList($('a-alias').value, /[,，]/);
      const errs = {};
      const nm = FM.checkName(name, 60); if (nm) errs['a-name'] = nm;
      if (!isFinite(open)) errs['a-open'] = 'กรอกเป็นตัวเลข';
      const al = checkList(aliases, 20, 50); if (al) errs['a-alias'] = al;
      let limit, sd, dd;
      if (isCard) {
        limit = FM.parseAmount($('a-limit').value); sd = Number($('a-sd').value); dd = Number($('a-dd').value);
        if (!isFinite(limit) || limit <= 0) errs['a-limit'] = 'วงเงินต้องมากกว่า 0';
        if (!Number.isInteger(sd) || sd < 1 || sd > 31) errs['a-sd'] = 'ใส่วันที่ 1–31';
        if (!Number.isInteger(dd) || dd < 1 || dd > 31) errs['a-dd'] = 'ใส่วันที่ 1–31';
      }
      if (showErrs(ed, errs)) return;
      const p = { name, owner: UI.segVal(ed, 'aown') || (a ? a.owner : 'SHARED'), institution: $('a-inst').value.trim(), number_hint: $('a-hint').value.trim(), aliases, opening_balance: open };
      if (a) p.account_id = a.id; else { p.type = type; p.opening_date = FM.meta.goLive; }
      if (isCard) { p.credit_limit = limit; p.statement_day = sd; p.due_day = dd; }
      const r = await act($('a-save'), 'a-msg', async () => { const saved = await FMApi.call('accounts.upsert', p); if (!a && saved) { selAcc = saved.id; newAcc = false; } });
      return r;
    });
    const cl = $('a-close'); if (cl) cl.addEventListener('click', async () => { if (!(await UI.confirm('ปิดบัญชี', `ปิดบัญชี "${a.name}" ใช่ไหม ประวัติรายการยังอยู่ครบ`, 'ปิดบัญชี'))) return; await act(cl, 'a-msg', () => FMApi.call('accounts.upsert', { account_id: a.id, active: false }), 'ปิดบัญชีแล้ว', 'กำลังปิด…'); });
    const aj = $('a-adjust'); if (aj) aj.addEventListener('click', () => openAdjust(a));
  }
  function openAdjust(a) {
    const min = a.openingDate > FM.meta.goLive ? a.openingDate : FM.meta.goLive;
    const d = UI.dialog('adj-sheet', `ปรับยอด ${a.name}`, `<p class="muted small" style="margin-bottom:16px">ใส่ยอดที่แอปธนาคารแสดง ระบบสร้างรายการปรับยอดส่วนต่างให้ ไม่นับเป็นรายรับรายจ่ายในรายงาน</p>
      <div class="form-grid"><div class="field"><label for="j-bal">ยอดตามแอปธนาคาร (฿)</label><input class="input num" id="j-bal" inputmode="decimal"></div>
      <div class="field"><label for="j-date">ณ วันที่</label><input class="input" id="j-date" type="date" value="${esc(today())}" min="${esc(min)}" max="${esc(today())}"></div></div>${msgBox('j-msg')}
      <div class="form-actions"><button class="btn ghost" type="button" data-close>ปิด</button><button class="btn primary" type="submit" id="j-save">ปรับยอด</button></div>`);
    d.querySelector('form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const bal = FM.parseAmount($('j-bal').value), date = $('j-date').value, errs = {};
      if (!isFinite(bal)) errs['j-bal'] = 'กรอกยอดเป็นตัวเลข';
      if (!FM.validDate(date) || date < min || date > today()) errs['j-date'] = `เลือกวันที่ระหว่าง ${UI.date(min)} ถึงวันนี้`;
      if (showErrs(d, errs)) return;
      const ok = await UI.run($('j-save'), $('j-msg'), async () => { await FMApi.call('adjust.create', { account_id: a.id, target_balance: bal, date }); return true; }, 'กำลังบันทึก…');
      if (!ok) return;
      d.close(); UI.toast('ปรับยอดแล้ว ไม่นับในรายงาน'); await reload();
    });
    d.showModal();
  }

  /* ---------- P7 หมวด ---------- */
  function viewCategories() {
    const stat = (id) => catStats.find((c) => c.id === id) || { monthCount: 0, monthSum: 0 };
    const mon = UI.MS[+today().slice(5, 7) - 1];
    const block = (type) => {
      const cats = FM.categories.filter((c) => c.type === type).sort((a, b) => a.sort - b.sort);
      const rows = cats.map((c, i) => {
        const s = stat(c.id);
        return `<div class="switch-row"><span class="grow" style="flex:1;min-width:0"><span class="t1" style="display:flex;gap:8px;align-items:center">${esc(c.name)}${c.role ? '<span class="pill">ระบบใช้</span>' : ''}</span><span class="t2" style="display:block;font-size:12px;color:var(--muted)">${c.role ? esc(FM.roleNote[c.role] || '') + ' · ปิดไม่ได้ · ' : ''}${mon} ${s.monthCount} รายการ · ${UI.n2(s.monthSum)} ฿</span></span>
          <button class="btn ghost sm" type="button" data-up="${esc(c.id)}" aria-label="เลื่อน ${esc(c.name)} ขึ้น"${i === 0 ? ' disabled' : ''}>↑</button><button class="btn ghost sm" type="button" data-down="${esc(c.id)}" aria-label="เลื่อน ${esc(c.name)} ลง"${i === cats.length - 1 ? ' disabled' : ''}>↓</button>
          <button class="btn ghost sm" type="button" data-ren="${esc(c.id)}">แก้ชื่อ</button>${c.role ? '' : `<button class="btn ghost sm" type="button" data-del="${esc(c.id)}">ลบ</button>`}
          <input type="checkbox" class="switch" data-tog="${esc(c.id)}" aria-label="ใช้งานหมวด ${esc(c.name)}" ${c.active ? 'checked' : ''} ${c.role ? 'disabled title="หมวดที่ระบบใช้ ปิดไม่ได้"' : ''}></div>`;
      }).join('');
      return `<div class="panel">${rows}<div class="form-actions" style="justify-content:flex-start"><input class="input" style="max-width:240px" id="new-${type}" maxlength="40" placeholder="ชื่อหมวดใหม่" aria-label="ชื่อหมวดใหม่"><button class="btn" type="button" data-addcat="${type}">เพิ่มหมวด</button></div>${msgBox('c-msg-' + type)}</div>`;
    };
    const used = catStats.filter((c) => c.type === 'expense' && c.monthCount > 0).length;
    return sec('หมวดรายจ่าย', 'AI เลือกจากหมวดเหล่านี้ หมวดที่มีรายการแล้วลบไม่ได้ ปิดใช้แทน การเปลี่ยนบันทึกทันที', `<span>${FM.categories.filter((c) => c.type === 'expense').length} หมวด · ใช้ใน ${mon} ${used} หมวด</span><span class="saved" id="saved-cat">${savedAt ? `บันทึกแล้ว ${esc(savedAt)}` : 'บันทึกอัตโนมัติ'}</span>`, block('expense'))
      + sec('หมวดรายรับ', 'หมวด "ขายของ" ใช้คำนวณกำไรขายของคู่กับ "ต้นทุนของที่ขาย"', `<span>${FM.categories.filter((c) => c.type === 'income').length} หมวด</span>`, block('income'));
  }
  async function catSave(btn, fn, type, okText, busyText) {
    const r = await UI.run(btn, $('c-msg-' + type), async () => { await fn(); return true; }, busyText || 'กำลังบันทึก…');
    if (!r) return false;
    savedAt = clock(); if (okText) UI.toast(okText); await reload(); return true;
  }
  const pendingCatDel = new Set();
  function bindCategories() {
    const byId = (id) => FM.cat(id);
    document.querySelectorAll('[data-tog]').forEach((s) => s.addEventListener('change', async () => {
      const c = byId(s.dataset.tog);
      const r = await UI.run(s, $('c-msg-' + c.type), async () => { await FMApi.call('categories.upsert', { category_id: c.id, active: s.checked }); return true; }, 'กำลังบันทึก…');
      if (!r) { s.checked = !s.checked; return; }
      savedAt = clock(); const el = $('saved-cat'); if (el) el.textContent = `บันทึกแล้ว ${savedAt}`;
      c.active = s.checked;
    }));
    document.querySelectorAll('[data-addcat]').forEach((b) => b.addEventListener('click', async () => {
      const type = b.dataset.addcat, inp = $('new-' + type), name = inp.value.trim();
      const err = FM.checkName(name, 40) || (FM.categories.some((c) => c.type === type && c.name.trim().toLowerCase() === name.toLowerCase()) ? 'มีหมวดชื่อนี้แล้ว' : '');
      UI.fieldError('new-' + type, err); if (err) { inp.focus(); return; }
      await catSave(b, () => FMApi.call('categories.upsert', { type, name }), type, 'เพิ่มหมวดแล้ว AI ใช้ได้ตั้งแต่รายการถัดไป');
    }));
    document.querySelectorAll('[data-ren]').forEach((b) => b.addEventListener('click', () => {
      const c = byId(b.dataset.ren);
      const d = UI.dialog('ren-sheet', 'แก้ชื่อหมวด', `<div class="field"><label for="n-name">ชื่อหมวด</label><input class="input" id="n-name" maxlength="40" value="${esc(c.name)}"></div>${msgBox('n-msg')}<div class="form-actions"><button class="btn ghost" type="button" data-close>ปิด</button><button class="btn primary" type="submit" id="n-save">บันทึก</button></div>`);
      d.querySelector('form').addEventListener('submit', async (e) => {
        e.preventDefault();
        const name = $('n-name').value.trim();
        const err = FM.checkName(name, 40) || (FM.categories.some((x) => x.type === c.type && x.id !== c.id && x.name.trim().toLowerCase() === name.toLowerCase()) ? 'มีหมวดชื่อนี้แล้ว' : '');
        UI.fieldError('n-name', err); if (err) return;
        const ok = await UI.run($('n-save'), $('n-msg'), async () => { await FMApi.call('categories.upsert', { category_id: c.id, name }); return true; }, 'กำลังบันทึก…');
        if (ok) { d.close(); savedAt = clock(); UI.toast('บันทึกแล้ว'); await reload(); }
      });
      d.showModal();
    }));
    document.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', async () => {
      const c = byId(b.dataset.del);
      if (!(await UI.confirm('ลบหมวด', `ลบหมวด "${c.name}" ใช่ไหม ลบได้เฉพาะหมวดที่ยังไม่เคยใช้ (ถ้าเคยใช้แล้วให้ปิดใช้แทน)`, 'ลบหมวด'))) return;
      if (pendingCatDel.has(c.id)) return;
      // optimistic: เอาหมวดออกจากหน้าทันที ส่งลบตามหลัง ล้มเหลว -> คืนหมวด + แจ้งเตือน
      pendingCatDel.add(c.id);
      const i = FM.categories.indexOf(c), j = catStats.findIndex((x) => x.id === c.id), st = j >= 0 ? catStats[j] : null;
      if (i >= 0) FM.categories.splice(i, 1);
      if (j >= 0) catStats.splice(j, 1);
      route(); UI.toast('ลบหมวดแล้ว');
      try { await FMApi.call('categories.delete', { category_id: c.id }); savedAt = clock(); const el = $('saved-cat'); if (el) el.textContent = `บันทึกแล้ว ${savedAt}`; }
      catch (e) {
        if (!FM.categories.some((x) => x.id === c.id)) FM.categories.splice(Math.min(Math.max(i, 0), FM.categories.length), 0, c);
        if (st && !catStats.some((x) => x.id === c.id)) catStats.splice(Math.min(Math.max(j, 0), catStats.length), 0, st);
        route(); UI.toast(`ลบหมวดไม่สำเร็จ ${(e && e.message) || 'กรุณาลองใหม่อีกครั้ง'} คืนหมวดให้แล้วค่ะ`);
      } finally { pendingCatDel.delete(c.id); }
    }));
    const move = (id, k) => {
      const c = byId(id); const list = FM.categories.filter((x) => x.type === c.type).sort((a, b) => a.sort - b.sort);
      const i = list.indexOf(c), o = list[i + k]; if (!o) return null;
      return [c, o];
    };
    document.querySelectorAll('[data-up],[data-down]').forEach((b) => b.addEventListener('click', async () => {
      const pair = move(b.dataset.up || b.dataset.down, b.dataset.up ? -1 : 1); if (!pair) return;
      const [c, o] = pair;
      // สลับค่า sort (ถ้าเท่ากัน ให้ต่างกันก่อน)
      const sc = c.sort === o.sort ? o.sort + (b.dataset.up ? -1 : 1) : o.sort, so = c.sort === o.sort ? c.sort : c.sort;
      await catSave(b, async () => { await FMApi.call('categories.upsert', { category_id: c.id, sort_order: Math.max(0, sc) }); await FMApi.call('categories.upsert', { category_id: o.id, sort_order: so }); }, c.type);
    }));
  }

  /* ---------- P8 รายการประจำ ---------- */
  const remindName = { BOTH: 'ทั้งสองคน' };
  const remindOf = (k) => remindName[k] || UI.who(k);
  function recEditor(r) {
    const isNew = !r.id;
    const isT = r.type === 'transfer';
    const msg = r.type === 'income' ? `${esc(r.name)} เข้าแล้วหรือยัง ส่งสลิปหรือพิมพ์ "${esc(r.name)} ${UI.n0(r.amount || 0)}"` : `วันนี้ครบกำหนด ${esc(r.name)}`;
    return `<div class="panel" id="rec-ed"><h3>${isNew ? 'เพิ่มรายการประจำ' : `แก้ไข ${esc(r.name)}`}</h3><div class="form-grid">
      <div class="field"><label for="r-name">ชื่อ</label><input class="input" id="r-name" maxlength="100" value="${esc(r.name)}"></div>
      <div class="field"><span class="flabel">ประเภท</span>${UI.seg('rtype', [['expense', 'รายจ่าย'], ['income', 'รายรับ'], ['transfer', 'โอน']], r.type, 'full')}</div>
      <div class="field"><label for="r-amt">ยอดที่คาด (฿)</label><input class="input num" id="r-amt" inputmode="decimal" value="${r.amount ? UI.n2(r.amount) : ''}"></div>
      <div class="field"><label for="r-tol">ยอดคลาดเคลื่อนได้ (%)</label><input class="input num" id="r-tol" inputmode="decimal" value="${esc(r.tol || 0)}"><span class="hint">0 = ต้องตรงทุกสตางค์ ค่าไฟ/มือถือตั้ง 30 ได้ · ใช้เมื่อใส่คำที่ใช้จับคู่เท่านั้น ถ้าไม่ใส่คำ ระบบจับคู่จากยอดตรงเป๊ะและบัญชีเดียวกัน</span></div>
      <div class="field"><label for="r-day">วันที่ครบกำหนด</label><input class="input num" id="r-day" inputmode="numeric" value="${esc(r.day || '')}"><span class="hint">เดือนที่สั้นกว่าใช้วันสุดท้ายของเดือน</span></div>
      <div class="field"><label for="r-acc" id="r-acc-l">${isT ? 'จากบัญชี' : 'บัญชี'}</label><select class="input" id="r-acc"></select></div>
      <div class="field" id="r-cat-wrap"${isT ? ' hidden' : ''}><label for="r-cat">หมวด</label><select class="input" id="r-cat"></select></div>
      <div class="field" id="r-to-wrap"${isT ? '' : ' hidden'}><label for="r-to">ไปบัญชี</label><select class="input" id="r-to"></select></div>
      <div class="field"><span class="flabel">ของใคร</span>${UI.seg('rown', FM.owners.map((o) => [o, UI.who(o)]), r.owner, 'full')}</div>
      <div class="field full"><label for="r-kw">คำที่ใช้จับคู่สลิป</label><input class="input" id="r-kw" value="${esc((r.keywords || []).join(', '))}"><span class="hint">ชื่อผู้รับ ผู้ให้บริการ หรือเลขอ้างอิงที่อยู่บนสลิป คั่นด้วยจุลภาค</span></div>
      <div class="field full"><span class="flabel">เตือนใคร</span>${UI.seg('rrem', [['ME', UI.who('ME')], ['PARTNER', UI.who('PARTNER')], ['BOTH', 'ทั้งสองคน']], r.remind, 'full')}</div>
      </div>
      <div class="preview"><p class="cap">ข้อความที่จะได้รับ วันที่ ${esc(r.day || '—')} (และก่อนวันครบกำหนด)</p>
        <div class="bubble"><div class="bb"><p class="small muted">${r.type === 'income' ? 'รอรายรับ' : 'ครบกำหนดจ่าย'}</p><p style="font-weight:500;margin-top:2px">${msg}</p><p class="kpi" style="margin-top:6px">${UI.money(r.amount || 0, { bold: true })}</p><p class="small muted" style="margin-top:4px">${esc(an(r.account))} · ส่งสลิปเมื่อจ่ายแล้ว ระบบจับคู่ให้เอง</p></div>
        <div class="bf"><span>จ่ายแล้ว (ไม่มีสลิป)</span><span>ข้ามเดือนนี้</span></div></div></div>
      ${msgBox('r-msg')}
      <div class="form-actions">${isNew ? '' : '<button class="btn left danger" type="button" id="r-off">ปิดรายการนี้</button>'}<button class="btn ghost" type="button" data-cancel>ยกเลิก</button><button class="btn primary" type="button" id="r-save">บันทึก</button></div></div>`;
  }
  function viewRecurring() {
    const t0 = today().slice(0, 7);
    const occ = FM.occurrences(t0);
    const rows = occ.map((o) => {
      const r = o.rec; const d = UI.diffDays(today(), o.due);
      const st = o.status === 'paid' ? `<span class="pill pos">จ่ายแล้ว ${o.tx ? UI.dayMonth(o.tx.date) : ''}</span>` : o.status === 'skipped' ? '<span class="pill">ข้ามเดือนนี้</span>' : d === 0 ? '<span class="pill warn">ครบกำหนดวันนี้</span>' : d < 0 ? `<span class="pill neg">เลยกำหนด ${-d} วัน</span>` : `<span class="pill">รอ ${UI.dayMonth(o.due)}</span>`;
      return `<button type="button" class="row rowbtn" data-rec="${esc(r.id)}" aria-selected="${r.id === selRec && !newRec}">${UI.av(r.owner)}<span class="grow"><span class="t1">${esc(r.name)}</span><span class="t2">ทุกวันที่ ${esc(r.day)} · ${esc(an(r.account))} · เตือน${esc(remindOf(r.remind))}</span></span><span class="end">${r.type === 'income' ? UI.money(r.amount, { sign: true }) : UI.money(r.amount)}${st}</span></button>`;
    }).join('');
    const paid = occ.filter((o) => o.status === 'paid').length;
    const blank = { id: '', name: '', type: 'expense', amount: 0, tol: 0, day: '', account: '', toAccount: '', category: '', owner: FM.meta.me || 'SHARED', keywords: [], remind: 'BOTH' };
    const cur = newRec ? blank : FM.rec(selRec);
    return sec('รายการประจำ', 'บอทเตือนก่อนวันครบกำหนดและวันครบกำหนด ถ้ายังไม่จ่ายเตือนซ้ำตามที่ตั้งไว้ ไม่ลงรายการเองจนกว่าจะได้สลิปหรือกด "จ่ายแล้ว"',
      `<span>${FM.recurring.filter((r) => r.active).length} รายการ</span><span>${UI.monthLong(t0)} จ่ายแล้ว ${paid} · รอ ${occ.length - paid}</span>`,
      `<div class="panel"><div class="rows ruled">${rows || '<div class="empty">ยังไม่มีรายการประจำ เพิ่มค่างวดบ้าน เน็ต หรือมือถือ เพื่อให้บอทเตือน</div>'}</div></div>${cur ? recEditor(cur) : ''}`);
  }
  function bindRecurring() {
    document.querySelectorAll('[data-rec]').forEach((b) => b.addEventListener('click', () => { selRec = b.dataset.rec; newRec = false; route(); }));
    const ed = $('rec-ed'); if (!ed) return;
    const r = newRec ? null : FM.rec(selRec);
    const type = () => UI.segVal(ed, 'rtype') || 'expense';
    const fill = (first) => {
      const ty = type();
      $('r-acc').innerHTML = UI.accountOptions(first ? (r ? r.account : (FM.defaultAccount[FM.meta.me] || '')) : $('r-acc').value, (a) => (ty === 'income' ? a.type !== 'credit_card' : true));
      $('r-acc-l').textContent = ty === 'transfer' ? 'จากบัญชี' : 'บัญชี';
      $('r-cat-wrap').hidden = ty === 'transfer'; $('r-to-wrap').hidden = ty !== 'transfer';
      if (ty !== 'transfer') $('r-cat').innerHTML = UI.categoryOptions(ty, first && r ? r.category : $('r-cat').value) || '<option value="">ยังไม่มีหมวด</option>';
      else { const from = $('r-acc').value; $('r-to').innerHTML = UI.accountOptions(first && r ? r.toAccount : $('r-to').value, (a) => a.id !== from); }
    };
    fill(true);
    ed.querySelector('[data-seg="rtype"]').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; b.parentElement.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); fill(false); });
    $('r-acc').addEventListener('change', () => { if (type() === 'transfer') fill(false); });
    $('r-save').addEventListener('click', async () => {
      const ty = type(), name = $('r-name').value.trim(), amt = FM.parseAmount($('r-amt').value), tol = $('r-tol').value === '' ? 0 : Number($('r-tol').value), day = Number($('r-day').value);
      const kws = parseList($('r-kw').value, /[,，|]/);
      const errs = {};
      const nm = FM.checkName(name, 100); if (nm) errs['r-name'] = nm;
      if (!isFinite(amt) || amt <= 0) errs['r-amt'] = 'ยอดต้องมากกว่า 0';
      if (!isFinite(tol) || tol < 0 || tol > 100) errs['r-tol'] = 'ใส่ 0–100';
      if (!Number.isInteger(day) || day < 1 || day > 31) errs['r-day'] = 'ใส่วันที่ 1–31';
      if (!$('r-acc').value) errs['r-acc'] = 'เลือกบัญชี';
      if (ty === 'transfer') { if (!$('r-to').value) errs['r-to'] = 'เลือกบัญชีปลายทาง'; else if ($('r-to').value === $('r-acc').value) errs['r-to'] = 'บัญชีต้นทางและปลายทางต้องต่างกัน'; }
      else if (!$('r-cat').value) errs['r-cat'] = 'เลือกหมวด';
      const kw = checkList(kws, 20, 50); if (kw) errs['r-kw'] = kw;
      if (showErrs(ed, errs)) return;
      const p = { name, type: ty, amount: amt, amount_tolerance_pct: tol, day_of_month: day, account_id: $('r-acc').value, owner: UI.segVal(ed, 'rown') || 'SHARED', match_keywords: kws, remind_to: UI.segVal(ed, 'rrem') || 'BOTH' };
      if (ty === 'transfer') p.to_account_id = $('r-to').value; else p.category_id = $('r-cat').value;
      if (r) p.recurring_id = r.id;
      await act($('r-save'), 'r-msg', async () => { const s = await FMApi.call('recurring.upsert', p); if (!r && s) { selRec = s.id; newRec = false; } });
    });
    const off = $('r-off'); if (off) off.addEventListener('click', async () => { if (!(await UI.confirm('ปิดรายการประจำ', `ปิดรายการประจำ "${r.name}" ใช่ไหม บอทจะไม่เตือนอีก`, 'ปิดรายการ'))) return; selRec = ''; await act(off, 'r-msg', () => FMApi.call('recurring.upsert', { recurring_id: r.id, active: false }), 'ปิดรายการประจำแล้ว', 'กำลังปิด…'); });
  }

  /* ---------- P9 ของฉัน ---------- */
  function viewMe() {
    const me = FM.meta.me;
    if (!me) return '<div class="empty">ไม่พบบัญชีผู้ใช้ของคุณในระบบ กรุณาติดต่อผู้ดูแล</div>';
    const p = FM.people[me], other = FM.people[me === 'ME' ? 'PARTNER' : 'ME'];
    const def = FM.acc(FM.defaultAccount[me]);
    const used = FM.pushUsed || FM.sum(FM.pushLog, (r) => r.n), cap = FM.pushCap || 1;
    const pct = Math.min(100, (used / cap) * 100);
    const s = (sched && sched.settings) || {};
    const rowS = (t, d) => `<div class="row"><span class="grow"><span class="t1">${t}</span><span class="t2">${d}</span></span></div>`;
    return sec('ชื่อและบัญชีหลัก', 'ชื่อที่แสดงในสรุปและการ์ด บัญชีหลักใช้เมื่อข้อความหรือสลิปไม่บอกบัญชี', `<span>${UI.av(me, true)} ${esc(p.name)}</span><span class="small muted">LINE ที่ยืนยันแล้ว</span>`,
        `<div class="panel"><div class="form-grid">
          <div class="field"><label for="m-name">ชื่อที่แสดง</label><input class="input" id="m-name" maxlength="30" value="${esc(p.name)}"></div>
          <div class="field"><label for="m-def">บัญชีหลักของฉัน</label><select class="input" id="m-def"><option value="">ไม่ระบุ</option>${UI.accountOptions(def ? def.id : '', (a) => ['bank', 'cash', 'ewallet'].includes(a.type) && (a.owner === me || a.owner === 'SHARED'))}</select></div></div>
          <div class="preview"><p class="cap">ผลในแชท</p>${esc(p.name)} พิมพ์ "ข้าว 120" โดยไม่บอกบัญชี → บันทึกเข้า <b style="font-weight:500">${esc(def ? def.name : 'บัญชีที่ตั้งไว้')}</b></div>
          ${msgBox('m-msg')}<div class="form-actions"><button class="btn ghost" type="button" data-cancel>ยกเลิก</button><button class="btn primary" type="button" id="m-save">บันทึก</button></div></div>`)
      + sec('ชื่อเจ้าของบัญชี', 'ชื่อบนสลิปของคุณ ใช้ดูว่าการโอนเป็นการโอนกันเองในบ้าน ซึ่งไม่นับเป็นรายรับหรือรายจ่าย', '',
        `<div class="panel"><div class="field"><label for="m-hold">ชื่อบนสลิป (บรรทัดละชื่อ ไทยและอังกฤษ)</label><textarea class="input" id="m-hold">${(p.holder || []).map(esc).join('\n')}</textarea></div>
          <div class="preview"><p class="cap">ผลในแชท</p>สลิปจาก "${esc((p.holder || [])[0] || '—')}" ไป "${esc((other && other.holder && other.holder[0]) || '—')}" → <b style="font-weight:500">โอนภายใน</b> ไม่นับเป็นรายรับรายจ่าย</div>
          ${msgBox('h-msg')}<div class="form-actions"><button class="btn ghost" type="button" data-cancel>ยกเลิก</button><button class="btn primary" type="button" id="h-save">บันทึก</button></div></div>`)
      + sec('ข้อความจากบอท', 'เวลาส่งสรุปและเตือน เหมือนกันทั้งสองคน ข้อความ push มีโควตาต่อเดือน เมื่อใกล้เต็มบอทงดเตือนซ้ำก่อน', '',
        `<div class="panel"><div class="rows ruled">
          ${rowS('สรุปรายสัปดาห์', `ทุกวันจันทร์ ${esc(s.weekly_summary_time || '—')} · สัปดาห์ที่แล้ว`)}
          ${rowS('สรุปรายเดือน', `วันสุดท้ายของเดือน ${esc(s.monthly_summary_time || '—')}`)}
          ${rowS('เตือนส่งใบแจ้งหนี้', `วันที่ ${esc(s.statement_reminder_day || '—')} ${esc(s.statement_reminder_time || '')} · เฉพาะบัตรที่ยังไม่ส่งรอบล่าสุด`)}
          ${rowS('เตือนรายการประจำ', `${esc(s.recurring_remind_time || '—')} · ${esc(s.recurring_advance_days || 0)} วันก่อน และวันครบกำหนด`)}</div>
          <div style="margin-top:16px"><div class="kv"><span>ข้อความ push ใน ${UI.MS[+today().slice(5, 7) - 1]} ${today().slice(0, 4)}</span><span class="num">${used} / ${FM.pushCap}</span></div>
          <div class="usage" role="img" aria-label="ใช้ ${used} จาก ${FM.pushCap}"><i style="width:${pct.toFixed(1)}%${pct >= 80 ? ';background:var(--warning)' : ''}"></i></div>
          <div class="ends" style="display:flex;justify-content:space-between;font-size:12px;color:var(--muted);margin-top:6px"><span>0</span><span>โควตาฟรี ${FM.pushCap}</span></div>
          ${pct >= 80 ? '<p class="small" style="margin-top:6px;color:var(--warning)">บอทงดเตือนซ้ำและเตือนล่วงหน้าจนถึงสิ้นเดือน</p>' : ''}
          <div style="margin-top:8px">${FM.pushLog.map((r) => `<div class="kv small"><span class="muted">${esc(r.label)}</span><span class="num">${esc(r.n)}</span></div>`).join('')}</div></div></div>`);
  }
  function bindMe() {
    const ms = $('m-save'); if (!ms) return;
    ms.addEventListener('click', async () => {
      const name = $('m-name').value.trim(); const err = FM.checkName(name, 30);
      UI.clearErrors(document); if (err) { UI.fieldError('m-name', err); return; }
      await act(ms, 'm-msg', () => FMApi.call('me.update', { display_name: name, default_account_id: $('m-def').value }));
    });
    $('h-save').addEventListener('click', async () => {
      const names = parseList($('m-hold').value, /\n/); const err = checkList(names, 10, 100);
      UI.fieldError('m-hold', err); if (err) return;
      await act($('h-save'), 'h-msg', () => FMApi.call('me.update', { holder_names: names }));
    });
  }

  /* ---------- เส้นทาง ---------- */
  const FINDINGS = {
    accounts: (P) => `เงินในบัญชีรวม ${UI.moneyText(P.cashTotal)} · หนี้บัตรรวม ${UI.moneyText(P.debtTotal)} · ยอดตั้งต้นทุกบัญชีเป็นยอด ณ ${UI.date(FM.meta.goLive)}`,
    categories: () => { const top = catStats.filter((c) => c.type === 'expense' && c.monthSum > 0).sort((a, b) => b.monthSum - a.monthSum)[0]; return `${top ? `หมวดที่ใช้มากสุดในเดือนนี้คือ ${esc(top.name)} · ` : ''}หมวดที่ระบบใช้มีป้าย "ระบบใช้" และปิดไม่ได้`; },
    recurring: () => { const occ = FM.occurrences(today().slice(0, 7)); const p = occ.filter((o) => o.status === 'pending'); return `${UI.monthLong(today().slice(0, 7))} จ่ายแล้ว ${occ.filter((o) => o.status === 'paid').length} จาก ${occ.length}${p.length ? ' · ' : ''}${p.map((o) => `${esc(o.rec.name)} ${UI.diffDays(today(), o.due) === 0 ? 'ครบกำหนดวันนี้' : 'ครบกำหนด ' + UI.dayMonth(o.due)}`).join(' · ')}`; },
    me: () => (FM.meta.me ? `เข้าสู่ระบบด้วย LINE ในชื่อ ${esc(UI.who(FM.meta.me))} · บัญชีหลัก ${esc(an(FM.defaultAccount[FM.meta.me]))}` : ''),
  };
  const ACTIONS = {
    accounts: '<button class="btn primary" type="button" id="act-add">เพิ่มบัญชี</button>',
    recurring: '<button class="btn" type="button" id="act-add">เพิ่มรายการประจำ</button>', categories: '', me: '',
  };
  function route() {
    const id = (location.hash || '#accounts').slice(1);
    const area = AREAS.find((a) => a.id === id) || AREAS[0];
    if (!selAcc || !FM.acc(selAcc)) selAcc = (FM.accounts.find((a) => !a.system && a.active) || {}).id || '';
    if (!selRec || !FM.rec(selRec)) selRec = (FM.recurring[0] || {}).id || '';
    $('h1').textContent = area.label;
    document.title = `${area.label} · ตั้งค่า · Family Money`;
    $('tabs').innerHTML = AREAS.map((a) => `<a href="#${a.id}" aria-selected="${a.id === area.id}">${a.label}</a>`).join('');
    const P = FM.position(today());
    $('finding').innerHTML = FINDINGS[area.id](P);
    $('actions').innerHTML = ACTIONS[area.id];
    $('view').innerHTML = { accounts: () => viewAccounts(P), categories: viewCategories, recurring: viewRecurring, me: viewMe }[area.id]();
    const add = $('act-add'); if (add) add.addEventListener('click', () => { if (area.id === 'accounts') newAcc = true; else newRec = true; route(); });
    ({ accounts: bindAccounts, categories: bindCategories, recurring: bindRecurring, me: bindMe })[area.id]();
    $('foot').innerHTML = UI.foot();
  }
  document.addEventListener('click', (e) => { if (e.target.closest('[data-cancel]')) { newAcc = false; newRec = false; route(); } });
  window.addEventListener('hashchange', () => { newAcc = false; newRec = false; route(); });

  UI.boot({ key: 'settings', afterLoad: loadExtra, skeleton: () => { $('view').innerHTML = UI.skelRows(5); }, render: route });
})();
