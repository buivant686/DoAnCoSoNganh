// ╔══════════════════════════════════════════╗
// ║  app.js — Điều hướng & Xử lý sự kiện   ║
// ╚══════════════════════════════════════════╝
'use strict';

// ── Cart state ───────────────────────────────────────────
const Cart = {
  items:      [],
  tableId:    '',
  tableLabel: 'Take-away',
  discount:   0,

  add(menuId) {
    const m = Store.get('menu').find(x => x.id === menuId);
    if (!m || m.status === 'out') return;
    const ex = this.items.find(c => c.id === menuId);
    if (ex) ex.qty++;
    else this.items.push({ id:m.id, name:m.name, price:m.price, qty:1, note:'' });
    this._sync();
    Toast.show(`+ ${m.name}`);
  },

  qty(idx, delta) {
    this.items[idx].qty += delta;
    if (this.items[idx].qty <= 0) this.items.splice(idx, 1);
    this._sync();
  },

  setNote(idx, val) { this.items[idx].note = val; },

  selectTable(id, label) {
    this.tableId = id; this.tableLabel = label;
    Render.orderTables(id);
    $('ob-table-label').textContent = label;
  },

  applyDiscount() {
    const code  = $('ob-discount-code').value.trim().toUpperCase();
    const found = Store.get('discounts').find(d => d.code === code);
    if (found) {
      this.discount = found.pct;
      Toast.show(`Áp dụng giảm ${found.pct}% thành công!`);
    } else {
      this.discount = 0;
      Toast.show('Mã giảm giá không hợp lệ', 'err');
    }
    this._sync();
  },

  clear() {
    Modal.confirm('Xoá toàn bộ giỏ hàng?', () => {
      this.items = []; this.discount = 0; this._sync();
    });
  },

  // Gửi pha chế (status = pending)
  sendToBar() { this._submit(true); },

  // Tạo đơn hoàn chỉnh (status = waiting)
  create() { this._submit(false); },

  _submit(asPending) {
    const staff = $('ob-staff').value.trim();
    if (!this.items.length) { Toast.show('Chưa có món nào!', 'err'); return; }
    if (!staff) { Toast.show('Vui lòng chọn nhân viên!', 'err'); return; }

    const order = {
      id:       Store.nextId('O'),
      table:    this.tableLabel,
      tableId:  this.tableId,
      staff,
      items:    this.items.map(i => ({...i})),
      discount: this.discount,
      status:   asPending ? 'pending' : 'waiting',
      time:     Calc.timeNow(),
    };

    // Cập nhật trạng thái bàn
    if (this.tableId) {
      const tables = Store.get('tables');
      const t = tables.find(x => x.id === this.tableId);
      if (t) { t.status = asPending ? 'occupied' : 'waiting'; t.note = `Đơn ${order.id}`; }
      Store.set('tables', tables);
    }

    // Cập nhật số lượng bán
    const menu = Store.get('menu');
    this.items.forEach(ci => {
      const m = menu.find(x => x.id === ci.id);
      if (m) m.sold += ci.qty;
    });
    Store.set('menu', menu);

    const orders = Store.get('orders');
    orders.push(order);
    Store.set('orders', orders);

    Toast.show(asPending ? '☕ Đã gửi đến quầy pha chế!' : '✓ Tạo đơn hàng thành công!');
    this.items = []; this.tableId = ''; this.tableLabel = 'Take-away'; this.discount = 0;
    this._sync();
    $('badge-pending').textContent = Calc.pendingCount();
  },

  _sync() {
    Render.cart(this.items, this.discount, this.tableLabel);
  },
};

