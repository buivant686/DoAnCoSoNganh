'use strict';

// ─────────────────────────────────────────────────────────
// ROLE SWITCHER
// ─────────────────────────────────────────────────────────
let currentRole = 'manager'; // 'manager' | 'staff'

function switchRole(role) {
  currentRole = role;

  // Cập nhật nút active
  document.getElementById('btn-manager').classList.toggle('active', role === 'manager');
  document.getElementById('btn-staff').classList.toggle('active', role === 'staff');

  // Hiện/ẩn panel tương ứng
  document.getElementById('panel-manager').classList.toggle('active', role === 'manager');
  document.getElementById('panel-staff').classList.toggle('active', role === 'staff');

  // Nạp danh sách nhân viên khi chuyển sang panel nhân viên
  if (role === 'staff') {
    _loadStaffList();
    _pinReset();
  }
}

// ─────────────────────────────────────────────────────────
// PANEL QUẢN LÝ — username + password
// ─────────────────────────────────────────────────────────
let _isRegister = false; // false = đăng nhập, true = đăng ký

function toggleRegister() {
  _isRegister = !_isRegister;

  document.querySelector('.btn').innerHTML = _isRegister
    ? '<i class="fa-solid fa-user-plus"></i> Đăng ký'
    : '<i class="fa-solid fa-right-to-bracket"></i> Đăng nhập';

  document.getElementById('switch-label').textContent = _isRegister ? 'Đăng nhập' : 'Đăng ký';

  document.querySelector('.switch').innerHTML = _isRegister
    ? 'Đã có tài khoản? <span id="switch-label">Đăng nhập</span>'
    : 'Chưa có tài khoản? <span id="switch-label">Đăng ký</span>';

  // Gắn lại sự kiện vì innerHTML thay thế toàn bộ
  document.querySelector('.switch').onclick = toggleRegister;
}

function handleManagerAuth() {
  const user = document.getElementById('username').value.trim();
  const pass = document.getElementById('password').value;

  if (!user || !pass) {
    alert('Vui lòng nhập đầy đủ!');
    return;
  }

  if (_isRegister) {
    // Đăng ký: lưu vào localStorage
    localStorage.setItem('bh_manager_user', user);
    localStorage.setItem('bh_manager_pass', pass);
    alert('Đăng ký thành công!');
    window.location.href = 'index.html';
  } else {
    // Đăng nhập: kiểm tra username + password
    const savedUser = localStorage.getItem('bh_manager_user');
    const savedPass = localStorage.getItem('bh_manager_pass');

    if (user === savedUser && pass === savedPass) {
      // Lưu session quản lý
      sessionStorage.setItem('bh_role', 'manager');
      window.location.href = 'index.html';
    } else {
      alert('Sai tài khoản hoặc mật khẩu!');
    }
  }
}

// ─────────────────────────────────────────────────────────
// PANEL NHÂN VIÊN — chọn tên + PIN 4 số
// ─────────────────────────────────────────────────────────
let _pin = '';

// Lấy PIN từ SĐT: 4 số cuối, mặc định '1234' nếu chưa có SĐT
function _pinOf(staff) {
  const digits = (staff.phone || '').replace(/\D/g, '');
  return digits.length >= 4 ? digits.slice(-4) : '1234';
}

// Nạp danh sách nhân viên vào select (đọc từ Store của data.js)
function _loadStaffList() {
  const select = document.getElementById('staff-select');
  const list   = Store.get('staff');

  select.innerHTML = '<option value="">-- Chọn nhân viên --</option>' +
    list.map(s => `<option value="${s.id}">${s.name} · ${s.role}</option>`).join('');
}

// Reset trạng thái PIN
function _pinReset() {
  _pin = '';
  _pinRender();
  document.getElementById('pin-error').textContent = '';
}

// Vẽ lại 4 chấm PIN
function _pinRender() {
  for (let i = 0; i < 4; i++) {
    const dot = document.getElementById('pd-' + i);
    dot.className = 'pin-dot' + (i < _pin.length ? ' filled' : '');
  }
}

// Bấm số
function pinPress(digit) {
  if (_pin.length >= 4) return;
  _pin += String(digit);
  _pinRender();

  // Tự động submit khi đủ 4 số
  if (_pin.length === 4) {
    setTimeout(pinSubmit, 120); // delay nhỏ để thấy chấm cuối
  }
}

// Xoá 1 số
function pinDel() {
  _pin = _pin.slice(0, -1);
  _pinRender();
  document.getElementById('pin-error').textContent = '';
}

// Xác nhận PIN
function pinSubmit() {
  const staffId = document.getElementById('staff-select').value;

  if (!staffId) {
    document.getElementById('pin-error').textContent = 'Vui lòng chọn tên trước!';
    _pinReset();
    return;
  }

  if (_pin.length < 4) {
    document.getElementById('pin-error').textContent = 'Nhập đủ 4 số PIN!';
    return;
  }

  const staff   = Store.get('staff').find(s => s.id === staffId);
  const correct = _pinOf(staff);

  if (_pin === correct) {
    // Đúng PIN → lưu session + chuyển trang nhân viên
    sessionStorage.setItem('bh_role',       'staff');
    sessionStorage.setItem('bh_staff_session', staff.id);
    window.location.href = 'nvmain.html';
  } else {
    // Sai PIN → hiệu ứng rung + reset
    document.getElementById('pin-error').textContent = 'PIN không đúng, thử lại!';
    document.querySelectorAll('.pin-dot').forEach(d => {
      d.classList.add('error');
      setTimeout(() => d.classList.remove('error'), 500);
    });
    setTimeout(_pinReset, 600);
  }
}

// ─────────────────────────────────────────────────────────
// BOOT — khởi tạo Store trước khi dùng
// ─────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  Store.init(); // load dữ liệu từ localStorage vào RAM

  // Nếu trang load sẵn tab nhân viên (ví dụ người dùng bấm back)
  if (currentRole === 'staff') {
    _loadStaffList();
  }
});