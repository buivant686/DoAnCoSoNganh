// ╔══════════════════════════════════════════════╗
// ║  staff-app.js — Logic trang nhân viên       ║
// ╚══════════════════════════════════════════════╝
'use strict';

// ── PIN đơn giản: mỗi nhân viên có PIN = 4 số cuối SĐT ──
// VD: SĐT '0901 234 567' → PIN '4567'
// Nếu nhân viên chưa có SĐT → PIN mặc định '1234'
function _pinOf(staff) {
  const digits = (staff.phone || '').replace(/\D/g, '');
  return digits.length >= 4 ? digits.slice(-4) : '1234';
}

// ── DOM shortcuts ────────────────────────────────────────
const $ = id => document.getElementById(id);
const $$ = sel => document.querySelectorAll(sel);

// ── Toast ────────────────────────────────────────────────
const Toast = {
  show(msg, type = 'ok') {
    const icons = { ok: 'fa-check-circle', err: 'fa-circle-xmark', inf: 'fa-circle-info' };
    const el = document.createElement('div');
    el.className = `toast toast-${type}`;
    el.innerHTML = `<i class="fa-solid ${icons[type] || icons.ok}"></i><span>${msg}</span>`;
    $('toast-wrap').appendChild(el);
    setTimeout(() => {
      el.classList.add('hide');
      el.addEventListener('animationend', () => el.remove(), { once: true });
    }, 2600);
  },
};

// ── Modal ────────────────────────────────────────────────
const Modal = {
  open(id)  { $(id)?.classList.add('open'); },
  close(id) { $(id)?.classList.remove('open'); },
};

// ─────────────────────────────────────────────────────────
// SESSION — Nhân viên đang đăng nhập
// ─────────────────────────────────────────────────────────
const Session = {
  _key: 'bh_staff_session',

  // Lưu phiên đăng nhập vào sessionStorage (xóa khi đóng tab)
  login(staffId) {
    sessionStorage.setItem(this._key, staffId);
  },

  logout() {
    sessionStorage.removeItem(this._key);
  },

  // Trả về object nhân viên hiện tại, null nếu chưa đăng nhập
  current() {
    const id = sessionStorage.getItem(this._key);
    if (!id) return null;
    return Store.get('staff').find(s => s.id === id) || null;
  },

  isLoggedIn() {
    return !!this.current();
  },
};

