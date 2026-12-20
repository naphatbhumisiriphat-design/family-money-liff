/* Family Money — api.js: FMApi
   - FMApi.init()            เตรียม LIFF (หรือโหมด mock เมื่อ ?mock=1 / ยังไม่ตั้ง FM_CONFIG)
   - FMApi.call(action, p)   เรียก GAS (POST text/plain ไม่มี header พิเศษ) หรือ mockCall ในโหมด mock
   - FMApi.mockCall(...)     จำลอง action ที่หน้าใช้ ใน memory จาก mock-data.js
   ความผิดพลาดทุกแบบ throw {code, message} (code: UNAUTHORIZED|VALIDATION|NOT_FOUND|CONFLICT|INTERNAL|NETWORK) */
(function () {
  'use strict';
  const root = typeof window !== 'undefined' ? window : globalThis;
  const FMApi = (root.FMApi = {});
  const st = { mock: false, loginAt: 0 };
  const fail = (code, message) => { const e = new Error(message); e.code = code; e.message = message; return e; };

  const isReal = (v) => typeof v === 'string' && v !== '' && !/^</.test(v);
  const configured = (cfg) => /^https:\/\//.test(cfg.GAS_URL || '') && isReal(cfg.LIFF_ID);
  FMApi.isMock = () => st.mock;

  FMApi.init = async () => {
    const cfg = root.FM_CONFIG || {};
    const q = (root.location && root.location.search) || '';
    // mock ต้องสั่งชัด: ?mock=1 (จำไว้ใน sessionStorage ให้ลิงก์ข้ามหน้ายังเป็น mock) / ?mock=0 ล้างค่า; ไม่เปิดเองเด็ดขาด
    const flag = (v) => { try { if (v === null) root.sessionStorage.removeItem('fm_mock'); else if (v) root.sessionStorage.setItem('fm_mock', '1'); else return root.sessionStorage.getItem('fm_mock') === '1'; } catch (e) { /* ไม่มี storage */ } return !!v; };
    if (/[?&]mock=0(&|$)/.test(q)) { flag(null); st.mock = false; }
    else if (/[?&]mock=1(&|$)/.test(q)) { flag(true); st.mock = true; }
    else st.mock = !configured(cfg) && flag(false); // config จริง: ไม่สนค่าที่จำไว้ (กัน deploy จริงโชว์ข้อมูลตัวอย่าง)
    if (!st.mock && !configured(cfg)) {
      banner('fm-noconfig', 'ยังไม่ได้ตั้งค่าแอป (config.js)');
      throw fail('INTERNAL', 'ยังไม่ได้ตั้งค่าแอป (config.js)');
    }
    if (st.mock) { await loadMockData(); return; }
    await root.liff.init({ liffId: cfg.LIFF_ID });
    if (!root.liff.isLoggedIn()) {
      // กัน login วนซ้ำเหมือนกรณี UNAUTHORIZED: ถ้าเพิ่งสั่ง login ไปใน 60 วินาที ไม่สั่งซ้ำ
      if (recentLogin()) {
        banner('fm-login-failed', 'เข้าสู่ระบบ LINE ไม่สำเร็จ ลองเปิดจากเมนูในแชท LINE อีกครั้ง');
        throw fail('UNAUTHORIZED', 'เข้าสู่ระบบ LINE ไม่สำเร็จ');
      }
      markLogin(); root.liff.login(); await new Promise(() => {}); // หน้าถูกพาไป login
    }
  };

  // โหมด mock โหลดข้อมูลตัวอย่างตอนต้องใช้เท่านั้น (โหมดจริงไม่โหลดไฟล์นี้เลย)
  const loadMockData = () => new Promise((resolve, reject) => {
    if (root.FM_MOCK_DATA || !root.document) { resolve(); return; }
    const sc = root.document.createElement('script');
    sc.src = 'js/mock-data.js';
    sc.onload = () => resolve();
    sc.onerror = () => reject(fail('INTERNAL', 'โหลดข้อมูลตัวอย่างไม่ได้'));
    root.document.head.appendChild(sc);
  });
  // วันนี้ตามเขตเวลาไทย (ก่อนได้ meta.today จาก server ใช้คำนวณช่วงที่จะขอ); mock ใช้วันของข้อมูลตัวอย่าง
  FMApi.today = () => {
    if (st.mock) return (root.FM_MOCK_DATA && root.FM_MOCK_DATA.meta.today) || '2027-01-28';
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bangkok', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  };

  // กัน login วนซ้ำ: เก็บแค่เวลาที่เพิ่งสั่ง login (ไม่เก็บ token) ใน sessionStorage + memory
  const KEY = 'fm_login_at';
  const recentLogin = () => {
    const now = Date.now();
    if (st.loginAt && now - st.loginAt < 60000) return true;
    try { const v = Number(root.sessionStorage.getItem(KEY)); return !!v && now - v < 60000; } catch (e) { return false; }
  };
  const markLogin = () => {
    st.loginAt = Date.now();
    try { root.sessionStorage.setItem(KEY, String(st.loginAt)); } catch (e) { /* ไม่มี storage ก็ใช้ memory */ }
  };
  FMApi.onDenied = () => banner('fm-denied', 'บัญชีนี้ไม่มีสิทธิ์ใช้งาน กรุณาติดต่อผู้ดูแล');

  function banner(id, text, reload) {
    const d = root.document;
    if (!d || d.getElementById(id)) return;
    const bar = d.createElement('div');
    bar.id = id; bar.setAttribute('role', 'alert');
    bar.style.cssText = 'position:fixed;left:0;right:0;top:0;z-index:100;background:#fff4e5;color:#7a3a1a;padding:10px 16px;display:flex;gap:12px;align-items:center;justify-content:center;border-bottom:1px solid #f0c9a0';
    const msg = d.createElement('span');
    msg.textContent = text;
    bar.appendChild(msg);
    if (reload) {
      const b = d.createElement('button');
      b.type = 'button'; b.textContent = 'โหลดใหม่'; b.className = 'link';
      b.onclick = () => root.location.reload();
      bar.appendChild(b);
    }
    d.body.appendChild(bar);
  }

  // แถบแจ้งเมื่อ CONFLICT (ui-spec: อีกคนแก้ก่อน -> ปุ่มโหลดใหม่)
  FMApi.onConflict = () => banner('fm-conflict', 'มีคนแก้รายการนี้ก่อน โหลดใหม่', true);

  FMApi.call = async (action, params = {}) => {
    if (st.mock) { try { return await FMApi.mockCall(action, params); } catch (e) { if (e && e.code === 'CONFLICT') FMApi.onConflict(); throw e; } }
    let res;
    try {
      res = await root.fetch(root.FM_CONFIG.GAS_URL + '?r=api', {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ idToken: root.liff.getIDToken(), action, params }),
      });
    } catch (e) { throw fail('NETWORK', 'เชื่อมต่อไม่ได้ ลองใหม่อีกครั้ง'); }
    let body;
    try { body = await res.json(); } catch (e) { throw fail('INTERNAL', 'ตอบกลับไม่ถูกต้อง'); }
    if (body && body.ok) return body.data;
    const er = (body && body.error) || {};
    const code = er.code || 'INTERNAL';
    if (code === 'UNAUTHORIZED') {
      if (recentLogin()) FMApi.onDenied(); else { markLogin(); root.liff.login(); }
    }
    if (code === 'CONFLICT') FMApi.onConflict();
    throw fail(code, er.message || 'เกิดข้อผิดพลาด');
  };

  /* =================== mock: ทำงานใน memory จาก mock-data.js =================== */
  const clone = (x) => JSON.parse(JSON.stringify(x));
  const PLACEHOLDER = { mime: 'image/svg+xml', base64: 'PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNDAgMzIwIj48cmVjdCB3aWR0aD0iMjQwIiBoZWlnaHQ9IjMyMCIgZmlsbD0iI2Y0ZjFlYSIvPjxwYXRoIGQ9Ik00MCA2MGgxNjBNNDAgMTAwaDE2ME00MCAxNDBoMTIwTTQwIDE4MGgxNjBNNDAgMjIwaDkwIiBzdHJva2U9IiNiYmIiIHN0cm9rZS13aWR0aD0iNiIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIi8+PC9zdmc+' };
  let M = null; let seq = 0;
  const mem = () => {
    if (!M) {
      if (!root.FM_MOCK_DATA) throw fail('INTERNAL', 'ไม่มี mock-data.js');
      M = clone(root.FM_MOCK_DATA);
      M.onboarding = { 'PA-ONB-1': { statement_id: 'st-new-1', issuer: 'KBank', card_name: 'KBank Platinum', card_last4: '3308', holder_name: 'นาย ต้น สายสุวรรณ', credit_limit: 60000, statement_date: '2027-01-20', due_date: '2027-02-10', total_balance: 4210.5, statement_day: 20, due_day: 10, installments_detected: [], owner: 'ME', paid_before_golive: 0 } };
      M.settings = { push_monthly_cap: M.pushCap, weekly_summary_time: '20:00', monthly_summary_time: '20:00', statement_reminder_time: '09:00', recurring_remind_time: '09:00', statement_reminder_day: 1, recurring_advance_days: 1, recurring_repeat_every_days: 1, recurring_max_repeats: 3 };
    }
    return M;
  };
  const stamp = () => { seq++; return new Date(Date.UTC(2027, 0, 28, 14, 5, 0) + seq * 1000).toISOString().slice(0, 19) + '+07:00'; }; // เวลาไทยของ mock (14:05 วันที่ 28 ม.ค. 2027)
  const ver = (t) => t.updatedAt || t.created;
  const out = (t) => Object.assign(clone(t), { updatedAt: ver(t) });
  const findTx = (id) => { const t = mem().transactions.find((x) => x.id === id && !x.deletedAt); if (!t) throw fail('NOT_FOUND', 'ไม่พบรายการ'); return t; };
  const TXMAP = { account_id: 'account', to_account_id: 'to', category_id: 'category', needs_review: 'needsReview' };
  const TXKEYS = ['type', 'amount', 'date', 'time', 'account', 'to', 'category', 'owner', 'merchant', 'note', 'needsReview', 'isRefund'];
  const toTx = (p) => { const o = {}; Object.keys(p || {}).forEach((k) => { const m = TXMAP[k] || k; if (TXKEYS.indexOf(m) < 0) throw fail('VALIDATION', 'ไม่รู้จักฟิลด์ ' + k); o[m] = p[k]; }); return o; };
  const checkTx = (t) => {
    if (['expense', 'income', 'transfer'].indexOf(t.type) < 0) throw fail('VALIDATION', 'ประเภทรายการไม่ถูกต้อง');
    if (typeof t.amount !== 'number' || !(t.amount > 0)) throw fail('VALIDATION', 'ยอดต้องมากกว่า 0');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(t.date || '')) throw fail('VALIDATION', 'วันที่ไม่ถูกต้อง');
    if (t.date < mem().meta.goLive) throw fail('VALIDATION', 'วันที่ต้องไม่ก่อนวันเริ่มนับ');
    if (!mem().accounts.some((a) => a.id === t.account)) throw fail('VALIDATION', 'ไม่พบบัญชี');
  };

  const upsertBy = (list, id, patch, make) => {
    let r = id ? list.find((x) => x.id === id) : null;
    if (id && !r) throw fail('NOT_FOUND', 'ไม่พบข้อมูล');
    if (!r) { r = make(); list.push(r); }
    Object.keys(patch).forEach((k) => { if (patch[k] !== undefined) r[k] = patch[k]; });
    return clone(r);
  };
  const pick = (p, map) => { const o = {}; Object.keys(map).forEach((k) => { if (p[k] !== undefined) o[map[k]] = p[k]; }); return o; };

  // คำนวณจาก M (ข้อมูล mock ที่แก้แล้ว) โดยสลับ FM ชั่วคราวแล้วคืนค่าเดิม
  const DKEYS = ['meta', 'people', 'owners', 'defaultAccount', 'accounts', 'accountTypeName', 'categories', 'roleNote', 'installments', 'recurring', 'transactions', 'statements', 'pushCap', 'pushUsed', 'pushLog', 'range'];
  const withM = (fn) => {
    const FM = root.FM; const saved = {};
    DKEYS.forEach((k) => { saved[k] = FM[k]; }); saved.position = FM.serverPosition;
    try {
      // settings ไม่อยู่ใน FM.load KEYS (FM.load ไม่สนใจ) จึงไม่ต้องอยู่ใน DKEYS
      FM.load(Object.assign({}, mem(), { position: null }));
      return fn(FM);
    } finally { FM.load(saved); }
  };
  const snapshot = () => withM((FM) => FM.positionToServer(FM.position()));

  // รายการประจำพร้อม occurrences เดือนนี้+เดือนหน้า เหมือน recOut ของ API จริง (เรียกใน withM)
  const recWithOcc = (FM) => {
    const today = mem().meta.today; const t0 = today.slice(0, 7); const periods = [t0, FM.addMonths(t0, 1)];
    return mem().recurring.map((r) => Object.assign(clone(r), { occurrences: periods.map((per) => {
      const tx = FM.live().find((x) => x.recurring && x.recurring[0] === r.id && x.recurring[1] === per);
      const dim = Number(FM.monthEnd(per + '-01').slice(8));
      return { occ_id: '', period: per, due: `${per}-${String(Math.min(r.day, dim)).padStart(2, '0')}`, status: tx ? 'paid' : per === t0 ? 'pending' : 'scheduled', txId: tx ? tx.id : null, paidDate: tx ? tx.date : null };
    }) }));
  };
  // รูปเดียวกับ audit.list จริง: {at,by,ch,what,action,entity,entityId,before,after}
  const auditOf = (t) => (t.audit || []).map((a) => ({ at: a.at, by: a.by, ch: a.ch, what: a.what, action: a.action || (/^สร้าง/.test(a.what) ? 'create' : 'update'), entity: 'transaction', entityId: t.id, before: a.before || null, after: a.after || null }));
  const recOne = (id) => withM(recWithOcc).find((r) => r.id === id);
  const isAdjustTx = (t) => t.source === 'adjustment' || t.account === 'adjust' || t.to === 'adjust';
  const badIf = (c, m) => { if (c) throw fail('VALIDATION', m); };

  const ACTIONS = {
    'app.bootstrap': (p) => {
      const m = mem(); const f = p.from || m.meta.today.slice(0, 8) + '01'; const t = p.to || root.FM.monthEnd(m.meta.today);
      if ((p.from === undefined) !== (p.to === undefined)) throw fail('VALIDATION', 'from and to must be given together');
      const d = clone(m); delete d.settings; delete d.onboarding;
      d.transactions = d.transactions.filter((x) => !x.deletedAt && x.date >= f && x.date <= t);
      d.range = { from: f, to: t }; d.position = snapshot(); d.recurring = withM(recWithOcc);
      return d;
    },
    'dashboard.get': (p) => withM((FM) => {
      const m = mem(); const goLive = m.meta.goLive;
      const from = p.from || FM.monthStart(m.meta.today); const to = p.to || FM.monthEnd(m.meta.today);
      if (from > to) throw fail('VALIDATION', 'from must be on or before to');
      const days = (a, b) => Math.round((Date.UTC(+b.slice(0, 4), +b.slice(5, 7) - 1, +b.slice(8)) - Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8))) / 86400000) + 1;
      let f = from; let cmp = null; let partial = false;
      if (from === FM.monthStart(from) && to === FM.monthEnd(from)) { const pm = FM.addMonths(from.slice(0, 7), -1); cmp = { from: pm + '-01', to: FM.monthEnd(pm + '-01') }; }
      else if (p.compare) cmp = { from: p.compare.from, to: p.compare.to };
      else { const n = days(from, to); cmp = { from: FM.addDays(from, -n), to: FM.addDays(from, -1) }; }
      if (from < goLive) { f = goLive; cmp = null; partial = true; }
      const T = FM.totals(f, to);
      const prev = cmp && cmp.from >= goLive && cmp.to >= goLive ? FM.totals(cmp.from, cmp.to).expense : null;
      const pct = prev > 0 ? Math.round((T.expense - prev) / prev * 1000) / 10 : null;
      const byCat = {}; Object.keys(T.byCat).forEach((k) => { if (T.byCat[k] > 0) byCat[k] = T.byCat[k]; });
      const daily = {}; FM.totals(from < goLive ? goLive : from, to).txs.filter((t) => t.type === 'expense').forEach((t) => { daily[t.date] = FM.sum([daily[t.date] || 0, t.amount]); });
      const P = FM.position();
      const top = Object.entries(byCat).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, 3).map(([id, v]) => ({ category_id: id, amount: v }));
      return clone({ summary: { from: f, to, income: T.income, expense: T.expense, prev_expense: prev, pct_expense: pct, compare: cmp, top_categories: top, by_owner: T.byOwner, sales_profit: T.profit, net: P.net, partial }, position: FM.positionToServer(P), byCategory: byCat, dailyExpense: daily, reviewCount: T.txs.filter((t) => t.needsReview).length });
    }),
    'balances.get': () => snapshot(),
    'audit.list': (p) => { const t = mem().transactions.find((x) => x.id === p.entity_id); return t ? auditOf(t) : []; },
    'tx.list': (p) => {
      let items = mem().transactions.filter((t) => !t.deletedAt && (!p.from || t.date >= p.from) && (!p.to || t.date <= p.to));
      if (p.type) items = items.filter((t) => t.type === p.type);
      if (p.category_id) items = items.filter((t) => t.category === p.category_id);
      if (p.account_id) items = items.filter((t) => t.account === p.account_id || t.to === p.account_id);
      if (p.owner) items = items.filter((t) => t.owner === p.owner);
      if (p.needs_review) items = items.filter((t) => t.needsReview);
      if (p.q) { const q = String(p.q).toLowerCase(); items = items.filter((t) => (t.merchant + ' ' + t.note + ' ' + t.amount).toLowerCase().indexOf(q) >= 0); }
      items = items.slice().sort((a, b) => (a.date === b.date ? ((b.time || '23:59') > (a.time || '23:59') ? 1 : -1) : a.date < b.date ? 1 : -1));
      const sum = (ty) => root.FM.sum(items.filter((t) => t.type === ty), (t) => t.amount);
      const start = p.cursor ? Number(p.cursor) : 0;
      if (!isFinite(start) || start < 0) throw fail('VALIDATION', 'cursor ไม่ถูกต้อง');
      const page = items.slice(start, start + 50);
      return { items: page.map(out), nextCursor: start + 50 < items.length ? String(start + 50) : null, totals: { income: sum('income'), expense: sum('expense'), transferCount: items.filter((t) => t.type === 'transfer').length, count: items.length } };
    },
    'tx.get': (p) => {
      const t = findTx(p.tx_id);
      return { tx: Object.assign(out(t), { audit: auditOf(t) }), audit: auditOf(t), attachment: t.att ? { attachmentId: 'ATT-' + t.id, kind: t.att.kind } : null, links: { recurring: t.recurring, installment: t.installment, statementLine: t.statement } };
    },
    'tx.create': (p) => {
      const t = toTx(p);
      const owner = t.owner || mem().meta.me || 'ME';
      const d = String(t.date || '').replace(/-/g, '');
      const n = mem().transactions.filter((x) => x.id.indexOf('TX-' + d) === 0).length + 1;
      const now = stamp();
      const row = Object.assign({ time: '', to: '', category: '', merchant: '', note: '', isRefund: false }, t, {
        id: 'TX-' + d + '-' + String(n).padStart(4, '0'), owner, source: 'web', by: mem().meta.me || 'ME', created: now, updatedAt: now,
        att: null, needsReview: !!t.needsReview, confidence: null, recurring: null, installment: null, statement: null, mismatch: false,
        audit: [{ at: now, by: mem().meta.me || 'ME', ch: 'liff', what: 'สร้างรายการ' }], deletedAt: null,
      });
      checkTx(row);
      mem().transactions.push(row);
      return out(row);
    },
    'tx.update': (p) => {
      const t = findTx(p.tx_id);
      badIf(isAdjustTx(t), 'รายการปรับยอดแก้ไม่ได้ ให้ใช้ปรับยอดใหม่');
      if (p.updated_at !== ver(t)) throw fail('CONFLICT', 'มีคนแก้รายการนี้ก่อน โหลดใหม่');
      const patchObj = toTx(p.patch); const beforeObj = {};
      Object.keys(p.patch).forEach((k) => { beforeObj[k] = t[TXMAP[k] || k]; });
      const next = Object.assign({}, t, patchObj);
      checkTx(next);
      const now = stamp();
      Object.assign(t, next, { updatedAt: now });
      t.audit = (t.audit || []).concat([{ at: now, by: mem().meta.me || 'ME', ch: 'liff', what: 'แก้ไขรายการ', action: 'update', before: beforeObj, after: clone(p.patch) }]);
      return out(t);
    },
    'tx.delete': (p) => { const t = findTx(p.tx_id); badIf(isAdjustTx(t), 'รายการปรับยอดแก้ไม่ได้ ให้ใช้ปรับยอดใหม่'); t.deletedAt = stamp(); return { tx_id: t.id, deleted: true }; },
    'attachment.get': () => clone(PLACEHOLDER),
    'attachments.list': (p) => mem().transactions.filter((t) => t.att && !t.deletedAt && (!p.month || t.created.slice(0, 7) === p.month))
      .map((t) => ({ attachment_id: 'ATT-' + t.id, kind: t.att.kind, mime: PLACEHOLDER.mime, uploaded_at: t.created, tx_id: t.id, date: t.date })),
    'accounts.list': () => clone(mem().accounts),
    'accounts.upsert': (p) => {
      const cur = p.account_id ? mem().accounts.find((a) => a.id === p.account_id) : null;
      if (p.account_id && !cur) throw fail('NOT_FOUND', 'ไม่พบบัญชี');
      badIf(cur && cur.type === 'adjustment', 'system account cannot be edited');
      const m = Object.assign({ type: '', owner: '' }, cur || {}, pick(p, { name: 'name', type: 'type', owner: 'owner', institution: 'institution', number_hint: 'hint', aliases: 'aliases', opening_balance: 'opening', opening_date: 'openingDate', credit_limit: 'limit', statement_day: 'statementDay', due_day: 'dueDay', active: 'active', sort_order: 'sort' }));
      badIf(!String(m.name || '').trim() || String(m.name).length > 60, 'name required (max 60)');
      badIf(['bank', 'cash', 'ewallet', 'credit_card'].indexOf(m.type) < 0, 'type must be one of bank|cash|ewallet|credit_card');
      badIf(cur && p.type !== undefined && p.type !== cur.type, 'type cannot be changed');
      badIf(['ME', 'PARTNER', 'SHARED'].indexOf(m.owner) < 0, 'owner required');
      if (m.type === 'credit_card') { badIf(!(Number(m.limit) > 0), 'credit_limit must be positive for a credit card'); badIf(!m.statementDay || !m.dueDay, 'statement_day and due_day required for a credit card'); }
      return upsertBy(mem().accounts, p.account_id, pick(p, { name: 'name', type: 'type', owner: 'owner', institution: 'institution', number_hint: 'hint', aliases: 'aliases', opening_balance: 'opening', opening_date: 'openingDate', credit_limit: 'limit', statement_day: 'statementDay', due_day: 'dueDay', active: 'active', sort_order: 'sort' }),
        () => ({ id: 'acc-' + (mem().accounts.length + 1), active: true, aliases: [], institution: '', hint: '', opening: 0, openingDate: mem().meta.goLive, sort: mem().accounts.length + 1 }));
    },
    'categories.list': () => withM((FM) => { const t0 = mem().meta.today.slice(0, 7); const txs = FM.inRange(t0 + '-01', FM.monthEnd(t0 + '-01')).filter((t) => t.category); return clone(mem().categories.map((c) => { const mine = txs.filter((t) => t.category === c.id); return Object.assign({}, c, { monthCount: mine.length, monthSum: FM.sum(mine, (t) => t.amount) }); })); }),
    'categories.upsert': (p) => {
      const cur = p.category_id ? mem().categories.find((c) => c.id === p.category_id) : null;
      if (p.category_id && !cur) throw fail('NOT_FOUND', 'ไม่พบหมวด');
      const m = Object.assign({ type: '' }, cur || {}, pick(p, { name: 'name', type: 'type', icon: 'icon', active: 'active', sort_order: 'sort' }));
      badIf(['income', 'expense'].indexOf(m.type) < 0, 'type must be income|expense');
      badIf(cur && p.type !== undefined && p.type !== cur.type, 'type cannot be changed');
      badIf(!String(m.name || '').trim() || String(m.name).length > 40, 'name required (max 40)');
      badIf(cur && cur.role && m.active === false, 'system category cannot be deactivated');
      badIf(mem().categories.some((x) => x.type === m.type && (!cur || x.id !== cur.id) && String(x.name).trim().toLowerCase() === String(m.name).trim().toLowerCase()), 'category name already exists');
      return upsertBy(mem().categories, p.category_id, pick(Object.assign({}, p, p.name === undefined ? {} : { name: String(p.name).trim() }), { name: 'name', type: 'type', icon: 'icon', active: 'active', sort_order: 'sort' }),
        () => ({ id: 'cat-' + (mem().categories.length + 1), role: '', active: true, sort: mem().categories.length + 1 }));
    },
    'categories.delete': (p) => {
      const c = mem().categories.find((x) => x.id === p.category_id);
      if (!c) throw fail('NOT_FOUND', 'ไม่พบหมวด');
      if (c.role) throw fail('VALIDATION', 'หมวดของระบบลบไม่ได้');
      if (mem().transactions.some((t) => t.category === c.id) || mem().recurring.some((r) => r.category === c.id) || mem().installments.some((r) => r.category === c.id)) throw fail('VALIDATION', 'category is in use: deactivate it instead');
      mem().categories = mem().categories.filter((x) => x !== c);
      return { category_id: c.id, deleted: true };
    },
    'recurring.list': () => withM(recWithOcc),
    'recurring.upsert': (p) => {
      const cur = p.recurring_id ? mem().recurring.find((r) => r.id === p.recurring_id) : null;
      if (p.recurring_id && !cur) throw fail('NOT_FOUND', 'ไม่พบรายการประจำ');
      const patch = Object.assign(pick(p, { name: 'name', type: 'type', amount: 'amount', amount_tolerance_pct: 'tol', day_of_month: 'day', account_id: 'account', to_account_id: 'toAccount', category_id: 'category', owner: 'owner', remind_to: 'remind', active: 'active' }),
        p.match_keywords === undefined ? {} : { keywords: Array.isArray(p.match_keywords) ? p.match_keywords : String(p.match_keywords).split('|').filter(Boolean) });
      const m = Object.assign({}, cur || { toAccount: '', category: '' }, patch);
      badIf(!String(m.name || '').trim(), 'name required');
      badIf(['income', 'expense', 'transfer'].indexOf(m.type) < 0, 'type must be income|expense|transfer');
      badIf(!(Number(m.amount) > 0), 'amount must be positive');
      badIf(!(m.tol >= 0 && m.tol <= 100), 'amount_tolerance_pct must be 0..100');
      badIf(!(Number.isInteger(Number(m.day)) && m.day >= 1 && m.day <= 31), 'day_of_month must be an integer 1..31');
      badIf(!mem().accounts.some((a) => a.id === m.account && a.active), 'account_id must be an active account');
      if (m.type === 'transfer') { badIf(!mem().accounts.some((a) => a.id === m.toAccount && a.active), 'to_account_id must be an active account'); badIf(m.toAccount === m.account, 'transfer to the same account'); patch.category = ''; }
      else { patch.toAccount = ''; const c = mem().categories.find((x) => x.id === m.category); badIf(!c || c.type !== m.type, 'category must exist and match type'); }
      const saved = upsertBy(mem().recurring, p.recurring_id, patch, () => ({ id: 'rec-' + (mem().recurring.length + 1), active: true, tol: 0, keywords: [], remind: 'BOTH', owner: m.owner || (mem().accounts.find((a) => a.id === m.account) || {}).owner || 'SHARED' }));
      return recOne(saved.id);
    },
    'installments.list': () => clone(mem().installments),
    'installments.upsert': (p) => {
      const cur = p.installment_id ? mem().installments.find((x) => x.id === p.installment_id) : null;
      if (p.installment_id && !cur) throw fail('NOT_FOUND', 'ไม่พบแผนผ่อน');
      const patch = pick(p, { name: 'name', card_account_id: 'card', category_id: 'category', owner: 'owner', total_price: 'total', monthly_amount: 'monthly', periods_total: 'periods', start_month: 'startMonth', interest_type: 'interest', interest_note: 'interestNote', periods_before_tracking: 'before', status: 'status' });
      const m = Object.assign({ before: 0, status: 'active', interest: 'zero' }, cur || {}, patch);
      badIf(!String(m.name || '').trim() || String(m.name).length > 100, 'name required (max 100)');
      const card = mem().accounts.find((a) => a.id === m.card && a.active);
      badIf(!card || card.type !== 'credit_card', 'card_account_id must be an active credit card');
      const cat = mem().categories.find((c) => c.id === m.category);
      badIf(!cat || cat.type !== 'expense', 'category must be an expense category');
      badIf(!(Number(m.monthly) > 0), 'monthly_amount must be positive');
      badIf(!(Number.isInteger(Number(m.periods)) && m.periods >= 1), 'periods_total must be a positive integer');
      badIf(!/^\d{4}-(0[1-9]|1[0-2])$/.test(String(m.startMonth)), 'start_month must be YYYY-MM');
      badIf(!(Number.isInteger(Number(m.before)) && m.before >= 0 && m.before <= m.periods), 'periods_before_tracking out of range');
      badIf(['active', 'completed', 'cancelled'].indexOf(m.status) < 0, 'status must be active|completed|cancelled');
      return withM((FM) => { const r = upsertBy(mem().installments, p.installment_id, Object.assign(patch, { owner: m.owner || card.owner }), () => ({ id: 'inst-' + (mem().installments.length + 1), before: 0, status: 'active', interest: 'zero', interestNote: '' })); return Object.assign(r, { state: FM.installmentState(mem().installments.find((x) => x.id === r.id)), endMonth: FM.addMonths(r.startMonth, r.periods - 1), updatedAt: stamp() }); });
    },
    'statements.pendingReview': () => {
      const out2 = [];
      mem().statements.forEach((s) => s.lines.forEach((l, i) => {
        if (l.match !== 'mismatch_pending') return;
        const tx = mem().transactions.find((t) => t.mismatch && t.account === s.card);
        out2.push({ action_id: 'PA-' + s.id + '-' + i, kind: 'confirm_mismatch', payload: {}, created_at: s.received, expires_at: '', choices: ['use', 'keep', 'new'], statement: { id: s.id, card: s.card }, tx: tx ? out(tx) : null, line: clone(l) });
      }));
      Object.keys(mem().onboarding || {}).forEach((id) => out2.push({ action_id: id, kind: 'confirm_onboarding_card', payload: clone(mem().onboarding[id]), created_at: '2027-01-27T20:00:00+07:00', expires_at: '', choices: ['ok'] }));
      return out2;
    },
    'onboarding.get': (p) => { const o = (mem().onboarding || {})[p.action_id]; if (!o) throw fail('NOT_FOUND', 'pending action'); return clone(o); },
    'onboarding.confirm': (p) => {
      const o = (mem().onboarding || {})[p.action_id]; if (!o) throw fail('NOT_FOUND', 'pending action');
      const e = Object.assign({}, o, p.edits || {});
      badIf(!(Number(e.credit_limit) > 0), 'credit_limit must be positive');
      badIf(!(e.statement_day >= 1 && e.statement_day <= 31) || !(e.due_day >= 1 && e.due_day <= 31), 'statement_day/due_day must be 1-31');
      const acc = { id: 'acc-' + (mem().accounts.length + 1), name: e.card_name || e.issuer, type: 'credit_card', owner: e.owner, institution: e.issuer, hint: e.card_last4, aliases: [], opening: Math.max(0, Number(e.total_balance) - Number(e.paid_before_golive || 0)), openingDate: mem().meta.goLive, limit: Number(e.credit_limit), statementDay: Number(e.statement_day), dueDay: Number(e.due_day), active: true, sort: mem().accounts.length + 1 };
      mem().accounts.push(acc); delete mem().onboarding[p.action_id];
      return clone(acc);
    },
    'adjust.create': (p) => {
      const a = mem().accounts.find((x) => x.id === p.account_id && x.active && x.type !== 'adjustment');
      badIf(!a, 'account not found or inactive: ' + p.account_id);
      const min = a.openingDate > mem().meta.goLive ? a.openingDate : mem().meta.goLive;
      badIf(!root.FM.validDate(p.date) || p.date < min || p.date > mem().meta.today, 'date must be between ' + min + ' and today');
      badIf(typeof p.target_balance !== 'number' || !isFinite(p.target_balance), 'target_balance must be a number');
      const delta = withM((FM) => FM.sum([p.target_balance, -FM.balance(a.id, p.date)]));
      badIf(delta === 0, 'balance already equals target');
      const card = a.type === 'credit_card';
      const toAcc = card ? delta > 0 : delta < 0; // เพิ่มหนี้บัตร / ลดเงินในบัญชี = ไหลออกจากบัญชีนี้ไป adjust
      const now = stamp(); const n = mem().transactions.filter((x) => x.id.indexOf('TX-' + p.date.replace(/-/g, '')) === 0).length + 1;
      const row = { id: 'TX-' + p.date.replace(/-/g, '') + '-' + String(n).padStart(4, '0'), date: p.date, time: '', type: 'transfer', amount: Math.abs(delta), account: toAcc ? a.id : 'adjust', to: toAcc ? 'adjust' : a.id, category: '', owner: a.owner, merchant: 'ปรับยอด ' + a.name, note: 'ปรับยอดจากเว็บ', source: 'adjustment', by: mem().meta.me || 'ME', created: now, updatedAt: now, att: null, needsReview: false, confidence: null, recurring: null, installment: null, statement: null, mismatch: false, audit: [{ at: now, by: mem().meta.me || 'ME', ch: 'liff', what: 'ปรับยอด' }], deletedAt: null };
      mem().transactions.push(row);
      return { tx: out(row), balance: p.target_balance };
    },
    'statements.resolve': (p) => {
      const m = /^PA-(.+)-(\d+)$/.exec(p.action_id || '');
      const s = m && mem().statements.find((x) => x.id === m[1]);
      const l = s && s.lines[Number(m[2])];
      if (!l || l.match !== 'mismatch_pending') throw fail('NOT_FOUND', 'ไม่พบรายการที่รอตรวจ');
      if (['use', 'keep', 'new'].indexOf(p.choice) < 0) throw fail('VALIDATION', 'ตัวเลือกไม่ถูกต้อง');
      l.match = p.choice === 'use' ? 'matched' : p.choice === 'keep' ? 'matched' : 'added';
      mem().transactions.forEach((t) => { if (t.mismatch && t.account === s.card) { if (p.choice === 'use') t.amount = l.amount; t.mismatch = false; } });
      return { resolved: true, message: 'บันทึกแล้ว' };
    },
    'settings.get': () => ({ settings: clone(mem().settings), goLive: mem().meta.goLive, pushCap: mem().pushCap, pushUsed: mem().pushUsed || 0, pushLog: clone(mem().pushLog) }),
    'settings.update': (p) => {
      const s = p.settings || {};
      Object.keys(s).forEach((k) => { if (!(k in mem().settings)) throw fail('VALIDATION', 'ไม่รู้จักค่า ' + k); });
      Object.assign(mem().settings, s);
      if (s.push_monthly_cap !== undefined) mem().pushCap = s.push_monthly_cap;
      return ACTIONS['settings.get']();
    },
    'me.get': () => { const c = mem().meta.me; const pp = mem().people[c]; return { code: c, name: pp.name, initial: pp.initial, holder: pp.holder.slice(), defaultAccountId: mem().defaultAccount[c] || '' }; },
    'me.update': (p) => {
      const c = mem().meta.me; const pp = mem().people[c];
      if (p.display_name !== undefined) { pp.name = p.display_name; pp.initial = String(p.display_name).slice(0, 1); }
      if (p.holder_names !== undefined) pp.holder = p.holder_names.slice();
      if (p.default_account_id !== undefined) mem().defaultAccount[c] = p.default_account_id;
      return ACTIONS['me.get']();
    },
  };

  FMApi.mockCall = async (action, params) => {
    const f = Object.prototype.hasOwnProperty.call(ACTIONS, action) ? ACTIONS[action] : null;
    if (!f) throw fail('VALIDATION', 'ไม่รู้จัก action ' + action);
    return f(params || {});
  };
  FMApi.mockReset = () => { M = null; seq = 0; };
})();
