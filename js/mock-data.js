/* Family Money — mock-data.js: ข้อมูลตัวอย่าง มกราคม 2027 (โหมด ?mock=1 / prototype เท่านั้น)
   - ไฟล์นี้มีแค่แถวตัวอย่าง ไม่มี helper คำนวณ (อยู่ใน fm-core.js ต้องโหลดก่อนไฟล์นี้)
   - ทุกยอดรวมบนหน้าจอคำนวณจากแถวในไฟล์นี้ ไม่มียอดรวมที่พิมพ์แยก
   - ข้อยกเว้นเดียว: ยอดหนี้ "ตามใบแจ้งหนี้" (statement.bankTotal) เป็นตัวเลขที่ธนาคารพิมพ์มา
     จึงถูกตรวจกับผลรวมบรรทัดด้วย console.assert (line-sum check ตามสเปกข้อ 11.3)
   - "ต้น" และ "ฝน" เป็นชื่อตัวอย่าง จะเปลี่ยนเป็นชื่อจริงตอน setup
   - วันนี้ของ mock = พฤหัสบดี 28 ม.ค. 2027 14:05 */
(function () {
  'use strict';
  const FM = window.FM;
  const D = {};

  D.meta = { today: '2027-01-28', nowTime: '14:05', goLive: '2027-01-01', household: 'บ้านต้นกับฝน', me: 'ME' };

  // คนในบ้าน: สีอ่อนเป็นตัวตน (identity) ไม่ใช่สีข้อมูล ห่างกันเกิน 60 องศา (teal กับ ส้มอิฐ) ส่วนกลางเป็นเทา
  D.people = {
    ME: { code: 'ME', name: 'ต้น', initial: 'ต', tint: '#dcefe6', ink: '#1f5a45', holder: ['นาย ต้น สายสุวรรณ', 'MR TON SAISUWAN'] },
    PARTNER: { code: 'PARTNER', name: 'ฝน', initial: 'ฝ', tint: '#f8e5d8', ink: '#7a3a1a', holder: ['นาง ฝน สายสุวรรณ', 'MRS FON SAISUWAN'] },
    SHARED: { code: 'SHARED', name: 'ส่วนกลาง', initial: 'ส', tint: '#ececec', ink: '#3d3d3d', holder: [] },
  };
  D.owners = ['ME', 'PARTNER', 'SHARED'];
  D.defaultAccount = { ME: 'kbank-ton', PARTNER: 'scb-fon' };

  D.accounts = [
    { id: 'kbank-ton', name: 'KBank ต้น', type: 'bank', owner: 'ME', institution: 'ธนาคารกสิกรไทย', hint: 'xxx-x-x4821-x', aliases: ['kbank', 'กสิกร'], opening: 48250, openingDate: '2027-01-01', active: true },
    { id: 'scb-fon', name: 'SCB ฝน', type: 'bank', owner: 'PARTNER', institution: 'ธนาคารไทยพาณิชย์', hint: 'xxx-x-x7305-x', aliases: ['scb', 'ไทยพาณิชย์'], opening: 31780, openingDate: '2027-01-01', active: true },
    { id: 'cash', name: 'เงินสด', type: 'cash', owner: 'SHARED', institution: '', hint: '', aliases: ['เงินสด'], opening: 3500, openingDate: '2027-01-01', active: true },
    { id: 'truemoney', name: 'TrueMoney ฝน', type: 'ewallet', owner: 'PARTNER', institution: 'TrueMoney Wallet', hint: '08x-xxx-4410', aliases: ['truemoney', 'ทรู'], opening: 1240, openingDate: '2027-01-01', active: true },
    { id: 'ktc-ton', name: 'KTC ต้น', type: 'credit_card', owner: 'ME', institution: 'KTC', hint: '4417', aliases: ['ktc', 'เคทีซี'], opening: 12460, openingDate: '2027-01-01', limit: 80000, statementDay: 15, dueDay: 5, active: true },
    { id: 'uob-fon', name: 'UOB ฝน', type: 'credit_card', owner: 'PARTNER', institution: 'UOB', hint: '9026', aliases: ['uob', 'ยูโอบี'], opening: 6915, openingDate: '2027-01-01', limit: 50000, statementDay: 28, dueDay: 15, active: true },
    // บัญชีพิเศษของระบบ ใช้กับรายการปรับยอด (สเปก 9.8) ไม่นับในรายงานและไม่แสดงในรายการบัญชี
    { id: 'adjust', name: 'ปรับยอด', type: 'adjustment', owner: 'SHARED', system: true, opening: 0, openingDate: '2027-01-01', active: true },
  ];
  D.accountTypeName = { bank: 'ธนาคาร', cash: 'เงินสด', ewallet: 'e-wallet', credit_card: 'บัตรเครดิต', adjustment: 'ระบบ' };

  D.categories = [
    { id: 'salary', type: 'income', name: 'เงินเดือน', role: '' },
    { id: 'bonus', type: 'income', name: 'โบนัส', role: '' },
    { id: 'sales', type: 'income', name: 'ขายของ', role: 'sales_income' },
    { id: 'inc-other', type: 'income', name: 'อื่นๆ', role: 'other' },
    { id: 'food', type: 'expense', name: 'อาหาร/เครื่องดื่ม', role: '' },
    { id: 'home', type: 'expense', name: 'ของใช้ในบ้าน', role: '' },
    { id: 'travel', type: 'expense', name: 'เดินทาง/น้ำมัน', role: '' },
    { id: 'house', type: 'expense', name: 'ค่างวดบ้าน', role: '' },
    { id: 'cardfee', type: 'expense', name: 'ค่าบัตรเครดิต', role: 'card_fee' },
    { id: 'util', type: 'expense', name: 'ค่าน้ำ/ไฟ/เน็ต/มือถือ', role: '' },
    { id: 'health', type: 'expense', name: 'สุขภาพ', role: '' },
    { id: 'shop', type: 'expense', name: 'ช้อปปิ้ง', role: '' },
    { id: 'cost', type: 'expense', name: 'ต้นทุนของที่ขาย', role: 'sales_cost' },
    { id: 'exp-other', type: 'expense', name: 'อื่นๆ', role: 'other' },
  ].map((c, i) => ({ ...c, active: true, sort: i + 1 }));
  D.roleNote = {
    sales_income: 'ใช้คำนวณกำไรขายของ',
    sales_cost: 'ใช้คำนวณกำไรขายของ',
    card_fee: 'ดอกเบี้ย/ค่าธรรมเนียมจากใบแจ้งหนี้ลงหมวดนี้',
    other: 'หมวดสำรองเมื่อ AI จัดหมวดไม่ได้',
  };

  D.installments = [
    { id: 'inst-iphone', name: 'iPhone 17', card: 'ktc-ton', category: 'shop', owner: 'ME', total: 32900, monthly: 3290, periods: 10, startMonth: '2026-11', interest: 'zero', before: 2, status: 'active' },
  ];

  D.recurring = [
    { id: 'house', name: 'ค่างวดบ้าน', type: 'expense', amount: 18500, tol: 0, day: 5, account: 'kbank-ton', category: 'house', owner: 'SHARED', keywords: ['ธอส', 'อาคารสงเคราะห์'], remind: 'BOTH' },
    { id: 'net', name: 'เน็ตบ้าน AIS Fibre', type: 'expense', amount: 649, tol: 0, day: 10, account: 'kbank-ton', category: 'util', owner: 'SHARED', keywords: ['AIS', 'Fibre'], remind: 'BOTH' },
    { id: 'elec', name: 'ค่าไฟ', type: 'expense', amount: 1800, tol: 30, day: 20, account: 'scb-fon', category: 'util', owner: 'SHARED', keywords: ['การไฟฟ้า', 'MEA'], remind: 'BOTH' },
    { id: 'water', name: 'ค่าน้ำ', type: 'expense', amount: 250, tol: 30, day: 20, account: 'scb-fon', category: 'util', owner: 'SHARED', keywords: ['การประปา', 'MWA'], remind: 'BOTH' },
    { id: 'phone-fon', name: 'มือถือฝน', type: 'expense', amount: 599, tol: 0, day: 22, account: 'uob-fon', category: 'util', owner: 'PARTNER', keywords: ['True Move', 'ทรูมูฟ'], remind: 'PARTNER' },
    { id: 'phone-ton', name: 'มือถือต้น', type: 'expense', amount: 499, tol: 0, day: 28, account: 'ktc-ton', category: 'util', owner: 'ME', keywords: ['AIS'], remind: 'ME' },
    { id: 'salary-ton', name: 'เงินเดือนต้น', type: 'income', amount: 38500, tol: 0, day: 25, account: 'kbank-ton', category: 'salary', owner: 'ME', keywords: ['เงินเดือน', 'SALARY'], remind: 'ME' },
    { id: 'salary-fon', name: 'เงินเดือนฝน', type: 'income', amount: 29800, tol: 0, day: 30, account: 'scb-fon', category: 'salary', owner: 'PARTNER', keywords: ['เงินเดือน', 'PAYROLL'], remind: 'PARTNER' },
  ].map((r) => ({ ...r, active: true }));

  // ---- รายการ: [date, time, type, amount, account, toAccount, category, owner, merchant, source, extra] ----
  const R = (items) => ({ kind: 'receipt', items });
  const SLIP = (from, to, ref) => ({ kind: 'slip', from, to, ref });
  const rows = [
    ['2027-01-01', '', 'transfer', 2380, 'ktc-ton', 'adjust', '', 'ME', 'ปรับยอดหนี้ KTC', 'web', { note: 'รายการ 16–31 ธ.ค. 2026 ที่อยู่ในใบแจ้งหนี้รอบ 15 ม.ค. (ก่อนวันเริ่มนับ)', created: '2027-01-20T21:14' }],
    ['2027-01-01', '19:42', 'expense', 486, 'ktc-ton', '', 'food', 'SHARED', 'MK สุกี้ เซ็นทรัลบางนา', 'line_image', { att: R([['สุกี้ชุดผัก', 1, 189], ['เป็ดย่าง', 1, 199], ['เครื่องดื่ม', 2, 49]]) }],
    ['2027-01-02', '11:05', 'expense', 1264.5, 'uob-fon', '', 'home', 'SHARED', "Lotus's บางนา", 'line_image', { by: 'PARTNER', att: R([['ผงซักฟอก', 2, 189], ['น้ำยาล้างจาน', 1, 65.5], ['กระดาษทิชชู่ 24 ม้วน', 1, 259], ['แปรงขัดห้องน้ำ', 1, 135], ['ถุงขยะ', 2, 89], ['น้ำดื่ม แพ็ก 12', 1, 249]]) }],
    ['2027-01-02', '12:30', 'expense', 120, 'cash', '', 'food', 'ME', 'ข้าวมันไก่', 'line_text', {}],
    ['2027-01-03', '09:15', 'expense', 1500, 'ktc-ton', '', 'travel', 'ME', 'PTT บางนา-ตราด กม.8', 'line_image', { att: R([['แก๊สโซฮอล์ 95', 1, 1500]]) }],
    ['2027-01-03', '', 'expense', 419, 'ktc-ton', '', 'exp-other', 'SHARED', 'Netflix', 'statement', { stmt: 'KTC รอบ 15 ม.ค. 2027', created: '2027-01-20T21:10' }],
    ['2027-01-04', '08:02', 'transfer', 12460, 'kbank-ton', 'ktc-ton', '', 'ME', 'จ่ายบิล KTC รอบ 15 ธ.ค.', 'line_image', { att: SLIP('KBank ต้น x4821', 'KTC บัตร 4417', '017004080212AB45') }],
    ['2027-01-04', '08:40', 'expense', 65, 'truemoney', '', 'food', 'PARTNER', 'Café Amazon', 'line_text', {}],
    ['2027-01-05', '10:12', 'expense', 18500, 'kbank-ton', '', 'house', 'SHARED', 'ธนาคารอาคารสงเคราะห์', 'line_image', { rec: ['house', '2027-01'], att: SLIP('KBank ต้น x4821', 'ธอส. สินเชื่อ 2014xxxx', '017005101247CD19') }],
    ['2027-01-05', '12:20', 'expense', 145, 'cash', '', 'food', 'PARTNER', 'ก๋วยเตี๋ยวเรือ', 'line_text', {}],
    ['2027-01-06', '18:30', 'expense', 890, 'uob-fon', '', 'health', 'PARTNER', 'Boots เมกาบางนา', 'line_image', { att: R([['วิตามินรวม', 1, 590], ['ยาแก้แพ้', 1, 300]]) }],
    ['2027-01-07', '09:30', 'expense', 2400, 'scb-fon', '', 'cost', 'PARTNER', 'ซื้อเสื้อมือสองมาขาย', 'line_image', { att: SLIP('SCB ฝน x7305', 'ร้านกระสอบเสื้อ โรงเกลือ', '202701071930A1') }],
    ['2027-01-07', '20:10', 'income', 1350, 'scb-fon', '', 'sales', 'PARTNER', 'ขายเสื้อมือสอง 6 ตัว', 'line_text', {}],
    ['2027-01-08', '', 'expense', 268, 'ktc-ton', '', 'travel', 'ME', 'Grab', 'statement', { stmt: 'KTC รอบ 15 ม.ค. 2027', created: '2027-01-20T21:10' }],
    ['2027-01-08', '19:05', 'expense', 320, 'cash', '', 'food', 'SHARED', 'ส้มตำ', 'line_text', { by: 'PARTNER' }],
    ['2027-01-09', '09:00', 'expense', 649, 'kbank-ton', '', 'util', 'SHARED', 'AIS Fibre', 'line_image', { rec: ['net', '2027-01'], att: SLIP('KBank ต้น x4821', 'AIS Fibre 88xxxx', '017009090011EF02') }],
    ['2027-01-09', '16:20', 'expense', 2150, 'uob-fon', '', 'shop', 'PARTNER', 'Uniqlo เมกาบางนา', 'line_image', { att: R([['เสื้อยืด', 2, 590], ['กางเกงขายาว', 1, 970]]) }],
    ['2027-01-10', '17:45', 'expense', 1086, 'ktc-ton', '', 'food', 'SHARED', 'Tops Market', 'line_image', { att: R([['ผักสด', 1, 214], ['หมูสับ', 1, 189], ['นมสด', 2, 96], ['ผลไม้รวม', 1, 315], ['ขนมปัง', 1, 176]]) }],
    ['2027-01-10', '20:00', 'transfer', 2000, 'kbank-ton', 'scb-fon', '', 'ME', 'โอนให้ฝน', 'line_image', { att: SLIP('KBank ต้น x4821', 'SCB ฝน x7305', '017010200004GH77') }],
    ['2027-01-11', '08:15', 'expense', 90, 'truemoney', '', 'travel', 'PARTNER', 'BTS', 'line_text', {}],
    ['2027-01-11', '08:35', 'expense', 75, 'truemoney', '', 'food', 'PARTNER', 'กาแฟ', 'line_text', {}],
    ['2027-01-12', '18:10', 'expense', 1200, 'ktc-ton', '', 'travel', 'ME', 'Shell บางนา', 'line_text', { mismatch: true }],
    ['2027-01-13', '12:10', 'expense', 210, 'cash', '', 'food', 'ME', 'ข้าวกล่อง 7-Eleven', 'line_text', {}],
    ['2027-01-14', '09:20', 'transfer', 6915, 'scb-fon', 'uob-fon', '', 'PARTNER', 'จ่ายบิล UOB รอบ 28 ธ.ค.', 'line_image', { att: SLIP('SCB ฝน x7305', 'UOB บัตร 9026', '202701140920B7') }],
    ['2027-01-14', '21:00', 'income', 1980, 'scb-fon', '', 'sales', 'PARTNER', 'ขายเสื้อ 8 ตัว (Shopee)', 'line_text', {}],
    ['2027-01-15', '00:30', 'expense', 3290, 'ktc-ton', '', 'shop', 'ME', 'ผ่อน iPhone 17 งวด 3/10', 'installment_auto', { by: 'system', inst: ['inst-iphone', 3] }],
    ['2027-01-15', '12:15', 'expense', 230, 'cash', '', 'food', 'SHARED', 'ข้าวขาหมู', 'line_text', {}],
    ['2027-01-16', '13:00', 'transfer', 1000, 'kbank-ton', 'cash', '', 'ME', 'ถอนเงินสด ATM', 'line_text', {}],
    ['2027-01-16', '19:30', 'expense', 1820, 'uob-fon', '', 'food', 'SHARED', 'Shabushi', 'line_image', { by: 'PARTNER', att: R([['บุฟเฟต์ผู้ใหญ่', 4, 455]]), edits: [{ at: '2027-01-16T21:02', by: 'PARTNER', ch: 'liff', what: 'ของใคร: ฝน → ส่วนกลาง' }] }],
    ['2027-01-17', '10:40', 'expense', 1450, 'uob-fon', '', 'travel', 'PARTNER', 'Caltex', 'line_image', { att: R([['ดีเซล B7', 1, 1450]]) }],
    ['2027-01-17', '15:10', 'expense', 538, 'cash', '', 'home', 'SHARED', 'Big C', 'line_image', { att: R([['น้ำยาถูพื้น', 2, 129], ['ไม้แขวนเสื้อ', 2, 140]]) }],
    ['2027-01-18', '08:20', 'expense', 85, 'truemoney', '', 'food', 'PARTNER', 'Café Amazon', 'line_text', {}],
    ['2027-01-19', '10:05', 'expense', 1684.2, 'scb-fon', '', 'util', 'SHARED', 'การไฟฟ้านครหลวง', 'line_image', { by: 'PARTNER', rec: ['elec', '2027-01'], att: SLIP('SCB ฝน x7305', 'MEA 0123xxxx', '202701191005C3') }],
    ['2027-01-19', '12:25', 'expense', 160, 'cash', '', 'food', 'ME', 'ข้าวผัดกะเพรา', 'line_text', {}],
    ['2027-01-20', '10:10', 'expense', 214, 'scb-fon', '', 'util', 'SHARED', 'การประปานครหลวง', 'line_image', { by: 'PARTNER', rec: ['water', '2027-01'], att: SLIP('SCB ฝน x7305', 'MWA 4471xxxx', '202701201010D4') }],
    ['2027-01-21', '12:40', 'expense', 420, 'uob-fon', '', 'food', 'PARTNER', 'Starbucks', 'line_image', { review: 0.52, att: R([['ลาเต้', 2, 145], ['ครัวซองต์', 1, 130]]) }],
    ['2027-01-21', '17:30', 'expense', 1150, 'kbank-ton', '', 'health', 'ME', 'คลินิกทันตกรรมบางนา', 'line_image', { att: SLIP('KBank ต้น x4821', 'คลินิกทันตกรรมบางนา', '017021173009IJ31') }],
    ['2027-01-22', '09:00', 'expense', 599, 'uob-fon', '', 'util', 'PARTNER', 'True Move H', 'line_text', { rec: ['phone-fon', '2027-01'] }],
    ['2027-01-22', '19:50', 'expense', 1560, 'ktc-ton', '', 'food', 'SHARED', 'Grab Food', 'line_image', { att: R([['ข้าวมันไก่ เจ้าดัง', 1, 640], ['ชานมไข่มุก', 4, 115], ['ค่าส่ง', 1, 460]]) }],
    ['2027-01-23', '14:30', 'expense', 3480, 'ktc-ton', '', 'home', 'SHARED', 'IKEA บางนา', 'line_image', { att: R([['ชั้นวางของ', 1, 1990], ['กล่องเก็บของ', 4, 199], ['โคมไฟตั้งโต๊ะ', 1, 694]]) }],
    ['2027-01-23', '18:00', 'income', 2640, 'cash', '', 'sales', 'PARTNER', 'ขายเสื้อ 11 ตัว (ตลาดนัด)', 'line_text', {}],
    ['2027-01-24', '10:00', 'expense', 1800, 'cash', '', 'cost', 'PARTNER', 'ซื้อเสื้อมาขาย', 'line_text', {}],
    ['2027-01-24', '19:15', 'expense', 690, 'scb-fon', '', 'food', 'SHARED', 'ครัวใต้บ้านเรา', 'line_image', { by: 'PARTNER', att: SLIP('SCB ฝน x7305', 'ครัวใต้บ้านเรา (พร้อมเพย์)', '202701241915E5') }],
    ['2027-01-25', '07:55', 'income', 38500, 'kbank-ton', '', 'salary', 'ME', 'เงินเดือน', 'line_image', { rec: ['salary-ton', '2027-01'], att: SLIP('บริษัทนายจ้าง (PAYROLL)', 'KBank ต้น x4821', '017025075501KL88') }],
    ['2027-01-25', '08:30', 'expense', 95, 'truemoney', '', 'food', 'PARTNER', 'กาแฟ', 'line_text', {}],
    ['2027-01-25', '20:00', 'transfer', 1000, 'scb-fon', 'truemoney', '', 'PARTNER', 'เติม TrueMoney', 'line_image', { att: SLIP('SCB ฝน x7305', 'TrueMoney 08x-xxx-4410', '202701252000F6') }],
    ['2027-01-26', '08:45', 'expense', 1250, 'ktc-ton', '', 'travel', 'ME', 'PTT ศรีนครินทร์', 'line_image', { att: R([['แก๊สโซฮอล์ 95', 1, 1250]]) }],
    ['2027-01-26', '12:20', 'expense', 240, 'cash', '', 'food', 'ME', 'ข้าวมันไก่ + น้ำ', 'line_text', {}],
    ['2027-01-27', '12:15', 'expense', 180, 'cash', '', 'food', 'PARTNER', 'ก๋วยเตี๋ยว', 'line_text', {}],
    ['2027-01-27', '18:40', 'expense', 2860, 'kbank-ton', '', 'food', 'SHARED', 'Makro บางนา', 'line_image', { att: R([['ข้าวสาร 5 กก.', 1, 245], ['น้ำมันพืช', 2, 62], ['หมูสามชั้น 2 กก.', 1, 398], ['อกไก่ 2 กก.', 1, 289], ['ผักรวม', 1, 356], ['ไข่ไก่ 30 ฟอง', 1, 128], ['น้ำดื่ม แพ็ก 12', 2, 60], ['เนื้อแช่แข็ง', 1, 690], ['ผลไม้', 1, 510]]) }],
    ['2027-01-28', '08:10', 'expense', 75, 'truemoney', '', 'food', 'PARTNER', 'กาแฟ', 'line_text', {}],
    ['2027-01-28', '12:35', 'expense', 340, 'scb-fon', '', 'food', 'PARTNER', 'ข้าวกลางวัน', 'line_image', { att: SLIP('SCB ฝน x7305', 'ร้านป้าแดง (พร้อมเพย์)', '202701281235G7') }],
    ['2027-01-28', '13:50', 'expense', 500, 'kbank-ton', '', 'exp-other', 'ME', 'นาย ธนพล แก้วมณี', 'line_image', { review: 0.48, note: 'AI ไม่แน่ใจว่าเป็นการโอนให้คนในบ้านหรือคนนอก', att: SLIP('KBank ต้น x4821', 'นาย ธนพล แก้วมณี', '017028135003MN54') }],
  ];

  const seq = {};
  D.transactions = rows.map(([date, time, type, amount, account, to, category, owner, merchant, source, x]) => {
    const d = date.replace(/-/g, '');
    seq[d] = (seq[d] || 0) + 1;
    const by = x.by || (owner === 'SHARED' ? 'ME' : owner);
    const created = x.created || `${date}T${time || '21:00'}`;
    const channel = source === 'web' ? 'liff' : source === 'installment_auto' ? 'job' : 'line';
    const audit = [{ at: created, by, ch: channel, what: 'สร้างรายการ' }].concat(x.edits || []);
    return {
      id: `TX-${d}-${String(seq[d]).padStart(4, '0')}`,
      date, time, type, amount, account, to: to || '', category: category || '', owner, merchant,
      note: x.note || '', source, by, created,
      att: x.att || null, needsReview: x.review != null, confidence: x.review != null ? x.review : 0.93,
      recurring: x.rec || null, installment: x.inst || null, statement: x.stmt || null, mismatch: !!x.mismatch,
      audit, deletedAt: null,
    };
  });

  // ใบแจ้งหนี้ (bankTotal = ตัวเลขที่ธนาคารพิมพ์ ตรวจกับผลรวมบรรทัดข้างล่าง)
  D.statements = [
    { id: 'st-ktc-2612', card: 'ktc-ton', date: '2026-12-15', due: '2027-01-05', bankTotal: 12460, status: 'done', onboarding: true, received: '2026-12-30T20:40', by: 'ME', pages: 3, lines: [] },
    { id: 'st-uob-2612', card: 'uob-fon', date: '2026-12-28', due: '2027-01-15', bankTotal: 6915, status: 'done', onboarding: true, received: '2026-12-31T10:05', by: 'PARTNER', pages: 2, lines: [] },
    {
      id: 'st-ktc-2701', card: 'ktc-ton', date: '2027-01-15', due: '2027-02-05', bankTotal: 10679, prevBalance: 12460, status: 'done', onboarding: false, received: '2027-01-20T21:08', by: 'ME', pages: 2, overlapDropped: 1,
      lines: [
        { date: '2026-12-18', desc: 'CENTRAL BANGNA', amount: 1290, type: 'purchase', match: 'ignored_pre_golive' },
        { date: '2026-12-24', desc: 'AFTER YOU MEGA', amount: 345, type: 'purchase', match: 'ignored_pre_golive' },
        { date: '2026-12-30', desc: 'PTT BANGNA-TRAD', amount: 745, type: 'purchase', match: 'ignored_pre_golive' },
        { date: '2027-01-01', desc: 'MK RESTAURANT CTW BANGNA', amount: 486, type: 'purchase', match: 'matched' },
        { date: '2027-01-03', desc: 'PTT BANGNA-TRAD KM8', amount: 1500, type: 'purchase', match: 'matched' },
        { date: '2027-01-03', desc: 'NETFLIX.COM', amount: 419, type: 'purchase', match: 'added' },
        { date: '2027-01-04', desc: 'PAYMENT - THANK YOU', amount: 12460, type: 'payment', match: 'ignored_payment' },
        { date: '2027-01-08', desc: 'GRAB* RIDE', amount: 268, type: 'purchase', match: 'added' },
        { date: '2027-01-10', desc: 'TOPS MARKET', amount: 1086, type: 'purchase', match: 'matched' },
        { date: '2027-01-12', desc: 'SHELL BANGNA', amount: 1250, type: 'purchase', match: 'mismatch_pending' },
        { date: '2027-01-15', desc: 'IPHONE 17 03/10', amount: 3290, type: 'installment', match: 'installment_ok', instNo: 3, instTotal: 10 },
      ],
    },
  ];

  // PushLog เดือน ม.ค. (ข้อความ push ที่ใช้โควตา) — ตัวอย่าง
  D.pushCap = 300;
  D.pushLog = [
    { kind: 'tx_result', label: 'ผลอ่านรูปที่ตอบกลับไม่ทัน', n: 24 },
    { kind: 'weekly', label: 'สรุปรายสัปดาห์', n: 8 },
    { kind: 'recurring_advance', label: 'เตือนล่วงหน้า 1 วัน', n: 11 },
    { kind: 'recurring_due', label: 'เตือนวันครบกำหนด', n: 6 },
  ];

  FM.load(D);
  window.FM_MOCK_DATA = D;

  /* =================== ตรวจความสอดคล้อง =================== */
  const { sum, eq } = FM;
  const today = FM.meta.today;
  const P = FM.position(today);
  const P0 = FM.position(FM.meta.goLive, true);
  const M = FM.totals(FM.meta.goLive, today);
  console.assert(eq(P.net, sum(P.money, (a) => a.value) - sum(P.cards, (a) => a.value)), 'เงินสุทธิ ต้องเท่ากับ Σบัญชี − Σหนี้บัตร');
  console.assert(eq(sum(Object.values(M.byCat)), M.expense), 'ผลรวมหมวด ต้องเท่ากับรายจ่ายรวม');
  console.assert(eq(sum(FM.owners.map((o) => M.byOwner[o].expense)), M.expense), 'รายจ่ายแยกคน ต้องรวมเท่ากับรายจ่ายรวม');
  console.assert(eq(sum(FM.owners.map((o) => M.byOwner[o].income)), M.income), 'รายรับแยกคน ต้องรวมเท่ากับรายรับรวม');
  console.assert(eq(P.net - P0.net, M.income - M.expense - M.adjust), 'เงินสุทธิที่เปลี่ยน ต้องเท่ากับ รายรับ − รายจ่าย − ปรับยอด');
  FM.statements.filter((s) => s.lines.length).forEach((s) => console.assert(eq(FM.statementCheck(s), s.bankTotal), `ผลรวมบรรทัดใบแจ้งหนี้ ${s.id} ต้องเท่ากับยอดหนี้ที่ธนาคารพิมพ์`));
  FM.installments.forEach((p) => { const st = FM.installmentState(p); console.assert(st.posted <= p.periods && eq(st.outstanding, st.left * p.monthly), `งวดผ่อน ${p.id}`); });
  P.cards.forEach((c) => console.assert(eq(c.available, c.limit - c.value - c.instPending), `วงเงินคงเหลือ ${c.id}`));
})();