// ─────────────────────────────────────────────────────────
// CART — Giỏ hàng nhân viên
// ─────────────────────────────────────────────────────────
const StaffCart = {
  items:      [],
  tableId:    '',
  tableLabel: 'Take-away',
  discount:   0,

  add(menuId) {
    const m = Store.get('menu').find(x => x.id === menuId);
    if (!m || m.status === 'out') return;

    const existing = this.items.find(c => c.id === menuId);
    if (existing) {
      existing.qty++;
    } else {
      this.items.push({ id: m.id, name: m.name, price: m.price, qty: 1, note: '' });
    }

    this._updateSticky();
    Toast.show(`+ ${m.name}`);
  },

  adjustQty(idx, delta) {
    this.items[idx].qty += delta;
    if (this.items[idx].qty <= 0) this.items.splice(idx, 1);
    this._renderSheet();
    this._updateSticky();
  },

  setNote(idx, val) {
    this.items[idx].note = val;
  },

  selectTable(id, label) {
    this.tableId    = id;
    this.tableLabel = label;
    Render.orderTables(id);
    $('cart-table-label').textContent = label;
  },

  applyDiscount() {
    const code  = $('cart-disc-code').value.trim().toUpperCase();
    const found = Store.get('discounts').find(d => d.code === code);
    if (found) {
      this.discount = found.pct;
      Toast.show(`Giam ${found.pct}%!`);
    } else {
      this.discount = 0;
      Toast.show('Ma giam gia khong hop le', 'err');
    }
    this._renderSheet();
  },

  // Gửi pha chế → status: pending
  sendToBar() { this._submit(true); },

  // Tạo đơn → status: waiting
  create()    { this._submit(false); },

  _submit(asPending) {
    const me = Session.current();
    if (!me) return;

    if (!this.items.length) { Toast.show('Chua co mon nao!', 'err'); return; }

    const order = {
      id:       Store.nextId('O'),
      table:    this.tableLabel,
      tableId:  this.tableId,
      staff:    me.name,
      staffId:  me.id,
      items:    this.items.map(i => ({ ...i })),
      discount: this.discount,
      status:   asPending ? 'pending' : 'waiting',
      time:     _timeNow(),
    };

    // Cập nhật trạng thái bàn
    if (order.tableId) {
      const tables = Store.get('tables');
      const table  = tables.find(t => t.id === order.tableId);
      if (table) {
        table.status = asPending ? 'occupied' : 'waiting';
        table.note   = `Don ${order.id}`;
      }
      Store.set('tables', tables);
    }

    // Tăng sold count
    const menu = Store.get('menu');
    this.items.forEach(ci => {
      const m = menu.find(x => x.id === ci.id);
      if (m) m.sold += ci.qty;
    });
    Store.set('menu', menu);

    const orders = Store.get('orders');
    orders.push(order);
    Store.set('orders', orders);

    Toast.show(asPending ? 'Da gui den quay pha che!' : 'Tao don thanh cong!');

    // Reset
    this.items      = [];
    this.tableId    = '';
    this.tableLabel = 'Take-away';
    this.discount   = 0;

    Modal.close('sheet-cart');
    this._updateSticky();
    Render.orderTables('');
    _updateBadge();
  },

  openSheet() {
    this._renderSheet();
    Modal.open('sheet-cart');
  },

  _renderSheet() {
    const body = $('cart-sheet-body');
    if (!this.items.length) {
      body.innerHTML = '<div class="empty"><i class="fa-solid fa-basket-shopping"></i><p>Chua co mon nao</p></div>';
    } else {
      body.innerHTML = this.items.map((item, i) => `
        <div class="cart-row">
          <div class="cart-row-info">
            <div class="cart-row-name">${item.name}</div>
            <input class="note-inp" placeholder="Ghi chu: it duong, nhieu da..."
              value="${item.note}" oninput="StaffCart.setNote(${i}, this.value)">
          </div>
          <div class="qty-ctrl">
            <button class="qty-btn" onclick="StaffCart.adjustQty(${i}, -1)">−</button>
            <span class="qty-num">${item.qty}</span>
            <button class="qty-btn" onclick="StaffCart.adjustQty(${i}, +1)">+</button>
          </div>
          <div class="cart-price">${_moneyFull(item.price * item.qty)}</div>
        </div>`).join('');
    }

    const sub  = this.items.reduce((s, i) => s + i.price * i.qty, 0);
    const disc = Math.round(sub * this.discount / 100);
    const tot  = sub - disc;

    $('cart-sub').textContent  = _moneyFull(sub);
    $('cart-disc-amt').textContent = this.discount ? `-${_moneyFull(disc)} (${this.discount}%)` : '—';
    $('cart-total').textContent = _moneyFull(tot);
  },

  _updateSticky() {
    const sticky = $('cart-sticky');
    const count  = this.items.reduce((s, i) => s + i.qty, 0);
    const total  = this.items.reduce((s, i) => s + i.price * i.qty, 0);

    if (!count) {
      sticky.classList.add('hidden');
      return;
    }
    sticky.classList.remove('hidden');
    $('cart-sticky-count').textContent = `${count} mon`;
    $('cart-sticky-total').textContent = _money(total);
  },
};

