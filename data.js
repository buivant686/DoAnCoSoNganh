// ╔══════════════════════════════════════════╗
// ║  data.js — Dữ liệu, Store & Tính toán   ║
// ╚══════════════════════════════════════════╝
'use strict';

// ── Dữ liệu menu với ảnh Unsplash ───────────────────────
const MENU_CATALOG = [
  { id:'M01', name:'Cà Phê Đen',        cat:'hot',  price:25000, sold:52, status:'available',
    img:'https://images.unsplash.com/photo-1509042239860-f550ce710b93?w=400&q=80', desc:'Phin truyền thống đậm đà' },
  { id:'M02', name:'Cà Phê Sữa',        cat:'hot',  price:30000, sold:38, status:'available',
    img:'https://images.unsplash.com/photo-1561882468-9110e03e0f78?w=400&q=80', desc:'Phin + sữa đặc Ông Thọ' },
  { id:'M03', name:'Cappuccino',         cat:'hot',  price:45000, sold:29, status:'available',
    img:'https://images.unsplash.com/photo-1572442388796-11668a67e53d?w=400&q=80', desc:'Espresso + milk foam mịn' },
  { id:'M04', name:'Bạc Xỉu Đá',        cat:'cold', price:25000, sold:44, status:'available',
    img:'https://images.unsplash.com/photo-1517701604599-bb29b565090c?w=400&q=80', desc:'Ít cà phê, nhiều sữa, đá bào' },
  { id:'M05', name:'Matcha Latte',       cat:'cold', price:45000, sold:31, status:'available',
    img:'https://images.unsplash.com/photo-1515823064-d6e0c04616a7?w=400&q=80', desc:'Matcha Nhật + sữa tươi lạnh' },
  { id:'M06', name:'Trà Đào',            cat:'tea',  price:35000, sold:22, status:'available',
    img:'https://images.unsplash.com/photo-1556679343-c7306c1976bc?w=400&q=80', desc:'Trà xanh + đào tươi + thạch' },
  { id:'M07', name:'Trà Sữa Trân Châu', cat:'tea',  price:40000, sold:14, status:'available',
    img:'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=400&q=80', desc:'Trà oolong + sữa + trân châu đen' },
  { id:'M08', name:'Bánh Croissant',     cat:'food', price:25000, sold:29, status:'low',
    img:'https://images.unsplash.com/photo-1555507036-ab1f4038808a?w=400&q=80', desc:'Bơ Pháp, lớp vảy giòn tan' },
  { id:'M09', name:'Tiramisu',           cat:'food', price:55000, sold:18, status:'available',
    img:'https://images.unsplash.com/photo-1571877227200-a0d98ea607e9?w=400&q=80', desc:'Mascarpone + ladyfinger ý' },
];

