/* Family Money — P1 ภาพรวม (index.html)
   ข้อมูล: app.bootstrap (ช่วงครอบคลุมช่วงที่เลือก + ช่วงก่อน + 45 วันล่าสุด) + dashboard.get (ตัวเลขสรุป, position, ต้องตรวจ)
   + tx.list (บันทึกล่าสุด). ทุกข้อความที่มาจากข้อมูลผ่าน esc() หรือ textContent เสมอ */
(function () {
  'use strict';
  const esc = UI.esc;
  const params = new URLSearchParams(location.search);
  let view = 'month';
  let custom = null;
  const qf = params.get('from'), qt = params.get('to');
  if (qf && qt && FM.validDate(qf) && FM.validDate(qt) && qf <= qt) { view = 'custom'; custom = [qf, qt]; }
  let X = { dash: null, recent: null };
  let loadErr = '';

  const cssv = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const isExp = (t) => t.type === 'expense';
  const cn = (id) => (FM.cat(id) || {}).name || '—';
  const an = (id) => (FM.acc(id) || {}).name || '—';
  const amountCell = (t) => (t.type === 'income' ? UI.money(t.amount, { sign: true, cls: 'pos' }) : t.type === 'transfer' ? UI.money(t.amount, { cls: 'muted' }) : UI.money(t.amount));
  const today = () => FM.meta.today;
  const period = () => FM.period(view, today(), FM.meta.goLive, custom);
  const rangeGuess = () => { const t = FMApi.today(); if (view === 'custom' && custom && custom[0] > t) { view = 'month'; custom = null; } return FM.dataRange(FM.period(view, t, '0000-01-01', custom), t); };

  async function loadExtras() {
    const p = period();
    const dparams = { from: p.from, to: p.to };
    if (p.compare) dparams.compare = { from: p.compare[0], to: p.compare[1] };
    const [dash, recent] = await Promise.all([FMApi.call('dashboard.get', dparams), FMApi.call('tx.list', {})]);
    X = { dash, recent };
    FM.serverPosition = dash.position; // ยอดบัญชี/หนี้จาก server (Balances.snapshot) -> FM.position() แปลงด้วย positionFromServer
  }

  /* ---------- finding: หมวดที่เพิ่มขึ้นมากสุดเทียบช่วงเดียวกันของสัปดาห์ก่อน ---------- */
  function renderFinding() {
    const el = document.getElementById('finding');
    if (X.recent.totals.count === 0) { el.textContent = `วันแรกของการนับ (${UI.date(FM.meta.goLive)}) ยังไม่มีรายการ ส่งรูปสลิปหรือพิมพ์ "ข้าว 120" ในแชท LINE แล้วตัวเลขจะขึ้นที่นี่`; return; }
    const t0 = today();
    const wf = FM.addDays(t0, -((FM.dow(t0) + 6) % 7)), lf = FM.addDays(wf, -7), lt = FM.addDays(t0, -7);
    const byCat = (a, b) => { const m = {}; FM.inRange(a, b).filter(isExp).forEach((t) => { m[t.category] = FM.sum([m[t.category] || 0, t.amount]); }); return m; };
    const now = byCat(wf, t0), prev = byCat(lf, lt);
    const best = Object.keys(now).map((c) => ({ c, now: now[c], prev: prev[c] || 0, diff: FM.sum([now[c], -(prev[c] || 0)]) })).sort((a, b) => b.diff - a.diff)[0];
    if (!best) { el.textContent = `สัปดาห์นี้ (${UI.range(wf, t0)}) ยังไม่มีรายจ่าย`; return; }
    const top = FM.inRange(wf, t0).filter((t) => isExp(t) && t.category === best.c).sort((a, b) => b.amount - a.amount)[0];
    el.innerHTML = `${esc(cn(best.c))} ${UI.range(wf, t0)} <b>${UI.moneyText(best.now)}</b> ${best.diff >= 0 ? 'มากกว่า' : 'น้อยกว่า'}ช่วงเดียวกันของสัปดาห์ก่อน (${UI.range(lf, lt)}) <b>${UI.moneyText(Math.abs(best.diff))}</b>${top ? ` ส่วนใหญ่จาก ${esc(FM.txTitle(top))} ${UI.moneyText(top.amount)}` : ''}`;
  }

  /* ---------- เงินสุทธิ ---------- */
  function renderNet() {
    const el = document.getElementById('b-net');
    const head = `<div class="card-head"><h2>เงินสุทธิ</h2><span class="meta">ณ ${UI.date(today())} ${esc(FM.meta.nowTime)}</span></div>`;
    const P = FM.position(today());
    const P0 = FM.position(FM.meta.goLive, true);
    const change = FM.sum([P.net, -P0.net]);
    const delta = `<span class="${change < 0 ? 'neg' : change > 0 ? 'pos' : ''}">${UI.moneyText(change, { sign: true })}</span> จากยอดตั้งต้น ${UI.date(FM.meta.goLive)} (${UI.moneyText(P0.net)})`;
    const acc = (a) => `<a class="row" href="transactions.html?acc=${encodeURIComponent(a.id)}">${UI.av(a.owner)}<span class="grow"><span class="t1">${esc(a.name)}</span><span class="t2">${esc(FM.accountTypeName[a.type] || a.type)} · ${esc(UI.ownerLine(a.owner))}</span></span><span class="end">${UI.money(a.value, { cls: a.value === 0 ? 'muted' : a.value < 0 ? 'neg' : '' })}</span></a>`;
    const card = (c) => `<a class="row" href="cards.html#${encodeURIComponent(c.id)}">${UI.av(c.owner)}<span class="grow"><span class="t1">${esc(c.name)}</span><span class="t2">ครบกำหนดชำระทุกวันที่ ${esc(c.dueDay)}</span></span><span class="end">${UI.money(c.value, { cls: c.value === 0 ? 'muted' : '' })}<span class="t2">ใช้ได้อีก ~${UI.moneyText(c.available)}</span></span></a>`;
    el.innerHTML = head + `<div class="lead">${UI.money(P.net, { bold: true })}</div>
      <p class="subline">${delta}</p>
      <div class="ghead"><span>บัญชีเงิน · ${P.money.length} บัญชี</span>${UI.money(P.cashTotal)}</div>
      <div class="rows ruled">${P.money.map(acc).join('') || '<div class="empty">ยังไม่มีบัญชี เพิ่มได้ที่ตั้งค่า</div>'}</div>
      <div class="ghead"><span>หนี้บัตรเครดิต · ${P.cards.length} ใบ</span>${UI.money(P.debtTotal)}</div>
      <div class="rows ruled">${P.cards.map(card).join('') || '<div class="empty">ยังไม่มีบัตรเครดิต</div>'}</div>
      <div class="card-foot"><span class="small muted">ยอดผ่อนที่ยังไม่ถึงงวด ${UI.moneyText(P.instPending)} แสดงแยก ไม่หักในเงินสุทธิ</span><a class="link" href="cards.html">บัตรและผ่อน</a></div>`;
  }

  /* ---------- ใช้จ่าย ---------- */
  function spendHead(p) {
    return `<div class="card-head"><h2>ใช้จ่าย${p.name}</h2><div data-own id="view-seg">${UI.seg('view', [['week', 'สัปดาห์'], ['month', 'เดือน'], ['custom', 'กำหนดเอง']], view)}</div></div>`
      + (view === 'custom' ? `<div class="custom-row"><label class="sr" for="c-from">ตั้งแต่</label><input class="input" type="date" id="c-from" value="${esc(custom ? custom[0] : p.from)}" min="${esc(FM.meta.goLive)}" max="${esc(today())}"><span class="muted">ถึง</span><label class="sr" for="c-to">ถึง</label><input class="input" type="date" id="c-to" value="${esc(custom ? custom[1] : p.to)}" min="${esc(FM.meta.goLive)}" max="${esc(today())}"></div>` : '');
  }
  function skelSpend() {
    const p = period();
    const lane = `<div class="lane"><div class="who"><span class="av" style="background:var(--raised)"></span>${UI.skel('40px', 12)}</div><div class="amt">${UI.skel('90px', 16)}</div><div class="bar"></div><div class="t2">${UI.skel('70%', 10)}</div></div>`;
    document.getElementById('b-spend').innerHTML = spendHead(p) + `<div class="kpi">${UI.skel('180px', 24)}</div><p class="subline">${UI.skel('300px', 14)}</p><div class="lanes">${lane}${lane}${lane}</div><div class="chart-head"><h3>รายจ่ายสะสม</h3></div>${UI.skel('100%', 180)}`;
    document.getElementById('b-cats').innerHTML = `<div class="card-head"><h2>รายจ่ายตามหมวด</h2></div>` + UI.skelRows(5, false);
    bindSpend();
  }

  function totalsNow(p) {
    const s = X.dash.summary; const local = FM.totals(p.from, p.to);
    const byOwner = {}; FM.owners.forEach((o) => { byOwner[o] = (s.by_owner && s.by_owner[o]) || { income: 0, expense: 0 }; });
    return { expense: s.expense, income: s.income, byOwner, byCat: X.dash.byCategory || {}, profit: s.sales_profit, sales: local.sales, cost: local.cost, txs: local.txs };
  }

  function renderSpend() {
    const el = document.getElementById('b-spend');
    const p = period();
    if (loadErr) { el.innerHTML = spendHead(p); el.appendChild(UI.errBox(loadErr, () => reload())); bindSpend(); return; }
    const T = totalsNow(p);
    const s = X.dash.summary;
    let cmp;
    if (!p.compare || s.prev_expense == null) cmp = `<span class="muted">เทียบ${esc(p.prevName)} — ยังไม่มีข้อมูลก่อน ${UI.date(FM.meta.goLive)}</span>`;
    else {
      const d = FM.sum([T.expense, -s.prev_expense]);
      const c = s.compare || { from: p.compare[0], to: p.compare[1] };
      cmp = s.prev_expense === 0 || s.pct_expense == null ? `<span class="muted">เทียบ ${UI.range(c.from, c.to)} —</span>`
        : `<span class="${d > 0 ? 'neg' : d < 0 ? 'pos' : ''}">${UI.moneyText(d, { sign: true })} (${d > 0 ? '+' : d < 0 ? '−' : ''}${Math.abs(s.pct_expense).toFixed(1)}%)</span> เทียบช่วงเดียวกัน ${UI.range(c.from, c.to)} (${UI.moneyText(s.prev_expense)})`;
    }
    const lanes = FM.owners.map((o) => {
      const b = T.byOwner[o];
      const byCat = {}; T.txs.filter((t) => isExp(t) && t.owner === o).forEach((t) => { byCat[t.category] = FM.sum([byCat[t.category] || 0, t.amount]); });
      const top = Object.entries(byCat).sort((a, c) => c[1] - a[1])[0];
      const share = T.expense ? (b.expense / T.expense) * 100 : 0;
      return `<div class="lane"><div class="who">${UI.av(o)}<span>${esc(UI.who(o))}</span></div>
        <div class="amt">${UI.money(b.expense, { bold: true, cls: b.expense === 0 ? 'muted' : '' })}</div>
        <div class="bar" aria-hidden="true"><i style="width:${share.toFixed(1)}%"></i></div>
        <div class="t2">รายรับ ${UI.n2(b.income)} ฿</div>
        <div class="t2">มากสุด: ${top ? esc(cn(top[0])) : '—'}</div></div>`;
    }).join('');
    el.innerHTML = spendHead(p) + `<div class="kpi">${UI.money(T.expense, { bold: true })}</div>
      <p class="subline">${UI.range(p.from, p.to)} · ${cmp}</p>
      <p class="small muted" style="margin-top:2px">รายรับ <span class="num">${UI.n2(T.income)}</span> ฿ · กำไรขายของ <span class="num">${T.profit < 0 ? '−' : ''}${UI.n2(T.profit)}</span> ฿ (ขาย ${UI.n2(T.sales)} − ต้นทุน ${UI.n2(T.cost)})</p>
      <div class="lanes" aria-label="แยกคน">${lanes}</div>
      <div class="chart-head"><h3>รายจ่ายสะสม</h3><div class="legend" id="legend"></div></div>
      <div class="chart" id="chart"></div>`;
    drawChart(p);
    bindSpend();
  }

  function drawChart(p) {
    const days = []; for (let d = p.from; d <= p.end; d = FM.addDays(d, 1)) days.push(d);
    const daily = (d) => FM.sum(FM.inRange(d, d).filter(isExp), (t) => t.amount);
    const last = p.to;
    let run = 0;
    const cur = days.map((d) => { if (d > last) return null; run = FM.sum([run, daily(d)]); return run; });
    const series = [];
    if (p.prevFull) {
      let r2 = 0;
      const prev = days.map((d, i) => { const pd = FM.addDays(p.prevFull[0], i); if (pd > p.prevFull[1]) return null; r2 = FM.sum([r2, daily(pd)]); return r2; });
      series.push({ name: p.prevName, values: prev, color: cssv('--chart-2') });
    }
    series.push({ name: p.name, values: cur, color: cssv('--chart-3') });
    const n = days.length;
    let xAt;
    if (view === 'month') xAt = [0, 7, 14, 21, 28].filter((i) => i < n);
    else if (n <= 8) xAt = days.map((_, i) => i);
    else { const st = Math.ceil((n - 1) / 4); xAt = []; for (let i = 0; i < n; i += st) xAt.push(i); }
    const labels = days.map((d) => (view === 'week' ? `${['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'][FM.dow(d)]} ${+d.slice(8)}` : UI.dayMonth(d)));
    // ทำป้ายให้วันที่ใช้เกิน 3 เท่าของวันปกติ (มัธยฐานของวันที่มีรายจ่าย)
    const annotations = [];
    const dv = days.filter((d) => d <= last).map((d) => ({ d, v: daily(d) }));
    const nz = dv.map((x) => x.v).filter((v) => v > 0).sort((a, b) => a - b);
    const med = nz.length ? nz[Math.floor(nz.length / 2)] : 0;
    const peak = dv.slice().sort((a, b) => b.v - a.v)[0];
    if (peak && med && peak.v > 3 * med) {
      const t = FM.inRange(peak.d, peak.d).filter(isExp).sort((a, b) => b.amount - a.amount)[0];
      const nm = t.recurring && FM.rec(t.recurring[0]) ? FM.rec(t.recurring[0]).name : FM.txTitle(t);
      annotations.push({ at: days.indexOf(peak.d), label: `${nm} ${UI.moneyText(t.amount)}` });
    }
    const res = Charts.line(document.getElementById('chart'), {
      labels, tipLabels: days.map((d) => UI.date(d, { day: true })), series, xAt, annotations, height: window.matchMedia('(min-width: 1024px)').matches ? 240 : 180,
      yMax: 0, format: (v) => UI.moneyText(v), tickFormat: (v) => UI.n0(v),
      aria: `รายจ่ายสะสม${p.name} ${UI.range(p.from, last)}`,
    });
    document.getElementById('legend').innerHTML = res.legend;
  }

  function bindSpend() {
    document.querySelectorAll('#view-seg button').forEach((b) => b.addEventListener('click', () => { if (b.dataset.v === view) return; view = b.dataset.v; if (view === 'custom' && !custom) { const p = FM.period('month', today(), FM.meta.goLive); custom = [p.from, p.to]; } reload(); }));
    const f = document.getElementById('c-from'), t = document.getElementById('c-to');
    if (f && t) [f, t].forEach((i) => i.addEventListener('change', () => {
      if (FM.validDate(f.value) && FM.validDate(t.value) && f.value <= t.value && f.value >= FM.meta.goLive) { custom = [f.value, t.value > today() ? today() : t.value]; reload(); }
    }));
  }

  /* ---------- ครบกำหนดเร็วๆ นี้ ---------- */
  function renderDue() {
    const el = document.getElementById('b-due');
    const base = today();
    const t0 = base.slice(0, 7);
    const occ = [t0, FM.addMonths(t0, 1)].flatMap((m) => FM.occurrences(m)).filter((o) => o.status === 'pending');
    const month = FM.occurrences(t0);
    const paid = month.filter((o) => o.status === 'paid').length;
    const head = `<div class="card-head"><h2>ครบกำหนดเร็วๆ นี้</h2><span class="meta">${UI.MS[+t0.slice(5) - 1]} จ่ายแล้ว ${paid}/${month.length}</span></div>`;
    const items = occ.map((o) => ({ due: o.due, name: o.rec.name, amount: o.rec.amount, income: o.rec.type === 'income', acc: an(o.rec.account), owner: o.rec.owner }));
    FM.statements.forEach((s) => {
      if (!s.card || !s.due || s.bankTotal == null || !FM.acc(s.card)) return;
      const paidIt = FM.live().some((t) => t.type === 'transfer' && t.to === s.card && t.date >= s.date && t.date <= base && t.amount >= s.bankTotal);
      if (!paidIt && s.date <= base && s.due >= base) { const c = FM.acc(s.card); items.push({ due: s.due, name: `จ่ายบัตร ${c.name} รอบ ${UI.dayMonth(s.date)}`, amount: s.bankTotal, income: false, acc: 'ตามใบแจ้งหนี้', owner: c.owner }); }
    });
    const list = items.filter((i) => i.due >= FM.addDays(base, -30)).sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : 0)).slice(0, 5);
    const rows = list.map((i) => {
      const d = UI.diffDays(base, i.due);
      const when = d < 0 ? `<span class="pill neg">เลยกำหนด ${-d} วัน</span>` : d === 0 ? '<span class="pill warn">วันนี้</span>' : `<span class="t2">${d === 1 ? 'พรุ่งนี้' : `อีก ${d} วัน`}</span>`;
      return `<div class="row">${UI.av(i.owner)}<span class="grow"><span class="t1">${esc(i.name)}</span><span class="t2">${UI.date(i.due, { day: true, noYear: true })} · ${i.income ? 'รอเข้า ' : ''}${esc(i.acc)}</span></span><span class="end">${i.income ? UI.money(i.amount, { sign: true }) : UI.money(i.amount)}${when}</span></div>`;
    }).join('');
    el.innerHTML = head + `<div class="rows ruled">${rows || '<div class="empty">ไม่มีรายการที่ต้องจ่ายใน 30 วันข้างหน้า</div>'}</div>
      <div class="card-foot"><span class="small muted">บอทเตือนในแชทก่อนวันครบกำหนดและในวันครบกำหนด</span><a class="link" href="settings.html#recurring">รายการประจำ</a></div>`;
  }

  /* ---------- รายจ่ายตามหมวด (ตามช่วงที่เลือก) ---------- */
  function renderCats() {
    const el = document.getElementById('b-cats');
    const p = period();
    const head = `<div class="card-head"><h2>รายจ่ายตามหมวด</h2><span class="meta">${UI.range(p.from, p.to)}</span></div>`;
    if (loadErr) { el.innerHTML = head; return; }
    const T = totalsNow(p);
    const cats = Object.entries(T.byCat).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
    const max = cats.length ? cats[0][1] : 0;
    const shown = cats.slice(0, 5), rest = cats.slice(5);
    const rows = shown.map(([id, v], i) => `<a class="row" href="transactions.html?cat=${encodeURIComponent(id)}"><span class="grow"><span class="t1">${esc(cn(id))}</span><span class="catbar${i === 0 ? ' top' : ''}" aria-hidden="true"><i style="width:${((v / max) * 100).toFixed(1)}%"></i></span></span><span class="end">${UI.money(v)}<span class="t2">${((v / T.expense) * 100).toFixed(1)}%</span></span></a>`).join('');
    const restSum = FM.sum(rest, (r) => r[1]);
    el.innerHTML = head + `<div class="rows ruled">${rows || '<div class="empty">ยังไม่มีรายจ่ายในช่วงนี้</div>'}</div>
      <div class="card-foot"><span class="small muted">${rest.length ? `อีก ${rest.length} หมวด ${UI.moneyText(restSum)}` : `รวม ${UI.moneyText(T.expense)}`}</span><a class="link" href="transactions.html">ดูรายการ</a></div>`;
  }

  /* ---------- บันทึกล่าสุด ---------- */
  function renderRecent() {
    const el = document.getElementById('b-recent');
    const review = X.dash.reviewCount || 0;
    const head = `<div class="card-head"><h2>บันทึกล่าสุด</h2>${review ? `<a class="link" href="transactions.html#review">โปรดตรวจ ${review}</a>` : ''}</div>`;
    const rec = X.recent.items.filter((t) => !t.deletedAt).sort((a, b) => (a.created < b.created ? 1 : -1)).slice(0, 5);
    const rows = rec.map((t) => {
      const what = t.type === 'transfer' ? `โอน ${esc(an(t.account))} → ${esc(an(t.to))}` : `${esc(cn(t.category))} · ${esc(an(t.account))}`;
      return `<a class="row" href="transactions.html?tx=${encodeURIComponent(t.id)}">${UI.av(t.owner)}<span class="grow"><span class="t1">${esc(FM.txTitle(t))}</span><span class="t2">${what}</span></span><span class="end">${amountCell(t)}${t.needsReview ? '<span class="pill warn">โปรดตรวจ</span>' : `<span class="t2">${UI.date(t.date, { noYear: true })}${t.time ? ' ' + esc(t.time) : ''}</span>`}</span></a>`;
    }).join('');
    el.innerHTML = head + `<div class="rows ruled">${rows || '<div class="empty">ยังไม่มีรายการ พิมพ์ "ข้าว 120" หรือส่งรูปสลิปในแชท LINE</div>'}</div>
      <div class="card-foot"><span class="small muted">ทั้งหมด ${X.recent.totals.count} รายการ</span><a class="link" href="transactions.html">ดูทั้งหมด</a></div>`;
  }

  function renderAll() { renderFinding(); renderNet(); renderSpend(); renderDue(); renderCats(); renderRecent(); document.getElementById('foot').innerHTML = UI.foot(); }

  // เปลี่ยนช่วง/โหลดใหม่หลังเพิ่มรายการ: แสดง skeleton เฉพาะการ์ดใช้จ่ายและหมวด แล้วโหลดทั้งชุดใหม่
  async function reload() {
    loadErr = '';
    skelSpend();
    try {
      FM.load(await FMApi.call('app.bootstrap', rangeGuess()));
      await loadExtras();
    } catch (e) { loadErr = (e && e.message) || 'โหลดข้อมูลไม่สำเร็จ'; if (!X.dash) { document.getElementById('b-spend').appendChild(UI.errBox(loadErr, reload)); return; } }
    renderAll();
  }
  UI.onChanged = reload;

  function skeletonAll() {
    document.getElementById('finding').innerHTML = UI.skel('360px', 16);
    const head = (t) => `<div class="card-head"><h2>${t}</h2></div>`;
    document.getElementById('b-net').innerHTML = head('เงินสุทธิ') + `<div class="lead">${UI.skel('220px', 32)}</div><p class="subline">${UI.skel('260px', 14)}</p>` + UI.skelRows(6);
    document.getElementById('b-spend').innerHTML = head('ใช้จ่าย') + `<div class="kpi">${UI.skel('180px', 24)}</div><p class="subline">${UI.skel('300px', 14)}</p>${UI.skel('100%', 180)}`;
    document.getElementById('b-due').innerHTML = head('ครบกำหนดเร็วๆ นี้') + UI.skelRows(5);
    document.getElementById('b-cats').innerHTML = head('รายจ่ายตามหมวด') + UI.skelRows(5, false);
    document.getElementById('b-recent').innerHTML = head('บันทึกล่าสุด') + UI.skelRows(5);
  }

  UI.boot({ key: 'home', range: rangeGuess, skeleton: skeletonAll, afterLoad: loadExtras, render: renderAll });
})();