// ─────────────────────────────────────────────────────────
// RENDER — Vẽ từng trang
// ─────────────────────────────────────────────────────────
const Render = {

  // Tab "Tạo đơn": table picker + menu grid
  orderPage() {
    this.orderTables(StaffCart.tableId);
    this._orderMenuGrid('all', '');
    StaffCart._updateSticky();

    // Gắn category tabs
    $$('#order-cat-tabs .tab').forEach(tab => {
      tab.onclick = () => {
        $$('#order-cat-tabs .tab').forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        const search = $('order-search')?.value || '';
        this._orderMenuGrid(tab.dataset.cat, search);
      };
    });

    // Gắn search
    const searchEl = $('order-search');
    if (searchEl) {
      searchEl.oninput = () => {
        const activeTab = document.querySelector('#order-cat-tabs .tab.active');
        const cat = activeTab ? activeTab.dataset.cat : 'all';
        this._orderMenuGrid(cat, searchEl.value);
      };
    }
  },

  orderTables(selectedId) {
    const tables = Store.get('tables');
    const chips  =
      `<button class="chip${!selectedId ? ' active' : ''}"
        onclick="StaffCart.selectTable('','Take-away')">Take-away</button>` +
      tables.map(t => {
        const busy = t.status === 'occupied' || t.status === 'waiting';
        const sel  = selectedId === t.id;
        return `<button class="chip${sel ? ' active' : busy ? ' busy' : ''}"
          onclick="StaffCart.selectTable('${t.id}','Ban ${t.num}')">
          Ban ${t.num}${busy ? ' (ban)' : ''}
        </button>`;
      }).join('');
    $('order-tables').innerHTML = chips;
  },

  _orderMenuGrid(cat, search) {
    const items = Store.get('menu').filter(m =>
      (cat === 'all' || m.cat === cat) &&
      (!search || m.name.toLowerCase().includes(search.toLowerCase()))
    );

    if (!items.length) {
      $('order-menu').innerHTML = '<div class="empty"><i class="fa-solid fa-mug-hot"></i><p>Khong tim thay mon</p></div>';
      return;
    }

    $('order-menu').innerHTML = items.map(m => `
      <div class="om-card-wrap">
        <div class="om-card${m.status === 'out' ? ' disabled' : ''}"
          ${m.status !== 'out' ? `onclick="StaffCart.add('${m.id}')"` : ''}>
          <img src="${m.img}" alt="${m.name}" loading="lazy">
          <div class="om-card-body">
            <div class="om-card-name">${m.name}</div>
            <div class="om-card-price">${_moneyFull(m.price)}</div>
          </div>
        </div>
        <span class="om-card-tag">${m.status === 'out' ? 'Het hang' : '×' + m.sold}</span>
      </div>`).join('');
  },

  // Tab "Thực đơn": chỉ xem
  menuPage(cat, search) {
    const items = Store.get('menu').filter(m =>
      (cat === 'all' || m.cat === cat) &&
      (!search || m.name.toLowerCase().includes(search.toLowerCase()))
    );

    const STATUS_MAP = {
      available: { cls: 'badge-green',  text: 'Con hang' },
      low:       { cls: 'badge-orange', text: 'Sap het'  },
      out:       { cls: 'badge-red',    text: 'Het hang'  },
    };

    if (!items.length) {
      $('menu-view-grid').innerHTML = '<div class="empty" style="grid-column:1/-1"><i class="fa-solid fa-book-open"></i><p>Khong co mon nao</p></div>';
      return;
    }

    $('menu-view-grid').innerHTML = items.map(m => {
      const s = STATUS_MAP[m.status] || STATUS_MAP.available;
      return `<div class="menu-view-card">
        <img src="${m.img}" alt="${m.name}" loading="lazy">
        <div class="menu-view-body">
          <div class="menu-view-name">${m.name}</div>
          <div class="menu-view-desc">${m.desc || ''}</div>
          <div class="menu-view-foot">
            <span class="menu-view-price">${_moneyFull(m.price)}</span>
            <span class="badge ${s.cls}">${s.text}</span>
          </div>
        </div>
      </div>`;
    }).join('');
  },

  // Tab "Đơn hôm nay"
  ordersPage() {
    const me       = Session.current();
    const allOrders = Store.get('orders');

    const STATUS_MAP = {
      pending:   { cls: 'badge-orange', icon: 'fa-hourglass-half', text: 'Dang pha'   },
      waiting:   { cls: 'badge-blue',   icon: 'fa-credit-card',    text: 'Cho TT'     },
      done:      { cls: 'badge-green',  icon: 'fa-check',          text: 'Hoan thanh' },
      cancelled: { cls: 'badge-gray',   icon: 'fa-ban',            text: 'Da huy'     },
    };

    const container = $('orders-list');
    if (!allOrders.length) {
      container.innerHTML = '<div class="empty"><i class="fa-solid fa-receipt"></i><p>Chua co don hang nao hom nay</p></div>';
      return;
    }

    container.innerHTML = [...allOrders].reverse().map(o => {
      const isMe  = me && o.staffId === me.id;
      const s     = STATUS_MAP[o.status] || STATUS_MAP.pending;
      const items = o.items.map(i => `${i.name} ×${i.qty}`).join(', ');

      const canMarkWaiting = isMe && o.status === 'pending';
      const canMarkDone    = isMe && o.status === 'waiting';

      return `<div class="order-card${isMe ? ' mine' : ''}">
        <div class="order-card-top">
          <div>
            <span class="order-id">${o.id}</span>
            ${isMe ? ' <span class="badge badge-orange" style="font-size:10px;padding:2px 6px">Cua toi</span>' : ''}
          </div>
          <span class="order-time">${o.table} · ${o.time || ''}</span>
        </div>
        <div class="order-items">${items}</div>
        <div class="order-foot">
          <span class="order-total">${_moneyFull(_calcTotal(o))}</span>
          <div style="display:flex;align-items:center;gap:6px">
            <span class="badge ${s.cls}"><i class="fa-solid ${s.icon}"></i> ${s.text}</span>
            ${canMarkWaiting ? `<button class="btn btn-sm btn-outline" onclick="StaffActions.markWaiting('${o.id}')">
              <i class="fa-solid fa-credit-card"></i> Cho TT
            </button>` : ''}
            ${canMarkDone ? `<button class="btn btn-sm btn-green" onclick="StaffActions.markDone('${o.id}')">
              <i class="fa-solid fa-check-double"></i> Xong
            </button>` : ''}
          </div>
        </div>
      </div>`;
    }).join('');

    // Stats
    const myOrders = allOrders.filter(o => me && o.staffId === me.id);
    const myDone   = myOrders.filter(o => o.status === 'done').reduce((s, o) => s + _calcTotal(o), 0);
    $('orders-my-count').textContent = myOrders.length;
    $('orders-my-rev').textContent   = _money(myDone);
    $('orders-total').textContent    = allOrders.length;
    _updateBadge();
  },

  // Tab "Tôi"
  profilePage() {
    const me = Session.current();
    if (!me) return;

    // Avatar initials
    const initials = me.name.split(' ').map(w => w[0]).slice(-2).join('').toUpperCase();
    $('profile-av').textContent = initials;
    $('profile-av').style.background = me.color || '#c47a1e';

    $('profile-name').textContent  = me.name;
    $('profile-role').textContent  = me.role;
    $('profile-shift').textContent = `Ca lam: ${me.shift}`;

    // Readonly form fields
    const nameRo = $('profile-name-ro');
    const roleRo = $('profile-role-ro');
    const shiftRo = $('profile-shift-ro');
    const phoneRo = $('profile-phone-ro');
    if (nameRo)  nameRo.value  = me.name  || '';
    if (roleRo)  roleRo.value  = me.role  || '';
    if (shiftRo) shiftRo.value = me.shift || '';
    if (phoneRo) phoneRo.value = me.phone || '';

    const working = me.status === 'working';
    $('profile-status').innerHTML = working
      ? '<span class="badge badge-green"><i class="fa-solid fa-circle" style="font-size:8px"></i> Dang lam viec</span>'
      : '<span class="badge badge-gray"><i class="fa-solid fa-moon"></i> Nghi ca</span>';

    // Pre-fill edit modal
    const phoneEdit = $('profile-phone');
    if (phoneEdit) phoneEdit.value = me.phone || '';
  },
};