// ── Dữ liệu mặc định ────────────────────────────────────
const DEFAULT = {
  orders: [
    { id:'O001', table:'Bàn 5',     staff:'Minh Anh',
      items:[{id:'M01',name:'Cà Phê Đen',price:25000,qty:2,note:'ít đường'},{id:'M08',name:'Bánh Croissant',price:25000,qty:1,note:''}],
      discount:0, status:'done', time:'08:30' },
    { id:'O002', table:'Bàn 2',     staff:'Tuấn Khải',
      items:[{id:'M04',name:'Bạc Xỉu Đá',price:25000,qty:3,note:'nhiều đá'}],
      discount:10, status:'pending', time:'09:05' },
    { id:'O003', table:'Take-away', staff:'Lan Phương',
      items:[{id:'M06',name:'Trà Đào',price:35000,qty:1,note:''},{id:'M05',name:'Matcha Latte',price:45000,qty:2,note:'ít sữa'}],
      discount:0, status:'done', time:'09:20' },
    { id:'O004', table:'Bàn 8',     staff:'Minh Anh',
      items:[{id:'M03',name:'Cappuccino',price:45000,qty:2,note:''},{id:'M09',name:'Tiramisu',price:55000,qty:1,note:''}],
      discount:5, status:'waiting', time:'09:45' },
  ],
  tables: [
    {id:'T01',num:1, cap:4, status:'empty',    note:''},
    {id:'T02',num:2, cap:4, status:'occupied', note:'4 khách'},
    {id:'T03',num:3, cap:2, status:'empty',    note:''},
    {id:'T04',num:4, cap:4, status:'reserved', note:'Đặt 11:00'},
    {id:'T05',num:5, cap:6, status:'occupied', note:'3 khách'},
    {id:'T06',num:6, cap:4, status:'cleaning', note:''},
    {id:'T07',num:7, cap:2, status:'empty',    note:''},
    {id:'T08',num:8, cap:4, status:'waiting',  note:'Chờ TT'},
    {id:'T09',num:9, cap:4, status:'empty',    note:''},
    {id:'T10',num:10,cap:6, status:'reserved', note:'Đặt 14:00'},
    {id:'T11',num:11,cap:4, status:'empty',    note:''},
    {id:'T12',num:12,cap:8, status:'occupied', note:'5 khách'},
  ],
  menu: JSON.parse(JSON.stringify(MENU_CATALOG)),
  inventory: [
    {id:'I01',name:'Cà phê robusta',qty:8, max:20,unit:'kg',     type:'main'},
    {id:'I02',name:'Sữa tươi',      qty:15,max:30,unit:'lít',    type:'main'},
    {id:'I03',name:'Đường kính',    qty:3, max:20,unit:'kg',     type:'main'},
    {id:'I04',name:'Đá viên',       qty:12,max:15,unit:'túi 5kg',type:'main'},
    {id:'I05',name:'Sữa đặc',       qty:2, max:10,unit:'hộp',    type:'main'},
    {id:'I06',name:'Syrup caramel', qty:6, max:10,unit:'chai',   type:'main'},
    {id:'I07',name:'Ly giấy M',     qty:8, max:10,unit:'hộp',    type:'supply'},
    {id:'I08',name:'Ly giấy L',     qty:5, max:10,unit:'hộp',    type:'supply'},
    {id:'I09',name:'Ống hút',       qty:2, max:10,unit:'túi',    type:'supply'},
    {id:'I10',name:'Hộp bánh',      qty:12,max:15,unit:'hộp',    type:'supply'},
  ],
  staff: [
    {id:'S01',name:'Nguyễn Minh Anh',role:'Pha chế', phone:'0901 234 567',shift:'Ca sáng', status:'working',color:'#c47a1e'},
    {id:'S02',name:'Trần Tuấn Khải', role:'Phục vụ', phone:'0912 345 678',shift:'Ca sáng', status:'working',color:'#2d7a5f'},
    {id:'S03',name:'Lê Lan Phương',  role:'Thu ngân',phone:'0923 456 789',shift:'Ca chiều',status:'off',    color:'#6d28d9'},
    {id:'S04',name:'Phạm Quốc Huy', role:'Pha chế', phone:'0934 567 890',shift:'Ca chiều',status:'off',    color:'#d97706'},
    {id:'S05',name:'Võ Thanh Sơn',  role:'Quản lý', phone:'0956 789 012',shift:'Cả ngày', status:'working',color:'#1c0d00'},
  ],
  discounts: [
    {code:'BREW10',pct:10},
    {code:'VIP20', pct:20},
    {code:'HAPPY5',pct:5 },
  ],
  _next: 100,
};

// ── Store (localStorage) ─────────────────────────────────
const Store = (() => {
  const KEY = 'brewhouse_v3';
  let _d = null;

  function _load() {
    try {
      const raw = localStorage.getItem(KEY);
      _d = raw ? JSON.parse(raw) : JSON.parse(JSON.stringify(DEFAULT));
    } catch {
      _d = JSON.parse(JSON.stringify(DEFAULT));
    }
  }

  function _save() {
    localStorage.setItem(KEY, JSON.stringify(_d));
  }

  return {
    get(key)       { return _d[key]; },
    set(key, val)  { _d[key] = val; _save(); },
    nextId(prefix) {
      _d._next = (_d._next || 100) + 1;
      _save();
      return prefix + String(_d._next).padStart(3, '0');
    },
    init: _load,
  };
})();

