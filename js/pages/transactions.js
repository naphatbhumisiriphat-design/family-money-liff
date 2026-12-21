/* Family Money — P2 รายการ / P3 รายละเอียด+แก้ไข / P4 รูปบิลและสลิป (transactions.html)
   tx.list (ค้นหา/กรอง/โหลดเพิ่มด้วย cursor), tx.get/update/delete, attachments.list + attachment.get
   ทุกข้อความที่มาจากข้อมูลผ่าน esc() หรือ textContent เสมอ */
(function () {
  'use strict';
  const esc = UI.esc;
  const main = document.getElementById('main');
  const params = new URLSearchParams(location.search);
  const f = { q: '', type: 'all', owner: '', review: location.hash === '#review', acc: params.get('acc') || '', cat: params.get('cat') || '', src: params.get('src') || '' };
  let selected = params.get('tx') || '';
  let items = [], next = null, totals = null, reviewCount = 0, listErr = '', listBusy = false, reqSeq = 0;
  let D = null;            // {tx, audit, attachment, links} ของรายการที่เลือก
  let dState = 'idle';     // idle | loading | error | gone
  let dErr = '';
  const srcName = { line_text: 'LINE (ข้อความ)', line_image: 'LINE (รูป)', line_file: 'LINE (ไฟล์)', statement: 'ใบแจ้งหนี้', installment_auto: 'ระบบลงงวดผ่อน', web: 'หน้าเว็บ', onboarding: 'ตั้งค่าเริ่มต้น', adjustment: 'ปรับยอด' };
  const chName = { liff: 'หน้าเว็บ', job: 'งานอัตโนมัติ', line: 'LINE' };
  const cn = (id) => (FM.cat(id) || {}).name || '—';
  const an = (id) => (id === 'adjust' ? 'ปรับยอด (ระบบ)' : (FM.acc(id) || {}).name || '—');
  const amountCell = (t) => (t.type === 'income' ? UI.money(t.amount, { sign: true, cls: 'pos' }) : t.type === 'transfer' ? UI.money(t.amount, { cls: 'muted' }) : UI.money(t.amount));
  const isAdjust = (t) => t.source === 'adjustment' || t.account === 'adjust' || t.to === 'adjust';
  const $ = (id) => document.getElementById(id);

  /* ---------- รายการ (tx.list) ---------- */
  function listParams(cursor) {
    const p = {};
    if (f.q) p.q = f.q;
    if (f.type !== 'all') p.type = f.type;
    if (f.owner) p.owner = f.owner;
    if (f.review) p.needs_review = true;
    if (f.acc) p.account_id = f.acc;
    if (f.cat) p.category_id = f.cat;
    if (cursor) p.cursor = cursor;
    return p;
  }
  async function fetchList(reset) {
    const my = ++reqSeq;
    listBusy = true; listErr = '';
    if (reset) { items = []; next = null; }
    renderList();
    try {
      let pages = 0;
      do {
        const r = await FMApi.call('tx.list', listParams(reset && pages === 0 ? null : next));
        if (my !== reqSeq) return;
        items = items.concat(r.items); next = r.nextCursor; totals = r.totals; pages++;
      } while (f.src && next && pages < 10); // กรองตามที่มา (ฝั่งหน้า) ต้องโหลดต่อให้ครบ
    } catch (e) { if (my !== reqSeq) return; listErr = (e && e.message) || 'โหลดรายการไม่สำเร็จ'; }
    listBusy = false;
    renderChips(); renderList(); renderFinding();
  }
  async function fetchReviewCount() {
    try { reviewCount = (await FMApi.call('tx.list', { needs_review: true })).totals.count; } catch (e) { /* แสดงเลขเดิม */ }
  }
  const visible = () => items.filter((t) => !pendingDel.has(t.id) && (!f.src || t.source === f.src));

  function renderFinding() {
    const n = totals ? totals.count : 0;
    $('finding').innerHTML = `${n ? `ทั้งหมด ${n} รายการ` : 'ยังไม่มีรายการ'} · <b>โปรดตรวจ ${reviewCount}</b> รายการที่ AI ไม่แน่ใจ`;
  }

  function renderChips() {
    const chip = (key, val, label, count) => `<button type="button" class="chip" data-k="${key}" data-v="${esc(val)}" aria-pressed="${String(f[key] === val)}">${esc(label)}${count != null ? ` <span class="count">${count}</span>` : ''}</button>`;
    const catOpt = FM.categories.map((c) => `<option value="${esc(c.id)}"${c.id === f.cat ? ' selected' : ''}>${c.type === 'income' ? 'รับ: ' : ''}${esc(c.name)}</option>`).join('');
    $('chips').innerHTML =
      chip('type', 'all', 'ทั้งหมด') + chip('type', 'expense', 'รายจ่าย') + chip('type', 'income', 'รายรับ') + chip('type', 'transfer', 'โอน')
      + '<span class="sep" aria-hidden="true"></span>'
      + FM.owners.map((o) => chip('owner', o, UI.who(o))).join('')
      + '<span class="sep" aria-hidden="true"></span>'
      + `<button type="button" class="chip" data-k="review" data-v="true" aria-pressed="${f.review}">โปรดตรวจ <span class="count">${reviewCount}</span></button>`
      + (f.src ? `<button type="button" class="chip" data-k="src" data-v="${esc(f.src)}" aria-pressed="true">${esc(srcName[f.src] || f.src)}</button>` : '')
      + `<label class="sr" for="f-acc">บัญชี</label><select class="chip" id="f-acc"><option value="">ทุกบัญชี</option>${UI.accountOptions(f.acc)}</select>`
      + `<label class="sr" for="f-cat">หมวด</label><select class="chip" id="f-cat"><option value="">ทุกหมวด</option>${catOpt}</select>`;
    document.querySelectorAll('#chips button').forEach((b) => b.addEventListener('click', () => {
      const k = b.dataset.k;
      if (k === 'review') f.review = !f.review;
      else if (k === 'owner') f.owner = f.owner === b.dataset.v ? '' : b.dataset.v;
      else if (k === 'src') f.src = '';
      else f.type = b.dataset.v;
      fetchList(true);
    }));
    $('f-acc').addEventListener('change', (e) => { f.acc = e.target.value; fetchList(true); });
    $('f-cat').addEventListener('change', (e) => { f.cat = e.target.value; fetchList(true); });
  }

  function renderList() {
    const el = $('list'), sum = $('listsum');
    const rows = visible();
    if (listErr) { sum.textContent = ''; el.innerHTML = ''; el.appendChild(UI.errBox(listErr, () => fetchList(true))); return; }
    if (listBusy && !rows.length) { sum.textContent = ''; el.innerHTML = UI.skelRows(8); return; }
    if (totals) {
      const tr = totals.transferCount;
      sum.textContent = `แสดง ${rows.length} จาก ${f.src ? rows.length : totals.count} รายการ · รายจ่าย ${UI.moneyText(totals.expense)} · รายรับ ${UI.moneyText(totals.income)}${tr ? ` · โอน ${tr} รายการ (ไม่นับเป็นรายรับรายจ่าย)` : ''}`;
    }
    if (!rows.length) {
      const filtered = f.q || f.type !== 'all' || f.owner || f.review || f.acc || f.cat || f.src;
      el.innerHTML = `<div class="empty" style="margin-top:12px">${filtered ? 'ไม่พบรายการที่ตรงกับตัวกรอง ลองลบคำค้นหรือกด "ทั้งหมด"' : 'ยังไม่มีรายการ พิมพ์ "ข้าว 120" หรือส่งรูปสลิปในแชท LINE'}</div>`;
      return;
    }
    const days = [...new Set(rows.map((t) => t.date))];
    el.innerHTML = days.map((d) => {
      const dr = rows.filter((t) => t.date === d);
      const de = FM.sum(dr.filter((t) => t.type === 'expense'), (t) => t.amount);
      return `<div class="ghead"><span>${UI.dateLong(d)}</span><span class="day-sum">${de ? `ใช้ ${UI.money(de)}` : ''}</span></div>
        <div class="rows">${dr.map((t) => {
          const what = t.type === 'transfer' ? `โอน · ${esc(an(t.account))} → ${esc(an(t.to))}` : `${esc(cn(t.category))} · ${esc(an(t.account))}${t.time ? ' · ' + esc(t.time) : ''}`;
          const tag = t.needsReview ? '<span class="pill warn">โปรดตรวจ</span>' : t.source === 'statement' ? '<span class="t2">จากใบแจ้งหนี้</span>' : t.installment ? `<span class="t2">งวด ${esc(t.installment[1])}${t.installmentTotal ? '/' + esc(t.installmentTotal) : ''}</span>` : '';
          return `<button type="button" class="row" data-id="${esc(t.id)}" aria-selected="${t.id === selected}">${UI.av(t.owner)}<span class="grow"><span class="t1">${esc(FM.txTitle(t))}</span><span class="t2">${what}</span></span><span class="end">${amountCell(t)}${tag}</span></button>`;
        }).join('')}</div>`;
    }).join('') + (next && !f.src ? '<div class="load-more"><button class="btn" type="button" id="more">โหลดเพิ่ม</button></div>' : '');
    el.querySelectorAll('button.row').forEach((b) => b.addEventListener('click', () => select(b.dataset.id, true)));
    const more = $('more'); if (more) more.addEventListener('click', () => { more.disabled = true; fetchList(false); });
  }

  /* ---------- รายละเอียด (tx.get) ---------- */
  async function loadDetail(id) {
    selected = id; D = null; dErr = ''; dState = 'loading'; renderDetail();
    try { D = await FMApi.call('tx.get', { tx_id: id }); dState = 'idle'; }
    catch (e) { if (selected !== id) return; dState = e && e.code === 'NOT_FOUND' ? 'gone' : 'error'; dErr = (e && e.message) || 'โหลดรายการไม่สำเร็จ'; }
    if (selected !== id) return;
    renderDetail();
  }
  function select(id, push) {
    document.querySelectorAll('#list button.row').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.id === id)));
    loadDetail(id);
    if (push) { main.classList.add('show-detail'); history.replaceState(null, '', `?tx=${encodeURIComponent(id)}${location.hash}`); if (window.matchMedia('(max-width: 1023px)').matches) window.scrollTo(0, 0); }
  }

  const AF = { type: 'ประเภท', amount: 'จำนวนเงิน', date: 'วันที่', time: 'เวลา', account_id: 'บัญชี', to_account_id: 'ไปบัญชี', category_id: 'หมวด', owner: 'ของใคร', merchant: 'รายการ', note: 'โน้ต', needs_review: 'ตรวจแล้ว' };
  const TYPE = { expense: 'รายจ่าย', income: 'รายรับ', transfer: 'โอน' };
  function auditVal(k, v) {
    if (v == null || v === '') return '—';
    if (k === 'owner') return UI.who(v);
    if (k === 'account_id' || k === 'to_account_id') return an(v);
    if (k === 'category_id') return cn(v);
    if (k === 'type') return TYPE[v] || v;
    if (k === 'needs_review') return v === true || v === 'TRUE' || v === 'true' ? 'ใช่' : 'ไม่ใช่';
    const s = String(v); return s.length > 28 ? s.slice(0, 28) + '…' : s;
  }
  function auditText(a, t) {
    const AFL = t && t.merchantIsItem === false ? Object.assign({}, AF, { merchant: 'ร้าน/ผู้รับ' }) : AF; // สลิปที่ merchant เป็นชื่อร้านบนเอกสาร
    if (a.action === 'create') return 'สร้างรายการ';
    if (a.action === 'delete') return 'ลบรายการ';
    if (a.action === 'update' && a.after && typeof a.after === 'object') {
      const ks = Object.keys(a.after).filter((k) => AFL[k]);
      if (ks.length) return ks.slice(0, 3).map((k) => `${AFL[k]}: ${auditVal(k, a.before ? a.before[k] : '')} → ${auditVal(k, a.after[k])}`).join(' · ') + (ks.length > 3 ? ` และอีก ${ks.length - 3}` : '');
    }
    return a.what || a.action || '';
  }
  const auditBy = (a) => (FM.people[a.by] ? UI.who(a.by) : 'ระบบ');
  const auditAv = (a) => (FM.people[a.by] ? UI.av(a.by) : '<span class="av" style="background:var(--raised);color:var(--muted)">ร</span>');

  function linkRows(t, L) {
    const out = [];
    if (L.recurring) { const r = FM.rec(L.recurring.recurring_id); out.push(['รายการประจำ', `จับคู่กับ ${esc(r ? r.name : L.recurring.recurring_id)} ${UI.monthLong(L.recurring.period)}`]); }
    if (L.installment) { const p = L.installment; out.push(['ผ่อน', `${esc(p.name)} งวด ${esc(t.installment ? t.installment[1] : '')}/${esc(p.periods)} · ลงอัตโนมัติวันตัดรอบ`]); }
    if (L.statementLine) {
      const st = FM.statements.find((s) => s.id === L.statementLine.statementId);
      out.push(['ที่มา', `เพิ่มจากใบแจ้งหนี้ ${esc(st ? `${an(st.card)} รอบ ${UI.dayMonth(st.date)}` : L.statementLine.statementId)}`]);
      if (t.mismatch) out.push(['ใบแจ้งหนี้', `ยอดไม่ตรง: ใบแจ้งหนี้ ${UI.moneyText(L.statementLine.line.amount)} · ในระบบ ${UI.moneyText(t.amount)} <a class="link" href="cards.html#review">ตรวจ</a>`]);
    }
    return out;
  }

  function renderDetail() {
    const el = $('detail');
    if (dState === 'loading') { el.innerHTML = `<div class="card-head"><h2>${UI.skel('160px', 16)}</h2></div><div class="kpi">${UI.skel('140px', 24)}</div><p class="subline">${UI.skel('240px', 14)}</p>${UI.skelRows(4, false)}`; return; }
    if (dState === 'gone') { el.innerHTML = '<div class="empty">รายการนี้ถูกลบแล้ว หรือไม่พบรายการ</div>'; return; }
    if (dState === 'error') { el.innerHTML = ''; el.appendChild(UI.errBox(dErr, () => loadDetail(selected))); return; }
    if (!D) { el.innerHTML = '<div class="empty">เลือกรายการทางซ้ายเพื่อดูและแก้ไข</div>'; return; }
    const t = D.tx, L = D.links || {};
    const links = linkRows(t, L);
    const isT = t.type === 'transfer', locked = isAdjust(t);
    const conf = t.confidence != null ? ` (ความมั่นใจ ${Math.round(t.confidence * 100)}%)` : '';
    el.innerHTML = `<div class="card-head"><button class="btn ghost sm back" type="button" id="back">${UI.icon.back}กลับ</button><h2>${esc(FM.txTitle(t))}</h2><span class="meta">${esc(t.id)}</span></div>
      <div class="kpi">${amountCell(t)}</div>
      <p class="subline">${UI.dateLong(t.date)}${t.time ? ' ' + esc(t.time) : ''} · ${esc(UI.ownerLine(t.owner))}${t.isRefund ? ' · คืนเงิน' : ''}</p>
      ${t.needsReview ? `<div class="notice" style="margin-top:12px">AI ไม่แน่ใจ${conf}${t.note ? ' ' + esc(t.note) : ''} ตรวจหมวด บัญชี และของใคร แล้วกดบันทึก</div>` : ''}
      ${links.length ? `<div style="margin-top:12px">${links.map(([k, v]) => `<div class="kv"><span class="muted">${k}</span><span style="text-align:right">${v}</span></div>`).join('')}</div>` : ''}
      <div id="conflict"></div>
      ${locked ? '<div class="detail-sec"><div class="notice">รายการปรับยอดแก้หรือลบไม่ได้ ถ้ายอดไม่ตรงให้ปรับยอดใหม่ที่ ตั้งค่า &gt; บัญชีและบัตร</div></div>' : `<form class="detail-sec" id="edit" novalidate>
        <h3>แก้ไข</h3>
        <div class="form-grid">
          <div class="field full"><span class="flabel">ประเภท</span>${t.isRefund ? '<span class="muted">คืนเงิน (รายจ่ายติดลบ) เปลี่ยนประเภทไม่ได้</span>' : UI.seg('etype', [['expense', 'รายจ่าย'], ['income', 'รายรับ'], ['transfer', 'โอน']], t.type, 'full')}</div>
          <div class="field"><label for="e-amt">จำนวนเงิน (฿)</label><input class="input num" id="e-amt" inputmode="decimal" autocomplete="off" value="${t.isRefund ? '−' : ''}${UI.n2(t.amount)}"></div>
          <div class="field"><label for="e-date">วันที่</label><input class="input" id="e-date" type="date" value="${esc(t.date)}" min="${esc(FM.meta.goLive)}"></div>
          <div class="field"><label for="e-acc" id="e-acc-l">${isT ? 'จากบัญชี' : 'บัญชี'}</label><select class="input" id="e-acc"></select></div>
          <div class="field" id="e-cat-wrap"${isT ? ' hidden' : ''}><label for="e-cat">หมวด</label><select class="input" id="e-cat"></select></div>
          <div class="field" id="e-to-wrap"${isT ? '' : ' hidden'}><label for="e-to">ไปบัญชี</label><select class="input" id="e-to"></select></div>
          <div class="field full"><span class="flabel">ของใคร</span>${UI.seg('eowner', FM.owners.map((o) => [o, UI.who(o)]), t.owner, 'full')}</div>
          <div class="field"><label for="e-mer">${esc(FM.merchantLabel(t))}</label><input class="input" id="e-mer" maxlength="200" value="${esc(t.merchant)}"></div>
          <div class="field"><label for="e-time">เวลา</label><input class="input" id="e-time" type="time" value="${esc(t.time)}"></div>
          <div class="field full"><label for="e-note">โน้ต</label><textarea class="input" id="e-note" maxlength="500">${esc(t.note)}</textarea></div>
        </div>
        <p class="form-msg" id="e-msg" role="alert"></p>
        <div class="form-actions"><button class="btn danger left" type="button" id="del">ลบรายการ</button><button class="btn ghost" type="button" id="cancel">ยกเลิก</button><button class="btn primary" type="submit" id="save">บันทึก</button></div>
      </form>`}
      <div class="detail-sec"><h3>รูปบิล / สลิป</h3><div id="att"></div></div>
      <div class="detail-sec audit"><h3>ประวัติการแก้ไข</h3><div class="rows ruled">${(D.audit || []).slice().reverse().map((a) => `<div class="row">${auditAv(a)}<span class="grow"><span class="t1">${esc(auditText(a, t))}</span><span class="t2">${esc(auditBy(a))} · ${esc(chName[a.ch] || srcName[t.source] || a.ch || '')}</span></span><span class="end"><span class="t2">${UI.date(String(a.at).slice(0, 10), { noYear: true })} ${esc(String(a.at).slice(11, 16))}</span></span></div>`).join('') || '<div class="empty">ยังไม่มีประวัติ</div>'}</div></div>`;
    $('back').addEventListener('click', () => { main.classList.remove('show-detail'); history.replaceState(null, '', location.pathname + location.hash); });
    renderAttachment(t);
    if (!locked) bindEdit(t);
  }

  function bindEdit(t) {
    const form = $('edit');
    const type = () => (t.isRefund ? 'expense' : UI.segVal(form, 'etype') || t.type);
    const fill = (first) => {
      const ty = type();
      $('e-acc').innerHTML = UI.accountOptions(first ? t.account : $('e-acc').value, (a) => (ty === 'income' ? a.type !== 'credit_card' || a.id === t.account : true));
      $('e-acc-l').textContent = ty === 'transfer' ? 'จากบัญชี' : 'บัญชี';
      $('e-cat-wrap').hidden = ty === 'transfer'; $('e-to-wrap').hidden = ty !== 'transfer';
      if (ty !== 'transfer') $('e-cat').innerHTML = UI.categoryOptions(ty, first ? t.category : $('e-cat').value) || '<option value="">ยังไม่มีหมวด</option>';
      else { const from = $('e-acc').value; $('e-to').innerHTML = UI.accountOptions(first ? t.to : $('e-to').value, (a) => a.id !== from); }
    };
    fill(true);
    const seg = form.querySelector('[data-seg="etype"]');
    if (seg) seg.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; b.parentElement.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); fill(false); });
    $('e-acc').addEventListener('change', () => { if (type() === 'transfer') fill(false); });
    $('cancel').addEventListener('click', renderDetail);
    form.addEventListener('submit', (e) => { e.preventDefault(); save(t); });
    $('del').addEventListener('click', () => remove(t));
  }

  async function save(t) {
    const form = $('edit'), msg = $('e-msg');
    const ty = t.isRefund ? 'expense' : UI.segVal(form, 'etype') || t.type;
    const cur = { type: ty, amount: $('e-amt').value, date: $('e-date').value, account: $('e-acc').value, to: $('e-to').value, category: $('e-cat').value, merchant: $('e-mer').value.trim(), note: $('e-note').value.trim(), isRefund: t.isRefund };
    UI.clearErrors(form);
    const errs = FM.checkTx(cur, { goLive: FM.meta.goLive, fmtDate: (x) => UI.date(x) });
    const map = { amount: 'e-amt', date: 'e-date', account: 'e-acc', to: 'e-to', category: 'e-cat', merchant: 'e-mer', note: 'e-note' };
    Object.keys(errs).forEach((k) => UI.fieldError(map[k], errs[k]));
    if (Object.keys(errs).length) { const first = form.querySelector('[aria-invalid]'); if (first) first.focus(); return; }
    const amount = FM.parseAmount(cur.amount);
    const owner = UI.segVal(form, 'eowner') || t.owner;
    const time = $('e-time').value;
    const patch = {};
    if (ty !== t.type) patch.type = ty;
    if (amount !== t.amount) patch.amount = amount;
    if (cur.date !== t.date) patch.date = cur.date;
    if (time !== (t.time || '')) patch.time = time;
    if (cur.account !== t.account) patch.account_id = cur.account;
    if (ty === 'transfer') { if (cur.to !== t.to || ty !== t.type) patch.to_account_id = cur.to; if (t.category) patch.category_id = ''; }
    else { if (cur.category !== t.category) patch.category_id = cur.category; if (t.to) patch.to_account_id = ''; }
    if (owner !== t.owner) patch.owner = owner;
    if (cur.merchant !== (t.merchant || '')) patch.merchant = cur.merchant;
    if (cur.note !== (t.note || '')) patch.note = cur.note;
    if (t.needsReview) patch.needs_review = false; // กดบันทึก = ตรวจแล้ว
    if (!Object.keys(patch).length) { UI.toast('ไม่มีการเปลี่ยนแปลง'); return; }
    let conflict = false;
    const r = await UI.run($('save'), msg, async () => {
      try { return await FMApi.call('tx.update', { tx_id: t.id, patch, updated_at: t.updatedAt }); }
      catch (e) { if (e && e.code === 'CONFLICT') conflict = true; throw e; }
    }, 'กำลังบันทึก…');
    if (conflict) {
      msg.textContent = '';
      const box = $('conflict'); box.innerHTML = '';
      const b = UI.el('button', { class: 'btn sm', type: 'button', text: 'โหลดใหม่' });
      b.addEventListener('click', () => loadDetail(t.id));
      let who = 'มีคนแก้รายการนี้ก่อน โหลดใหม่ก่อนแก้';
      try {
        const g = await FMApi.call('tx.get', { tx_id: t.id });
        who = FM.conflictText(g.audit);
      } catch (e) { /* ใช้ข้อความทั่วไป */ }
      box.appendChild(UI.el('div', { class: 'notice', style: 'margin-top:12px;display:flex;gap:12px;align-items:center;justify-content:space-between', role: 'alert' }, UI.el('span', { text: who }), b));
      return;
    }
    if (!r) return;
    UI.toast('บันทึกแล้ว');
    await Promise.all([fetchList(true).then(() => { renderChips(); renderFinding(); }), fetchReviewCount().then(renderChips), loadDetail(t.id)]);
    renderChips(); renderFinding();
  }

  // ลบแบบ optimistic: เอาแถวออกทันที แล้วส่ง tx.delete ตามหลัง; ล้มเหลว -> คืนแถว + แจ้งเตือน
  const pendingDel = new Set();
  window.addEventListener('beforeunload', (e) => { if (pendingDel.size) { e.preventDefault(); e.returnValue = ''; } });
  async function refreshAfter() {
    await Promise.all([fetchList(true), fetchReviewCount()]);
    renderChips(); renderFinding(); renderDetail();
  }
  async function remove(t) {
    if (pendingDel.has(t.id)) return;
    if (!(await UI.confirm('ลบรายการ', `ลบ "${FM.txTitle(t) === '—' ? t.id : FM.txTitle(t)} ${UI.moneyText(t.amount)}" ใช่ไหม รายการจะไม่ถูกนับในยอดและรายงาน`, 'ลบรายการ'))) return;
    if (pendingDel.has(t.id)) return;
    pendingDel.add(t.id);
    const idx = items.findIndex((x) => x.id === t.id);
    const row = idx >= 0 ? items[idx] : null;
    const prevTotals = totals;
    if (selected === t.id) { selected = ''; D = null; dState = 'idle'; main.classList.remove('show-detail'); history.replaceState(null, '', location.pathname + location.hash); }
    if (idx >= 0) items.splice(idx, 1);
    if (totals) totals = Object.assign({}, totals, { count: Math.max(0, totals.count - 1) });
    renderList(); renderFinding(); renderDetail();
    window.scrollTo(0, 0);
    UI.toast('ลบแล้ว');
    let failed = null;
    try { await FMApi.call('tx.delete', { tx_id: t.id }); } catch (e) { failed = e || new Error(''); }
    pendingDel.delete(t.id);
    if (failed) {
      if (failed.code === 'NOT_FOUND') { await refreshAfter(); return; } // ถูกลบไปแล้วจากที่อื่น
      if (row && !items.some((x) => x.id === t.id)) { items.splice(Math.min(idx, items.length), 0, row); if (prevTotals && totals) totals = Object.assign({}, totals, { count: totals.count + 1 }); }
      renderList(); renderFinding();
      UI.toast(`ลบรายการไม่สำเร็จ ${failed.message || 'กรุณาลองใหม่อีกครั้ง'} คืนรายการให้แล้วค่ะ`);
    }
    if (!pendingDel.size) await refreshAfter();
  }

  /* ---------- รูปแนบ ---------- */
  const thumbCache = new Map();
  function getThumb(id) {
    if (!thumbCache.has(id)) thumbCache.set(id, FMApi.call('attachment.get', { attachment_id: id, size: 'thumb' }).catch((e) => { thumbCache.delete(id); throw e; }));
    return thumbCache.get(id);
  }
  const isImg = (m) => /^image\/(png|jpe?g|gif|webp|svg\+xml)$/.test(String(m));
  function shotInto(box, id, retry) {
    box.textContent = 'กำลังโหลดรูป…';
    return getThumb(id).then((r) => {
      box.textContent = '';
      if (!isImg(r.mime)) { box.textContent = 'ไม่มีภาพตัวอย่าง'; return; }
      box.appendChild(UI.el('img', { alt: 'รูปแนบ', src: `data:${r.mime};base64,${r.base64}` }));
    }).catch((e) => {
      box.textContent = '';
      box.appendChild(UI.el('span', { text: `โหลดรูปไม่สำเร็จ${e && e.message ? ' · ' + e.message : ''} · ` }));
      const b = UI.el('button', { class: 'link', type: 'button', text: 'ลองอีกครั้ง' });
      b.addEventListener('click', (ev) => { ev.stopPropagation(); retry(); });
      box.appendChild(b);
    });
  }
  function renderAttachment(t) {
    const el = $('att');
    const id = t.attachmentId || (t.att && t.att.attachmentId);
    if (!id) { el.innerHTML = `<div class="empty">ไม่มีรูปแนบ บันทึกจาก ${esc(srcName[t.source] || t.source)}</div>`; return; }
    const box = UI.el('div', { class: 'shot detail-shot' });
    el.appendChild(box);
    const go = () => shotInto(box, id, go); go();
    const p = UI.el('p', { style: 'margin-top:8px' });
    const b = UI.el('button', { class: 'link', type: 'button', text: 'เปิดภาพเต็ม' });
    b.addEventListener('click', () => openFull(id, b));
    p.appendChild(b); el.appendChild(p);
  }
  // ภาพเต็ม: รูป -> <img>; PDF -> blob URL (URL.createObjectURL) ใน iframe + ลิงก์เปิด
  async function openFull(id, btn) {
    const r = await UI.run(btn, null, () => FMApi.call('attachment.get', { attachment_id: id, size: 'full' }));
    if (!r) return;
    const mime = String(r.mime);
    let dlg = $('viewer'); if (dlg) dlg.remove();
    dlg = UI.el('dialog', { class: 'viewer', id: 'viewer', 'aria-label': 'รูปบิลและสลิป' });
    const close = UI.el('button', { class: 'icon-btn', type: 'button', 'aria-label': 'ปิด' }); close.innerHTML = UI.icon.close;
    const body = UI.el('div', { class: 'viewer-body' });
    let url = '';
    if (isImg(mime) || mime === 'application/pdf') {
      url = URL.createObjectURL(UI.b64Blob(r.base64, mime));
      if (mime === 'application/pdf') {
        body.appendChild(UI.el('iframe', { src: url, title: 'ไฟล์ PDF' }));
        body.appendChild(UI.el('p', { style: 'margin-top:8px' }, UI.el('a', { class: 'link', href: url, target: '_blank', rel: 'noopener', text: 'เปิดไฟล์ในแท็บใหม่' })));
      } else body.appendChild(UI.el('img', { src: url, alt: 'รูปแนบ ขนาดเต็ม' }));
    } else body.appendChild(UI.el('div', { class: 'empty', text: 'เปิดไฟล์ชนิดนี้ในหน้านี้ไม่ได้' }));
    dlg.appendChild(UI.el('div', { class: 'sheet-head' }, UI.el('h2', { text: 'รูปบิล / สลิป' }), close));
    dlg.appendChild(body);
    document.body.appendChild(dlg);
    close.addEventListener('click', () => dlg.close());
    dlg.addEventListener('close', () => { if (url) URL.revokeObjectURL(url); dlg.remove(); });
    dlg.showModal();
  }

  /* ---------- P4 แกลเลอรี ---------- */
  let galMonth = '';
  let galSeq = 0;
  async function renderGallery() {
    const my = ++galSeq;
    if (!galMonth) galMonth = FM.meta.today.slice(0, 7);
    const title = $('gal-title'), box = $('gallery');
    title.textContent = `${UI.monthLong(galMonth)} · กำลังโหลด`;
    box.innerHTML = Array.from({ length: 6 }, () => '<div class="thumb"><div class="shot" style="height:180px"></div></div>').join('');
    let list; const txs = {};
    try {
      list = await FMApi.call('attachments.list', { month: galMonth });
      let cur = null, pages = 0;
      do {
        const r = await FMApi.call('tx.list', cur ? { from: galMonth + '-01', to: FM.monthEnd(galMonth + '-01'), cursor: cur } : { from: galMonth + '-01', to: FM.monthEnd(galMonth + '-01') });
        r.items.forEach((t) => { txs[t.id] = t; }); cur = r.nextCursor; pages++;
      } while (cur && pages < 8);
    } catch (e) { if (my !== galSeq) return; title.textContent = UI.monthLong(galMonth); box.innerHTML = ''; box.appendChild(UI.errBox((e && e.message) || 'โหลดรูปไม่สำเร็จ', renderGallery)); return; }
    if (my !== galSeq) return;
    title.textContent = `${UI.monthLong(galMonth)} · ${list.length} รูป`;
    if (!list.length) { box.innerHTML = '<div class="empty">ยังไม่มีรูปในเดือนนี้</div>'; return; }
    box.innerHTML = '';
    const q = []; let running = 0;
    const pump = () => { while (running < 3 && q.length) { const job = q.shift(); running++; job().then(() => { running--; pump(); }); } };
    list.forEach((a) => {
      const t = a.tx_id ? txs[a.tx_id] : null;
      const shot = UI.el('div', { class: 'shot' });
      const when = a.date || String(a.uploaded_at).slice(0, 10);
      const label = UI.el('span', {}, UI.el('span', { class: 't1', style: 'display:block', text: t ? FM.txTitle(t) : 'ไม่มีรายการผูก' }), UI.el('span', { class: 'small muted', text: t ? `${UI.date(t.date, { noYear: true })} · ${UI.moneyText(t.amount)}` : UI.date(when, { noYear: true }) }));
      const b = UI.el('button', { class: 'thumb', type: 'button' }, shot, label);
      b.addEventListener('click', () => { if (a.tx_id) { location.hash = '#list'; select(a.tx_id, true); } else openFull(a.attachment_id, b); });
      box.appendChild(b);
      const load = () => shotInto(shot, a.attachment_id, () => { q.push(load); pump(); });
      q.push(load);
    });
    pump();
  }
  function galNav(k) { galMonth = FM.addMonths(galMonth, k); renderGallery(); }

  /* ---------- เส้นทาง ---------- */
  function route() {
    const g = location.hash === '#gallery';
    $('view-list').hidden = g;
    $('view-gallery').hidden = !g;
    $('tab-list').setAttribute('aria-selected', String(!g));
    $('tab-gallery').setAttribute('aria-selected', String(g));
    if (g) renderGallery();
  }

  function skeleton() {
    $('finding').innerHTML = UI.skel('260px', 16);
    $('list').innerHTML = UI.skelRows(8);
    $('detail').innerHTML = `<div class="card-head"><h2>${UI.skel('160px', 16)}</h2></div>${UI.skelRows(4, false)}`;
  }

  async function afterLoad() {
    await Promise.all([fetchReviewCount(), fetchList(true)]);
    if (!selected) { const first = items.find((t) => t.needsReview) || items[0]; selected = first ? first.id : ''; } else main.classList.add('show-detail');
  }

  function render() {
    $('search-ico').outerHTML = UI.icon.search;
    renderChips(); renderList(); renderFinding();
    if (selected) loadDetail(selected); else renderDetail();
    $('foot').innerHTML = UI.foot();
    let timer;
    $('q').addEventListener('input', (e) => { clearTimeout(timer); timer = setTimeout(() => { f.q = e.target.value.trim(); fetchList(true); }, 300); });
    window.addEventListener('hashchange', route);
    $('prev-m').addEventListener('click', () => galNav(-1));
    $('next-m').addEventListener('click', () => galNav(1));
    route();
  }
  UI.onChanged = async () => { await Promise.all([fetchReviewCount(), fetchList(true)]); renderChips(); renderFinding(); };

  UI.boot({ key: 'tx', skeleton, afterLoad, render });
})();
