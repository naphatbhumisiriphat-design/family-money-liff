/* Family Money — fm-core.js: ข้อมูลที่โหลดอยู่ (FM) + helper คำนวณ (สเปกข้อ 9) ใช้ร่วมกันทุกหน้า
   - FM.load(data) ตั้งค่าข้อมูลจาก app.bootstrap (หรือ mock-data.js) ทั้งก้อน
   - ถ้า data.position (Balances.snapshot จาก server) มี FM.position() ของ "ตอนนี้" คืนค่านั้น
     เพื่อให้ตรงกับข้อความใน LINE (แหล่งความจริงเดียวกัน, AC-022-2)
   - ไม่มีข้อมูลตัวอย่างในไฟล์นี้ */
(function () {
  'use strict';
  const root = typeof window !== 'undefined' ? window : globalThis;
  const FM = (root.FM = root.FM || {});

  const KEYS = ['meta', 'people', 'owners', 'defaultAccount', 'accounts', 'accountTypeName', 'categories', 'roleNote',
    'installments', 'recurring', 'transactions', 'statements', 'pushCap', 'pushUsed', 'pushLog', 'range'];
  const EMPTY = () => ({
    meta: { today: '', nowTime: '', goLive: '', household: '', me: null }, people: {}, owners: ['ME', 'PARTNER', 'SHARED'],
    defaultAccount: {}, accounts: [], accountTypeName: {}, categories: [], roleNote: {}, installments: [], recurring: [],
    transactions: [], statements: [], pushCap: 0, pushUsed: 0, pushLog: [], range: null,
  });

  FM.load = (data) => {
    const d = Object.assign(EMPTY(), data || {});
    KEYS.forEach((k) => { FM[k] = d[k]; });
    FM.serverPosition = (data && data.position) || null;
    return FM;
  };

  const cents = (v) => Math.round(v * 100);
  const sum = (arr, f = (x) => x) => arr.reduce((s, x) => s + cents(f(x)), 0) / 100;
  const eq = (a, b) => Math.abs(a - b) < 0.005;
  FM.sum = sum; FM.eq = eq;

  FM.acc = (id) => FM.accounts.find((a) => a.id === id);
  // ชื่อรายการที่แสดงเป็นหัวแถว: merchant -> note -> ชื่อหมวด -> —
  FM.txTitle = (t) => (t.merchant || t.note || (FM.cat(t.category) || {}).name || '—');
  // ป้ายช่อง merchant: "ร้าน / ผู้รับ" เฉพาะรายการจากสลิป/รูปที่ merchant เป็นชื่อบนเอกสาร; ข้อความพิมพ์/เว็บ/ที่ผู้ใช้ตอบเอง = "รายการ"
  FM.merchantLabel = (t) => {
    const item = t && t.merchantIsItem !== undefined ? t.merchantIsItem : !(t && (t.source === 'line_image' || t.source === 'line_file'));
    return item ? 'รายการ' : 'ร้าน / ผู้รับ';
  };
  FM.cat = (id) => FM.categories.find((c) => c.id === id);
  FM.rec = (id) => FM.recurring.find((r) => r.id === id);
  FM.isCard = (id) => (FM.acc(id) || {}).type === 'credit_card';
  FM.live = () => FM.transactions.filter((t) => !t.deletedAt && t.date >= FM.meta.goLive);
  FM.inRange = (from, to) => FM.live().filter((t) => t.date >= from && t.date <= to);

  // ยอดคงเหลือ (บัญชี) หรือ ยอดหนี้ (บัตร) ณ สิ้นวัน upto
  FM.balance = (id, upto = FM.meta.today) => {
    const a = FM.acc(id);
    const txs = FM.live().filter((t) => t.date >= a.openingDate && t.date <= upto);
    if (a.type === 'credit_card') {
      return (cents(a.opening)
        + cents(sum(txs.filter((t) => t.type === 'expense' && t.account === id), (t) => t.amount))
        - cents(sum(txs.filter((t) => t.type === 'transfer' && t.to === id), (t) => t.amount))
        + cents(sum(txs.filter((t) => t.type === 'transfer' && t.account === id), (t) => t.amount))) / 100;
    }
    return (cents(a.opening)
      + cents(sum(txs.filter((t) => t.type === 'income' && t.account === id), (t) => t.amount))
      - cents(sum(txs.filter((t) => t.type === 'expense' && t.account === id), (t) => t.amount))
      - cents(sum(txs.filter((t) => t.type === 'transfer' && t.account === id), (t) => t.amount))
      + cents(sum(txs.filter((t) => t.type === 'transfer' && t.to === id), (t) => t.amount))) / 100;
  };

  // แผนผ่อน: ใช้ state จาก server ถ้ามี (bootstrap โหลดรายการแค่ช่วงเดียว นับเองไม่ครบ)
  FM.installmentState = (p) => {
    if (p.state && typeof p.state.posted === 'number') {
      return { posted: p.state.posted, left: p.state.left, outstanding: p.state.outstanding };
    }
    const posted = p.before + FM.live().filter((t) => t.installment && t.installment[0] === p.id).length;
    const left = p.periods - posted;
    return { posted, left, outstanding: (left * cents(p.monthly)) / 100 };
  };

  // Balances.snapshot (snake_case) -> รูปที่หน้าใช้ (camelCase + field ของบัญชี)
  FM.positionFromServer = (s) => {
    const base = (id, fb) => Object.assign({ id }, fb, FM.acc(id));
    const money = s.accounts.map((a) => Object.assign(base(a.account_id, { name: a.name, type: a.type, owner: a.owner }), { value: a.balance }));
    const cards = s.cards.map((c) => Object.assign(
      base(c.account_id, { name: c.name, type: 'credit_card', owner: c.owner, limit: c.credit_limit, statementDay: c.statement_day, dueDay: c.due_day }),
      { value: c.debt, instPending: c.pending_installments, available: c.available }));
    return { money, cards, cashTotal: s.cash_total, debtTotal: s.card_debt_total, net: s.net, instPending: s.pending_installments_total };
  };

  // ภาพรวม ณ วันที่ upto: บัญชี, บัตร, เงินสุทธิ, ยอดผ่อนที่ยังไม่ถึงงวด
  // "ตอนนี้" (upto >= วันนี้ ไม่ใช่ยอดตั้งต้น) + มีค่าจาก server -> ใช้ค่า server
  FM.position = (upto = FM.meta.today, opening = false) => {
    if (FM.serverPosition && !opening && upto >= FM.meta.today) return FM.positionFromServer(FM.serverPosition);
    const val = (a) => (opening ? a.opening : FM.balance(a.id, upto));
    const money = FM.accounts.filter((a) => a.active && ['bank', 'cash', 'ewallet'].includes(a.type)).map((a) => ({ ...a, value: val(a) }));
    const cards = FM.accounts.filter((a) => a.active && a.type === 'credit_card').map((a) => {
      const pending = sum(FM.installments.filter((p) => p.card === a.id && p.status === 'active'), (p) => (opening ? (p.periods - p.before) * p.monthly : FM.installmentState(p).outstanding));
      const debt = val(a);
      return { ...a, value: debt, instPending: pending, available: (cents(a.limit) - cents(debt) - cents(pending)) / 100 };
    });
    const cashTotal = sum(money, (a) => a.value);
    const debtTotal = sum(cards, (a) => a.value);
    const instPending = sum(cards, (a) => a.instPending);
    return { money, cards, cashTotal, debtTotal, net: (cents(cashTotal) - cents(debtTotal)) / 100, instPending };
  };

  // สรุปช่วงวันที่ (สเปก 9.6): ไม่นับ transfer
  FM.totals = (from, to) => {
    const txs = FM.inRange(from, to);
    const inc = txs.filter((t) => t.type === 'income');
    const exp = txs.filter((t) => t.type === 'expense');
    const byCat = {};
    FM.categories.filter((c) => c.type === 'expense').forEach((c) => { byCat[c.id] = sum(exp.filter((t) => t.category === c.id), (t) => t.amount); });
    const byOwner = {};
    FM.owners.forEach((o) => {
      byOwner[o] = { income: sum(inc.filter((t) => t.owner === o), (t) => t.amount), expense: sum(exp.filter((t) => t.owner === o), (t) => t.amount) };
    });
    const role = (t) => (FM.cat(t.category) || {}).role;
    const sales = sum(inc.filter((t) => role(t) === 'sales_income'), (t) => t.amount);
    const cost = sum(exp.filter((t) => role(t) === 'sales_cost'), (t) => t.amount);
    return {
      from, to, txs, count: txs.length,
      income: sum(inc, (t) => t.amount), expense: sum(exp, (t) => t.amount),
      byCat, byOwner, sales, cost, profit: (cents(sales) - cents(cost)) / 100,
      adjust: sum(txs.filter((t) => t.type === 'transfer' && (t.to === 'adjust' || t.account === 'adjust')), (t) => (t.account === 'adjust' ? -t.amount : t.amount)),
    };
  };

  // รายการประจำ: occurrence ของเดือน period (YYYY-MM)
  const lastDay = (ym) => { const [y, m] = ym.split('-').map(Number); return new Date(Date.UTC(y, m, 0)).getUTCDate(); };
  // ใช้ occurrences จาก server (r.occurrences) ถ้ามี; ไม่มีค่อยคำนวณเองจากรายการที่โหลดอยู่
  FM.occurrences = (period) => FM.recurring.filter((r) => r.active).map((r) => {
    const o = (r.occurrences || []).find((x) => x.period === period);
    if (o) {
      const status = o.status === 'paid' ? 'paid' : o.status === 'skipped' ? 'skipped' : 'pending';
      return { rec: r, period, due: o.due, tx: o.txId ? { id: o.txId, date: o.paidDate || o.due } : null, status };
    }
    const day = Math.min(r.day, lastDay(period));
    const due = `${period}-${String(day).padStart(2, '0')}`;
    const tx = FM.live().find((t) => t.recurring && t.recurring[0] === r.id && t.recurring[1] === period);
    return { rec: r, period, due, tx: tx || null, status: tx ? 'paid' : 'pending' };
  });

  FM.statementCheck = (s) => {
    const charges = sum(s.lines.filter((l) => l.type !== 'payment'), (l) => (l.type === 'refund' ? -l.amount : l.amount));
    const payments = sum(s.lines.filter((l) => l.type === 'payment'), (l) => l.amount);
    return (cents(s.prevBalance || 0) + cents(charges) - cents(payments)) / 100;
  };

  // รูปที่หน้าใช้ -> snapshot แบบ server (ใช้ใน mock ให้หน้าตาเหมือน API จริง)
  FM.positionToServer = (P) => ({
    accounts: P.money.map((a) => ({ account_id: a.id, name: a.name, type: a.type, owner: a.owner, balance: a.value })),
    cards: P.cards.map((c) => ({ account_id: c.id, name: c.name, owner: c.owner, debt: c.value, credit_limit: c.limit == null ? null : c.limit, available: c.available, pending_installments: c.instPending, statement_day: c.statementDay == null ? null : c.statementDay, due_day: c.dueDay == null ? null : c.dueDay })),
    cash_total: P.cashTotal, card_debt_total: P.debtTotal, net: P.net, pending_installments_total: P.instPending,
  });

  /* ---------- วันที่ (ใช้ใน period และฟอร์ม) ---------- */
  const pdate = (iso) => iso.split('-').map(Number);
  FM.addDays = (iso, n) => { const [y, m, d] = pdate(iso); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); };
  FM.dow = (iso) => { const [y, m, d] = pdate(iso); return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); };
  FM.monthStart = (iso) => iso.slice(0, 8) + '01';
  FM.monthEnd = (iso) => { const [y, m] = pdate(iso); return `${iso.slice(0, 8)}${String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, '0')}`; };
  FM.addMonths = (ym, k) => { const [y, m] = ym.split('-').map(Number); const t = y * 12 + m - 1 + k; return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`; };
  FM.validDate = (s) => { if (!/^\d{4}-\d{2}-\d{2}$/.test(String(s))) return false; const [y, m, d] = pdate(s); const t = new Date(Date.UTC(y, m - 1, d)); return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d; };

  // ช่วงของหน้าภาพรวม: week | month | custom -> {from,to,end,compare,prevFull,name,prevName}
  // compare = ช่วงเทียบความยาวเท่ากัน (null ถ้าเริ่มก่อน go-live) / prevFull = ช่วงก่อนเต็มช่วง (ใช้วาดเส้นเทา)
  FM.period = (view, today, goLive, custom) => {
    const ok = (a) => (a && a[0] >= goLive ? a : null);
    if (view === 'week') {
      const f = FM.addDays(today, -((FM.dow(today) + 6) % 7));
      return { from: f, to: today, end: FM.addDays(f, 6), compare: ok([FM.addDays(f, -7), FM.addDays(today, -7)]), prevFull: ok([FM.addDays(f, -7), FM.addDays(f, -1)]), name: 'สัปดาห์นี้', prevName: 'สัปดาห์ก่อน' };
    }
    if (view === 'month') {
      const f = FM.monthStart(today), pm = FM.addMonths(today.slice(0, 7), -1), pf = pm + '-01', pl = FM.monthEnd(pf);
      const cut = Math.min(+today.slice(8), +pl.slice(8));
      return { from: f, to: today, end: FM.monthEnd(today), compare: ok([pf, `${pm}-${String(cut).padStart(2, '0')}`]), prevFull: ok([pf, pl]), name: 'เดือนนี้', prevName: 'เดือนก่อน' };
    }
    let [f, t] = custom || [today, today];
    if (f > t) [f, t] = [t, f];
    const to = t > today ? today : t; // วันในอนาคตยังไม่มีข้อมูล: นับถึงวันนี้ แต่แกนกราฟยาวถึง t
    const u = (x) => { const [y, m, d] = pdate(x); return Date.UTC(y, m - 1, d); };
    const len = Math.round((u(to) - u(f)) / 86400000) + 1;
    const pr = ok([FM.addDays(f, -len), FM.addDays(f, -1)]);
    return { from: f, to, end: t, compare: pr, prevFull: pr, name: 'ช่วงที่เลือก', prevName: 'ช่วงก่อนหน้า' };
  };
  // ช่วงข้อมูลที่หน้าภาพรวมต้องโหลด (ครอบ: ช่วงนี้ ช่วงก่อน และ 45 วันล่าสุดสำหรับใบแจ้งหนี้/ข้อสังเกต)
  FM.dataRange = (p, today) => ({ from: [p.from, p.prevFull ? p.prevFull[0] : p.from, FM.addDays(today, -45)].sort()[0], to: p.to > today ? p.to : today });

  /* ---------- ฟอร์มรายการ: แปลงเงินและตรวจให้ตรงกับ API (API ยังเป็นตัวตัดสิน) ---------- */
  FM.parseAmount = (v) => {
    const t = String(v == null ? '' : v).replace(/[,\s฿]/g, '').replace(/^−/, '-');
    if (!/^-?\d+(\.\d{1,2})?$/.test(t)) return NaN;
    return Number(t);
  };
  // f: {type, amount(string|number), date, account, to, category, merchant, note, isRefund}; o: {goLive, fmtDate}
  FM.checkTx = (f, o = {}) => {
    const e = {};
    const amt = typeof f.amount === 'number' ? f.amount : FM.parseAmount(f.amount);
    if (['expense', 'income', 'transfer'].indexOf(f.type) < 0) e.type = 'ประเภทรายการไม่ถูกต้อง';
    if (!isFinite(amt) || amt === 0) e.amount = 'กรอกจำนวนเงินเป็นตัวเลข เช่น 120 หรือ 120.50';
    else if (f.isRefund ? amt > 0 : amt < 0) e.amount = f.isRefund ? 'รายการคืนเงินต้องเป็นยอดติดลบ' : 'จำนวนเงินต้องมากกว่า 0';
    if (!FM.validDate(f.date)) e.date = 'วันที่ไม่ถูกต้อง';
    else if (o.goLive && f.date < o.goLive) e.date = `วันที่ต้องไม่ก่อน ${o.fmtDate ? o.fmtDate(o.goLive) : o.goLive}`;
    if (!f.account) e.account = 'เลือกบัญชี';
    if (f.type === 'transfer') {
      if (!f.to) e.to = 'เลือกบัญชีปลายทาง';
      else if (f.to === f.account) e.to = 'บัญชีต้นทางและปลายทางต้องต่างกัน';
    } else if (!f.category) e.category = 'เลือกหมวด';
    if (String(f.merchant || '').length > 200) e.merchant = 'ยาวเกิน 200 ตัวอักษร';
    if (String(f.note || '').length > 500) e.note = 'ยาวเกิน 500 ตัวอักษร';
    return e;
  };
  // ตรวจชื่อ (บัญชี/หมวด/รายการ) ตามความยาวที่ API กำหนด
  // ข้อความ CONFLICT: ใคร/เมื่อไหร่แก้ล่าสุด (จาก audit ของ tx.get) ไม่รู้ชื่อ -> ข้อความทั่วไป
  FM.conflictText = (audit) => {
    const last = (audit || []).filter((a) => a && a.action === 'update').pop();
    return last && FM.people[last.by] ? `${FM.people[last.by].name}แก้รายการนี้เมื่อ ${String(last.at).slice(11, 16)} โหลดใหม่ก่อนแก้` : 'มีคนแก้รายการนี้ก่อน โหลดใหม่ก่อนแก้';
  };
  FM.checkName = (s, max) => { const t = String(s == null ? '' : s).trim(); return !t ? 'กรอกชื่อ' : t.length > max ? `ยาวเกิน ${max} ตัวอักษร` : ''; };

  FM.load(null); // เริ่มด้วยข้อมูลว่าง ให้ helper ไม่พังก่อนโหลด
})();