// ── Tính toán (thuần JS, không dùng DOM) ─────────────────
const Calc = {
  subtotal(order)  { return order.items.reduce((s, i) => s + i.price * i.qty, 0); },
  total(order)     { return Math.round(this.subtotal(order) * (1 - (order.discount||0)/100)); },
  revenue()        { return Store.get('orders').filter(o=>o.status==='done').reduce((s,o)=>s+this.total(o),0); },
  pendingCount()   { return Store.get('orders').filter(o=>o.status==='pending').length; },
  waitingCount()   { return Store.get('orders').filter(o=>o.status==='waiting').length; },
  progressLevel(qty, max) {
    const r = max ? qty / max : 1;
    return r > 0.5 ? 'high' : r > 0.25 ? 'medium' : 'low';
  },
  money(n) {
    if (n >= 1_000_000) return (n/1_000_000).toFixed(1).replace('.0','') + 'M';
    if (n >= 1_000)     return (n/1_000).toFixed(0) + 'K';
    return n.toLocaleString('vi-VN') + 'đ';
  },
  moneyFull(n)  { return n.toLocaleString('vi-VN') + 'đ'; },
  timeNow()     {
    const d = new Date();
    return `${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
  },
  dateNow()     {
    const d = new Date(), days = ['CN','T2','T3','T4','T5','T6','T7'];
    return `${days[d.getDay()]}, ${d.getDate()}/${d.getMonth()+1}/${d.getFullYear()}`;
  },
  initials(name) { return name.split(' ').map(w=>w[0]).slice(-2).join('').toUpperCase(); },
  topItems(limit = 4) {
    return [...Store.get('menu')].sort((a,b) => b.sold - a.sold).slice(0, limit);
  },
  topProduct() {
    const map = {};
    Store.get('orders').filter(o=>o.status==='done').forEach(o =>
      o.items.forEach(i => { map[i.name] = (map[i.name]||0) + i.qty; })
    );
    const entry = Object.entries(map).sort((a,b)=>b[1]-a[1])[0];
    return entry ? `${entry[0]} (${entry[1]} phần)` : '—';
  },
};

// ── Nhãn, icon và CSS class tĩnh ─────────────────────────
const LABEL = {
  cat:  { hot:'Cà phê nóng', cold:'Đồ lạnh', tea:'Trà', food:'Bánh ngọt' },
  icon: { hot:'fa-mug-hot',  cold:'fa-snowflake', tea:'fa-leaf', food:'fa-cookie' },
  menuStatus: {
    available: { cls:'badge-green',  text:'Còn hàng' },
    low:       { cls:'badge-orange', text:'Sắp hết'  },
    out:       { cls:'badge-red',    text:'Hết hàng'  },
  },
  orderStatus: {
    pending:   { cls:'badge-orange', icon:'fa-hourglass-half', text:'Đang pha'        },
    waiting:   { cls:'badge-blue',   icon:'fa-credit-card',    text:'Chờ thanh toán'  },
    done:      { cls:'badge-green',  icon:'fa-check',          text:'Hoàn thành'      },
    cancelled: { cls:'badge-gray',   icon:'fa-ban',            text:'Đã huỷ'          },
  },
  tableStatus: {
    empty:    { cls:'tbl-empty',    text:'Trống'     },
    occupied: { cls:'tbl-busy',     text:'Có khách'  },
    waiting:  { cls:'tbl-waiting',  text:'Chờ TT'    },
    reserved: { cls:'tbl-reserved', text:'Đặt trước' },
    cleaning: { cls:'tbl-cleaning', text:'Dọn dẹp'   },
  },
};