// ─────────────────────────────────────────────────────────
// STAFF ACTIONS — Thao tác với đơn hàng
// ─────────────────────────────────────────────────────────
const StaffActions = {
  markWaiting(orderId) {
    const orders = Store.get('orders');
    const order  = orders.find(x => x.id === orderId);
    if (!order) return;
    order.status = 'waiting';

    if (order.tableId) {
      const tables = Store.get('tables');
      const table  = tables.find(t => t.id === order.tableId);
      if (table) table.status = 'waiting';
      Store.set('tables', tables);
    }

    Store.set('orders', orders);
    Toast.show(`Don ${orderId} → Cho thanh toan`, 'inf');
    Render.ordersPage();
  },

  markDone(orderId) {
    const orders = Store.get('orders');
    const order  = orders.find(x => x.id === orderId);
    if (!order) return;
    order.status = 'done';

    if (order.tableId) {
      const tables = Store.get('tables');
      const table  = tables.find(t => t.id === order.tableId);
      if (table) { table.status = 'cleaning'; table.note = ''; }
      Store.set('tables', tables);
    }

    Store.set('orders', orders);
    Toast.show(`Don ${orderId} hoan thanh!`);
    Render.ordersPage();
  },
};

// ─────────────────────────────────────────────────────────
// LOGIN
// ─────────────────────────────────────────────────────────
const Login = {
  _pin: '',
  _selectedId: '',

  init() {
    // Populate staff dropdown
    const select = $('login-staff-select');
    const list   = Store.get('staff');
    select.innerHTML = '<option value="">-- Chon nhan vien --</option>' +
      list.map(s => `<option value="${s.id}">${s.name} · ${s.role}</option>`).join('');

    select.onchange = () => {
      this._selectedId = select.value;
      this._pin = '';
      this._render();
    };
  },

  press(digit) {
    if (this._pin.length >= 4) return;
    this._pin += String(digit);
    this._render();
    if (this._pin.length === 4) this._tryLogin();
  },

  del() {
    this._pin = this._pin.slice(0, -1);
    this._render();
  },

  _render() {
    $$('.pin-dot').forEach((dot, i) => {
      dot.classList.toggle('filled', i < this._pin.length);
    });
    $('login-error').textContent = '';
  },

  _tryLogin() {
    if (!this._selectedId) {
      $('login-error').textContent = 'Vui long chon nhan vien truoc!';
      this._pin = ''; this._render(); return;
    }

    const staff = Store.get('staff').find(s => s.id === this._selectedId);
    const correct = _pinOf(staff);

    if (this._pin === correct) {
      Session.login(staff.id);
      $('login-screen').classList.add('hidden');
      _boot();
    } else {
      $('login-error').textContent = 'PIN khong dung! Thu lai.';
      // Rung nhẹ
      $$('.pin-dot').forEach(d => d.style.borderColor = 'var(--red)');
      setTimeout(() => {
        $$('.pin-dot').forEach(d => d.style.borderColor = '');
        this._pin = ''; this._render();
      }, 700);
    }
  },
};