// ── App: navigation + page actions ───────────────────────
const App = (() => {
  // ── Điều hướng ──────────────────────────────────────────
  const PAGE_MAP = {
    dashboard: () => Render.dashboard(),
    order:     () => _initOrderPage(),
    tables:    () => Render.tables(),
    history:   () => Render.history('all'),
    menu:      () => Render.menu('all'),
    inventory: () => Render.inventory(),
    staff:     () => Render.staff(),
    revenue:   () => Render.revenue(),
  };

  const TITLES = {
    dashboard:'Bảng Điều Khiển', order:'Tạo Đơn Hàng', tables:'Quản Lý Bàn',
    history:'Lịch Sử Đơn',       menu:'Thực Đơn',      inventory:'Kho Nguyên Liệu',
    staff:'Nhân Viên',            revenue:'Doanh Thu',
  };

  function navigate(page) {
    $$('.page').forEach(p => p.classList.remove('active'));
    $$('.sb-link').forEach(l => l.classList.toggle('active', l.dataset.page === page));
    $('pg-' + page)?.classList.add('active');
    $('topbar-title').textContent = TITLES[page] || '';
    PAGE_MAP[page]?.();
  }

  function _initOrderPage() {
    let catFilter = 'all', searchVal = '';

    // Gắn sự kiện tìm kiếm
    const searchEl = $('ob-search');
    if (searchEl) {
      searchEl.oninput = () => { searchVal = searchEl.value; Render.orderMenu(catFilter, searchVal); };
    }

    // Gắn sự kiện filter tab
    $$('#ob-cat-tabs .tab').forEach(t => {
      t.onclick = () => {
        $$('#ob-cat-tabs .tab').forEach(x => x.classList.remove('active'));
        t.classList.add('active');
        catFilter = t.dataset.cat;
        Render.orderMenu(catFilter, searchVal);
      };
    });

    Render.orderTables(Cart.tableId);
    Render.orderMenu('all');
    Cart._sync();
  }

  // ── Lịch sử đơn actions ────────────────────────────────
  function pay(orderId) {
    const orders = Store.get('orders');
    const o = orders.find(x => x.id === orderId);
    if (!o) return;
    Modal.confirm(`Xác nhận thanh toán đơn ${orderId}?\nTổng: ${Calc.moneyFull(Calc.total(o))}`, () => {
      o.status = 'done';
      if (o.tableId) {
        const tables = Store.get('tables');
        const t = tables.find(x => x.id === o.tableId);
        if (t) { t.status = 'cleaning'; t.note = ''; }
        Store.set('tables', tables);
      }
      Store.set('orders', orders);
      Toast.show(`✓ Đã thanh toán đơn ${orderId}`);
      Render.history(_currentFilter, _currentSearch);
      Render.dashboard();
    });
  }

  function markWaiting(orderId) {
    const orders = Store.get('orders');
    const o = orders.find(x => x.id === orderId);
    if (o) { o.status = 'waiting'; Store.set('orders', orders); }
    Toast.show(`Đơn ${orderId} → Chờ thanh toán`, 'inf');
    Render.history(_currentFilter, _currentSearch);
  }

  function cancelOrder(orderId) {
    Modal.confirm('Huỷ đơn hàng này?', () => {
      const orders = Store.get('orders');
      const o = orders.find(x => x.id === orderId);
      if (o) o.status = 'cancelled';
      Store.set('orders', orders);
      Toast.show('Đã huỷ đơn', 'err');
      Render.history(_currentFilter, _currentSearch);
    });
  }

  function printBill(orderId) {
    const o = Store.get('orders').find(x => x.id === orderId);
    if (!o) return;
    const sub  = Calc.subtotal(o);
    const disc = Math.round(sub * (o.discount||0) / 100);
    const tot  = sub - disc;
    const line = '─'.repeat(34);
    const pad  = (s, w) => String(s).padEnd(w);
    const padR = (s, w) => String(s).padStart(w);

    let b = `       ☕ BREW HOUSE ☕\n`;
    b += `    Cà phê & Thức uống Thủ công\n${line}\n`;
    b += `Đơn: ${o.id}      Giờ: ${o.time}\n`;
    b += `Bàn: ${o.table}      NV: ${o.staff}\n${line}\n`;
    o.items.forEach(i => {
      b += pad(`${i.name} x${i.qty}`, 24) + padR(Calc.moneyFull(i.price*i.qty), 10) + '\n';
      if (i.note) b += `  (${i.note})\n`;
    });
    b += `${line}\n`;
    b += pad('Tạm tính:', 24) + padR(Calc.moneyFull(sub), 10) + '\n';
    if (o.discount) b += pad(`Giảm (${o.discount}%):`, 24) + padR(`-${Calc.moneyFull(disc)}`, 10) + '\n';
    b += `${line}\n`;
    b += pad('TỔNG:', 24) + padR(Calc.moneyFull(tot), 10) + '\n';
    b += `${line}\n   Cảm ơn! Hẹn gặp lại 🙏\n`;

    $('bill-content').textContent = b;
    $('bill-title').textContent   = `Hoá đơn #${orderId}`;
    Modal.open('modal-bill');
  }

  // ── Filter state (history page) ────────────────────────
  let _currentFilter = 'all', _currentSearch = '';

  // ── Tables CRUD ────────────────────────────────────────
  function openEditTable(id) {
    const t = Store.get('tables').find(x => x.id === id);
    if (!t) return;
    $('mt-id').value = t.id; $('mt-num').value = t.num;
    $('mt-cap').value = t.cap||4; $('mt-status').value = t.status;
    $('mt-note').value = t.note||'';
    $('mt-modal-title').textContent = 'Sửa Bàn';
    Modal.open('modal-table');
  }
  function openAddTable() {
    ['mt-id','mt-num','mt-note'].forEach(id => $(id).value = '');
    $('mt-cap').value = '4'; $('mt-status').value = 'empty';
    $('mt-modal-title').textContent = 'Thêm Bàn';
    Modal.open('modal-table');
  }
  function saveTable() {
    const num = parseInt($('mt-num').value);
    if (!num) { Toast.show('Nhập số bàn!', 'err'); return; }
    const tables = Store.get('tables');
    const editId = $('mt-id').value;
    const data   = { num, cap:parseInt($('mt-cap').value)||4, status:$('mt-status').value, note:$('mt-note').value.trim() };
    if (editId) {
      const i = tables.findIndex(t => t.id === editId);
      if (i > -1) tables[i] = { ...tables[i], ...data };
      Toast.show('Đã cập nhật bàn');
    } else {
      if (tables.find(t => t.num === num)) { Toast.show(`Bàn ${num} đã tồn tại!`, 'err'); return; }
      tables.push({ id: Store.nextId('T'), ...data });
      Toast.show('Đã thêm bàn mới');
    }
    Store.set('tables', tables);
    Modal.close('modal-table');
    Render.tables();
  }

  // ── Menu CRUD ──────────────────────────────────────────
  function openEditMenu(id) {
    const m = Store.get('menu').find(x => x.id === id);
    if (!m) return;
    $('mm-id').value=m.id; $('mm-name').value=m.name; $('mm-price').value=m.price;
    $('mm-cat').value=m.cat; $('mm-status').value=m.status;
    $('mm-img').value=m.img||''; $('mm-desc').value=m.desc||'';
    $('mm-modal-title').textContent = 'Sửa Món';
    Modal.open('modal-menu');
  }
  function openAddMenu() {
    ['mm-id','mm-name','mm-price','mm-img','mm-desc'].forEach(id => $(id).value='');
    $('mm-cat').value='hot'; $('mm-status').value='available';
    $('mm-modal-title').textContent = 'Thêm Món';
    Modal.open('modal-menu');
  }
  function saveMenu() {
    const name  = $('mm-name').value.trim();
    const price = parseInt($('mm-price').value)||0;
    if (!name||!price) { Toast.show('Nhập tên và giá!', 'err'); return; }
    const items = Store.get('menu');
    const editId= $('mm-id').value;
    const data  = { name, price, cat:$('mm-cat').value, status:$('mm-status').value,
                    img:$('mm-img').value.trim(), desc:$('mm-desc').value.trim() };
    if (editId) {
      const i = items.findIndex(m => m.id === editId);
      if (i > -1) items[i] = { ...items[i], ...data };
      Toast.show('Đã cập nhật món');
    } else {
      items.push({ id:Store.nextId('M'), sold:0, ...data });
      Toast.show('Đã thêm món mới');
    }
    Store.set('menu', items);
    Modal.close('modal-menu');
    Render.menu(_menuFilter, _menuSearch);
  }
  function deleteMenu(id) {
    Modal.confirm('Xoá món này?', () => {
      Store.set('menu', Store.get('menu').filter(m => m.id !== id));
      Toast.show('Đã xoá', 'err');
      Render.menu(_menuFilter, _menuSearch);
    });
  }

  let _menuFilter = 'all', _menuSearch = '';

  // ── Inventory CRUD ─────────────────────────────────────
  function openEditInv(id) {
    const i = Store.get('inventory').find(x => x.id === id);
    if (!i) return;
    $('mi-id').value=i.id; $('mi-name').value=i.name; $('mi-qty').value=i.qty;
    $('mi-max').value=i.max||''; $('mi-unit').value=i.unit||''; $('mi-type').value=i.type;
    $('mi-modal-title').textContent = 'Sửa Nguyên Liệu';
    Modal.open('modal-inv');
  }
  function openAddInv() {
    ['mi-id','mi-name','mi-qty','mi-max','mi-unit'].forEach(id => $(id).value='');
    $('mi-type').value='main';
    $('mi-modal-title').textContent = 'Thêm Nguyên Liệu';
    Modal.open('modal-inv');
  }
  function saveInv() {
    const name = $('mi-name').value.trim();
    if (!name) { Toast.show('Nhập tên!', 'err'); return; }
    const items  = Store.get('inventory');
    const editId = $('mi-id').value;
    const data   = { name, qty:parseInt($('mi-qty').value)||0, max:parseInt($('mi-max').value)||0,
                     unit:$('mi-unit').value.trim(), type:$('mi-type').value };
    if (editId) {
      const i = items.findIndex(x => x.id === editId);
      if (i > -1) items[i] = { ...items[i], ...data };
      Toast.show('Đã cập nhật kho');
    } else {
      items.push({ id:Store.nextId('I'), ...data });
      Toast.show('Đã thêm nguyên liệu');
    }
    Store.set('inventory', items);
    Modal.close('modal-inv');
    Render.inventory();
  }
  function deleteInv(id) {
    Modal.confirm('Xoá nguyên liệu này?', () => {
      Store.set('inventory', Store.get('inventory').filter(i => i.id !== id));
      Toast.show('Đã xoá', 'err');
      Render.inventory();
    });
  }

  // ── Staff CRUD ─────────────────────────────────────────
  function openEditStaff(id) {
    const s = Store.get('staff').find(x => x.id === id);
    if (!s) return;
    $('ms-id').value=s.id; $('ms-name').value=s.name; $('ms-role').value=s.role;
    $('ms-phone').value=s.phone; $('ms-shift').value=s.shift; $('ms-status').value=s.status;
    $('ms-modal-title').textContent = 'Sửa Nhân Viên';
    Modal.open('modal-staff');
  }
  function openAddStaff() {
    ['ms-id','ms-name','ms-phone'].forEach(id => $(id).value='');
    $('ms-role').value='Pha chế'; $('ms-shift').value='Ca sáng'; $('ms-status').value='working';
    $('ms-modal-title').textContent = 'Thêm Nhân Viên';
    Modal.open('modal-staff');
  }
  function saveStaff() {
    const name = $('ms-name').value.trim();
    if (!name) { Toast.show('Nhập họ tên!', 'err'); return; }
    const list   = Store.get('staff');
    const editId = $('ms-id').value;
    const data   = { name, role:$('ms-role').value, phone:$('ms-phone').value.trim(),
                     shift:$('ms-shift').value, status:$('ms-status').value };
    if (editId) {
      const i = list.findIndex(s => s.id === editId);
      if (i > -1) list[i] = { ...list[i], ...data };
      Toast.show('Đã cập nhật nhân viên');
    } else {
      const COLORS = ['#c47a1e','#2d7a5f','#6d28d9','#d97706','#be3a2b','#2563a8'];
      list.push({ id:Store.nextId('S'), color:COLORS[list.length%COLORS.length], ...data });
      Toast.show('Đã thêm nhân viên');
    }
    Store.set('staff', list);
    Modal.close('modal-staff');
    Render.staff();
  }
  function deleteStaff(id) {
    Modal.confirm('Xoá nhân viên này?', () => {
      Store.set('staff', Store.get('staff').filter(s => s.id !== id));
      Toast.show('Đã xoá', 'err');
      Render.staff();
    });
  }

  // ── Init ────────────────────────────────────────────────
  function init() {
    Store.init();

    // Ngày tháng
    $('tb-date').innerHTML = `<i class="fa-regular fa-calendar"></i> ${Calc.dateNow()}`;

    // Sidebar nav
    $$('.sb-link[data-page]').forEach(l => {
      l.addEventListener('click', e => { e.preventDefault(); navigate(l.dataset.page); });
    });

    // Đóng modal khi click backdrop
    $$('.modal-bg').forEach(bd => {
      bd.addEventListener('click', e => { if (e.target === bd) bd.classList.remove('open'); });
    });

    // History filter tabs
    $$('#hi-tabs .tab').forEach(t => {
      t.onclick = () => {
        $$('#hi-tabs .tab').forEach(x => x.classList.remove('active'));
        t.classList.add('active');
        _currentFilter = t.dataset.filter;
        Render.history(_currentFilter, _currentSearch);
      };
    });

    // History search
    const hiSearch = $('hi-search');
    if (hiSearch) hiSearch.oninput = () => { _currentSearch = hiSearch.value.toLowerCase(); Render.history(_currentFilter, _currentSearch); };

    // Menu filter tabs
    $$('#menu-tabs .tab').forEach(t => {
      t.onclick = () => {
        $$('#menu-tabs .tab').forEach(x => x.classList.remove('active'));
        t.classList.add('active');
        _menuFilter = t.dataset.cat;
        Render.menu(_menuFilter, _menuSearch);
      };
    });
    const menuSearch = $('menu-search');
    if (menuSearch) menuSearch.oninput = () => { _menuSearch = menuSearch.value; Render.menu(_menuFilter, _menuSearch); };

    // Staff search
    const staffSearch = $('staff-search');
    if (staffSearch) staffSearch.oninput = () => Render.staff(staffSearch.value.toLowerCase());

    // Revenue period buttons (demo - all same data)
    $$('.rev-period').forEach(b => {
      b.onclick = () => { $$('.rev-period').forEach(x=>x.classList.remove('active')); b.classList.add('active'); Render.revenue(); };
    });

    // Boot dashboard
    Render.dashboard();
    $('badge-pending').textContent = Calc.pendingCount();
  }

  return {
    navigate,
    // exposed for inline handlers
    pay, markWaiting, cancelOrder, printBill,
    openEditTable, openAddTable, saveTable,
    openEditMenu, openAddMenu, saveMenu, deleteMenu,
    openEditInv,  openAddInv,  saveInv,  deleteInv,
    openEditStaff,openAddStaff,saveStaff,deleteStaff,
    init,
  };
})();

// ── Bootstrap ────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => App.init());

function logout() { window.location.href = 'Main.html'; }