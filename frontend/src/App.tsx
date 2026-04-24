import { useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import './styles.css';

type Role = 'admin' | 'manager' | 'user';
type View = 'dashboard' | 'products' | 'categories' | 'orders' | 'customers' | 'users' | 'cart' | 'swagger';
type SortDirection = 'asc' | 'desc';
type ToastType = 'success' | 'error' | 'info';

type LoginResponse = {
  success: boolean;
  data: {
    accessToken: string;
    refreshToken: string;
    user: {
      id: number;
      full_name: string;
      email: string;
      role: Role;
    };
  };
};

type Category = { id: number; name: string; slug: string; description?: string; product_count?: number; is_active: boolean };
type Product = { id: number; sku: string; name: string; slug: string; price: number; stock_qty: number; image_url?: string; category_id?: number; category_name?: string; is_active: boolean };
type Order = { id: number; order_code: string; customer_name: string; total_amount: number; status: string; payment_status: string; created_at: string };
type Customer = { id: number; full_name: string; phone: string; email?: string; city?: string; total_spent: number; loyalty_points: number; is_active?: boolean };
type UserItem = { id: number; full_name: string; email: string; phone?: string; role: Role; is_active: boolean; created_at?: string };
type CartItem = { id: number; san_pham_id: number; ten_san_pham: string; so_luong: number; don_gia: number; thanh_tien: number; hinh_anh?: string };
type Cart = { id: number; tong_so_luong: number; tam_tinh: number; items: CartItem[] };
type Dashboard = { totalOrders: number; totalRevenue: number; totalCustomers: number; lowStockProducts: number };
type AuthState = { token: string; refreshToken: string; user: { id: number; full_name: string; email: string; role: Role } };
type ToastState = { id: number; type: ToastType; text: string } | null;
type ConfirmState = { title: string; description: string; action: () => Promise<void> | void } | null;

type ProductSortKey = 'name' | 'price' | 'stock_qty';
type OrderSortKey = 'order_code' | 'customer_name' | 'total_amount' | 'status';
type CustomerSortKey = 'full_name' | 'city' | 'total_spent';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1';
const STORAGE_KEY = 'bakery_auth';
const UI_STATE_KEY = 'bakery_ui_state';
const PAGE_SIZE = 5;

const api = axios.create({ baseURL: API_URL, headers: { 'Content-Type': 'application/json' } });

function getStoredUiState() {
  try {
    const raw = localStorage.getItem(UI_STATE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(value || 0);
}

function toSlug(value: string) {
  return value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

function getViewTitle(view: View) {
  const titles: Record<View, { title: string; description: string }> = {
    dashboard: { title: 'Tổng quan', description: 'Theo dõi nhanh tình hình hoạt động của cửa hàng.' },
    products: { title: 'Sản phẩm', description: 'Quản lý danh sách bánh, giá bán và tồn kho.' },
    categories: { title: 'Danh mục', description: 'Sắp xếp sản phẩm theo nhóm để quản trị dễ hơn.' },
    orders: { title: 'Đơn hàng', description: 'Xử lý đơn mới và cập nhật trạng thái giao dịch.' },
    customers: { title: 'Khách hàng', description: 'Lưu thông tin khách và theo dõi giá trị đơn hàng.' },
    users: { title: 'Người dùng', description: 'Quản trị tài khoản nhân sự và quyền truy cập.' },
    cart: { title: 'Giỏ hàng', description: 'Thêm sản phẩm, chỉnh số lượng và tạo đơn hàng.' },
    swagger: { title: 'Swagger', description: 'Kiểm tra tài liệu API và test endpoint trực tiếp.' },
  };
  return titles[view];
}

function EmptyState({ title, description }: { title: string; description: string }) {
  return <div className="empty-state"><div className="empty-state-icon">•</div><h4>{title}</h4><p>{description}</p></div>;
}

function useDebouncedValue<T>(value: T, delay = 300) {
  const [debouncedValue, setDebouncedValue] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedValue(value), delay);
    return () => window.clearTimeout(timer);
  }, [value, delay]);
  return debouncedValue;
}

function highlightText(text: string | number | undefined, keyword: string) {
  const raw = String(text ?? '');
  if (!keyword.trim()) return raw;
  const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const parts = raw.split(new RegExp(`(${escaped})`, 'gi'));
  return parts.map((part, index) => part.toLowerCase() === keyword.toLowerCase() ? <mark key={`${part}-${index}`}>{part}</mark> : <span key={`${part}-${index}`}>{part}</span>);
}

function paginate<T>(items: T[], page: number, pageSize = PAGE_SIZE) {
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const start = (safePage - 1) * pageSize;
  return { pageItems: items.slice(start, start + pageSize), totalPages, currentPage: safePage };
}

function SortButton({ label, active, direction, onClick }: { label: string; active: boolean; direction: SortDirection; onClick: () => void }) {
  return <button type="button" className={`sort-button ${active ? 'active' : ''}`} onClick={onClick}>{label} {active ? (direction === 'asc' ? '↑' : '↓') : '↕'}</button>;
}

function Pagination({ page, totalPages, onChange }: { page: number; totalPages: number; onChange: (page: number) => void }) {
  return (
    <div className="pagination">
      <button type="button" className="secondary-button" onClick={() => onChange(Math.max(1, page - 1))} disabled={page <= 1}>Trước</button>
      <div className="pagination-info">Trang {page}/{totalPages}</div>
      <button type="button" className="secondary-button" onClick={() => onChange(Math.min(totalPages, page + 1))} disabled={page >= totalPages}>Sau</button>
    </div>
  );
}

function exportToCsv(filename: string, headers: string[], rows: (string | number)[][]) {
  const csvLines = [headers, ...rows].map((row) => row.map((value) => {
    const escaped = String(value ?? '').replace(/"/g, '""');
    return `"${escaped}"`;
  }).join(','));
  const blob = new Blob(['\uFEFF' + csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function App() {
  const storedUiState = getStoredUiState();
  const [auth, setAuth] = useState<AuthState | null>(() => {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  });
  const [loginForm, setLoginForm] = useState({ email: 'admin@tiembanhngot.vn', password: 'Admin@123456' });
  const [registerForm, setRegisterForm] = useState({ full_name: '', email: '', phone: '', password: '', address: '' });
  const [loading, setLoading] = useState(false);
  const [activeView, setActiveView] = useState<View>(storedUiState.activeView || 'dashboard');
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [toast, setToast] = useState<ToastState>(null);
  const [confirmState, setConfirmState] = useState<ConfirmState>(null);

  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [users, setUsers] = useState<UserItem[]>([]);
  const [cart, setCart] = useState<Cart | null>(null);

  const [productForm, setProductForm] = useState({ id: '', sku: '', name: '', slug: '', category_id: '', price: '', stock_qty: '', image_url: '' });
  const [categoryForm, setCategoryForm] = useState({ id: '', name: '', slug: '', description: '' });
  const [customerForm, setCustomerForm] = useState({ id: '', full_name: '', phone: '', email: '', city: '' });
  const [userForm, setUserForm] = useState({ id: '', full_name: '', email: '', phone: '', password: '', role: 'user' as Role });
  const [cartForm, setCartForm] = useState({ san_pham_id: '', so_luong: '1' });
  const [orderForm, setOrderForm] = useState({ customer_name: '', customer_phone: '', customer_address: '', payment_method: 'cash' });

  const [productSearch, setProductSearch] = useState(storedUiState.productSearch || '');
  const [productCategoryFilter, setProductCategoryFilter] = useState(storedUiState.productCategoryFilter || 'all');
  const [productPage, setProductPage] = useState(storedUiState.productPage || 1);
  const [productSort, setProductSort] = useState<{ key: ProductSortKey; direction: SortDirection }>(storedUiState.productSort || { key: 'name', direction: 'asc' });

  const [orderSearch, setOrderSearch] = useState(storedUiState.orderSearch || '');
  const [orderStatusFilter, setOrderStatusFilter] = useState(storedUiState.orderStatusFilter || 'all');
  const [orderPage, setOrderPage] = useState(storedUiState.orderPage || 1);
  const [orderSort, setOrderSort] = useState<{ key: OrderSortKey; direction: SortDirection }>(storedUiState.orderSort || { key: 'order_code', direction: 'asc' });

  const [customerSearch, setCustomerSearch] = useState(storedUiState.customerSearch || '');
  const [customerCityFilter, setCustomerCityFilter] = useState(storedUiState.customerCityFilter || 'all');
  const [customerPage, setCustomerPage] = useState(storedUiState.customerPage || 1);
  const [customerSort, setCustomerSort] = useState<{ key: CustomerSortKey; direction: SortDirection }>(storedUiState.customerSort || { key: 'full_name', direction: 'asc' });

  const debouncedProductSearch = useDebouncedValue(productSearch);
  const debouncedOrderSearch = useDebouncedValue(orderSearch);
  const debouncedCustomerSearch = useDebouncedValue(customerSearch);

  useEffect(() => {
    if (auth?.token) {
      api.defaults.headers.common.Authorization = `Bearer ${auth.token}`;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(auth));
      loadData(auth.user.role);
    } else {
      delete api.defaults.headers.common.Authorization;
      localStorage.removeItem(STORAGE_KEY);
    }
  }, [auth]);

  useEffect(() => setIsMobileNavOpen(false), [activeView]);
  useEffect(() => {
    localStorage.setItem(UI_STATE_KEY, JSON.stringify({
      activeView,
      productSearch,
      productCategoryFilter,
      productPage,
      productSort,
      orderSearch,
      orderStatusFilter,
      orderPage,
      orderSort,
      customerSearch,
      customerCityFilter,
      customerPage,
      customerSort,
    }));
  }, [activeView, productSearch, productCategoryFilter, productPage, productSort, orderSearch, orderStatusFilter, orderPage, orderSort, customerSearch, customerCityFilter, customerPage, customerSort]);
  useEffect(() => { if (!toast) return; const t = window.setTimeout(() => setToast(null), 3200); return () => window.clearTimeout(t); }, [toast]);
  useEffect(() => setProductPage(1), [debouncedProductSearch, productCategoryFilter, productSort]);
  useEffect(() => setOrderPage(1), [debouncedOrderSearch, orderStatusFilter, orderSort]);
  useEffect(() => setCustomerPage(1), [debouncedCustomerSearch, customerCityFilter, customerSort]);

  const stats = useMemo(() => ([
    { label: 'Sản phẩm', value: products.length.toString() },
    { label: 'Danh mục', value: categories.length.toString() },
    { label: 'Đơn hàng', value: orders.length.toString() },
    { label: 'Khách hàng', value: customers.length.toString() },
  ]), [products.length, categories.length, orders.length, customers.length]);

  const pageMeta = getViewTitle(activeView);
  const role = auth?.user.role || 'user';
  const canManage = role === 'admin' || role === 'manager';
  const canManageUsers = role === 'admin';

  const productFiltered = useMemo(() => {
    const keyword = debouncedProductSearch.trim().toLowerCase();
    const filtered = products.filter((product) => {
      const matchesSearch = !keyword || [product.name, product.sku, product.slug, product.category_name].some((v) => String(v || '').toLowerCase().includes(keyword));
      const matchesCategory = productCategoryFilter === 'all' || String(product.category_id || '') === productCategoryFilter;
      return matchesSearch && matchesCategory;
    });
    return [...filtered].sort((a, b) => {
      const dir = productSort.direction === 'asc' ? 1 : -1;
      const values = {
        name: [a.name.localeCompare(b.name), 0],
        price: [a.price - b.price, 0],
        stock_qty: [a.stock_qty - b.stock_qty, 0],
      } as const;
      return values[productSort.key][0] * dir;
    });
  }, [products, debouncedProductSearch, productCategoryFilter, productSort]);

  const orderFiltered = useMemo(() => {
    const keyword = debouncedOrderSearch.trim().toLowerCase();
    const filtered = orders.filter((order) => {
      const matchesSearch = !keyword || [order.order_code, order.customer_name, order.payment_status].some((v) => String(v || '').toLowerCase().includes(keyword));
      const matchesStatus = orderStatusFilter === 'all' || order.status === orderStatusFilter;
      return matchesSearch && matchesStatus;
    });
    return [...filtered].sort((a, b) => {
      const dir = orderSort.direction === 'asc' ? 1 : -1;
      switch (orderSort.key) {
        case 'customer_name': return String(a.customer_name || '').localeCompare(String(b.customer_name || '')) * dir;
        case 'total_amount': return (a.total_amount - b.total_amount) * dir;
        case 'status': return a.status.localeCompare(b.status) * dir;
        default: return a.order_code.localeCompare(b.order_code) * dir;
      }
    });
  }, [orders, debouncedOrderSearch, orderStatusFilter, orderSort]);

  const customerFiltered = useMemo(() => {
    const keyword = debouncedCustomerSearch.trim().toLowerCase();
    const filtered = customers.filter((customer) => {
      const matchesSearch = !keyword || [customer.full_name, customer.phone, customer.email].some((v) => String(v || '').toLowerCase().includes(keyword));
      const matchesCity = customerCityFilter === 'all' || String(customer.city || '') === customerCityFilter;
      return matchesSearch && matchesCity;
    });
    return [...filtered].sort((a, b) => {
      const dir = customerSort.direction === 'asc' ? 1 : -1;
      switch (customerSort.key) {
        case 'city': return String(a.city || '').localeCompare(String(b.city || '')) * dir;
        case 'total_spent': return (a.total_spent - b.total_spent) * dir;
        default: return a.full_name.localeCompare(b.full_name) * dir;
      }
    });
  }, [customers, debouncedCustomerSearch, customerCityFilter, customerSort]);

  const productPageData = paginate(productFiltered, productPage);
  const orderPageData = paginate(orderFiltered, orderPage);
  const customerPageData = paginate(customerFiltered, customerPage);

  const activeProductChips = [
    debouncedProductSearch && `Tìm: ${debouncedProductSearch}`,
    productCategoryFilter !== 'all' && `Danh mục: ${categories.find((c) => String(c.id) === productCategoryFilter)?.name || productCategoryFilter}`,
  ].filter(Boolean) as string[];
  const activeOrderChips = [debouncedOrderSearch && `Tìm: ${debouncedOrderSearch}`, orderStatusFilter !== 'all' && `Trạng thái: ${orderStatusFilter}`].filter(Boolean) as string[];
  const activeCustomerChips = [debouncedCustomerSearch && `Tìm: ${debouncedCustomerSearch}`, customerCityFilter !== 'all' && `Thành phố: ${customerCityFilter}`].filter(Boolean) as string[];

  const cityOptions = Array.from(new Set(customers.map((customer) => customer.city).filter(Boolean))) as string[];
  const orderStatuses = Array.from(new Set(orders.map((order) => order.status).filter(Boolean)));

  const dashboardInsights = useMemo(() => {
    const completedOrders = orders.filter((order) => order.status === 'completed').length;
    const processingOrders = orders.filter((order) => order.status === 'processing').length;
    const pendingOrders = orders.filter((order) => order.status === 'pending' || order.status === 'new').length;
    const topCustomer = [...customers].sort((a, b) => b.total_spent - a.total_spent)[0];
    const topProduct = [...products].sort((a, b) => b.price - a.price)[0];
    return {
      completedOrders,
      processingOrders,
      pendingOrders,
      topCustomer,
      topProduct,
    };
  }, [orders, customers, products]);

  function notify(type: ToastType, text: string) { setToast({ id: Date.now(), type, text }); }
  function clearAlerts() {}
  function askConfirm(title: string, description: string, action: () => Promise<void> | void) { setConfirmState({ title, description, action }); }

  function exportProductsCsv() {
    exportToCsv('products-filtered.csv', ['Tên', 'SKU', 'Danh mục', 'Giá', 'Tồn kho'], productFiltered.map((product) => [product.name, product.sku, product.category_name || '', product.price, product.stock_qty]));
    notify('success', 'Đã export danh sách sản phẩm đang lọc');
  }

  function exportOrdersCsv() {
    exportToCsv('orders-filtered.csv', ['Mã đơn', 'Khách hàng', 'Tổng tiền', 'Thanh toán', 'Trạng thái'], orderFiltered.map((order) => [order.order_code, order.customer_name || 'Khách lẻ', order.total_amount, order.payment_status, order.status]));
    notify('success', 'Đã export danh sách đơn hàng đang lọc');
  }

  function exportCustomersCsv() {
    exportToCsv('customers-filtered.csv', ['Họ tên', 'Điện thoại', 'Email', 'Thành phố', 'Tổng chi tiêu'], customerFiltered.map((customer) => [customer.full_name, customer.phone, customer.email || '', customer.city || '', customer.total_spent]));
    notify('success', 'Đã export danh sách khách hàng đang lọc');
  }

  function handleSort<T extends string>(current: { key: T; direction: SortDirection }, key: T, setter: (v: { key: T; direction: SortDirection }) => void) {
    setter({ key, direction: current.key === key && current.direction === 'asc' ? 'desc' : 'asc' });
  }

  async function loadData(roleValue: Role, silent = false) {
    try {
      if (silent) setIsRefreshing(true); else setLoading(true);
      const requests: Promise<unknown>[] = [api.get('/products?limit=50'), api.get('/categories?limit=50'), api.get('/orders?limit=50')];
      if (roleValue !== 'user') {
        requests.push(api.get('/customers?limit=50'));
        requests.push(api.get('/reports/dashboard'));
        if (roleValue === 'admin' || roleValue === 'manager') requests.push(api.get('/users?limit=50'));
      } else requests.push(api.get('/cart'));
      const results = await Promise.all(requests);
      setProducts((results[0] as any).data.data || []);
      setCategories((results[1] as any).data.data || []);
      setOrders((results[2] as any).data.data || []);
      if (roleValue !== 'user') {
        setCustomers((results[3] as any).data.data || []);
        const dash = (results[4] as any).data.data || {};
        setDashboard({ totalOrders: dash.total_orders || 0, totalRevenue: dash.total_revenue || 0, totalCustomers: dash.total_customers || 0, lowStockProducts: dash.low_stock_products || 0 });
        setUsers(results[5] ? (results[5] as any).data.data || [] : []);
        setCart(null);
      } else {
        setCart((results[3] as any).data.data || null);
        setCustomers([]); setUsers([]); setDashboard(null);
      }
    } catch (err: any) {
      notify('error', err?.response?.data?.message || 'Không thể tải dữ liệu');
    } finally {
      setLoading(false); setIsRefreshing(false);
    }
  }

  async function handleLogin(event: React.FormEvent) {
    event.preventDefault();
    try {
      setLoading(true);
      const response = await api.post<LoginResponse>('/auth/login', loginForm);
      setAuth({ token: response.data.data.accessToken, refreshToken: response.data.data.refreshToken, user: response.data.data.user });
      notify('success', 'Đăng nhập thành công');
    } catch (err: any) {
      notify('error', err?.response?.data?.message || 'Đăng nhập thất bại');
    } finally { setLoading(false); }
  }

  async function handleRegister(event: React.FormEvent) {
    event.preventDefault();
    try {
      setLoading(true);
      await api.post('/auth/register', registerForm);
      setRegisterForm({ full_name: '', email: '', phone: '', password: '', address: '' });
      notify('success', 'Đăng ký thành công, bạn có thể đăng nhập ngay');
    } catch (err: any) {
      notify('error', err?.response?.data?.message || 'Đăng ký thất bại');
    } finally { setLoading(false); }
  }

  function logout() {
    setAuth(null); setProducts([]); setCategories([]); setOrders([]); setCustomers([]); setUsers([]); setCart(null); setDashboard(null);
    notify('info', 'Đã đăng xuất');
  }

  function resetProductForm() { setProductForm({ id: '', sku: '', name: '', slug: '', category_id: '', price: '', stock_qty: '', image_url: '' }); }
  function resetCategoryForm() { setCategoryForm({ id: '', name: '', slug: '', description: '' }); }
  function resetCustomerForm() { setCustomerForm({ id: '', full_name: '', phone: '', email: '', city: '' }); }
  function resetUserForm() { setUserForm({ id: '', full_name: '', email: '', phone: '', password: '', role: 'user' }); }

  async function submitCategory(event: React.FormEvent) {
    event.preventDefault();
    try {
      const payload = { name: categoryForm.name, slug: categoryForm.slug, description: categoryForm.description };
      if (categoryForm.id) { await api.put(`/categories/${categoryForm.id}`, payload); notify('success', 'Cập nhật danh mục thành công'); }
      else { await api.post('/categories', payload); notify('success', 'Thêm danh mục thành công'); }
      resetCategoryForm(); if (auth) loadData(auth.user.role, true);
    } catch (err: any) { notify('error', err?.response?.data?.message || 'Không thể lưu danh mục'); }
  }

  async function submitProduct(event: React.FormEvent) {
    event.preventDefault();
    try {
      const payload = { sku: productForm.sku, name: productForm.name, slug: productForm.slug, category_id: Number(productForm.category_id), price: Number(productForm.price), stock_qty: Number(productForm.stock_qty), image_url: productForm.image_url || null };
      if (productForm.id) { await api.put(`/products/${productForm.id}`, payload); notify('success', 'Cập nhật sản phẩm thành công'); }
      else { await api.post('/products', payload); notify('success', 'Thêm sản phẩm thành công'); }
      resetProductForm(); if (auth) loadData(auth.user.role, true);
    } catch (err: any) { notify('error', err?.response?.data?.message || 'Không thể lưu sản phẩm'); }
  }

  async function submitCustomer(event: React.FormEvent) {
    event.preventDefault();
    try {
      const payload = { full_name: customerForm.full_name, phone: customerForm.phone, email: customerForm.email, city: customerForm.city };
      if (customerForm.id) { await api.put(`/customers/${customerForm.id}`, payload); notify('success', 'Cập nhật khách hàng thành công'); }
      else { await api.post('/customers', payload); notify('success', 'Thêm khách hàng thành công'); }
      resetCustomerForm(); if (auth) loadData(auth.user.role, true);
    } catch (err: any) { notify('error', err?.response?.data?.message || 'Không thể lưu khách hàng'); }
  }

  async function submitUser(event: React.FormEvent) {
    event.preventDefault();
    try {
      const payload: Record<string, unknown> = { full_name: userForm.full_name, email: userForm.email, phone: userForm.phone || undefined, role: userForm.role };
      if (userForm.id) { await api.put(`/users/${userForm.id}`, payload); notify('success', 'Cập nhật người dùng thành công'); }
      else { payload.password = userForm.password || 'Changeme@123'; await api.post('/users', payload); notify('success', 'Thêm người dùng thành công'); }
      resetUserForm(); if (auth) loadData(auth.user.role, true);
    } catch (err: any) { notify('error', err?.response?.data?.message || 'Không thể lưu người dùng'); }
  }

  async function addToCart(event: React.FormEvent) {
    event.preventDefault();
    try {
      const response = await api.post('/cart/items', { san_pham_id: Number(cartForm.san_pham_id), so_luong: Number(cartForm.so_luong) });
      setCart(response.data.data); setCartForm({ san_pham_id: '', so_luong: '1' }); notify('success', 'Đã thêm vào giỏ hàng');
    } catch (err: any) { notify('error', err?.response?.data?.message || 'Không thể thêm vào giỏ hàng'); }
  }

  async function updateCartItem(itemId: number, so_luong: number) {
    try { const response = await api.put(`/cart/items/${itemId}`, { so_luong }); setCart(response.data.data); notify('success', 'Cập nhật giỏ hàng thành công'); }
    catch (err: any) { notify('error', err?.response?.data?.message || 'Không thể cập nhật giỏ hàng'); }
  }

  async function removeCartItem(itemId: number) {
    try { const response = await api.delete(`/cart/items/${itemId}`); setCart(response.data.data); notify('success', 'Đã xoá sản phẩm khỏi giỏ hàng'); }
    catch (err: any) { notify('error', err?.response?.data?.message || 'Không thể xoá sản phẩm'); }
  }

  async function createOrderFromCart() {
    if (!cart?.items.length) return;
    try {
      const response = await api.post('/orders', { ...orderForm, items: cart.items.map((item) => ({ product_id: item.san_pham_id, quantity: item.so_luong })) });
      notify('success', `Tạo đơn hàng ${response.data.data.order_code} thành công`);
      const freshCart = await api.delete('/cart'); setCart(freshCart.data.data); if (auth) loadData(auth.user.role, true);
    } catch (err: any) { notify('error', err?.response?.data?.message || 'Không thể tạo đơn hàng'); }
  }

  async function updateOrderStatus(id: number, status: string) {
    try { await api.patch(`/orders/${id}/status`, { status }); notify('success', 'Cập nhật trạng thái đơn hàng thành công'); if (auth) loadData(auth.user.role, true); }
    catch (err: any) { notify('error', err?.response?.data?.message || 'Không thể cập nhật đơn hàng'); }
  }

  if (!auth) {
    return (
      <div className="login-page split-auth">
        <div className="auth-panel intro-panel glass-panel">
          <div className="brand brand-light">Tiệm Bánh Ngọt Viên</div>
          <span className="hero-badge">Admin Dashboard + Customer App</span>
          <h1>Quản lý tiệm bánh hiện đại, đồng bộ API backend</h1>
          <p>Đăng nhập để quản trị sản phẩm, danh mục, đơn hàng, khách hàng, người dùng hoặc trải nghiệm vai trò người dùng với giỏ hàng và đặt hàng.</p>
          <div className="hero-grid">
            <div className="hero-card"><strong>Đồng bộ API</strong><span>Auth, Products, Categories, Orders, Customers, Users, Cart</span></div>
            <div className="hero-card"><strong>Swagger UI</strong><span>Test endpoint trực tiếp và kiểm tra payload</span></div>
            <div className="hero-card"><strong>UX tốt hơn</strong><span>Tìm kiếm, lọc, sắp xếp, toast và modal xác nhận</span></div>
          </div>
        </div>
        <div className="auth-panel forms-panel">
          <form className="card login-card elevated-card" onSubmit={handleLogin}>
            <h2>Đăng nhập</h2>
            <input placeholder="Email" value={loginForm.email} onChange={(e) => setLoginForm({ ...loginForm, email: e.target.value })} />
            <input placeholder="Mật khẩu" type="password" value={loginForm.password} onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })} />
            <button type="submit" disabled={loading}>{loading ? 'Đang xử lý...' : 'Đăng nhập'}</button>
          </form>
          <form className="card login-card elevated-card" onSubmit={handleRegister}>
            <h2>Đăng ký người dùng</h2>
            <input placeholder="Họ tên" value={registerForm.full_name} onChange={(e) => setRegisterForm({ ...registerForm, full_name: e.target.value })} />
            <input placeholder="Email" value={registerForm.email} onChange={(e) => setRegisterForm({ ...registerForm, email: e.target.value })} />
            <input placeholder="Số điện thoại" value={registerForm.phone} onChange={(e) => setRegisterForm({ ...registerForm, phone: e.target.value })} />
            <input placeholder="Mật khẩu" type="password" value={registerForm.password} onChange={(e) => setRegisterForm({ ...registerForm, password: e.target.value })} />
            <input placeholder="Địa chỉ" value={registerForm.address} onChange={(e) => setRegisterForm({ ...registerForm, address: e.target.value })} />
            <button type="submit" disabled={loading}>{loading ? 'Đang xử lý...' : 'Tạo tài khoản'}</button>
          </form>
        </div>
        {toast && <div className={`toast toast-${toast.type}`}>{toast.text}</div>}
      </div>
    );
  }

  const navItems = [
    { id: 'dashboard' as View, label: 'Tổng quan', show: true },
    { id: 'products' as View, label: 'Sản phẩm', show: true },
    { id: 'categories' as View, label: 'Danh mục', show: true },
    { id: 'orders' as View, label: 'Đơn hàng', show: true },
    { id: 'customers' as View, label: 'Khách hàng', show: role !== 'user' },
    { id: 'users' as View, label: 'Người dùng', show: canManageUsers },
    { id: 'cart' as View, label: 'Giỏ hàng', show: role === 'user' },
    { id: 'swagger' as View, label: 'Swagger', show: true },
  ].filter((item) => item.show);

  return (
    <div className="app-shell modern-shell">
      <button className="mobile-nav-toggle" onClick={() => setIsMobileNavOpen((prev) => !prev)}>{isMobileNavOpen ? 'Đóng menu' : 'Mở menu'}</button>
      <aside className={`sidebar modern-sidebar ${isMobileNavOpen ? 'mobile-open' : ''}`}>
        <div><div className="brand brand-light">Sweet Bakery</div><p className="sidebar-subtitle">Bakery Control Center</p></div>
        <div className="nav-group">{navItems.map((item) => <button key={item.id} className={`nav-link ${activeView === item.id ? 'active' : ''}`} onClick={() => setActiveView(item.id)}>{item.label}</button>)}</div>
        <div className="sidebar-footer glass-panel"><strong>{auth.user.full_name}</strong><span>{auth.user.email}</span><small>Vai trò: {role}</small></div>
      </aside>
      <main className="main-content dashboard-content">
        <div className="topbar modern-topbar">
          <div><span className="page-kicker">Bakery Management Suite</span><h1>{pageMeta.title}</h1><p>{pageMeta.description}</p></div>
          <div className="user-box"><button className="secondary-button" onClick={() => loadData(auth.user.role, true)}>{isRefreshing ? 'Đang làm mới...' : 'Làm mới dữ liệu'}</button><button onClick={logout}>Đăng xuất</button></div>
        </div>
        <div className="toolbar-row"><div className="toolbar-card"><strong>{auth.user.full_name}</strong><span>{auth.user.email}</span></div><div className="toolbar-card subtle-card"><strong>Trạng thái</strong><span>{loading ? 'Đang tải dữ liệu...' : 'Sẵn sàng thao tác'}</span></div></div>

        {activeView === 'dashboard' && (
          <>
            <div className="grid grid-4">{stats.map((item) => <div className="card stat-card elevated-card gradient-border" key={item.label}><div className="stat-value">{item.value}</div><div className="stat-label">{item.label}</div></div>)}</div>
            {dashboard && <div className="grid grid-4 mt-24"><div className="mini-card elevated-card"><strong>{dashboard.totalOrders}</strong><span>Tổng đơn hàng</span></div><div className="mini-card elevated-card"><strong>{formatCurrency(dashboard.totalRevenue)}</strong><span>Doanh thu</span></div><div className="mini-card elevated-card"><strong>{dashboard.totalCustomers}</strong><span>Khách hàng</span></div><div className="mini-card elevated-card"><strong>{dashboard.lowStockProducts}</strong><span>Sản phẩm sắp hết</span></div></div>}
            <div className="grid grid-3 mt-24">
              <div className="card elevated-card insight-card"><h3>Tiến độ xử lý đơn</h3><div className="insight-list"><div><strong>{dashboardInsights.pendingOrders}</strong><span>Đơn chờ xử lý</span></div><div><strong>{dashboardInsights.processingOrders}</strong><span>Đơn đang thực hiện</span></div><div><strong>{dashboardInsights.completedOrders}</strong><span>Đơn đã hoàn thành</span></div></div></div>
              <div className="card elevated-card insight-card"><h3>Khách hàng nổi bật</h3>{dashboardInsights.topCustomer ? <div className="insight-highlight"><strong>{dashboardInsights.topCustomer.full_name}</strong><span>{formatCurrency(dashboardInsights.topCustomer.total_spent)}</span><small>{dashboardInsights.topCustomer.city || 'Chưa có thành phố'}</small></div> : <EmptyState title="Chưa có dữ liệu khách hàng" description="Khách hàng nổi bật sẽ xuất hiện khi có giao dịch." />}</div>
              <div className="card elevated-card insight-card"><h3>Sản phẩm giá trị cao</h3>{dashboardInsights.topProduct ? <div className="insight-highlight"><strong>{dashboardInsights.topProduct.name}</strong><span>{formatCurrency(dashboardInsights.topProduct.price)}</span><small>Tồn kho: {dashboardInsights.topProduct.stock_qty}</small></div> : <EmptyState title="Chưa có dữ liệu sản phẩm" description="Thêm sản phẩm để theo dõi insight này." />}</div>
            </div>
          </>
        )}

        {activeView === 'products' && (
          <div className="grid grid-2">
            {canManage && <form className="card form-card elevated-card sticky-panel" onSubmit={submitProduct}><div className="section-header"><h3>{productForm.id ? 'Chỉnh sửa sản phẩm' : 'Thêm sản phẩm'}</h3>{productForm.id && <button type="button" className="secondary-button" onClick={resetProductForm}>Hủy sửa</button>}</div><input placeholder="SKU" value={productForm.sku} onChange={(e) => setProductForm({ ...productForm, sku: e.target.value })} /><input placeholder="Tên sản phẩm" value={productForm.name} onChange={(e) => setProductForm({ ...productForm, name: e.target.value, slug: productForm.slug || toSlug(e.target.value) })} /><input placeholder="Slug" value={productForm.slug} onChange={(e) => setProductForm({ ...productForm, slug: e.target.value })} /><select value={productForm.category_id} onChange={(e) => setProductForm({ ...productForm, category_id: e.target.value })}><option value="">Chọn danh mục</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select><div className="grid grid-2 compact-grid"><input placeholder="Giá bán" value={productForm.price} onChange={(e) => setProductForm({ ...productForm, price: e.target.value })} /><input placeholder="Tồn kho" value={productForm.stock_qty} onChange={(e) => setProductForm({ ...productForm, stock_qty: e.target.value })} /></div><input placeholder="Ảnh URL" value={productForm.image_url} onChange={(e) => setProductForm({ ...productForm, image_url: e.target.value })} /><button type="submit">{productForm.id ? 'Cập nhật sản phẩm' : 'Lưu sản phẩm'}</button></form>}
            <div className="card elevated-card">
              <div className="section-header"><h3>Danh sách sản phẩm</h3><div className="section-actions"><span className="muted-text">{productFiltered.length} mục</span><button type="button" className="secondary-button" onClick={exportProductsCsv} disabled={!productFiltered.length}>Export CSV</button></div></div>
              <div className="filter-row"><input className="search-input" placeholder="Tìm theo tên, SKU, slug..." value={productSearch} onChange={(e) => setProductSearch(e.target.value)} /><select value={productCategoryFilter} onChange={(e) => setProductCategoryFilter(e.target.value)}><option value="all">Tất cả danh mục</option>{categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></div>
              <div className="chip-row">{activeProductChips.map((chip) => <span key={chip} className="filter-chip">{chip}</span>)}{activeProductChips.length > 0 && <button type="button" className="secondary-button" onClick={() => { setProductSearch(''); setProductCategoryFilter('all'); }}>Xóa lọc</button>}</div>
              <div className="inline-actions sort-row"><SortButton label="Tên" active={productSort.key === 'name'} direction={productSort.direction} onClick={() => handleSort(productSort, 'name', setProductSort)} /><SortButton label="Giá" active={productSort.key === 'price'} direction={productSort.direction} onClick={() => handleSort(productSort, 'price', setProductSort)} /><SortButton label="Tồn kho" active={productSort.key === 'stock_qty'} direction={productSort.direction} onClick={() => handleSort(productSort, 'stock_qty', setProductSort)} /></div>
              {productFiltered.length === 0 ? <EmptyState title="Không có kết quả phù hợp" description="Thử đổi từ khóa tìm kiếm hoặc bộ lọc." /> : <><table className="table"><thead><tr><th>Tên</th><th>Danh mục</th><th>Giá</th><th>Tồn</th>{canManage && <th>Thao tác</th>}</tr></thead><tbody>{productPageData.pageItems.map((product) => <tr key={product.id}><td><div className="table-title">{highlightText(product.name, debouncedProductSearch)}</div><small>{highlightText(product.sku, debouncedProductSearch)}</small></td><td>{highlightText(product.category_name || '-', debouncedProductSearch)}</td><td>{formatCurrency(product.price)}</td><td>{product.stock_qty}</td>{canManage && <td><div className="inline-actions"><button type="button" className="secondary-button" onClick={() => setProductForm({ id: String(product.id), sku: product.sku, name: product.name, slug: product.slug, category_id: String(product.category_id || ''), price: String(product.price), stock_qty: String(product.stock_qty), image_url: product.image_url || '' })}>Sửa</button>{role === 'admin' && <button type="button" className="danger-button" onClick={() => askConfirm('Xóa sản phẩm', `Bạn có chắc muốn xóa sản phẩm "${product.name}"?`, async () => { await api.delete(`/products/${product.id}`); notify('success', 'Xóa sản phẩm thành công'); if (auth) loadData(auth.user.role, true); })}>Xóa</button>}</div></td>}</tr>)}</tbody></table><Pagination page={productPageData.currentPage} totalPages={productPageData.totalPages} onChange={setProductPage} /></>}
            </div>
          </div>
        )}

        {activeView === 'categories' && (
          <div className="grid grid-2">
            {canManage && <form className="card form-card elevated-card sticky-panel" onSubmit={submitCategory}><div className="section-header"><h3>{categoryForm.id ? 'Chỉnh sửa danh mục' : 'Thêm danh mục'}</h3>{categoryForm.id && <button type="button" className="secondary-button" onClick={resetCategoryForm}>Hủy sửa</button>}</div><input placeholder="Tên danh mục" value={categoryForm.name} onChange={(e) => setCategoryForm({ ...categoryForm, name: e.target.value, slug: categoryForm.slug || toSlug(e.target.value) })} /><input placeholder="Slug" value={categoryForm.slug} onChange={(e) => setCategoryForm({ ...categoryForm, slug: e.target.value })} /><textarea placeholder="Mô tả" value={categoryForm.description} onChange={(e) => setCategoryForm({ ...categoryForm, description: e.target.value })} /><button type="submit">{categoryForm.id ? 'Cập nhật danh mục' : 'Lưu danh mục'}</button></form>}
            <div className="card elevated-card">{categories.length === 0 ? <EmptyState title="Chưa có danh mục" description="Tạo danh mục để nhóm sản phẩm rõ ràng hơn." /> : <table className="table"><thead><tr><th>Tên</th><th>Slug</th><th>Sản phẩm</th><th>Trạng thái</th>{canManage && <th>Thao tác</th>}</tr></thead><tbody>{categories.map((category) => <tr key={category.id}><td>{category.name}</td><td>{category.slug}</td><td>{category.product_count || 0}</td><td>{category.is_active ? 'Hoạt động' : 'Ẩn'}</td>{canManage && <td><div className="inline-actions"><button type="button" className="secondary-button" onClick={() => setCategoryForm({ id: String(category.id), name: category.name, slug: category.slug, description: category.description || '' })}>Sửa</button>{role === 'admin' && <button type="button" className="danger-button" onClick={() => askConfirm('Xóa danh mục', `Bạn có chắc muốn xóa danh mục "${category.name}"?`, async () => { await api.delete(`/categories/${category.id}`); notify('success', 'Xóa danh mục thành công'); if (auth) loadData(auth.user.role, true); })}>Xóa</button>}</div></td>}</tr>)}</tbody></table>}</div>
          </div>
        )}

        {activeView === 'orders' && (
          <div className="card elevated-card">
            <div className="section-header"><h3>Đơn hàng</h3><div className="section-actions"><span className="muted-text">{orderFiltered.length} đơn</span><button type="button" className="secondary-button" onClick={exportOrdersCsv} disabled={!orderFiltered.length}>Export CSV</button></div></div>
            <div className="filter-row"><input className="search-input" placeholder="Tìm theo mã đơn, khách hàng, thanh toán..." value={orderSearch} onChange={(e) => setOrderSearch(e.target.value)} /><select value={orderStatusFilter} onChange={(e) => setOrderStatusFilter(e.target.value)}><option value="all">Tất cả trạng thái</option>{orderStatuses.map((status) => <option key={status} value={status}>{status}</option>)}</select></div>
            <div className="chip-row">{activeOrderChips.map((chip) => <span key={chip} className="filter-chip">{chip}</span>)}{activeOrderChips.length > 0 && <button type="button" className="secondary-button" onClick={() => { setOrderSearch(''); setOrderStatusFilter('all'); }}>Xóa lọc</button>}</div>
            <div className="inline-actions sort-row"><SortButton label="Mã đơn" active={orderSort.key === 'order_code'} direction={orderSort.direction} onClick={() => handleSort(orderSort, 'order_code', setOrderSort)} /><SortButton label="Khách hàng" active={orderSort.key === 'customer_name'} direction={orderSort.direction} onClick={() => handleSort(orderSort, 'customer_name', setOrderSort)} /><SortButton label="Tổng tiền" active={orderSort.key === 'total_amount'} direction={orderSort.direction} onClick={() => handleSort(orderSort, 'total_amount', setOrderSort)} /><SortButton label="Trạng thái" active={orderSort.key === 'status'} direction={orderSort.direction} onClick={() => handleSort(orderSort, 'status', setOrderSort)} /></div>
            {orderFiltered.length === 0 ? <EmptyState title="Không có kết quả phù hợp" description="Hãy thử điều chỉnh tìm kiếm hoặc bộ lọc đơn hàng." /> : <><table className="table"><thead><tr><th>Mã đơn</th><th>Khách hàng</th><th>Tổng tiền</th><th>Thanh toán</th><th>Trạng thái</th><th>Hành động</th></tr></thead><tbody>{orderPageData.pageItems.map((order) => <tr key={order.id}><td>{highlightText(order.order_code, debouncedOrderSearch)}</td><td>{highlightText(order.customer_name || 'Khách lẻ', debouncedOrderSearch)}</td><td>{formatCurrency(order.total_amount)}</td><td>{highlightText(order.payment_status, debouncedOrderSearch)}</td><td><span className="status-pill">{highlightText(order.status, debouncedOrderSearch)}</span></td><td>{canManage ? <div className="inline-actions"><button type="button" className="secondary-button" onClick={() => updateOrderStatus(order.id, 'confirmed')}>Xác nhận</button><button type="button" className="secondary-button" onClick={() => updateOrderStatus(order.id, 'processing')}>Chế biến</button><button type="button" onClick={() => updateOrderStatus(order.id, 'completed')}>Hoàn thành</button></div> : 'Theo dõi'}</td></tr>)}</tbody></table><Pagination page={orderPageData.currentPage} totalPages={orderPageData.totalPages} onChange={setOrderPage} /></>}
          </div>
        )}

        {activeView === 'customers' && role !== 'user' && (
          <div className="grid grid-2">
            <form className="card form-card elevated-card sticky-panel" onSubmit={submitCustomer}><div className="section-header"><h3>{customerForm.id ? 'Chỉnh sửa khách hàng' : 'Thêm khách hàng'}</h3>{customerForm.id && <button type="button" className="secondary-button" onClick={resetCustomerForm}>Hủy sửa</button>}</div><input placeholder="Họ tên" value={customerForm.full_name} onChange={(e) => setCustomerForm({ ...customerForm, full_name: e.target.value })} /><input placeholder="Số điện thoại" value={customerForm.phone} onChange={(e) => setCustomerForm({ ...customerForm, phone: e.target.value })} /><input placeholder="Email" value={customerForm.email} onChange={(e) => setCustomerForm({ ...customerForm, email: e.target.value })} /><input placeholder="Thành phố" value={customerForm.city} onChange={(e) => setCustomerForm({ ...customerForm, city: e.target.value })} /><button type="submit">{customerForm.id ? 'Cập nhật khách hàng' : 'Lưu khách hàng'}</button></form>
            <div className="card elevated-card">
              <div className="section-header"><h3>Danh sách khách hàng</h3><div className="section-actions"><span className="muted-text">{customerFiltered.length} khách</span><button type="button" className="secondary-button" onClick={exportCustomersCsv} disabled={!customerFiltered.length}>Export CSV</button></div></div>
              <div className="filter-row"><input className="search-input" placeholder="Tìm theo tên, SĐT, email..." value={customerSearch} onChange={(e) => setCustomerSearch(e.target.value)} /><select value={customerCityFilter} onChange={(e) => setCustomerCityFilter(e.target.value)}><option value="all">Tất cả thành phố</option>{cityOptions.map((city) => <option key={city} value={city}>{city}</option>)}</select></div>
              <div className="chip-row">{activeCustomerChips.map((chip) => <span key={chip} className="filter-chip">{chip}</span>)}{activeCustomerChips.length > 0 && <button type="button" className="secondary-button" onClick={() => { setCustomerSearch(''); setCustomerCityFilter('all'); }}>Xóa lọc</button>}</div>
              <div className="inline-actions sort-row"><SortButton label="Họ tên" active={customerSort.key === 'full_name'} direction={customerSort.direction} onClick={() => handleSort(customerSort, 'full_name', setCustomerSort)} /><SortButton label="Thành phố" active={customerSort.key === 'city'} direction={customerSort.direction} onClick={() => handleSort(customerSort, 'city', setCustomerSort)} /><SortButton label="Chi tiêu" active={customerSort.key === 'total_spent'} direction={customerSort.direction} onClick={() => handleSort(customerSort, 'total_spent', setCustomerSort)} /></div>
              {customerFiltered.length === 0 ? <EmptyState title="Không có kết quả phù hợp" description="Hãy thử thay đổi từ khóa hoặc bộ lọc khách hàng." /> : <><table className="table"><thead><tr><th>Họ tên</th><th>Điện thoại</th><th>Thành phố</th><th>Tổng chi tiêu</th><th>Thao tác</th></tr></thead><tbody>{customerPageData.pageItems.map((customer) => <tr key={customer.id}><td>{highlightText(customer.full_name, debouncedCustomerSearch)}</td><td>{highlightText(customer.phone, debouncedCustomerSearch)}</td><td>{highlightText(customer.city || '-', debouncedCustomerSearch)}</td><td>{formatCurrency(customer.total_spent)}</td><td><div className="inline-actions"><button type="button" className="secondary-button" onClick={() => setCustomerForm({ id: String(customer.id), full_name: customer.full_name, phone: customer.phone, email: customer.email || '', city: customer.city || '' })}>Sửa</button>{role === 'admin' && <button type="button" className="danger-button" onClick={() => askConfirm('Xóa khách hàng', `Bạn có chắc muốn xóa khách hàng "${customer.full_name}"?`, async () => { await api.delete(`/customers/${customer.id}`); notify('success', 'Xóa khách hàng thành công'); if (auth) loadData(auth.user.role, true); })}>Xóa</button>}</div></td></tr>)}</tbody></table><Pagination page={customerPageData.currentPage} totalPages={customerPageData.totalPages} onChange={setCustomerPage} /></>}
            </div>
          </div>
        )}

        {activeView === 'users' && canManageUsers && (
          <div className="grid grid-2">
            <form className="card form-card elevated-card sticky-panel" onSubmit={submitUser}><div className="section-header"><h3>{userForm.id ? 'Chỉnh sửa người dùng' : 'Thêm người dùng'}</h3>{userForm.id && <button type="button" className="secondary-button" onClick={resetUserForm}>Hủy sửa</button>}</div><input placeholder="Họ tên" value={userForm.full_name} onChange={(e) => setUserForm({ ...userForm, full_name: e.target.value })} /><input placeholder="Email" value={userForm.email} onChange={(e) => setUserForm({ ...userForm, email: e.target.value })} disabled={Boolean(userForm.id)} /><input placeholder="Số điện thoại" value={userForm.phone} onChange={(e) => setUserForm({ ...userForm, phone: e.target.value })} />{!userForm.id && <input placeholder="Mật khẩu" type="password" value={userForm.password} onChange={(e) => setUserForm({ ...userForm, password: e.target.value })} />}<select value={userForm.role} onChange={(e) => setUserForm({ ...userForm, role: e.target.value as Role })}><option value="user">User</option><option value="manager">Manager</option><option value="admin">Admin</option></select><button type="submit">{userForm.id ? 'Cập nhật người dùng' : 'Lưu người dùng'}</button></form>
            <div className="card elevated-card">{users.length === 0 ? <EmptyState title="Chưa có người dùng mới" description="Bạn có thể tạo tài khoản nhân viên hoặc quản lý từ biểu mẫu bên trái." /> : <table className="table"><thead><tr><th>Họ tên</th><th>Email</th><th>Vai trò</th><th>Trạng thái</th><th>Thao tác</th></tr></thead><tbody>{users.map((user) => <tr key={user.id}><td>{user.full_name}</td><td>{user.email}</td><td>{user.role}</td><td>{user.is_active ? 'Hoạt động' : 'Khóa'}</td><td><div className="inline-actions"><button type="button" className="secondary-button" onClick={() => setUserForm({ id: String(user.id), full_name: user.full_name, email: user.email, phone: user.phone || '', password: '', role: user.role })}>Sửa</button><button type="button" className="danger-button" onClick={() => askConfirm('Xóa người dùng', `Bạn có chắc muốn xóa người dùng "${user.full_name}"?`, async () => { await api.delete(`/users/${user.id}`); notify('success', 'Xóa người dùng thành công'); if (auth) loadData(auth.user.role, true); })}>Xóa</button></div></td></tr>)}</tbody></table>}</div>
          </div>
        )}

        {activeView === 'cart' && role === 'user' && (
          <div className="grid grid-2">
            <form className="card form-card elevated-card sticky-panel" onSubmit={addToCart}><h3>Thêm sản phẩm vào giỏ</h3><select value={cartForm.san_pham_id} onChange={(e) => setCartForm({ ...cartForm, san_pham_id: e.target.value })}><option value="">Chọn sản phẩm</option>{products.map((product) => <option key={product.id} value={product.id}>{product.name}</option>)}</select><input placeholder="Số lượng" value={cartForm.so_luong} onChange={(e) => setCartForm({ ...cartForm, so_luong: e.target.value })} /><button type="submit">Thêm vào giỏ</button></form>
            <div className="card elevated-card"><div className="section-header"><h3>Giỏ hàng của bạn</h3></div><div className="cart-summary">Tổng SL: {cart?.tong_so_luong || 0} | Tạm tính: {formatCurrency(cart?.tam_tinh || 0)}</div>{!cart?.items?.length ? <EmptyState title="Giỏ hàng đang trống" description="Hãy thêm một vài chiếc bánh ngọt để bắt đầu đơn hàng mới." /> : <table className="table"><thead><tr><th>Sản phẩm</th><th>Số lượng</th><th>Thành tiền</th><th>Thao tác</th></tr></thead><tbody>{cart.items.map((item) => <tr key={item.id}><td>{item.ten_san_pham}</td><td>{item.so_luong}</td><td>{formatCurrency(item.thanh_tien)}</td><td><div className="inline-actions"><button type="button" className="secondary-button" onClick={() => updateCartItem(item.id, item.so_luong + 1)}>+</button><button type="button" className="secondary-button" onClick={() => item.so_luong > 1 ? updateCartItem(item.id, item.so_luong - 1) : askConfirm('Xóa sản phẩm khỏi giỏ', `Bạn có chắc muốn xóa "${item.ten_san_pham}" khỏi giỏ hàng?`, async () => removeCartItem(item.id))}>-</button><button type="button" className="danger-button" onClick={() => askConfirm('Xóa sản phẩm khỏi giỏ', `Bạn có chắc muốn xóa "${item.ten_san_pham}" khỏi giỏ hàng?`, async () => removeCartItem(item.id))}>Xóa</button></div></td></tr>)}</tbody></table>}<div className="form-card mt-24 nested-panel"><h3>Tạo đơn hàng từ giỏ</h3><input placeholder="Tên người nhận" value={orderForm.customer_name} onChange={(e) => setOrderForm({ ...orderForm, customer_name: e.target.value })} /><input placeholder="SĐT người nhận" value={orderForm.customer_phone} onChange={(e) => setOrderForm({ ...orderForm, customer_phone: e.target.value })} /><input placeholder="Địa chỉ giao hàng" value={orderForm.customer_address} onChange={(e) => setOrderForm({ ...orderForm, customer_address: e.target.value })} /><select value={orderForm.payment_method} onChange={(e) => setOrderForm({ ...orderForm, payment_method: e.target.value })}><option value="cash">Tiền mặt</option><option value="bank_transfer">Chuyển khoản</option><option value="momo">MoMo</option></select><button type="button" onClick={createOrderFromCart} disabled={!cart?.items?.length}>Đặt hàng ngay</button></div></div>
          </div>
        )}

        {activeView === 'swagger' && <div className="card swagger-card elevated-card"><div className="section-header"><h3>Tài liệu API Swagger</h3></div><p>Bạn có thể thao tác trực tiếp với backend tại đây:</p><a className="button-link" href={API_URL.replace('/api/v1', '/api-docs')} target="_blank" rel="noreferrer">Mở Swagger UI</a><iframe title="swagger" src={API_URL.replace('/api/v1', '/api-docs')} className="swagger-frame" /></div>}
      </main>

      {toast && <div className={`toast toast-${toast.type}`}>{toast.text}</div>}
      {confirmState && <div className="modal-backdrop"><div className="confirm-modal"><h3>{confirmState.title}</h3><p>{confirmState.description}</p><div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setConfirmState(null)}>Hủy</button><button type="button" className="danger-button" onClick={async () => { const action = confirmState.action; setConfirmState(null); await action(); }}>Xác nhận</button></div></div></div>}
    </div>
  );
}

export default App;
