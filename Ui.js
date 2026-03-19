// ╔══════════════════════════════════════════╗
// ║  ui.js — Hàm hiển thị (render)          ║
// ╚══════════════════════════════════════════╝
'use strict';

// ── DOM shortcuts ────────────────────────────────────────
const $ = (id) => document.getElementById(id);
const $$ = (sel) => document.querySelectorAll(sel);

// ── Toast ────────────────────────────────────────────────
const Toast = {
  show(msg, type = 'ok') {
    const icons = { ok:'fa-check-circle', err:'fa-circle-xmark', inf:'fa-circle-info' };
    const el = document.createElement('div');
    el.className = `toast toast-${type}`;
    el.innerHTML = `<i class="fa-solid ${icons[type]||icons.ok}"></i><span>${msg}</span>`;
    $('toast-wrap').appendChild(el);
    setTimeout(() => {
      el.classList.add('hide');
      el.addEventListener('animationend', () => el.remove(), { once: true });
    }, 2800);
  },
};

// ── Modal ────────────────────────────────────────────────
const Modal = {
  open(id)  { $(id)?.classList.add('open'); },
  close(id) { $(id)?.classList.remove('open'); },
  confirm(msg, onOk) {
    $('conf-msg').textContent = msg;
    const btn = $('conf-ok');
    const handler = () => {
      onOk();
      this.close('modal-confirm');
      btn.removeEventListener('click', handler);
    };
    btn.addEventListener('click', handler);
    this.open('modal-confirm');
  },
};

