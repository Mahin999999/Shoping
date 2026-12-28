import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  ExternalLink,
  LayoutDashboard,
  Megaphone,
  Menu,
  Moon,
  Package,
  Plus,
  Printer,
  Search,
  Settings as SettingsIcon,
  ShieldAlert,
  ShoppingBag,
  Star,
  Store,
  Sun,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import type {
  Category,
  Coupon,
  CourierProvider,
  DashboardData,
  FraudCheckResult,
  LandingPage,
  Order,
  OrderStatus,
  PaymentMethod,
  Product,
  Review,
  StoreSettings,
} from '../../shared/types.ts';
import { formatBDT, formatDate, formatDateTime, ORDER_STATUS_META } from '../lib/format.ts';
import { LiquidGlassMenu } from './LiquidGlassMenu.tsx';

type AdminTab =
  | 'dashboard'
  | 'orders'
  | 'products'
  | 'fraud'
  | 'marketing'
  | 'reviews'
  | 'settings';

interface AdminPanelProps {
  settings: StoreSettings;
  categories: Category[];
  landingPages: LandingPage[];
  onSwitchToStore: () => void;
  onSettingsUpdated: (next: StoreSettings) => void;
  onRefreshStore: () => void;
}

const ORDER_TABS: Array<{ id: string; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'pending', label: 'Pending' },
  { id: 'confirmed', label: 'Confirmed' },
  { id: 'ready_to_ship', label: 'Ready to ship' },
  { id: 'shipped', label: 'Shipped' },
  { id: 'delivered', label: 'Delivered' },
  { id: 'on_hold', label: 'On hold' },
  { id: 'returned', label: 'Returned' },
  { id: 'cancelled', label: 'Cancelled' },
];

