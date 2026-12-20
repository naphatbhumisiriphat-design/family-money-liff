/* Family Money — P10 เพิ่มรายการเอง (sheet จากปุ่ม "เพิ่มรายการ") -> tx.create (source web ฝั่ง server)
   หน้าที่เปิดไฟล์นี้ตั้ง UI.onChanged = () => ... เพื่อโหลดข้อมูลใหม่หลังบันทึก */
(function () {
  'use strict';
  const FM = window.FM, UI = window.UI;
  let wired = false;

  UI.addSheet = () => {
    const old = document.getElementById('add-sheet'); if (old) old.remove();
    const me = FM.meta.me;
    const d = document.createElement('dialog');
    d.className = 'sheet'; d.id = 'add-sheet'; d.setAttribute('aria-labelledby', 'add-title');
    const defAcc = FM.defaultAccount[me] || ((FM.accounts.find((a) => a.active && !a.system && a.type !== 'credit_card') || {}).id) || '';
    d.innerHTML = `<form id="add-form" novalidate>
      <div class="sheet-head"><h2 id="add-title">เพิ่มรายการ</h2><button class="icon-btn" type="button" data-close aria-label="ปิด">${UI.icon.close}</button></div>
      <div class="sheet-body">
        <p class="muted small" style="margin-bottom:16px">ปกติบันทึกในแชท LINE ได้เร็วกว่า เช่น พิมพ์ "ข้าว 120" หรือส่งรูปสลิป</p>
        <div class="form-grid">
          <div class="field full"><span class="flabel">ประเภท</span>${UI.seg('type', [['expense', 'รายจ่าย'], ['income', 'รายรับ'], ['transfer', 'โอน/จ่ายบัตร']], 'expense', 'full')}</div>
          <div class="field"><label for="f-amt">จำนวนเงิน (฿)</label><input class="input num" id="f-amt" inputmode="decimal" autocomplete="off" placeholder="0.00"></div>
          <div class="field"><label for="f-date">วันที่</label><input class="input" id="f-date" type="date" value="${UI.esc(FM.meta.today)}" min="${UI.esc(FM.meta.goLive)}"></div>
          <div class="field"><label for="f-acc" id="f-acc-l">บัญชี</label><select class="input" id="f-acc"></select></div>
          <div class="field" id="f-cat-wrap"><label for="f-cat">หมวด</label><select class="input" id="f-cat"></select></div>
          <div class="field" id="f-to-wrap" hidden><label for="f-to">ไปบัญชี</label><select class="input" id="f-to"></select></div>
          <div class="field full"><span class="flabel">ของใคร</span>${UI.seg('owner', FM.owners.map((o) => [o, UI.who(o)]), me || 'SHARED', 'full')}</div>
          <div class="field full"><label for="f-mer">ร้าน / ผู้รับ</label><input class="input" id="f-mer" maxlength="200" placeholder="เช่น ข้าวมันไก่"></div>
          <div class="field full"><label for="f-note">โน้ต</label><textarea class="input" id="f-note" maxlength="500"></textarea></div>
        </div>
        <p class="form-msg" id="f-msg" role="alert"></p>
        <div class="form-actions"><button class="btn ghost" type="button" data-close>ยกเลิก</button><button class="btn primary" type="submit" id="f-save">บันทึก</button></div>
      </div></form>`;
    document.body.appendChild(d);

    const $ = (id) => d.querySelector('#' + id);
    const type = () => UI.segVal(d, 'type') || 'expense';
    const fill = () => {
      const t = type();
      const keepAcc = $('f-acc').value || defAcc;
      $('f-acc').innerHTML = UI.accountOptions(keepAcc, (a) => (t === 'income' ? a.type !== 'credit_card' : true)) || '<option value="">ยังไม่มีบัญชี</option>';
      $('f-acc-l').textContent = t === 'transfer' ? 'จากบัญชี' : 'บัญชี';
      $('f-cat-wrap').hidden = t === 'transfer'; $('f-to-wrap').hidden = t !== 'transfer';
      if (t !== 'transfer') $('f-cat').innerHTML = UI.categoryOptions(t, ($('f-cat').value || '')) || '<option value="">ยังไม่มีหมวด</option>';
      else { const from = $('f-acc').value; $('f-to').innerHTML = UI.accountOptions($('f-to').value, (a) => a.id !== from); }
    };
    d.querySelector('[data-seg="type"]').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; b.parentElement.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); fill(); });
    $('f-acc').addEventListener('change', () => { if (type() === 'transfer') fill(); });
    fill();
    d.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => d.close()));

    $('add-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = { type: type(), amount: $('f-amt').value, date: $('f-date').value, account: $('f-acc').value, to: $('f-to').value, category: $('f-cat').value, merchant: $('f-mer').value.trim(), note: $('f-note').value.trim() };
      const errs = FM.checkTx(f, { goLive: FM.meta.goLive, fmtDate: (x) => UI.date(x) });
      const map = { amount: 'f-amt', date: 'f-date', account: 'f-acc', to: 'f-to', category: 'f-cat', merchant: 'f-mer', note: 'f-note' };
      UI.clearErrors(d);
      Object.keys(errs).forEach((k) => UI.fieldError(map[k], errs[k]));
      if (Object.keys(errs).length) { const first = d.querySelector('[aria-invalid]'); if (first) first.focus(); return; }
      const params = { type: f.type, amount: FM.parseAmount(f.amount), date: f.date, account_id: f.account, owner: UI.segVal(d, 'owner') || me, merchant: f.merchant, note: f.note };
      if (f.type === 'transfer') params.to_account_id = f.to; else params.category_id = f.category;
      const ok = await UI.run($('f-save'), $('f-msg'), async () => { await FMApi.call('tx.create', params); return true; });
      if (!ok) return;
      d.close(); UI.toast('บันทึกแล้ว');
      $('f-amt').value = ''; $('f-mer').value = ''; $('f-note').value = '';
      if (UI.onChanged) UI.onChanged();
    });
  };

  if (!wired) {
    wired = true;
    document.addEventListener('click', (e) => {
      if (!e.target.closest('[data-add-tx]')) return;
      const d = document.getElementById('add-sheet'); if (d && !d.open) d.showModal();
    });
  }
})();