// ── HTML builders (trả về string, không ghi DOM) ─────────
const Build = {
  badge(cls, icon, text) {
    const i = icon ? `<i class="fa-solid ${icon}"></i> ` : '';
    return `<span class="badge ${cls}">${i}${text}</span>`;
  },

  orderStatusBadge(status) {
    const s = LABEL.orderStatus[status] || LABEL.orderStatus.pending;
    return this.badge(s.cls, s.icon, s.text);
  },

  menuStatusBadge(status) {
    const s = LABEL.menuStatus[status] || LABEL.menuStatus.available;
    return this.badge(s.cls, '', s.text);
  },

  // Một dòng trong bảng đơn hàng
  orderRow(o, showActions = true) {
    const items = o.items.map(i => `${i.name} ×${i.qty}`).join(', ');
    const acts = showActions ? `
      <td>
        <div class="row-actions">
          ${o.status==='pending' ? `<button class="btn btn-sm btn-outline" onclick="App.markWaiting('${o.id}')" title="Chờ TT"><i class="fa-solid fa-credit-card"></i></button>` : ''}
          ${o.status==='waiting' ? `<button class="btn btn-sm btn-green" onclick="App.pay('${o.id}')" title="Thanh toán"><i class="fa-solid fa-check-double"></i></button>` : ''}
          <button class="btn btn-sm btn-outline" onclick="App.printBill('${o.id}')" title="Hóa đơn"><i class="fa-solid fa-file-invoice"></i></button>
          <button class="btn btn-sm btn-danger" onclick="App.cancelOrder('${o.id}')" title="Huỷ"><i class="fa-solid fa-ban"></i></button>
        </div>
      </td>` : '';
    return `<tr>
      <td><b>${o.id}</b></td>
      <td>${o.table}</td>
      <td>${o.staff}</td>
      <td class="text-muted" style="max-width:180px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${items}</td>
      ${o.discount ? `<td><span class="badge badge-orange">-${o.discount}%</span></td>` : '<td>—</td>'}
      <td><b class="c-caramel">${Calc.moneyFull(Calc.total(o))}</b></td>
      <td>${this.orderStatusBadge(o.status)}</td>
      ${acts}
    </tr>`;
  },

  // Card một bàn trong sơ đồ
  tableCell(t) {
    const s = LABEL.tableStatus[t.status] || LABEL.tableStatus.empty;
    return `<div class="tbl-cell ${s.cls}" onclick="App.openEditTable('${t.id}')">
      <div class="tbl-num">${t.num}</div>
      <div class="tbl-status">${s.text}</div>
      <div class="tbl-note">${t.note || (t.cap ? t.cap + ' chỗ' : '')}</div>
    </div>`;
  },

  // Card menu với ảnh
  menuCard(m) {
    const ms = LABEL.menuStatus[m.status] || LABEL.menuStatus.available;
    const catIcon = LABEL.icon[m.cat] || 'fa-star';
    return `<div class="menu-card">
      <div class="menu-img" style="background-image:url('${m.img}')">
        <span class="sold-tag">×${m.sold}</span>
        ${m.status === 'out' ? '<div class="out-overlay">Hết hàng</div>' : ''}
      </div>
      <div class="menu-info">
        <div class="menu-name">${m.name}</div>
        <div class="menu-cat"><i class="fa-solid ${catIcon}"></i> ${LABEL.cat[m.cat]||m.cat}</div>
        <div class="menu-desc text-muted">${m.desc || ''}</div>
        <div class="menu-footer">
          <span class="menu-price">${Calc.moneyFull(m.price)}</span>
          ${this.badge(ms.cls, '', ms.text)}
        </div>
        <div class="card-actions">
          <button class="btn btn-sm btn-outline" onclick="App.openEditMenu('${m.id}')"><i class="fa-solid fa-pen"></i> Sửa</button>
          <button class="btn btn-sm btn-danger btn-ico" onclick="App.deleteMenu('${m.id}')"><i class="fa-solid fa-trash"></i></button>
        </div>
      </div>
    </div>`;
  },

  // Item trong order builder (click để thêm vào giỏ)
  orderMenuItem(m) {
    const disabled = m.status === 'out';
    return `<button class="om-btn${disabled ? ' disabled' : ''}"
        ${disabled ? 'disabled' : `onclick="Cart.add('${m.id}')"`}>
      <img src="${m.img}" alt="${m.name}" loading="lazy">
      <div class="om-name">${m.name}</div>
      <div class="om-price">${Calc.moneyFull(m.price)}</div>
    </button>`;
  },

  // Dòng item trong giỏ hàng
  cartRow(item, idx) {
    return `<div class="cart-row">
      <div class="cart-row-info">
        <div class="cart-item-name">${item.name}</div>
        <input class="note-input" placeholder="Ghi chú: ít đường, nhiều đá..."
          value="${item.note}" oninput="Cart.setNote(${idx}, this.value)">
      </div>
      <div class="cart-row-ctrl">
        <button class="qty-btn" onclick="Cart.qty(${idx}, -1)">−</button>
        <span>${item.qty}</span>
        <button class="qty-btn" onclick="Cart.qty(${idx}, +1)">+</button>
        <span class="cart-price">${Calc.moneyFull(item.price * item.qty)}</span>
      </div>
    </div>`;
  },

  // Inventory row
  invRow(i) {
    const pct = i.max ? Math.round((i.qty / i.max) * 100) : 100;
    const lv  = Calc.progressLevel(i.qty, i.max);
    return `<div class="inv-row">
      <div class="inv-name">${i.name} <span class="text-muted">${i.unit}</span></div>
      <div class="inv-right">
        <span class="inv-qty">${i.qty}/${i.max||'?'}</span>
        <div class="progress"><div class="prog ${lv}" style="width:${pct}%"></div></div>
      </div>
      <div class="row-actions">
        <button class="btn btn-sm btn-outline btn-ico" onclick="App.openEditInv('${i.id}')"><i class="fa-solid fa-pen"></i></button>
        <button class="btn btn-sm btn-danger btn-ico" onclick="App.deleteInv('${i.id}')"><i class="fa-solid fa-trash"></i></button>
      </div>
    </div>`;
  },

  // Staff card
  staffCard(s) {
    const badge = s.status === 'working'
      ? this.badge('badge-green', 'fa-circle', 'Đang làm')
      : this.badge('badge-gray',  'fa-moon',   'Nghỉ ca');
    return `<div class="staff-card">
      <div class="staff-av" style="background:${s.color}">${Calc.initials(s.name)}</div>
      <div class="staff-name">${s.name}</div>
      <div class="staff-role text-muted">${s.role}</div>
      <div class="staff-meta"><i class="fa-solid fa-clock c-caramel"></i> ${s.shift}</div>
      <div class="staff-meta"><i class="fa-solid fa-phone c-caramel"></i> ${s.phone}</div>
      <div style="margin:8px 0">${badge}</div>
      <div class="card-actions">
        <button class="btn btn-sm btn-outline" onclick="App.openEditStaff('${s.id}')"><i class="fa-solid fa-pen"></i> Sửa</button>
        <button class="btn btn-sm btn-danger btn-ico" onclick="App.deleteStaff('${s.id}')"><i class="fa-solid fa-trash"></i></button>
      </div>
    </div>`;
  },
};