export function AdminPanel({
  settings,
  categories,
  landingPages,
  onSwitchToStore,
  onSettingsUpdated,
  onRefreshStore,
}: AdminPanelProps) {
  const [tab, setTab] = useState<AdminTab>('dashboard');
  const [mobileNav, setMobileNav] = useState(false);
  const [dark, setDark] = useState<boolean>(() => {
    try {
      return localStorage.getItem('hs-theme') === 'dark';
    } catch {
      return false;
    }
  });
  const [bellOpen, setBellOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');

  // Data state
  const [dashboard, setDashboard] = useState<DashboardData | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [orderFilter, setOrderFilter] = useState('all');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [fraudPhone, setFraudPhone] = useState('01700000101');
  const [fraudResult, setFraudResult] = useState<FraudCheckResult | null>(null);
  const [fraudLoading, setFraudLoading] = useState(false);
  const [toast, setToast] = useState('');

  // New Product Modal
  const [showAddProduct, setShowAddProduct] = useState(false);
  const [newProd, setNewProd] = useState({
    name: '',
    sku: '',
    categorySlug: categories[0]?.slug || 'oil-ghee',
    price: '',
    compareAtPrice: '',
    stock: '25',
    unitLabel: '500 g',
    shortDescription: '',
  });

  // Settings draft
  const [settingsDraft, setSettingsDraft] = useState<StoreSettings>(settings);

  useEffect(() => {
    setSettingsDraft(settings);
  }, [settings]);

  useEffect(() => {
    try {
      localStorage.setItem('hs-theme', dark ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [dark]);

  const notify = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(''), 2400);
  };

  const loadDashboard = async () => {
    const res = await fetch('/api/admin/dashboard');
    if (res.ok) setDashboard(await res.json());
  };

  const loadOrders = async (status = orderFilter, search = globalSearch) => {
    const res = await fetch(
      `/api/admin/orders?status=${encodeURIComponent(status)}&search=${encodeURIComponent(search)}`,
    );
    if (res.ok) setOrders(await res.json());
  };

  const loadProducts = async () => {
    const res = await fetch('/api/products');
    if (res.ok) setProducts(await res.json());
  };

  const loadReviews = async () => {
    const res = await fetch('/api/admin/reviews');
    if (res.ok) setReviews(await res.json());
  };

  const loadCoupons = async () => {
    const res = await fetch('/api/admin/coupons');
    if (res.ok) setCoupons(await res.json());
  };

  useEffect(() => {
    loadDashboard();
    loadOrders('all', '');
    loadProducts();
    loadReviews();
    loadCoupons();
  }, []);

  useEffect(() => {
    if (tab === 'orders') loadOrders(orderFilter, globalSearch);
  }, [tab, orderFilter]);

  const runFraudCheck = async (phone = fraudPhone) => {
    if (!phone.trim()) return;
    setFraudLoading(true);
    try {
      const res = await fetch(`/api/admin/fraud-check?phone=${encodeURIComponent(phone)}`);
      if (res.ok) setFraudResult(await res.json());
    } finally {
      setFraudLoading(false);
    }
  };

  useEffect(() => {
    if (tab === 'fraud' && !fraudResult) {
      runFraudCheck('01700000101');
    }
  }, [tab]);

  const updateOrderStatus = async (orderId: number, status: OrderStatus) => {
    const res = await fetch(`/api/admin/orders/${orderId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      const updated: Order = await res.json();
      setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
      setSelectedOrder(updated);
      loadDashboard();
      notify(`Order ${updated.orderNumber} marked ${ORDER_STATUS_META[status].label}.`);
    }
  };

  const bookShipment = async (orderId: number, provider: CourierProvider) => {
    const res = await fetch(`/api/admin/orders/${orderId}/shipment`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ provider }),
    });
    if (res.ok) {
      const updated: Order = await res.json();
      setOrders((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
      setSelectedOrder(updated);
      loadDashboard();
      notify(`Booked with ${provider} (${updated.shipment?.trackingCode}).`);
    }
  };

  const createProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/products', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newProd),
    });
    if (res.ok) {
      setShowAddProduct(false);
      setNewProd({
        name: '',
        sku: '',
        categorySlug: categories[0]?.slug || 'oil-ghee',
        price: '',
        compareAtPrice: '',
        stock: '25',
        unitLabel: '500 g',
        shortDescription: '',
      });
      await loadProducts();
      await loadDashboard();
      onRefreshStore();
      notify('Product added.');
    }
  };

  const deleteProduct = async (id: number) => {
    const res = await fetch(`/api/admin/products/${id}`, { method: 'DELETE' });
    if (res.ok) {
      await loadProducts();
      await loadDashboard();
      onRefreshStore();
      notify('Product removed.');
    }
  };

  const updateStock = async (p: Product, delta: number) => {
    const nextStock = Math.max(0, p.stock + delta);
    const res = await fetch(`/api/admin/products/${p.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ stock: nextStock }),
    });
    if (res.ok) {
      await loadProducts();
      onRefreshStore();
    }
  };

  const setReviewStatus = async (id: number, status: Review['status']) => {
    const res = await fetch(`/api/admin/reviews/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      await loadReviews();
      await loadDashboard();
      onRefreshStore();
      notify(`Review ${status}.`);
    }
  };

  const toggleCoupon = async (coupon: Coupon) => {
    const res = await fetch(`/api/admin/coupons/${coupon.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isActive: !coupon.isActive }),
    });
    if (res.ok) {
      await loadCoupons();
      onRefreshStore();
    }
  };

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/admin/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(settingsDraft),
    });
    if (res.ok) {
      const updated = await res.json();
      onSettingsUpdated(updated);
      notify('Settings saved and applied live.');
    }
  };

  const navItems: Array<{ id: AdminTab; label: string; icon: typeof LayoutDashboard; badge?: number }> = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'orders', label: 'Orders', icon: ShoppingBag, badge: dashboard?.kpis.pendingOrders },
    { id: 'products', label: 'Products', icon: Package, badge: dashboard?.kpis.lowStockCount },
    { id: 'fraud', label: 'Courier check', icon: ShieldAlert },
    { id: 'marketing', label: 'Landing & offers', icon: Megaphone },
    { id: 'reviews', label: 'Reviews', icon: Star },
    { id: 'settings', label: 'Settings', icon: SettingsIcon },
  ];

  const attentionCount = dashboard?.attention.reduce((s, a) => s + a.count, 0) || 0;
  const maxTrendSale = Math.max(1000, ...(dashboard?.dailyTrend.map((d) => d.sales) || [1000]));

  return (
    <div className={`hs-admin flex ${dark ? 'dark' : ''}`}>
      {/* Mobile Backdrop */}
      {mobileNav && (
        <div
          className="fixed inset-0 z-30 bg-black/45 lg:hidden"
          onClick={() => setMobileNav(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-60 flex-col border-r border-[var(--line)] bg-[var(--surface)] transition-transform lg:static lg:translate-x-0 ${
          mobileNav ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-15 items-center justify-between border-b border-[var(--line)] px-4">
          <button
            type="button"
            onClick={() => setTab('dashboard')}
            className="flex items-center gap-2.5 text-left"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-sm font-extrabold text-white">
              {settings.name.charAt(0).toUpperCase() || 'H'}
            </div>
            <div className="min-w-0">
              <div className="truncate text-sm font-bold text-[var(--ink)]">{settings.name}</div>
              <div className="text-[11px] text-[var(--muted)]">Admin panel</div>
            </div>
          </button>
          <button
            type="button"
            onClick={() => setMobileNav(false)}
            className="rounded p-1 text-[var(--muted)] lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto p-3">
          {navItems.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setTab(item.id);
                  setMobileNav(false);
                }}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition ${
                  active
                    ? 'bg-brand text-white'
                    : 'text-[var(--ink-2)] hover:bg-[var(--hover)] hover:text-[var(--ink)]'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <item.icon className="h-4 w-4 shrink-0" />
                  {item.label}
                </span>
                {item.badge !== undefined && item.badge > 0 && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                      active ? 'bg-white/20 text-white' : 'bg-accent-50 text-accent-700'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-[var(--line)] p-3 text-xs text-[var(--muted)]">
          <button
            type="button"
            onClick={onSwitchToStore}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-[var(--line)] bg-[var(--surface-2)] px-3 py-2 text-xs font-semibold text-[var(--ink)] transition hover:border-brand"
          >
            <Store className="h-3.5 w-3.5" />
            Open Storefront
          </button>
          <p className="mt-2.5 text-center text-[11px]">Powered by HelloSquare</p>
        </div>
      </aside>

      {/* Main */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topbar */}
        <header className="sticky top-0 z-20 flex h-15 items-center gap-3 border-b border-[var(--line)] bg-[var(--surface)] px-4 lg:px-6">
          <button
            type="button"
            onClick={() => setMobileNav(true)}
            className="rounded-lg p-1.5 text-[var(--ink-2)] hover:bg-[var(--hover)] lg:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              setTab('orders');
              loadOrders(orderFilter, globalSearch);
            }}
            className="relative max-w-md flex-1"
          >
            <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--muted)]" />
            <input
              value={globalSearch}
              onChange={(e) => setGlobalSearch(e.target.value)}
              placeholder="Search orders by number, phone or name"
              className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface-2)] py-1.5 pr-3 pl-9 text-sm text-[var(--ink)] placeholder:text-[var(--muted)] focus:border-brand focus:outline-none"
            />
          </form>

          <div className="ml-auto flex items-center gap-2">
            <button
              type="button"
              onClick={onSwitchToStore}
              className="hidden items-center gap-1.5 rounded-lg border border-[var(--line)] px-3 py-1.5 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--hover)] sm:inline-flex"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              View store
            </button>

            <button
              type="button"
              onClick={() => setDark((d) => !d)}
              aria-label="Toggle theme"
              className="rounded-lg p-2 text-[var(--ink-2)] hover:bg-[var(--hover)]"
            >
              {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setBellOpen((o) => !o)}
                aria-label="Attention queue"
                className="relative rounded-lg p-2 text-[var(--ink-2)] hover:bg-[var(--hover)]"
              >
                <Bell className="h-4 w-4" />
                {attentionCount > 0 && (
                  <span className="absolute top-1 right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#e5484d] px-1 text-[10px] font-bold text-white">
                    {attentionCount}
                  </span>
                )}
              </button>
              {bellOpen && dashboard && (
                <div className="hs-card absolute right-0 mt-2 w-72 p-3 shadow-xl">
                  <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--muted)]">
                    Needs attention
                  </div>
                  {dashboard.attention.length === 0 ? (
                    <p className="py-3 text-xs text-[var(--muted)]">All caught up.</p>
                  ) : (
                    <div className="space-y-1.5">
                      {dashboard.attention.map((a) => (
                        <button
                          key={a.key}
                          type="button"
                          onClick={() => {
                            setTab(a.tab as AdminTab);
                            setBellOpen(false);
                          }}
                          className="flex w-full items-center justify-between rounded-lg bg-[var(--surface-2)] px-3 py-2 text-left text-xs hover:bg-[var(--hover)]"
                        >
                          <span className="text-[var(--ink)]">{a.title}</span>
                          <span className="ml-2 font-bold text-brand">{a.count}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Content */}
        <main className="mx-auto w-full max-w-6xl flex-1 p-4 pb-28 lg:p-6 lg:pb-28">
          {/* DASHBOARD */}
          {tab === 'dashboard' && dashboard && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <h1 className="text-2xl font-semibold tracking-tight text-[var(--ink)]">Dashboard</h1>
                  <p className="text-sm text-[var(--muted)]">
                    Today’s performance and what needs doing right now.
                  </p>
                </div>
                <span className="text-xs text-[var(--muted)]">
                  {new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}
                </span>
              </div>

              {/* KPI Grid */}
              <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
                {[
                  { label: "Today's sales", value: formatBDT(dashboard.kpis.todaySales), sub: `${dashboard.kpis.todayOrders} orders today` },
                  { label: 'Total sales (10d)', value: formatBDT(dashboard.kpis.totalSales), sub: `${dashboard.kpis.totalOrders} total orders` },
                  { label: 'Confirmation rate', value: `${dashboard.kpis.confirmationRate}%`, sub: `${dashboard.kpis.pendingOrders} pending call` },
                  { label: 'Delivery rate', value: `${dashboard.kpis.deliveryRate}%`, sub: `${dashboard.kpis.returnRate}% returned` },
                ].map((k) => (
                  <div key={k.label} className="hs-card p-4">
                    <div className="text-xs text-[var(--muted)]">{k.label}</div>
                    <div className="mt-1.5 text-2xl font-semibold tracking-tight text-[var(--ink)]">
                      {k.value}
                    </div>
                    <div className="mt-1 text-xs text-[var(--ink-2)]">{k.sub}</div>
                  </div>
                ))}
              </div>

              <div className="grid gap-4 lg:grid-cols-3">
                {/* 10-day Sales Trend Chart */}
                <div className="hs-card p-5 lg:col-span-2">
                  <div className="mb-4 flex items-center justify-between">
                    <div>
                      <h2 className="text-sm font-semibold text-[var(--ink)]">Sales last 10 days</h2>
                      <p className="text-xs text-[var(--muted)]">Excludes cancelled orders</p>
                    </div>
                    <span className="text-xs font-semibold text-brand">BDT (৳)</span>
                  </div>
                  <div className="flex h-48 items-end gap-2">
                    {dashboard.dailyTrend.map((d) => {
                      const pct = Math.max(4, Math.round((d.sales / maxTrendSale) * 100));
                      return (
                        <div key={d.date} className="group flex h-full flex-1 flex-col items-center justify-end gap-1.5">
                          <div className="text-[10px] font-medium text-[var(--muted)] opacity-0 transition group-hover:opacity-100">
                            {d.sales > 0 ? formatBDT(d.sales) : '৳0'}
                          </div>
                          <div
                            style={{ height: `${pct}%` }}
                            className={`w-full rounded-t-md transition ${
                              d.sales > 0 ? 'bg-brand group-hover:bg-brand-700' : 'bg-[var(--line)]'
                            }`}
                          />
                          <span className="text-[10px] text-[var(--muted)]">{d.label}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Attention Queue + Couriers */}
                <div className="space-y-4">
                  <div className="hs-card p-4">
                    <h2 className="mb-3 text-sm font-semibold text-[var(--ink)]">Needs attention</h2>
                    {dashboard.attention.length === 0 ? (
                      <p className="text-xs text-[var(--muted)]">Everything is clear.</p>
                    ) : (
                      <div className="space-y-2">
                        {dashboard.attention.map((a) => (
                          <button
                            key={a.key}
                            type="button"
                            onClick={() => setTab(a.tab as AdminTab)}
                            className="flex w-full items-center justify-between rounded-lg bg-[var(--surface-2)] px-3 py-2 text-left text-xs transition hover:bg-[var(--hover)]"
                          >
                            <span className="text-[var(--ink)]">{a.title}</span>
                            <span
                              className={`ml-2 rounded px-2 py-0.5 font-bold ${
                                a.tone === 'bad'
                                  ? 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300'
                                  : 'bg-brand-50 text-brand'
                              }`}
                            >
                              {a.count}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="hs-card p-4">
                    <h2 className="mb-3 text-sm font-semibold text-[var(--ink)]">Shipments by courier</h2>
                    <div className="space-y-2.5">
                      {dashboard.courierBreakdown.map((c) => (
                        <div key={c.provider} className="flex items-center justify-between text-sm">
                          <div className="flex items-center gap-2.5">
                            <img src={c.logo} alt={c.label} className="h-5 w-16 rounded bg-white object-contain px-1" />
                            <span className="text-[var(--ink-2)]">{c.label}</span>
                          </div>
                          <span className="font-semibold text-[var(--ink)]">{c.count}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid gap-4 lg:grid-cols-3">
                {/* Recent Orders */}
                <div className="hs-card overflow-hidden lg:col-span-2">
                  <div className="flex items-center justify-between border-b border-[var(--line)] px-4 py-3">
                    <h2 className="text-sm font-semibold text-[var(--ink)]">Recent orders</h2>
                    <button
                      type="button"
                      onClick={() => setTab('orders')}
                      className="text-xs font-semibold text-brand hover:underline"
                    >
                      All orders →
                    </button>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-[var(--line)] bg-[var(--surface-2)] text-xs text-[var(--muted)]">
                        <tr>
                          <th className="px-4 py-2.5 font-medium">Order</th>
                          <th className="px-4 py-2.5 font-medium">Customer</th>
                          <th className="px-4 py-2.5 font-medium">Status</th>
                          <th className="px-4 py-2.5 text-right font-medium">Total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--line)]">
                        {dashboard.recentOrders.map((o) => (
                          <tr
                            key={o.id}
                            onClick={() => {
                              setSelectedOrder(o);
                              setTab('orders');
                            }}
                            className="cursor-pointer hover:bg-[var(--hover)]"
                          >
                            <td className="px-4 py-2.5 font-semibold text-brand">{o.orderNumber}</td>
                            <td className="px-4 py-2.5">
                              <div className="font-medium text-[var(--ink)]">{o.customerName}</div>
                              <div className="text-xs text-[var(--muted)]">{o.phone} · {o.district}</div>
                            </td>
                            <td className="px-4 py-2.5">
                              <span className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium ${ORDER_STATUS_META[o.status].cls}`}>
                                {ORDER_STATUS_META[o.status].label}
                              </span>
                            </td>
                            <td className="px-4 py-2.5 text-right font-semibold">{formatBDT(o.total)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Top Products */}
                <div className="hs-card p-4">
                  <h2 className="mb-3 text-sm font-semibold text-[var(--ink)]">Top selling</h2>
                  <div className="space-y-3">
                    {dashboard.topProducts.map((p) => (
                      <div key={p.id} className="flex items-center gap-3">
                        <img src={p.image} alt={p.name} className="h-10 w-10 rounded-lg object-cover" />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-medium text-[var(--ink)]">{p.name}</div>
                          <div className="text-xs text-[var(--muted)]">
                            {p.soldCount} sold · {formatBDT(p.price)}
                          </div>
                        </div>
                        <span className={`text-xs font-semibold ${p.stock <= 5 ? 'text-[#e5484d]' : 'text-[var(--muted)]'}`}>
                          {p.stock} left
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ORDERS */}
          {tab === 'orders' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h1 className="text-2xl font-semibold text-[var(--ink)]">Orders</h1>
                  <p className="text-sm text-[var(--muted)]">Confirm, pack, book couriers, and check COD risk.</p>
                </div>
              </div>

              <div className="flex gap-1.5 overflow-x-auto pb-1">
                {ORDER_TABS.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setOrderFilter(t.id)}
                    className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      orderFilter === t.id
                        ? 'bg-brand text-white'
                        : 'border border-[var(--line)] bg-[var(--surface)] text-[var(--ink-2)] hover:bg-[var(--hover)]'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              <div className="hs-card overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-[var(--line)] bg-[var(--surface-2)] text-xs text-[var(--muted)]">
                      <tr>
                        <th className="px-4 py-3 font-medium">Order</th>
                        <th className="px-4 py-3 font-medium">Customer</th>
                        <th className="px-4 py-3 font-medium">Risk</th>
                        <th className="px-4 py-3 font-medium">Courier</th>
                        <th className="px-4 py-3 font-medium">Status</th>
                        <th className="px-4 py-3 text-right font-medium">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--line)]">
                      {orders.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="px-4 py-10 text-center text-[var(--muted)]">
                            No orders match this filter.
                          </td>
                        </tr>
                      ) : (
                        orders.map((o) => (
                          <tr
                            key={o.id}
                            onClick={() => setSelectedOrder(o)}
                            className="cursor-pointer hover:bg-[var(--hover)]"
                          >
                            <td className="px-4 py-3">
                              <div className="font-semibold text-brand">{o.orderNumber}</div>
                              <div className="text-xs text-[var(--muted)]">{formatDate(o.placedAt)}</div>
                            </td>
                            <td className="px-4 py-3">
                              <div className="font-medium text-[var(--ink)]">{o.customerName}</div>
                              <div className="text-xs text-[var(--muted)]">
                                {o.phone} · {o.thana}, {o.district}
                              </div>
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-semibold ${
                                  o.riskLevel === 'high'
                                    ? 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300'
                                    : o.riskLevel === 'medium'
                                      ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                                      : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                                }`}
                              >
                                {o.riskLevel === 'high' && <AlertTriangle className="h-3 w-3" />}
                                {o.riskLevel.toUpperCase()}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-xs">
                              {o.shipment ? (
                                <div className="flex items-center gap-1.5">
                                  <img
                                    src={`/images/couriers/${o.shipment.provider}.png`}
                                    alt={o.shipment.provider}
                                    className="h-4 rounded bg-white px-1 object-contain"
                                  />
                                  <span className="font-medium text-[var(--ink)]">{o.shipment.trackingCode}</span>
                                </div>
                              ) : (
                                <span className="text-[var(--muted)]">—</span>
                              )}
                            </td>
                            <td className="px-4 py-3">
                              <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${ORDER_STATUS_META[o.status].cls}`}>
                                {ORDER_STATUS_META[o.status].label}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-right">
                              <div className="font-semibold text-[var(--ink)]">{formatBDT(o.total)}</div>
                              <div className="text-[11px] uppercase text-[var(--muted)]">{o.paymentMethod}</div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* PRODUCTS */}
          {tab === 'products' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h1 className="text-2xl font-semibold text-[var(--ink)]">Products</h1>
                  <p className="text-sm text-[var(--muted)]">{products.length} items in catalog.</p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAddProduct(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
                >
                  <Plus className="h-4 w-4" />
                  Add product
                </button>
              </div>

              <div className="hs-card overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-[var(--line)] bg-[var(--surface-2)] text-xs text-[var(--muted)]">
                      <tr>
                        <th className="px-4 py-3 font-medium">Product</th>
                        <th className="px-4 py-3 font-medium">Category</th>
                        <th className="px-4 py-3 font-medium">Price</th>
                        <th className="px-4 py-3 font-medium">Stock</th>
                        <th className="px-4 py-3 font-medium">Sold</th>
                        <th className="px-4 py-3 text-right font-medium">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--line)]">
                      {products.map((p) => (
                        <tr key={p.id} className="hover:bg-[var(--hover)]">
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-3">
                              <img src={p.image} alt={p.name} className="h-10 w-10 rounded-lg object-cover" />
                              <div>
                                <div className="font-semibold text-[var(--ink)]">{p.name}</div>
                                <div className="text-xs text-[var(--muted)]">{p.sku}</div>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-[var(--ink-2)]">{p.categoryName}</td>
                          <td className="px-4 py-3 font-semibold text-[var(--ink)]">{formatBDT(p.price)}</td>
                          <td className="px-4 py-3">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => updateStock(p, -1)}
                                className="rounded border border-[var(--line)] px-1.5 py-0.5 text-xs hover:bg-[var(--surface-2)]"
                              >
                                -
                              </button>
                              <span
                                className={`min-w-7 text-center font-semibold ${
                                  p.stock === 0 ? 'text-[#e5484d]' : p.stock <= 5 ? 'text-amber-600' : ''
                                }`}
                              >
                                {p.stock}
                              </span>
                              <button
                                type="button"
                                onClick={() => updateStock(p, 1)}
                                className="rounded border border-[var(--line)] px-1.5 py-0.5 text-xs hover:bg-[var(--surface-2)]"
                              >
                                +
                              </button>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-[var(--ink-2)]">{p.soldCount}</td>
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => deleteProduct(p.id)}
                              className="rounded p-1.5 text-[var(--muted)] hover:bg-red-50 hover:text-red-600"
                              title="Delete product"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* COURIER FRAUD CHECK */}
          {tab === 'fraud' && (
            <div className="mx-auto max-w-3xl space-y-6 py-4">
              <div className="text-center">
                <h1 className="text-2xl font-semibold text-[var(--ink)]">Courier record check</h1>
                <p className="mt-1 text-sm text-[var(--muted)]">
                  Check a customer’s parcel delivery & return ratio across Bangladeshi couriers before shipping COD.
                </p>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  runFraudCheck(fraudPhone);
                }}
                className="hs-fc-bar"
              >
                <Search className="h-5 w-5 shrink-0 text-[var(--muted)]" />
                <input
                  value={fraudPhone}
                  onChange={(e) => setFraudPhone(e.target.value)}
                  placeholder="Enter BD mobile number (e.g. 01700000101 or 01800000206)"
                  className="flex-1 bg-transparent text-base text-[var(--ink)] placeholder:text-[var(--muted)] focus:outline-none"
                />
                <button
                  type="submit"
                  className="h-10 rounded-full bg-brand px-6 text-sm font-semibold text-white hover:bg-brand-700"
                >
                  {fraudLoading ? 'Checking...' : 'Check'}
                </button>
              </form>

              <div className="flex flex-wrap justify-center gap-2 text-xs">
                <span className="text-[var(--muted)]">Try sample numbers:</span>
                {['01700000101', '01800000206', '01900000108'].map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => {
                      setFraudPhone(num);
                      runFraudCheck(num);
                    }}
                    className="rounded-md border border-[var(--line)] bg-[var(--surface)] px-2.5 py-1 font-medium text-[var(--ink)] hover:border-brand"
                  >
                    {num}
                  </button>
                ))}
              </div>

              {fraudResult && (
                <div className="space-y-4">
                  <div className="hs-card flex flex-wrap items-center justify-between gap-4 p-5">
                    <div>
                      <div className="text-xs text-[var(--muted)]">Phone number</div>
                      <div className="text-xl font-bold text-[var(--ink)]">{fraudResult.phone}</div>
                      <div className="mt-1 text-sm text-[var(--ink-2)]">
                        {fraudResult.delivered} delivered · {fraudResult.cancelled} returned/cancelled ({fraudResult.totalParcels} total)
                      </div>
                    </div>
                    <div className="text-right">
                      <div
                        className={`text-4xl font-bold ${
                          fraudResult.successRate >= 80
                            ? 'text-[#0b7a52] dark:text-[#4fd8a3]'
                            : fraudResult.successRate >= 55
                              ? 'text-amber-600'
                              : 'text-[#c42b31] dark:text-[#ff8085]'
                        }`}
                      >
                        {fraudResult.totalParcels > 0 ? `${fraudResult.successRate}%` : 'New'}
                      </div>
                      <div className="text-xs font-semibold uppercase text-[var(--muted)]">
                        Risk: {fraudResult.riskLevel}
                      </div>
                    </div>
                  </div>

                  <div className="hs-card overflow-hidden">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-[var(--line)] bg-[var(--surface-2)] text-xs text-[var(--muted)]">
                        <tr>
                          <th className="px-4 py-2.5 font-medium">Courier</th>
                          <th className="px-4 py-2.5 font-medium">Total</th>
                          <th className="px-4 py-2.5 font-medium">Delivered</th>
                          <th className="px-4 py-2.5 font-medium">Cancelled</th>
                          <th className="px-4 py-2.5 text-right font-medium">Success</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--line)]">
                        {fraudResult.couriers.map((c) => (
                          <tr key={c.provider}>
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2.5">
                                <img src={c.logo} alt={c.label} className="h-5 w-16 rounded bg-white px-1 object-contain" />
                                <span className="font-medium text-[var(--ink)]">{c.label}</span>
                              </div>
                            </td>
                            <td className="px-4 py-3">{c.total}</td>
                            <td className="px-4 py-3 font-semibold text-[#0b7a52] dark:text-[#4fd8a3]">{c.delivered}</td>
                            <td className="px-4 py-3 font-semibold text-[#c42b31] dark:text-[#ff8085]">{c.cancelled}</td>
                            <td className="px-4 py-3 text-right font-semibold">{c.total > 0 ? `${c.successRate}%` : '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* MARKETING: LANDING PAGES & COUPONS */}
          {tab === 'marketing' && (
            <div className="space-y-6">
              <div>
                <h1 className="text-2xl font-semibold text-[var(--ink)]">Landing pages & offers</h1>
                <p className="text-sm text-[var(--muted)]">Single-product campaign pages and discount coupons.</p>
              </div>

              <div className="hs-card p-5">
                <h2 className="mb-3 text-sm font-semibold text-[var(--ink)]">Landing pages</h2>
                <div className="space-y-3">
                  {landingPages.map((lp) => (
                    <div
                      key={lp.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--line)] bg-[var(--surface-2)] p-4"
                    >
                      <div>
                        <div className="font-semibold text-[var(--ink)]">{lp.title}</div>
                        <div className="text-xs text-[var(--muted)]">
                          /landing/{lp.slug} · {lp.views.toLocaleString()} views · {lp.orders} orders
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={onSwitchToStore}
                        className="rounded-lg bg-brand px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-brand-700"
                      >
                        View in store
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="hs-card p-5">
                <h2 className="mb-3 text-sm font-semibold text-[var(--ink)]">Coupons</h2>
                <div className="grid gap-3 sm:grid-cols-2">
                  {coupons.map((c) => (
                    <div
                      key={c.id}
                      className="flex items-center justify-between rounded-xl border border-[var(--line)] p-4"
                    >
                      <div>
                        <div className="font-mono text-base font-bold text-brand">{c.code}</div>
                        <div className="text-xs text-[var(--ink-2)]">{c.description}</div>
                        <div className="mt-1 text-[11px] text-[var(--muted)]">Used {c.usageCount} times</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleCoupon(c)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                          c.isActive
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                            : 'bg-stone-200 text-stone-700 dark:bg-stone-800 dark:text-stone-300'
                        }`}
                      >
                        {c.isActive ? 'Active' : 'Paused'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* REVIEWS */}
          {tab === 'reviews' && (
            <div className="space-y-4">
              <div>
                <h1 className="text-2xl font-semibold text-[var(--ink)]">Reviews</h1>
                <p className="text-sm text-[var(--muted)]">Approve or hide customer reviews shown on product pages.</p>
              </div>
              <div className="space-y-3">
                {reviews.map((r) => (
                  <div key={r.id} className="hs-card flex flex-wrap items-start justify-between gap-4 p-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-[var(--ink)]">{r.name}</span>
                        <span className="text-xs text-[var(--muted)]">on {r.productName}</span>
                        {r.isDemo && (
                          <span className="rounded bg-[var(--surface-2)] px-2 py-0.5 text-[10px] text-[var(--muted)]">
                            Sample review
                          </span>
                        )}
                      </div>
                      <div className="mt-1 flex gap-0.5">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star
                            key={i}
                            className={`h-3.5 w-3.5 ${
                              i < r.rating ? 'fill-amber-400 text-amber-400' : 'text-[var(--line)]'
                            }`}
                          />
                        ))}
                      </div>
                      <p className="mt-2 text-sm text-[var(--ink-2)]">{r.body}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      {(['approved', 'pending', 'hidden'] as Review['status'][]).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setReviewStatus(r.id, st)}
                          className={`rounded-lg px-2.5 py-1 text-xs font-semibold capitalize transition ${
                            r.status === st
                              ? 'bg-brand text-white'
                              : 'border border-[var(--line)] text-[var(--ink-2)] hover:bg-[var(--hover)]'
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* SETTINGS */}
          {tab === 'settings' && (
            <form onSubmit={saveSettings} className="max-w-3xl space-y-5">
              <div>
                <h1 className="text-2xl font-semibold text-[var(--ink)]">Settings</h1>
                <p className="text-sm text-[var(--muted)]">
                  Changes apply immediately to both the storefront and admin panel.
                </p>
              </div>

              <div className="hs-card space-y-4 p-5">
                <h2 className="text-sm font-semibold text-[var(--ink)]">Business & Brand</h2>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[var(--muted)]">Shop name</label>
                    <input
                      value={settingsDraft.name}
                      onChange={(e) => setSettingsDraft({ ...settingsDraft, name: e.target.value })}
                      className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface-2)] px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[var(--muted)]">Phone</label>
                    <input
                      value={settingsDraft.phone}
                      onChange={(e) => setSettingsDraft({ ...settingsDraft, phone: e.target.value })}
                      className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface-2)] px-3 py-2 text-sm"
                    />
                  </div>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[var(--muted)]">Brand colour</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={settingsDraft.brandColor}
                        onChange={(e) => setSettingsDraft({ ...settingsDraft, brandColor: e.target.value })}
                        className="h-9 w-12 cursor-pointer rounded border border-[var(--line)]"
                      />
                      <input
                        value={settingsDraft.brandColor}
                        onChange={(e) => setSettingsDraft({ ...settingsDraft, brandColor: e.target.value })}
                        className="flex-1 rounded-lg border border-[var(--line)] bg-[var(--surface-2)] px-3 py-2 font-mono text-sm"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[var(--muted)]">Accent colour</label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={settingsDraft.accentColor}
                        onChange={(e) => setSettingsDraft({ ...settingsDraft, accentColor: e.target.value })}
                        className="h-9 w-12 cursor-pointer rounded border border-[var(--line)]"
                      />
                      <input
                        value={settingsDraft.accentColor}
                        onChange={(e) => setSettingsDraft({ ...settingsDraft, accentColor: e.target.value })}
                        className="flex-1 rounded-lg border border-[var(--line)] bg-[var(--surface-2)] px-3 py-2 font-mono text-sm"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="hs-card space-y-4 p-5">
                <h2 className="text-sm font-semibold text-[var(--ink)]">Delivery charges (BDT)</h2>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[var(--muted)]">Inside Dhaka</label>
                    <input
                      type="number"
                      value={settingsDraft.deliveryInsideDhaka}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, deliveryInsideDhaka: Number(e.target.value) })
                      }
                      className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface-2)] px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-[var(--muted)]">Outside Dhaka</label>
                    <input
                      type="number"
                      value={settingsDraft.deliveryOutsideDhaka}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, deliveryOutsideDhaka: Number(e.target.value) })
                      }
                      className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface-2)] px-3 py-2 text-sm"
                    />
                  </div>
                </div>
              </div>

              <div className="hs-card space-y-4 p-5">
                <h2 className="text-sm font-semibold text-[var(--ink)]">Payment methods</h2>
                <div className="flex flex-wrap gap-3">
                  {(['cod', 'bkash', 'nagad', 'rocket', 'card'] as PaymentMethod[]).map((m) => (
                    <label
                      key={m}
                      className="flex cursor-pointer items-center gap-2 rounded-lg border border-[var(--line)] px-3 py-2 text-sm uppercase"
                    >
                      <input
                        type="checkbox"
                        checked={settingsDraft.payments[m]}
                        onChange={(e) =>
                          setSettingsDraft({
                            ...settingsDraft,
                            payments: { ...settingsDraft.payments, [m]: e.target.checked },
                          })
                        }
                        className="accent-[#0d5652]"
                      />
                      {m}
                    </label>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                className="rounded-lg bg-brand px-6 py-2.5 text-sm font-semibold text-white hover:bg-brand-700"
              >
                Save settings
              </button>
            </form>
          )}
        </main>
      </div>

      {/* Order Detail Drawer */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="absolute inset-0 bg-black/45" onClick={() => setSelectedOrder(null)} />
          <div className="relative flex h-full w-full max-w-lg flex-col overflow-y-auto bg-[var(--surface)] p-5 shadow-2xl">
            <div className="flex items-start justify-between border-b border-[var(--line)] pb-4">
              <div>
                <h2 className="text-lg font-bold text-brand">{selectedOrder.orderNumber}</h2>
                <p className="text-xs text-[var(--muted)]">{formatDateTime(selectedOrder.placedAt)}</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--line)] px-2.5 py-1.5 text-xs font-semibold hover:bg-[var(--hover)]"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Print
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedOrder(null)}
                  className="rounded-lg p-1.5 text-[var(--muted)] hover:bg-[var(--hover)]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="mt-4 space-y-4 text-sm">
              <div className="rounded-xl bg-[var(--surface-2)] p-3.5">
                <div className="font-semibold text-[var(--ink)]">{selectedOrder.customerName}</div>
                <div className="text-[var(--ink-2)]">{selectedOrder.phone}</div>
                <div className="text-xs text-[var(--muted)]">
                  {selectedOrder.address}, {selectedOrder.thana}, {selectedOrder.district}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setFraudPhone(selectedOrder.phone);
                    setSelectedOrder(null);
                    setTab('fraud');
                    runFraudCheck(selectedOrder.phone);
                  }}
                  className="mt-2 text-xs font-semibold text-brand hover:underline"
                >
                  Check courier record →
                </button>
              </div>

              <div>
                <div className="mb-2 text-xs font-semibold uppercase text-[var(--muted)]">Update status</div>
                <div className="flex flex-wrap gap-1.5">
                  {(['pending', 'confirmed', 'ready_to_ship', 'shipped', 'delivered', 'on_hold', 'returned', 'cancelled'] as OrderStatus[]).map(
                    (st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => updateOrderStatus(selectedOrder.id, st)}
                        className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                          selectedOrder.status === st
                            ? 'bg-brand text-white'
                            : 'border border-[var(--line)] text-[var(--ink-2)] hover:bg-[var(--hover)]'
                        }`}
                      >
                        {ORDER_STATUS_META[st].label}
                      </button>
                    ),
                  )}
                </div>
              </div>

              <div>
                <div className="mb-2 text-xs font-semibold uppercase text-[var(--muted)]">Book courier</div>
                {selectedOrder.shipment ? (
                  <div className="flex items-center justify-between rounded-xl border border-[var(--line)] p-3">
                    <div className="flex items-center gap-2">
                      <img
                        src={`/images/couriers/${selectedOrder.shipment.provider}.png`}
                        alt={selectedOrder.shipment.provider}
                        className="h-5 rounded bg-white px-1 object-contain"
                      />
                      <span className="font-semibold">{selectedOrder.shipment.trackingCode}</span>
                    </div>
                    <span className="text-xs text-[var(--muted)]">{selectedOrder.shipment.status}</span>
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-2">
                    {(['steadfast', 'pathao', 'carrybee'] as CourierProvider[]).map((prov) => (
                      <button
                        key={prov}
                        type="button"
                        onClick={() => bookShipment(selectedOrder.id, prov)}
                        className="flex flex-col items-center gap-1 rounded-xl border border-[var(--line)] p-2.5 text-xs font-semibold capitalize hover:border-brand"
                      >
                        <Truck className="h-4 w-4 text-brand" />
                        {prov}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <div className="mb-2 text-xs font-semibold uppercase text-[var(--muted)]">Items</div>
                <div className="divide-y divide-[var(--line)] rounded-xl border border-[var(--line)]">
                  {selectedOrder.items.map((item, i) => (
                    <div key={i} className="flex items-center gap-3 p-3">
                      <img src={item.image} alt={item.productName} className="h-10 w-10 rounded-lg object-cover" />
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-medium">{item.productName}</div>
                        <div className="text-xs text-[var(--muted)]">
                          {item.variantTitle ? `${item.variantTitle} · ` : ''}
                          {formatBDT(item.unitPrice)} × {item.quantity}
                        </div>
                      </div>
                      <div className="font-semibold">{formatBDT(item.unitPrice * item.quantity)}</div>
                    </div>
                  ))}
                </div>
                <div className="mt-3 space-y-1 text-right text-xs text-[var(--ink-2)]">
                  <div>Subtotal: {formatBDT(selectedOrder.subtotal)}</div>
                  <div>Delivery: {formatBDT(selectedOrder.deliveryCharge)}</div>
                  {selectedOrder.discount > 0 && <div>Discount: -{formatBDT(selectedOrder.discount)}</div>}
                  <div className="text-base font-bold text-[var(--ink)]">
                    Total: {formatBDT(selectedOrder.total)}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Product Modal */}
      {showAddProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/45" onClick={() => setShowAddProduct(false)} />
          <form
            onSubmit={createProduct}
            className="hs-card relative w-full max-w-md space-y-3.5 p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-[var(--ink)]">Add product</h2>
              <button type="button" onClick={() => setShowAddProduct(false)} className="text-[var(--muted)]">
                <X className="h-5 w-5" />
              </button>
            </div>
            <input
              required
              placeholder="Product name"
              value={newProd.name}
              onChange={(e) => setNewProd({ ...newProd, name: e.target.value })}
              className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface-2)] px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                placeholder="SKU (optional)"
                value={newProd.sku}
                onChange={(e) => setNewProd({ ...newProd, sku: e.target.value })}
                className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface-2)] px-3 py-2 text-sm"
              />
              <select
                value={newProd.categorySlug}
                onChange={(e) => setNewProd({ ...newProd, categorySlug: e.target.value })}
                className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface-2)] px-3 py-2 text-sm"
              >
                {categories.filter((c) => c.parentId === null).map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <input
                required
                type="number"
                placeholder="Price (৳)"
                value={newProd.price}
                onChange={(e) => setNewProd({ ...newProd, price: e.target.value })}
                className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface-2)] px-3 py-2 text-sm"
              />
              <input
                type="number"
                placeholder="Old price"
                value={newProd.compareAtPrice}
                onChange={(e) => setNewProd({ ...newProd, compareAtPrice: e.target.value })}
                className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface-2)] px-3 py-2 text-sm"
              />
              <input
                type="number"
                placeholder="Stock"
                value={newProd.stock}
                onChange={(e) => setNewProd({ ...newProd, stock: e.target.value })}
                className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface-2)] px-3 py-2 text-sm"
              />
            </div>
            <textarea
              rows={2}
              placeholder="Short description"
              value={newProd.shortDescription}
              onChange={(e) => setNewProd({ ...newProd, shortDescription: e.target.value })}
              className="w-full rounded-lg border border-[var(--line)] bg-[var(--surface-2)] px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="w-full rounded-lg bg-brand py-2.5 text-sm font-semibold text-white hover:bg-brand-700"
            >
              Create product
            </button>
          </form>
        </div>
      )}

      {/* Dynamic Rounded Liquid Glass Floating Menu */}
      <LiquidGlassMenu
        dark={dark}
        expandLabel="More"
        items={[
          {
            id: 'dashboard',
            label: 'Home',
            icon: LayoutDashboard,
            active: tab === 'dashboard',
            onClick: () => setTab('dashboard'),
          },
          {
            id: 'orders',
            label: 'Orders',
            icon: ShoppingBag,
            active: tab === 'orders',
            badge: dashboard?.kpis.pendingOrders,
            onClick: () => setTab('orders'),
          },
          {
            id: 'products',
            label: 'Products',
            icon: Package,
            active: tab === 'products',
            badge: dashboard?.kpis.lowStockCount,
            onClick: () => setTab('products'),
          },
          {
            id: 'fraud',
            label: 'Courier',
            icon: ShieldAlert,
            active: tab === 'fraud',
            onClick: () => setTab('fraud'),
          },
        ]}
        expandedContent={(close) => (
          <div className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <span className={`text-xs font-semibold ${dark ? 'text-stone-300' : 'text-stone-600'}`}>
                Quick workspace actions
              </span>
              <button
                type="button"
                onClick={() => {
                  setDark((d) => !d);
                }}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition ${
                  dark
                    ? 'bg-white/10 text-white hover:bg-white/20'
                    : 'bg-white/70 text-stone-800 hover:bg-white'
                }`}
              >
                {dark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
                {dark ? 'Light' : 'Dark'}
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {[
                { id: 'marketing' as AdminTab, label: 'Offers', icon: Megaphone },
                { id: 'reviews' as AdminTab, label: 'Reviews', icon: Star },
                { id: 'settings' as AdminTab, label: 'Settings', icon: SettingsIcon },
              ].map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => {
                    close();
                    setTab(entry.id);
                  }}
                  className={`flex flex-col items-center gap-1.5 rounded-2xl p-3 text-xs font-semibold transition ${
                    tab === entry.id
                      ? 'bg-brand text-white'
                      : dark
                        ? 'bg-white/10 text-stone-100 hover:bg-white/20'
                        : 'bg-white/60 text-stone-800 hover:bg-white'
                  }`}
                >
                  <entry.icon className="h-4 w-4" />
                  {entry.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => {
                close();
                onSwitchToStore();
              }}
              className={`flex w-full items-center justify-center gap-2 rounded-2xl py-2.5 text-xs font-semibold transition ${
                dark
                  ? 'bg-white/12 text-white hover:bg-white/20'
                  : 'bg-white/75 text-stone-900 hover:bg-white'
              }`}
            >
              <Store className="h-4 w-4" />
              Open Storefront
            </button>
          </div>
        )}
      />

      {toast && (
        <div className="fixed right-5 bottom-24 z-50 rounded-full bg-stone-900 px-4 py-2.5 text-sm font-medium text-white shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}