// ─────────────────────────────────────────────────────────
// NAVIGATION
// ─────────────────────────────────────────────────────────
const Nav = {
  _current: 'order',

  go(page) {
    this._current = page;
    $$('.page').forEach(p => p.classList.remove('active'));
    $('pg-' + page)?.classList.add('active');
    $$('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.page === page));

    const renders = {
      order:   () => Render.orderPage(),
      menu:    () => Render.menuPage('all', ''),
      orders:  () => Render.ordersPage(),
      profile: () => Render.profilePage(),
    };
    renders[page]?.();
  },
};

// ─────────────────────────────────────────────────────────
// PROFILE EDIT
// ─────────────────────────────────────────────────────────
function openEditPhone() {
  Modal.open('modal-edit-phone');
}

function savePhone() {
  const me    = Session.current();
  if (!me) return;
  const phone = $('profile-phone').value.trim();
  if (!phone) { Toast.show('Nhap so dien thoai!', 'err'); return; }

  const staff = Store.get('staff');
  const idx   = staff.findIndex(s => s.id === me.id);
  if (idx > -1) staff[idx].phone = phone;
  Store.set('staff', staff);

  Modal.close('modal-edit-phone');
  Toast.show('Da cap nhat so dien thoai!');
  Render.profilePage();
}

// ─────────────────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────────────────
function _money(n) {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1).replace('.0', '') + 'M';
  if (n >= 1_000)     return (n / 1_000).toFixed(0) + 'K';
  return n.toLocaleString('vi-VN') + 'd';
}

function _moneyFull(n) {
  return n.toLocaleString('vi-VN') + 'd';
}

function _calcTotal(order) {
  const sub = order.items.reduce((s, i) => s + i.price * i.qty, 0);
  return Math.round(sub * (1 - (order.discount || 0) / 100));
}

function _timeNow() {
  const d = new Date();
  return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
}

function _updateBadge() {
  const pending = Store.get('orders').filter(o => o.status === 'pending').length;
  const badge   = $('nav-badge-orders');
  if (badge) {
    badge.textContent   = pending || '';
    badge.style.display = pending ? '' : 'none';
  }
}

function _dateNow() {
  const d    = new Date();
  const days = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
  return `${days[d.getDay()]}, ${d.getDate()}/${d.getMonth() + 1}`;
}

function _boot() {
  const me = Session.current();
  if (!me) return;

  // Topbar
  $('tb-staff-name').textContent = me.name;
  $('tb-staff-role').textContent = me.role;
  $('tb-date').textContent = _dateNow();

  // Start on order tab
  Nav.go('order');
  _updateBadge();
}

// ─────────────────────────────────────────────────────────
// MENU PAGE: category tabs + search
// ─────────────────────────────────────────────────────────
function _initMenuPage() {
  let cat = 'all', search = '';
  $$('#menu-cat-tabs .tab').forEach(tab => {
    tab.onclick = () => {
      $$('#menu-cat-tabs .tab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      cat = tab.dataset.cat;
      Render.menuPage(cat, search);
    };
  });
  const menuSearch = $('menu-search');
  if (menuSearch) {
    menuSearch.oninput = () => {
      search = menuSearch.value;
      Render.menuPage(cat, search);
    };
  }
}

// ─────────────────────────────────────────────────────────
// BOOTSTRAP
// ─────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  Store.init();

  // Modal backdrop close
  $$('.modal-bg').forEach(bd => {
    bd.addEventListener('click', e => {
      if (e.target === bd) bd.classList.remove('open');
    });
  });

  // Bottom nav
  $$('.nav-btn[data-page]').forEach(btn => {
    btn.addEventListener('click', () => Nav.go(btn.dataset.page));
  });

  // Menu page init
  _initMenuPage();

  // Check đã đăng nhập chưa (nếu reload lại tab)
  if (Session.isLoggedIn()) {
    $('login-screen').classList.add('hidden');
    Login.init(); // vẫn init để có dữ liệu
    _boot();
  } else {
    Login.init();
  }
});

function doLogout() {
  Session.logout();
  window.location.reload();
}