// ── Render từng trang ────────────────────────────────────
const Render = {
  // Dashboard
  dashboard() {
    const orders = Store.get('orders');
    const menu   = Store.get('menu');
    const staff  = Store.get('staff');

    $('d-rev').textContent    = Calc.money(Calc.revenue());
    $('d-orders').textContent = orders.length;
    $('d-items').textContent  = menu.length;
    $('d-staff').textContent  = staff.filter(s => s.status === 'working').length;
    $('badge-pending').textContent = Calc.pendingCount();

    // Top 4 món bán chạy
    $('d-top').innerHTML = Calc.topItems(4).map(m => `
      <div class="top-row">
        <img src="${m.img}" alt="${m.name}">
        <div class="top-info"><div>${m.name}</div><div class="text-muted">${m.sold} phần</div></div>
        <div class="c-caramel fw-600">${Calc.money(m.price * m.sold)}</div>
      </div>`).join('');

    // 5 đơn gần nhất
    $('d-recent').innerHTML = [...orders].slice(-5).reverse()
      .map(o => Build.orderRow(o, false)).join('');
  },

  // Order builder: menu grid
  orderMenu(filter = 'all', search = '') {
    const items = Store.get('menu').filter(m =>
      (filter === 'all' || m.cat === filter) &&
      (!search || m.name.toLowerCase().includes(search.toLowerCase()))
    );
    $('ob-menu').innerHTML = items.length
      ? items.map(m => Build.orderMenuItem(m)).join('')
      : '<p class="text-muted" style="padding:20px">Không tìm thấy món</p>';
  },

  // Order builder: table picker chips
  orderTables(selectedId) {
    const tables = Store.get('tables');
    const chips = `<button class="chip${!selectedId?' active':''}" onclick="Cart.selectTable('','Take-away')">Take-away</button>` +
      tables.map(t => {
        const busy = t.status === 'occupied' || t.status === 'waiting';
        const sel  = selectedId === t.id;
        return `<button class="chip${sel?' active':''}" onclick="Cart.selectTable('${t.id}','Bàn ${t.num}')">
          Bàn ${t.num}${busy ? ' <span class="c-muted">(bận)</span>' : ''}
        </button>`;
      }).join('');
    $('ob-tables').innerHTML = chips;
  },

  // Cart panel
  cart(cartItems, discount, tableLabel) {
    const body = $('ob-cart-body');
    if (!cartItems.length) {
      body.innerHTML = '<div class="cart-empty"><i class="fa-solid fa-basket-shopping"></i><p>Chưa có món</p></div>';
    } else {
      body.innerHTML = cartItems.map((item, i) => Build.cartRow(item, i)).join('');
    }

    const sub  = cartItems.reduce((s, i) => s + i.price * i.qty, 0);
    const disc = Math.round(sub * discount / 100);
    const tot  = sub - disc;

    $('ob-sub').textContent  = Calc.moneyFull(sub);
    $('ob-disc').textContent = discount ? `-${Calc.moneyFull(disc)} (${discount}%)` : '—';
    $('ob-total').textContent = Calc.moneyFull(tot);
    $('ob-table-label').textContent = tableLabel || 'Take-away';

    // Staff select
    const staffEl = $('ob-staff');
    const cur = staffEl?.value;
    if (staffEl) {
      staffEl.innerHTML = '<option value="">-- Chọn nhân viên --</option>' +
        Store.get('staff').map(s => `<option>${s.name}</option>`).join('');
      if (cur) staffEl.value = cur;
    }
  },

  // Tables sơ đồ
  tables() {
    const tables = Store.get('tables');
    const occ    = tables.filter(t => t.status === 'occupied').length;
    const wait   = tables.filter(t => t.status === 'waiting').length;
    $('tbl-info').innerHTML =
      `${Build.badge('badge-orange','fa-chair', occ + ' có khách')} ` +
      `${Build.badge('badge-blue','fa-credit-card', wait + ' chờ TT')}`;
    $('tbl-grid').innerHTML = tables.map(t => Build.tableCell(t)).join('');
  },

  // Lịch sử đơn
  history(filter = 'all', search = '') {
    const orders = Store.get('orders');
    const fil = orders.filter(o => {
      const mf = filter === 'all' || o.status === filter;
      const ms = !search || o.id.toLowerCase().includes(search) ||
                 o.table.toLowerCase().includes(search) ||
                 (o.staff||'').toLowerCase().includes(search);
      return mf && ms;
    });

    $('hi-pending').textContent = Calc.pendingCount();
    $('hi-waiting').textContent = Calc.waitingCount();
    $('hi-rev').textContent     = Calc.money(Calc.revenue());
    $('hi-total').textContent   = orders.length;
    $('badge-pending').textContent = Calc.pendingCount();

    const tbody = $('hi-tbody');
    const empty = $('hi-empty');
    if (!fil.length) { tbody.innerHTML = ''; empty.style.display = ''; return; }
    empty.style.display = 'none';
    tbody.innerHTML = [...fil].reverse().map(o => Build.orderRow(o, true)).join('');
  },

  // Menu page
  menu(filter = 'all', search = '') {
    const items = Store.get('menu').filter(m =>
      (filter === 'all' || m.cat === filter) &&
      (!search || m.name.toLowerCase().includes(search.toLowerCase()))
    );
    const grid = $('menu-grid');
    const empty = $('menu-empty');
    if (!items.length) { grid.innerHTML = ''; empty.style.display = ''; return; }
    empty.style.display = 'none';
    grid.innerHTML = items.map(m => Build.menuCard(m)).join('');
  },

  // Inventory
  inventory() {
    const all = Store.get('inventory');
    const low = all.filter(i => i.max && i.qty / i.max < 0.3);
    $('inv-alert').innerHTML = low.length
      ? Build.badge('badge-orange', 'fa-triangle-exclamation', `${low.length} mặt hàng sắp hết`) : '';

    $('inv-main').innerHTML = all.filter(i => i.type === 'main').map(i => Build.invRow(i)).join('')
      || '<p class="text-muted">Chưa có dữ liệu</p>';
    $('inv-supply').innerHTML = all.filter(i => i.type === 'supply').map(i => Build.invRow(i)).join('')
      || '<p class="text-muted">Chưa có dữ liệu</p>';
  },

  // Staff
  staff(search = '') {
    const list = Store.get('staff').filter(s =>
      !search || s.name.toLowerCase().includes(search) ||
      s.role.toLowerCase().includes(search) || s.phone.includes(search)
    );
    const grid  = $('staff-grid');
    const empty = $('staff-empty');
    if (!list.length) { grid.innerHTML = ''; empty.style.display = ''; return; }
    empty.style.display = 'none';
    grid.innerHTML = list.map(s => Build.staffCard(s)).join('');
  },

  // Revenue
  revenue() {
    const orders    = Store.get('orders');
    const done      = orders.filter(o => o.status === 'done');
    const cancelled = orders.filter(o => o.status === 'cancelled');
    const total     = done.reduce((s, o) => s + Calc.total(o), 0);
    const avg       = done.length ? Math.round(total / done.length) : 0;

    $('rev-total').textContent   = Calc.money(total);
    $('rev-done').textContent    = done.length;
    $('rev-cancel').textContent  = cancelled.length;
    $('rev-avg').textContent     = Calc.money(avg);
    $('rev-top').textContent     = Calc.topProduct();

    $('rev-tbody').innerHTML = done.map(o => `
      <tr>
        <td><b>${o.id}</b></td>
        <td>${o.time||'—'}</td>
        <td>${o.table}</td>
        <td>${o.staff}</td>
        <td>${o.items.map(i=>i.name+' ×'+i.qty).join(', ')}</td>
        <td>${o.discount ? `-${o.discount}%` : '—'}</td>
        <td><b class="c-caramel">${Calc.moneyFull(Calc.total(o))}</b></td>
      </tr>`).join('');
  },
};