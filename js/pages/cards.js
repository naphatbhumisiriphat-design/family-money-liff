/* Family Money — P5 บัตรเครดิตและผ่อน (cards.html)
   bootstrap (บัตร/ใบแจ้งหนี้/ผ่อน) + statements.pendingReview/resolve + installments.upsert + onboarding.get/confirm
   ทุกข้อความที่มาจากข้อมูลผ่าน esc() หรือ textContent เสมอ */
(function () {
  'use strict';
  const esc = UI.esc;
  const $ = (id) => document.getElementById(id);
  let pending = [];
  let loadErr = '';
  const cn = (id) => (FM.cat(id) || {}).name || '—';
  const an = (id) => (FM.acc(id) || {}).name || '—';
  const today = () => FM.meta.today;
  const latest = (id) => FM.statements.filter((s) => s.card === id).sort((a, b) => (a.date < b.date ? 1 : -1))[0];
  const paidAfter = (s) => s.bankTotal != null && FM.live().some((t) => t.type === 'transfer' && t.to === s.card && t.date >= s.date && t.amount >= s.bankTotal);
  const lastClose = (c) => { const t = today(); const d = +t.slice(8); const ym = d >= c.statementDay ? t.slice(0, 7) : FM.addMonths(t.slice(0, 7), -1); return `${ym}-${String(c.statementDay).padStart(2, '0')}`; };
  const nextDue = (c) => { const s = latest(c.id); return s && s.due && s.bankTotal != null && !paidAfter(s) && s.due >= today() ? s : null; };
  const money = (v, o) => (v == null ? '<span class="muted">—</span>' : UI.money(v, o));

  async function loadPending() { pending = await FMApi.call('statements.pendingReview', {}); }
  async function reload() {
    loadErr = '';
    try { FM.load(await FMApi.call('app.bootstrap', {})); await loadPending(); } catch (e) { loadErr = (e && e.message) || 'โหลดข้อมูลไม่สำเร็จ'; }
    renderAll();
  }
  UI.onChanged = reload;

  function renderFinding(cards) {
    const parts = [];
    cards.forEach((c) => {
      const s = nextDue(c);
      if (s) parts.push(`${esc(c.name)} รอบ ${UI.dayMonth(s.date)} ต้องจ่าย <b>${UI.moneyText(s.bankTotal)}</b> ภายใน ${UI.date(s.due, { day: true })} (อีก ${UI.diffDays(today(), s.due)} วัน)`);
    });
    cards.forEach((c) => { const lc = lastClose(c); const s = latest(c.id); if (lc === today() && (!s || s.date < lc)) parts.push(`${esc(c.name)} ตัดรอบวันนี้ ส่งภาพหน้าจอใบแจ้งหนี้ในแชทเมื่อได้รับ`); });
    $('finding').innerHTML = parts.join(' · ');
  }

  function renderStrip(P, cards) {
    const limitTotal = FM.sum(cards, (c) => c.limit || 0), avail = FM.sum(cards, (c) => c.available);
    const plans = FM.installments.filter((p) => p.status === 'active').length;
    $('b-strip').innerHTML = `<div class="kstrip">
      <div><p class="label">หนี้บัตรรวม</p><div class="lead">${UI.money(P.debtTotal, { bold: true })}</div><p class="subline">${cards.length} ใบ ณ ${UI.date(today())} · หักในเงินสุทธิแล้ว</p></div>
      <div><p class="label">ผ่อนที่ยังไม่ถึงงวด</p><div class="kpi" style="margin-top:4px">${UI.money(P.instPending, { bold: true })}</div><p class="subline">${plans} แผน · ไม่หักในเงินสุทธิ</p></div>
      <div><p class="label">วงเงินคงเหลือรวม</p><div class="kpi" style="margin-top:4px">~${UI.money(avail, { bold: true })}</div><p class="subline">จากวงเงิน ${UI.moneyText(limitTotal)} · ประมาณการ</p></div></div>`;
  }

  function cardHtml(c) {
    const lim = c.limit || 0;
    const pct = (v) => (lim ? Math.max(0, Math.min(100, (v / lim) * 100)).toFixed(2) : '0');
    const s = latest(c.id);
    const lc = lastClose(c);
    const pend = pending.filter((p) => p.statement && p.statement.card === c.id && p.kind !== 'confirm_onboarding_card').length;
    const stRow = s && s.date >= lc
      ? `<div class="row"><span class="grow"><span class="t1">ใบแจ้งหนี้รอบ ${UI.date(s.date)}</span><span class="t2">ส่งเมื่อ ${s.received ? UI.date(s.received.slice(0, 10), { noYear: true }) : '—'} โดย${esc(UI.who(s.by))} · ${esc(s.pages)} หน้า</span></span><span class="end">${money(s.bankTotal)}${pend ? `<span class="pill warn">รอยืนยัน ${pend}</span>` : '<span class="pill pos">ตรวจครบ</span>'}</span></div>`
      : `<div class="row"><span class="grow"><span class="t1">ใบแจ้งหนี้รอบ ${UI.date(lc)}</span><span class="t2">${lc === today() ? 'ตัดรอบวันนี้ ' : ''}ส่งภาพหน้าจอทีละหน้าในแชท แล้วพิมพ์ "จบ"</span></span><span class="end"><span class="muted">—</span><span class="pill">ยังไม่ส่ง</span></span></div>`;
    let prev = '';
    if (s && s.due) {
      prev = s.date < lc ? `<div class="row"><span class="grow"><span class="t1">รอบก่อน ${UI.date(s.date)}${s.onboarding ? ' (ตั้งค่าเริ่มต้น)' : ''}</span><span class="t2">${paidAfter(s) ? 'จ่ายแล้ว' : 'ยังไม่จ่าย'} · ครบกำหนด ${UI.date(s.due, { noYear: true })}</span></span><span class="end">${money(s.bankTotal)}</span></div>`
        : `<div class="row"><span class="grow"><span class="t1">ครบกำหนดชำระ ${UI.date(s.due, { day: true })}</span><span class="t2">${paidAfter(s) ? 'จ่ายแล้ว' : `อีก ${UI.diffDays(today(), s.due)} วัน · ส่งสลิปเมื่อจ่ายแล้ว`}</span></span><span class="end">${money(s.bankTotal)}</span></div>`;
    }
    const n = FM.live().filter((t) => t.account === c.id && t.type === 'expense').length;
    return `<div class="card-head"><h2 style="display:flex;align-items:center;gap:8px">${UI.av(c.owner)}${esc(c.name)}</h2><span class="meta">${c.hint ? `บัตรลงท้าย ${esc(c.hint)}` : ''}</span></div>
      <div class="kpi">${UI.money(c.value, { bold: true })}</div>
      <p class="subline">หนี้ปัจจุบัน · ตัดรอบทุกวันที่ ${esc(c.statementDay)} · ครบกำหนดวันที่ ${esc(c.dueDay)}</p>
      <div style="margin-top:16px" role="img" aria-label="ใช้วงเงิน ${UI.n2(c.value + c.instPending)} จาก ${UI.n2(lim)} บาท">
        <div class="track"><span class="debt" style="width:${pct(c.value)}%"></span>${c.instPending ? `<span class="committed" style="width:${pct(c.instPending)}%"></span>` : ''}</div>
        <div class="ends"><span>0</span><span>วงเงิน ${UI.moneyText(lim)}</span></div>
      </div>
      <div class="track-legend">
        <div><span class="t2"><span class="sw" style="background:var(--hue)"></span>หนี้</span>${UI.money(c.value)}</div>
        <div><span class="t2"><span class="sw" style="background:var(--chart-2)"></span>ผ่อนรอเรียกเก็บ</span>${UI.money(c.instPending, { cls: c.instPending === 0 ? 'muted' : '' })}</div>
        <div><span class="t2"><span class="sw" style="background:var(--raised);box-shadow:inset 0 0 0 1px var(--control)"></span>ใช้ได้อีก (ประมาณ)</span>${UI.money(c.available)}</div>
      </div>
      <p class="small muted" style="margin-top:8px">ประมาณการ อาจต่างจากแอปธนาคารเล็กน้อย (เช่น รายการที่ยังไม่ลงบัญชี)</p>
      <div class="rows ruled" style="margin-top:8px">${stRow}${prev}</div>
      <div class="card-foot"><span class="small muted">${n} รายการรูดบัตรใน ${UI.MS[+today().slice(5, 7) - 1]}</span><a class="link" href="transactions.html?acc=${encodeURIComponent(c.id)}">ดูรายการบัตรนี้</a></div>`;
  }

  function renderCards(cards) {
    document.querySelectorAll('.c-card').forEach((n) => n.remove());
    const anchor = $('b-review');
    if (!cards.length) {
      const e = UI.el('section', { class: 'card s12 c-card' }); e.innerHTML = '<div class="empty">เพิ่มบัตรโดยส่งภาพหน้าจอใบแจ้งหนี้ล่าสุดในแชท แล้วพิมพ์ "จบ"</div>';
      anchor.before(e); return;
    }
    cards.forEach((c) => { const s = UI.el('section', { class: 'card s6 c-card', id: c.id, 'aria-label': c.name }); s.innerHTML = cardHtml(c); anchor.before(s); });
  }

  /* ---------- รอตรวจ ---------- */
  const CHOICE_LABEL = {
    confirm_mismatch: { use: 'ใช้ยอดใบแจ้งหนี้', keep: 'คงยอดเดิม', new: 'คนละรายการ เพิ่มใหม่' },
    confirm_inst_diff: { use: 'ใช้ยอดใบแจ้งหนี้', keep: 'คงยอดเดิม' },
    confirm_installment: { ok: 'เพิ่มแผนผ่อน', no: 'ไม่ใช่ผ่อน' },
    confirm_inst_unknown: { expense: 'บันทึกเป็นรายจ่าย', skip: 'ข้าม' },
  };
  function renderReview() {
    const el = $('b-review');
    const head = `<div class="card-head"><h2>รอตรวจจากใบแจ้งหนี้</h2><span class="meta">${pending.length} รายการ</span></div>`;
    const items = pending.map((p) => {
      const pl = p.payload || {};
      let body;
      if ((p.kind === 'confirm_mismatch' || p.kind === 'confirm_inst_diff') && p.tx && p.line) {
        const d = FM.sum([p.line.amount, -p.tx.amount]);
        body = `<p><b style="font-weight:500">${esc(p.tx.merchant)}</b> <span class="muted">· ${esc(an(p.tx.account))} · ${UI.date(p.line.date || p.tx.date)}</span></p>
          <div class="kv"><span class="muted">ใบแจ้งหนี้ "${esc(p.line.desc)}"</span>${UI.money(p.line.amount)}</div>
          <div class="kv"><span class="muted">ที่บันทึกไว้ <a class="link" href="transactions.html?tx=${encodeURIComponent(p.tx.id)}">ดูรายการ</a></span>${UI.money(p.tx.amount)}</div>
          <div class="kv"><span class="muted">ต่างกัน</span>${UI.money(d, { sign: true })}</div>`;
      } else if (p.kind === 'confirm_installment') {
        body = `<p><b style="font-weight:500">${esc(pl.name || 'แผนผ่อนใหม่')}</b> <span class="muted">· ${esc(an(pl.card_account_id))}</span></p>
          <div class="kv"><span class="muted">ต่องวด</span>${UI.money(Number(pl.monthly_amount) || 0)}</div>
          <div class="kv"><span class="muted">งวด</span><span class="num">${esc(pl.installment_no || '')}/${esc(pl.periods_total)}</span></div>
          <p class="small muted">พบในใบแจ้งหนี้ ยังไม่มีแผนผ่อนนี้ในระบบ</p>`;
      } else if (p.kind === 'confirm_inst_unknown') {
        body = `<p><b style="font-weight:500">${esc(pl.description || (p.line && p.line.desc) || 'รายการผ่อน')}</b> <span class="muted">· ${esc(an(pl.card_account_id))} · ${UI.date(pl.date || (p.line && p.line.date))}</span></p>
          <div class="kv"><span class="muted">ยอดในใบแจ้งหนี้</span>${UI.money(Number(pl.line_amount) || 0)}</div>
          <p class="small muted">รายการผ่อนที่ไม่ทราบจำนวนงวด บันทึกเป็นรายจ่ายเพื่อให้หนี้บัตรตรง หรือข้ามถ้าไม่ใช่</p>`;
      } else if (p.kind === 'confirm_onboarding_card') {
        body = `<p><b style="font-weight:500">บัตรใหม่ ${esc(pl.card_name || pl.issuer || '')}</b> <span class="muted">· ลงท้าย ${esc(pl.card_last4 || '—')}</span></p>
          <div class="kv"><span class="muted">ยอดหนี้ตามใบแจ้งหนี้</span>${money(pl.total_balance === '' ? null : Number(pl.total_balance))}</div>
          <div class="btns"><button class="btn primary sm" type="button" data-onb="${esc(p.action_id)}">ตรวจและยืนยันบัตร</button></div>`;
      } else body = `<p>${esc(p.kind)}</p>`;
      const labels = CHOICE_LABEL[p.kind];
      const btns = labels ? `<div class="btns">${(p.choices || Object.keys(labels)).filter((c) => labels[c]).map((c, i) => `<button class="btn ${i === 0 ? 'primary' : p.kind === 'confirm_mismatch' && c === 'new' ? 'ghost' : ''} sm" type="button" data-r="${esc(c)}" data-pa="${esc(p.action_id)}">${esc(labels[c])}</button>`).join('')}</div>` : '';
      return `<div class="mm">${body}${btns}</div>`;
    }).join('');
    const withLines = FM.statements.filter((s) => s.lines && s.lines.length).sort((a, b) => (a.date < b.date ? 1 : -1))[0];
    let sumHtml = '';
    if (withLines) {
      const count = (m) => withLines.lines.filter((l) => l.match === m);
      const added = count('added'), pre = count('ignored_pre_golive');
      const kv = (k, n, v) => `<div class="kv"><span class="muted">${k}</span><span>${n} รายการ${v != null ? ` · ${UI.money(v)}` : ''}</span></div>`;
      sumHtml = `<div class="ghead"><span>ผลตรวจ ${esc(an(withLines.card))} รอบ ${UI.date(withLines.date)}</span><span class="small">${esc(withLines.pages)} หน้า</span></div>
        <div style="padding-top:8px">${kv('ตรงกับที่บันทึกแล้ว', count('matched').length)}${kv('เพิ่มใหม่จากใบแจ้งหนี้', added.length, FM.sum(added, (l) => l.amount))}${kv('งวดผ่อนตรงกับแผน', count('installment_ok').length)}${kv('ก่อนวันเริ่มนับ (ปรับยอดแล้ว)', pre.length, FM.sum(pre, (l) => l.amount))}</div>`;
    }
    el.innerHTML = head + (items || '<div class="empty">ไม่มีรายการรอตรวจ ใบแจ้งหนี้ที่ส่งมาตรวจครบแล้ว</div>') + sumHtml + '<div id="rv-msg" class="form-msg" role="alert"></div>';
    el.querySelectorAll('[data-r]').forEach((b) => b.addEventListener('click', async () => {
      const sibs = [...el.querySelectorAll('[data-r]')].filter((x) => x !== b && x.dataset.pa === b.dataset.pa && !x.disabled); // ปุ่มตัวเลือกอื่นของคำถามเดียวกัน: ปิดระหว่างรอ กันกดสองทาง
      sibs.forEach((x) => { x.disabled = true; });
      const ok = await UI.run(b, $('rv-msg'), async () => { const r = await FMApi.call('statements.resolve', { action_id: b.dataset.pa, choice: b.dataset.r }); return r || true; });
      sibs.forEach((x) => { if (x.isConnected) x.disabled = false; });
      if (!ok) return;
      UI.toast((ok && ok.message) || 'บันทึกแล้ว');
      await reload();
    }));
    el.querySelectorAll('[data-onb]').forEach((b) => b.addEventListener('click', () => openOnboarding(b.dataset.onb)));
  }

  /* ---------- ผ่อน ---------- */
  function renderInst() {
    const el = $('b-inst');
    const plans = FM.installments.filter((p) => p.status === 'active').map((p) => ({ p, s: FM.installmentState(p) }));
    const bar = (p, s) => `<span class="periods" style="--n:${p.periods}" aria-hidden="true">${Array.from({ length: p.periods }, (_, i) => `<i class="${i < s.posted ? 'on' : ''}"></i>`).join('')}</span>`;
    const endLabel = (p) => { const e = p.endMonth || FM.addMonths(p.startMonth, p.periods - 1); return `${UI.MS[+e.slice(5) - 1]} ${e.slice(0, 4)}`; };
    const edit = (p) => `<button class="link" type="button" data-edit="${esc(p.id)}">แก้ไข</button>`;
    const table = `<table class="hide-phone"><thead><tr><th>แผน</th><th class="n">ต่องวด</th><th>งวด</th><th class="n">เหลือ</th><th class="n">ยอดคงค้าง</th><th></th></tr></thead><tbody>${plans.map(({ p, s }) => `<tr>
      <td>${esc(p.name)}<span class="t2">${esc(an(p.card))} · ${esc(cn(p.category))} · ${p.interest === 'zero' ? 'ผ่อน 0%' : 'มีดอกเบี้ย'}</span></td>
      <td class="n">${UI.money(p.monthly)}</td>
      <td>${bar(p, s)}<span class="t2">งวดที่ ${s.posted}/${p.periods} ลงแล้ว</span></td>
      <td class="n">${s.left} งวด<span class="t2">ถึง ${endLabel(p)}</span></td>
      <td class="n">${UI.money(s.outstanding, { bold: true })}</td><td class="n">${edit(p)}</td></tr>`).join('')}</tbody></table>`;
    const list = `<div class="rows ruled only-phone">${plans.map(({ p, s }) => `<div class="row"><span class="grow"><span class="t1">${esc(p.name)}</span><span class="t2">${esc(an(p.card))} · ${UI.n2(p.monthly)} ฿/งวด · เหลือ ${s.left} งวด</span><span style="display:block;margin-top:6px">${bar(p, s)}</span></span><span class="end">${UI.money(s.outstanding, { bold: true })}<span class="t2">งวด ${s.posted}/${p.periods}</span>${edit(p)}</span></div>`).join('')}</div>`;
    const done = FM.installments.filter((p) => p.status === 'completed').length;
    const ym0 = today().slice(0, 7);
    const idx = (a, b) => { const [y1, m1] = a.split('-').map(Number), [y2, m2] = b.split('-').map(Number); return (y2 - y1) * 12 + (m2 - m1); };
    const next = [1, 2, 3].map((k) => {
      const ym = FM.addMonths(ym0, k);
      const due = plans.map(({ p }) => ({ p, no: idx(p.startMonth, ym) + 1 })).filter((x) => x.no > FM.installmentState(x.p).posted && x.no <= x.p.periods);
      return { ym, due, total: FM.sum(due, (x) => x.p.monthly) };
    });
    const upcoming = `<div class="ghead"><span>เรียกเก็บ 3 รอบถัดไป</span></div><div class="rows ruled">${next.map((n) => `<div class="row"><span class="grow"><span class="t1">${UI.monthLong(n.ym)}</span><span class="t2">${n.due.length ? n.due.map((x) => `${esc(x.p.name)} งวด ${x.no}/${x.p.periods} · ตัดรอบ ${esc((FM.acc(x.p.card) || {}).statementDay || '')} ${UI.MS[+n.ym.slice(5) - 1]}`).join(' · ') : 'ไม่มีงวดผ่อน'}</span></span><span class="end">${UI.money(n.total, { cls: n.total === 0 ? 'muted' : '' })}</span></div>`).join('')}</div>`;
    const P = FM.position(today());
    el.innerHTML = `<div class="card-head"><h2>ผ่อนอยู่</h2><span class="meta">ลงงวดอัตโนมัติวันตัดรอบ</span></div>${plans.length ? table + list + upcoming : '<div class="empty">ยังไม่มีแผนผ่อน กด "เพิ่มแผนผ่อน" หรือส่งใบแจ้งหนี้ที่มีรายการผ่อน</div>'}
      <div class="card-foot"><span class="small muted">รวมคงค้าง ${UI.moneyText(P.instPending)} · ผ่อนจบแล้ว ${done} แผน</span><button class="link" type="button" id="add-inst-2">เพิ่มแผนผ่อน</button></div>`;
    $('add-inst-2').addEventListener('click', () => openInst(null));
    el.querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', () => openInst(b.dataset.edit)));
  }

  /* ---------- sheet ผ่อน (เพิ่ม/แก้/ยกเลิก -> installments.upsert) ---------- */
  function openInst(id) {
    const p = id ? FM.installments.find((x) => x.id === id) : null;
    const d = UI.dialog('inst-sheet', p ? 'แก้ไขแผนผ่อน' : 'เพิ่มแผนผ่อน', `
      <p class="muted small" style="margin-bottom:16px">ระบบลงรายจ่ายทีละงวดในวันตัดรอบของบัตร ไม่ลงราคารวมเป็นก้อนเดียว</p>
      <div class="form-grid">
        <div class="field full"><label for="i-name">ชื่อสินค้า</label><input class="input" id="i-name" maxlength="100" placeholder="เช่น ทีวี 55 นิ้ว" value="${esc(p ? p.name : '')}"></div>
        <div class="field"><label for="i-card">บัตรที่ผ่อน</label><select class="input" id="i-card">${UI.accountOptions(p ? p.card : '', (a) => a.type === 'credit_card')}</select></div>
        <div class="field"><label for="i-cat">หมวด</label><select class="input" id="i-cat">${UI.categoryOptions('expense', p ? p.category : (FM.categories.find((c) => c.type === 'expense' && c.role !== 'other' && /ช้อป/.test(c.name)) || {}).id)}</select></div>
        <div class="field"><label for="i-mon">ยอดต่องวด (฿)</label><input class="input num" id="i-mon" inputmode="decimal" placeholder="0.00" value="${p ? UI.n2(p.monthly) : ''}"></div>
        <div class="field"><label for="i-n">จำนวนงวด</label><input class="input num" id="i-n" inputmode="numeric" placeholder="10" value="${p ? esc(p.periods) : ''}"></div>
        <div class="field"><label for="i-start">เดือนที่เรียกเก็บงวดแรก</label><input class="input" id="i-start" type="month" value="${esc(p ? p.startMonth : FM.addMonths(today().slice(0, 7), 1))}"></div>
        <div class="field"><label for="i-before">จ่ายไปแล้วก่อนใช้ระบบ (งวด)</label><input class="input num" id="i-before" inputmode="numeric" value="${p ? esc(p.before) : '0'}"><span class="hint">ไม่สร้างรายการย้อนหลังให้</span></div>
      </div>
      <p class="form-msg" id="i-msg" role="alert"></p>
      <div class="form-actions">${p ? '<button class="btn danger left" type="button" id="i-cancel">ยกเลิกแผน</button>' : ''}<button class="btn ghost" type="button" data-close>ปิด</button><button class="btn primary" type="submit" id="i-save">บันทึกแผน</button></div>`);
    const msg = d.querySelector('#i-msg');
    d.querySelector('form').addEventListener('submit', async (e) => {
      e.preventDefault(); UI.clearErrors(d);
      const name = d.querySelector('#i-name').value.trim(), mon = FM.parseAmount(d.querySelector('#i-mon').value);
      const n = Number(d.querySelector('#i-n').value), before = d.querySelector('#i-before').value === '' ? 0 : Number(d.querySelector('#i-before').value);
      const start = d.querySelector('#i-start').value, card = d.querySelector('#i-card').value, cat = d.querySelector('#i-cat').value;
      const errs = {};
      const nm = FM.checkName(name, 100); if (nm) errs['i-name'] = nm;
      if (!card) errs['i-card'] = 'เลือกบัตร';
      if (!cat) errs['i-cat'] = 'เลือกหมวด';
      if (!isFinite(mon) || mon <= 0) errs['i-mon'] = 'ยอดต่องวดต้องมากกว่า 0';
      if (!Number.isInteger(n) || n < 1) errs['i-n'] = 'จำนวนงวดต้องเป็นจำนวนเต็มตั้งแต่ 1';
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(start)) errs['i-start'] = 'เลือกเดือน';
      if (!Number.isInteger(before) || before < 0 || before > n) errs['i-before'] = 'ต้องเป็น 0 ถึงจำนวนงวด';
      Object.keys(errs).forEach((k) => UI.fieldError(k, errs[k]));
      if (Object.keys(errs).length) { const f = d.querySelector('[aria-invalid]'); if (f) f.focus(); return; }
      const par = { name, card_account_id: card, category_id: cat, monthly_amount: mon, periods_total: n, start_month: start, periods_before_tracking: before };
      if (p) par.installment_id = p.id;
      const ok = await UI.run(d.querySelector('#i-save'), msg, async () => { await FMApi.call('installments.upsert', par); return true; }, 'กำลังบันทึก…');
      if (!ok) return;
      d.close(); UI.toast('บันทึกแผนผ่อนแล้ว'); await reload();
    });
    const cb = d.querySelector('#i-cancel');
    if (cb) cb.addEventListener('click', async () => {
      if (!(await UI.confirm('ยกเลิกแผนผ่อน', `ยกเลิกแผนผ่อน "${p.name}" ใช่ไหม ระบบจะไม่ลงงวดต่อไปอีก`, 'ยกเลิกแผน'))) return;
      const ok = await UI.run(cb, msg, async () => { await FMApi.call('installments.upsert', { installment_id: p.id, status: 'cancelled' }); return true; }, 'กำลังยกเลิก…');
      if (!ok) return;
      d.close(); UI.toast('ยกเลิกแผนแล้ว'); await reload();
    });
    d.showModal();
  }

  /* ---------- #onboarding?pa= : ตรวจ/แก้ข้อมูลบัตรใหม่ แล้วยืนยัน ---------- */
  async function openOnboarding(paId) {
    let pl;
    try { pl = await FMApi.call('onboarding.get', { action_id: paId }); } catch (e) { UI.toast((e && e.message) || 'เปิดรายการไม่ได้'); return; }
    const d = UI.dialog('onb-sheet', 'ยืนยันบัตรใหม่', `
      <p class="muted small" style="margin-bottom:16px">AI อ่านจากใบแจ้งหนี้ ตรวจและแก้ให้ถูกต้องก่อนยืนยัน ยอดหนี้ตั้งต้น ${pl.total_balance === '' || pl.total_balance == null ? '—' : UI.moneyText(Number(pl.total_balance))} (รอบ ${pl.statement_date ? UI.date(pl.statement_date) : '—'})</p>
      <div class="form-grid">
        <div class="field"><label for="o-issuer">ผู้ออกบัตร</label><input class="input" id="o-issuer" maxlength="60" value="${esc(pl.issuer)}"></div>
        <div class="field"><label for="o-name">ชื่อบัตร</label><input class="input" id="o-name" maxlength="60" value="${esc(pl.card_name)}"></div>
        <div class="field"><label for="o-last4">เลขท้ายบัตร 4 หลัก</label><input class="input num" id="o-last4" maxlength="4" value="${esc(pl.card_last4)}"></div>
        <div class="field"><label for="o-limit">วงเงิน (฿)</label><input class="input num" id="o-limit" inputmode="decimal" value="${pl.credit_limit === '' || pl.credit_limit == null ? '' : UI.n2(Number(pl.credit_limit))}"></div>
        <div class="field"><label for="o-sd">วันตัดรอบ</label><input class="input num" id="o-sd" inputmode="numeric" value="${esc(pl.statement_day)}"></div>
        <div class="field"><label for="o-dd">วันครบกำหนดชำระ</label><input class="input num" id="o-dd" inputmode="numeric" value="${esc(pl.due_day)}"></div>
        <div class="field"><label for="o-paid">จ่ายไปแล้วก่อนเริ่มนับ (฿)</label><input class="input num" id="o-paid" inputmode="decimal" value="${UI.n2(Number(pl.paid_before_golive) || 0)}"></div>
        <div class="field full"><span class="flabel">ของใคร</span>${UI.seg('oown', FM.owners.map((o) => [o, UI.who(o)]), pl.owner, 'full')}</div>
      </div>
      <p class="form-msg" id="o-msg" role="alert"></p>
      <div class="form-actions"><button class="btn ghost" type="button" data-close>ปิด</button><button class="btn primary" type="submit" id="o-save">ยืนยันบัตร</button></div>`);
    d.addEventListener('close', () => { if (/^#onboarding/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search); });
    d.querySelector('form').addEventListener('submit', async (e) => {
      e.preventDefault(); UI.clearErrors(d);
      const v = (id) => d.querySelector('#' + id).value.trim();
      const limit = FM.parseAmount(v('o-limit')), sd = Number(v('o-sd')), dd = Number(v('o-dd')), paid = v('o-paid') === '' ? 0 : FM.parseAmount(v('o-paid'));
      const errs = {};
      if (!isFinite(limit) || limit <= 0) errs['o-limit'] = 'วงเงินต้องมากกว่า 0';
      if (!Number.isInteger(sd) || sd < 1 || sd > 31) errs['o-sd'] = 'ใส่วันที่ 1–31';
      if (!Number.isInteger(dd) || dd < 1 || dd > 31) errs['o-dd'] = 'ใส่วันที่ 1–31';
      if (!isFinite(paid) || paid < 0) errs['o-paid'] = 'ต้องไม่ติดลบ';
      Object.keys(errs).forEach((k) => UI.fieldError(k, errs[k]));
      if (Object.keys(errs).length) { const f = d.querySelector('[aria-invalid]'); if (f) f.focus(); return; }
      const cand = { issuer: v('o-issuer'), card_name: v('o-name'), card_last4: v('o-last4'), credit_limit: limit, statement_day: sd, due_day: dd, paid_before_golive: paid, owner: UI.segVal(d, 'oown') || pl.owner };
      const edits = {};
      Object.keys(cand).forEach((k) => { if (String(cand[k]) !== String(pl[k] == null ? '' : pl[k]) && !(typeof cand[k] === 'number' && cand[k] === Number(pl[k]))) edits[k] = cand[k]; });
      const ok = await UI.run(d.querySelector('#o-save'), d.querySelector('#o-msg'), async () => { await FMApi.call('onboarding.confirm', Object.keys(edits).length ? { action_id: paId, edits } : { action_id: paId }); return true; });
      if (!ok) return;
      d.close(); UI.toast('เพิ่มบัตรแล้ว'); await reload();
    });
    d.showModal();
  }
  function routeHash() {
    const dec = (x) => { try { return decodeURIComponent(x); } catch (e) { return ''; } };
    const m = /^#onboarding\?pa=(.+)$/.exec(location.hash);
    if (m) { const id = dec(m[1]); if (id) openOnboarding(id); else UI.toast('ลิงก์ไม่ถูกต้อง'); }
    else if (location.hash === '#review' && $('b-review')) $('b-review').scrollIntoView();
    else if (location.hash.length > 1 && $(dec(location.hash.slice(1)))) $(dec(location.hash.slice(1))).scrollIntoView();
  }

  function renderAll() {
    if (loadErr) { const old = $('boot-err'); if (old) old.remove(); $('main').prepend(UI.el('section', { class: 'card', id: 'boot-err' }, UI.errBox(loadErr, reload))); return; }
    const old = $('boot-err'); if (old) old.remove();
    const P = FM.position(today());
    renderFinding(P.cards); renderStrip(P, P.cards); renderCards(P.cards); renderReview(); renderInst();
    $('foot').innerHTML = UI.foot();
  }

  function skeleton() {
    $('finding').innerHTML = UI.skel('300px', 16);
    $('b-strip').innerHTML = `<div class="kstrip"><div>${UI.skel('180px', 32)}</div><div>${UI.skel('120px', 24)}</div><div>${UI.skel('120px', 24)}</div></div>`;
    $('b-review').innerHTML = '<div class="card-head"><h2>รอตรวจจากใบแจ้งหนี้</h2></div>' + UI.skelRows(2, false);
    $('b-inst').innerHTML = '<div class="card-head"><h2>ผ่อนอยู่</h2></div>' + UI.skelRows(3, false);
  }

  $('add-inst').addEventListener('click', () => openInst(null));
  window.addEventListener('hashchange', routeHash);
  UI.boot({ key: 'cards', skeleton, afterLoad: loadPending, render: () => { renderAll(); routeHash(); } });
})();
