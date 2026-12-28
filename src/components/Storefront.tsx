import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  Home,
  LayoutDashboard,
  MapPin,
  Minus,
  Package,
  Phone,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Star,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import type {
  Banner,
  CartItem,
  Category,
  LandingPage,
  Order,
  PaymentMethod,
  Product,
  Review,
  StoreSettings,
} from '../../shared/types.ts';
import { formatBDT, formatDateTime, ORDER_STATUS_META, PAYMENT_LABELS } from '../lib/format.ts';
import { LandingPageView } from './LandingPageView.tsx';
import { LiquidGlassMenu } from './LiquidGlassMenu.tsx';
import { ProductCard } from './ProductCard.tsx';

type StoreView =
  | { type: 'home' }
  | { type: 'shop'; category?: string }
  | { type: 'product'; slug: string }
  | { type: 'checkout' }
  | { type: 'thank-you'; order: Order }
  | { type: 'track' }
  | { type: 'landing'; slug: string };

interface District {
  name: string;
  thanas: string[];
}

interface StorefrontProps {
  settings: StoreSettings;
  categories: Category[];
  banners: Banner[];
  products: Product[];
  reviews: Review[];
  landingPages: LandingPage[];
  districts: District[];
  onSwitchToAdmin: () => void;
  onRefreshStore: () => void;
}

export function Storefront({
  settings,
  categories,
  banners,
  products,
  reviews,
  landingPages,
  districts,
  onSwitchToAdmin,
  onRefreshStore,
}: StorefrontProps) {
  const [view, setView] = useState<StoreView>({ type: 'home' });
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'featured' | 'popular' | 'price-asc' | 'price-desc'>('featured');
  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem('hs-cart');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [cartOpen, setCartOpen] = useState(false);
  const [toast, setToast] = useState('');
  const [heroIdx, setHeroIdx] = useState(0);

  // Product detail state
  const [selectedVariantIdx, setSelectedVariantIdx] = useState(0);
  const [detailQty, setDetailQty] = useState(1);

  // Checkout state
  const [coName, setCoName] = useState('');
  const [coPhone, setCoPhone] = useState('');
  const [coDistrict, setCoDistrict] = useState('Dhaka');
  const [coThana, setCoThana] = useState('Mirpur');
  const [coAddress, setCoAddress] = useState('');
  const [coNote, setCoNote] = useState('');
  const [coPayment, setCoPayment] = useState<PaymentMethod>('cod');
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discount: number } | null>(null);
  const [couponError, setCouponError] = useState('');
  const [checkoutError, setCheckoutError] = useState('');
  const [placingOrder, setPlacingOrder] = useState(false);

  // Track order state
  const [trackQuery, setTrackQuery] = useState('HS-2026-1003');
  const [trackedOrder, setTrackedOrder] = useState<Order | null>(null);
  const [trackError, setTrackError] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem('hs-cart', JSON.stringify(cart));
    } catch {
      // ignore quota errors
    }
  }, [cart]);

  const heroBanners = banners.filter((b) => b.placement === 'home_hero');
  const sideBanner = banners.find((b) => b.placement === 'home_side');
  const middleBanners = banners.filter((b) => b.placement === 'home_middle');

  useEffect(() => {
    if (heroBanners.length <= 1) return;
    const id = window.setInterval(() => setHeroIdx((i) => (i + 1) % heroBanners.length), 5000);
    return () => window.clearInterval(id);
  }, [heroBanners.length]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(''), 2500);
  };

  const navigate = (next: StoreView) => {
    setView(next);
    setSelectedVariantIdx(0);
    setDetailQty(1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const addToCart = (product: Product, variantTitle?: string, unitPrice?: number, qty = 1, openDrawer = false) => {
    const chosenVariant = variantTitle
      ? product.variants.find((v) => v.title === variantTitle)
      : product.variants[0];
    const finalTitle = chosenVariant?.title;
    const finalPrice = unitPrice ?? chosenVariant?.price ?? product.price;
    const maxStock = chosenVariant?.stock ?? product.stock;
    if (maxStock <= 0) {
      showToast('দুঃখিত, এই পণ্যটি স্টকে নেই।');
      return;
    }
    const key = `${product.id}:${finalTitle || 'default'}`;
    setCart((prev) => {
      const existing = prev.find((i) => i.key === key);
      if (existing) {
        return prev.map((i) =>
          i.key === key ? { ...i, quantity: Math.min(maxStock, i.quantity + qty) } : i,
        );
      }
      return [
        ...prev,
        {
          key,
          productId: product.id,
          productSlug: product.slug,
          productName: product.name,
          variantTitle: finalTitle,
          unitPrice: finalPrice,
          image: product.image,
          quantity: Math.min(maxStock, qty),
          maxStock,
        },
      ];
    });
    if (openDrawer) {
      setCartOpen(true);
    } else {
      showToast('কার্টে যোগ হয়েছে।');
    }
  };

  const updateCartQty = (key: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((i) => (i.key === key ? { ...i, quantity: Math.min(i.maxStock, i.quantity + delta) } : i))
        .filter((i) => i.quantity > 0),
    );
  };

  const removeFromCart = (key: string) => {
    setCart((prev) => prev.filter((i) => i.key !== key));
  };

  const cartCount = cart.reduce((s, i) => s + i.quantity, 0);
  const cartSubtotal = cart.reduce((s, i) => s + i.unitPrice * i.quantity, 0);
  const insideDhaka = coDistrict === 'Dhaka';
  const deliveryCharge = cart.length > 0 ? (insideDhaka ? settings.deliveryInsideDhaka : settings.deliveryOutsideDhaka) : 0;
  const discountAmount = appliedCoupon ? appliedCoupon.discount : 0;
  const orderTotal = Math.max(0, cartSubtotal + deliveryCharge - discountAmount);

  const topCategories = categories.filter((c) => c.parentId === null);
  const homeCategories = topCategories.slice(0, 8);
  const bestSellers = useMemo(
    () => [...products].sort((a, b) => b.soldCount - a.soldCount).slice(0, 5),
    [products],
  );
  const oilGheeProducts = products.filter((p) => p.categorySlug === 'oil-ghee').slice(0, 5);

  const filteredProducts = useMemo(() => {
    let list = [...products];
    if (view.type === 'shop' && view.category) {
      list = list.filter((p) => p.categorySlug === view.category);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.categoryName.toLowerCase().includes(q) ||
          p.shortDescription.toLowerCase().includes(q),
      );
    }
    if (sortBy === 'popular') list.sort((a, b) => b.soldCount - a.soldCount);
    if (sortBy === 'price-asc') list.sort((a, b) => a.price - b.price);
    if (sortBy === 'price-desc') list.sort((a, b) => b.price - a.price);
    if (sortBy === 'featured') list.sort((a, b) => Number(b.isFeatured) - Number(a.isFeatured));
    return list;
  }, [products, view, searchQuery, sortBy]);

  const handleLink = (link: string) => {
    if (link.startsWith('/products/')) {
      navigate({ type: 'product', slug: link.replace('/products/', '') });
    } else if (link.startsWith('/category/')) {
      navigate({ type: 'shop', category: link.replace('/category/', '') });
    } else if (link.startsWith('/landing/')) {
      navigate({ type: 'landing', slug: link.replace('/landing/', '') });
    } else if (link === '/shop') {
      navigate({ type: 'shop' });
    } else {
      navigate({ type: 'home' });
    }
  };

  const applyCoupon = async () => {
    setCouponError('');
    if (!couponInput.trim()) return;
    try {
      const res = await fetch('/api/coupons/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: couponInput, subtotal: cartSubtotal }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCouponError(data.error || 'Invalid coupon');
        setAppliedCoupon(null);
        return;
      }
      setAppliedCoupon({ code: data.code, discount: data.discount });
      showToast(`কুপন ${data.code} প্রয়োগ হয়েছে!`);
    } catch {
      setCouponError('Could not verify coupon.');
    }
  };

  const placeOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setCheckoutError('');
    setPlacingOrder(true);
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: coName,
          phone: coPhone,
          district: coDistrict,
          thana: coThana,
          address: coAddress,
          note: coNote,
          paymentMethod: coPayment,
          couponCode: appliedCoupon?.code,
          items: cart.map((i) => ({
            productId: i.productId,
            productSlug: i.productSlug,
            variantTitle: i.variantTitle,
            quantity: i.quantity,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCheckoutError(data.error || 'অর্ডার সম্পন্ন করা যায়নি।');
        return;
      }
      setCart([]);
      setAppliedCoupon(null);
      setCouponInput('');
      onRefreshStore();
      navigate({ type: 'thank-you', order: data });
    } catch {
      setCheckoutError('নেটওয়ার্ক সমস্যা হয়েছে। আবার চেষ্টা করুন।');
    } finally {
      setPlacingOrder(false);
    }
  };

  const handleTrack = async (e?: React.FormEvent, preset?: string) => {
    e?.preventDefault();
    const q = (preset ?? trackQuery).trim();
    if (!q) return;
    setTrackError('');
    const isOrderNo = q.toUpperCase().startsWith('HS-');
    const url = isOrderNo
      ? `/api/orders/track?orderNumber=${encodeURIComponent(q)}`
      : `/api/orders/track?phone=${encodeURIComponent(q)}`;
    try {
      const res = await fetch(url);
      const data = await res.json();
      if (!res.ok) {
        setTrackedOrder(null);
        setTrackError(data.error || 'অর্ডার পাওয়া যায়নি।');
        return;
      }
      setTrackedOrder(data);
    } catch {
      setTrackError('ট্র্যাক করা যায়নি।');
    }
  };

  // Dedicated landing page view
  if (view.type === 'landing') {
    const page = landingPages.find((p) => p.slug === view.slug) || landingPages[0];
    if (page) {
      return (
        <LandingPageView
          page={page}
          districts={districts}
          onBack={() => navigate({ type: 'home' })}
          onOrderCreated={(order) => {
            onRefreshStore();
            navigate({ type: 'thank-you', order });
          }}
        />
      );
    }
  }

  const activeProduct = view.type === 'product' ? products.find((p) => p.slug === view.slug) : undefined;
  const activeDistrict = districts.find((d) => d.name === coDistrict) || districts[0];
  const siteInitial = settings.name.trim().charAt(0).toUpperCase() || 'H';

  return (
    <div className="flex min-h-dvh flex-col bg-[#faf8f3] text-[#232930]">
      {/* Announcement Bar */}
      <div className="bg-brand text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-1.5 text-xs">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <Truck className="h-3.5 w-3.5" />
              সারা বাংলাদেশে ক্যাশ অন ডেলিভারি (ঢাকায় {formatBDT(settings.deliveryInsideDhaka)}, বাইরে {formatBDT(settings.deliveryOutsideDhaka)})
            </span>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate({ type: 'track' })}
              className="hover:underline"
            >
              অর্ডার ট্র্যাক করুন
            </button>
            <span className="opacity-40">|</span>
            <button
              type="button"
              onClick={onSwitchToAdmin}
              className="inline-flex items-center gap-1 rounded bg-white/15 px-2.5 py-0.5 font-semibold transition hover:bg-white/25"
            >
              <LayoutDashboard className="h-3.5 w-3.5" />
              Admin Panel
            </button>
          </div>
        </div>
      </div>

      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3 sm:gap-5">
          {/* Logo */}
          <button
            type="button"
            onClick={() => navigate({ type: 'home' })}
            className="flex shrink-0 items-center gap-2.5 text-left"
          >
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent text-lg font-extrabold text-white shadow-xs">
              {siteInitial}
            </div>
            <div className="hidden sm:block">
              <div className="text-base font-extrabold leading-none tracking-tight text-brand">
                {settings.name}
              </div>
              <div className="mt-0.5 text-[11px] text-stone-500">Powered by HelloSquare</div>
            </div>
          </button>

          {/* Search */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              navigate({ type: 'shop' });
            }}
            className="relative flex-1"
          >
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (view.type !== 'shop' && e.target.value.trim()) setView({ type: 'shop' });
              }}
              placeholder="পণ্য খুঁজুন (যেমন: মধু, সরিষার তেল, ঘি...)"
              className="w-full rounded-full border border-stone-300 bg-stone-50 py-2 pr-10 pl-4 text-sm focus:border-brand focus:bg-white focus:outline-none"
            />
            <button
              type="submit"
              aria-label="Search"
              className="absolute top-1/2 right-1.5 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full bg-brand text-white"
            >
              <Search className="h-3.5 w-3.5" />
            </button>
          </form>

          {/* Phone */}
          <a
            href={`tel:${settings.phone}`}
            className="hidden items-center gap-2 text-xs text-stone-600 lg:flex"
          >
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-50 text-brand">
              <Phone className="h-4 w-4" />
            </div>
            <div>
              <div className="text-[11px] text-stone-500">ফোনে অর্ডার</div>
              <div className="font-bold text-stone-900">{settings.phone}</div>
            </div>
          </a>

          {/* Cart Button */}
          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-sm font-semibold text-stone-900 transition hover:border-brand hover:bg-brand-50"
          >
            <div className="relative">
              <ShoppingCart className="h-5 w-5 text-brand" />
              {cartCount > 0 && (
                <span className="absolute -top-2 -right-2 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-bold text-white">
                  {cartCount}
                </span>
              )}
            </div>
            <span className="hidden font-bold text-brand sm:inline">{formatBDT(cartSubtotal)}</span>
          </button>
        </div>

        {/* Category Nav */}
        <nav className="border-t border-stone-100 bg-white">
          <div className="mx-auto flex max-w-7xl items-center gap-1 overflow-x-auto px-4 py-2 text-sm scrollbar-none">
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                navigate({ type: 'home' });
              }}
              className={`shrink-0 rounded-lg px-3 py-1 font-medium transition ${
                view.type === 'home' ? 'bg-brand text-white' : 'text-stone-700 hover:bg-stone-100'
              }`}
            >
              হোম
            </button>
            <button
              type="button"
              onClick={() => navigate({ type: 'shop' })}
              className={`shrink-0 rounded-lg px-3 py-1 font-medium transition ${
                view.type === 'shop' && !view.category
                  ? 'bg-brand text-white'
                  : 'text-stone-700 hover:bg-stone-100'
              }`}
            >
              সব পণ্য
            </button>
            {topCategories.slice(0, 8).map((cat) => (
              <button
                key={cat.slug}
                type="button"
                onClick={() => navigate({ type: 'shop', category: cat.slug })}
                className={`shrink-0 rounded-lg px-3 py-1 font-medium transition ${
                  view.type === 'shop' && view.category === cat.slug
                    ? 'bg-brand text-white'
                    : 'text-stone-700 hover:bg-stone-100'
                }`}
              >
                {cat.nameBn}
              </button>
            ))}
            <button
              type="button"
              onClick={() => navigate({ type: 'landing', slug: 'mustard-oil-5-ltr-offer' })}
              className="ml-auto shrink-0 rounded-lg bg-accent-50 px-3 py-1 font-bold text-accent-700 transition hover:bg-accent hover:text-white"
            >
              🔥 বিশেষ অফার
            </button>
          </div>
        </nav>
      </header>

      {/* Main Content */}
      <main className="flex-1">
        {view.type === 'home' && (
          <div className="mx-auto max-w-7xl space-y-12 px-4 py-6 pb-16">
            {/* Hero Slider + Side Banner */}
            <section className="grid gap-4 lg:grid-cols-3">
              <div className="relative overflow-hidden rounded-2xl bg-stone-200 lg:col-span-2">
                {heroBanners[heroIdx] && (
                  <button
                    type="button"
                    onClick={() => handleLink(heroBanners[heroIdx].link)}
                    className="block h-56 w-full sm:h-80 lg:h-[360px]"
                  >
                    <img
                      src={heroBanners[heroIdx].image}
                      alt="Hero Banner"
                      className="h-full w-full object-cover"
                    />
                    <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-black/65 via-black/15 to-transparent p-6 text-left text-white">
                      <span className="mb-2 inline-block w-fit rounded bg-accent px-2.5 py-0.5 text-xs font-bold">
                        খাঁটি ও নিরাপদ গ্রোসারি
                      </span>
                      <h1 className="text-2xl font-bold leading-tight sm:text-3xl">
                        {heroIdx === 0 ? 'সুন্দরবনের প্রাকৃতিক খলিশা মধু' : 'পরিবারের প্রতিদিনের খাঁটি বাজার'}
                      </h1>
                      <p className="mt-1 text-sm text-white/90">
                        সারা দেশে ক্যাশ অন ডেলিভারি — পণ্য হাতে পেয়ে টাকা দিন।
                      </p>
                    </div>
                  </button>
                )}
                {heroBanners.length > 1 && (
                  <div className="absolute right-4 bottom-4 flex gap-1.5">
                    {heroBanners.map((b, i) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => setHeroIdx(i)}
                        aria-label={`Slide ${i + 1}`}
                        className={`h-2 rounded-full transition-all ${
                          heroIdx === i ? 'w-6 bg-white' : 'w-2 bg-white/55'
                        }`}
                      />
                    ))}
                  </div>
                )}
              </div>

              {sideBanner && (
                <button
                  type="button"
                  onClick={() => handleLink(sideBanner.link)}
                  className="group relative hidden overflow-hidden rounded-2xl bg-stone-200 text-left lg:block lg:h-[360px]"
                >
                  <img
                    src={sideBanner.image}
                    alt="Mustard oil offer"
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-black/75 via-black/20 to-transparent p-5 text-white">
                    <span className="mb-1.5 w-fit rounded bg-accent px-2 py-0.5 text-[11px] font-bold">
                      ফ্রি ডেলিভারি অফার
                    </span>
                    <div className="text-xl font-bold leading-snug">
                      খাঁটি সরিষার তেল ৫ লিটার
                    </div>
                    <p className="mt-1 text-xs text-white/85">বিশেষ ল্যান্ডিং পেজ অফার →</p>
                  </div>
                </button>
              )}
            </section>

            {/* Trust Strip */}
            <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {[
                { icon: Truck, title: 'দ্রুত ডেলিভারি', desc: `ঢাকায় ${settings.estimatedDaysInside} দিন, বাইরে ${settings.estimatedDaysOutside} দিন` },
                { icon: ShieldCheck, title: 'ক্যাশ অন ডেলিভারি', desc: 'পণ্য হাতে পেয়ে টাকা দিন' },
                { icon: Package, title: 'যত্নে সংগ্রহ করা পণ্য', desc: 'ভেজালমুক্ত খাঁটি নিশ্চয়তা' },
                { icon: RotateCcw, title: 'সহজ রিটার্ন', desc: 'সমস্যা হলে আমরা বদলে দেব' },
              ].map((t) => (
                <div
                  key={t.title}
                  className="flex items-center gap-3 rounded-xl border border-stone-200/80 bg-white p-3.5"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand">
                    <t.icon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-bold text-stone-900">{t.title}</div>
                    <div className="truncate text-xs text-stone-500">{t.desc}</div>
                  </div>
                </div>
              ))}
            </section>

            {/* Categories */}
            <section>
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-xl font-bold text-stone-900">ক্যাটাগরি</h2>
                <button
                  type="button"
                  onClick={() => navigate({ type: 'shop' })}
                  className="inline-flex items-center gap-1 text-sm font-semibold text-brand hover:underline"
                >
                  সব দেখুন <ChevronRight className="h-4 w-4" />
                </button>
              </div>
              <div className="grid grid-cols-4 gap-3 sm:grid-cols-4 lg:grid-cols-8">
                {homeCategories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => navigate({ type: 'shop', category: cat.slug })}
                    className="group flex flex-col items-center gap-2 rounded-xl border border-stone-200/80 bg-white p-3 text-center transition hover:border-brand hover:shadow-sm"
                  >
                    <div className="flex h-14 w-14 items-center justify-center overflow-hidden rounded-xl bg-[#faf8f3]">
                      <img
                        src={cat.image}
                        alt={cat.name}
                        className="h-12 w-12 object-contain transition group-hover:scale-110"
                      />
                    </div>
                    <span className="line-clamp-1 text-xs font-semibold text-stone-800">
                      {cat.nameBn}
                    </span>
                  </button>
                ))}
              </div>
            </section>

            {/* Best Sellers */}
            <section>
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-bold text-stone-900">সেরা বিক্রয়</h2>
                  <p className="text-xs text-stone-500">আমাদের সবচেয়ে জনপ্রিয় পণ্যগুলো</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSortBy('popular');
                    navigate({ type: 'shop' });
                  }}
                  className="inline-flex items-center gap-1 text-sm font-semibold text-brand hover:underline"
                >
                  আরও দেখুন <ChevronRight className="h-4 w-4" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-5">
                {bestSellers.map((p) => (
                  <ProductCard
                    key={p.id}
                    product={p}
                    onOpen={(slug) => navigate({ type: 'product', slug })}
                    onQuickAdd={(prod) => addToCart(prod)}
                  />
                ))}
              </div>
            </section>

            {/* Middle Promo Banners */}
            <section className="grid gap-4 md:grid-cols-3">
              {middleBanners.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => handleLink(b.link)}
                  className="group relative h-44 overflow-hidden rounded-2xl bg-stone-200 text-left"
                >
                  <img
                    src={b.image}
                    alt={b.title || 'Offer'}
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-black/75 via-black/25 to-transparent p-5 text-white">
                    {b.title && <div className="text-xl font-bold">{b.title}</div>}
                    {b.subtitle && <div className="text-xs text-white/85">{b.subtitle}</div>}
                    {b.buttonText && (
                      <span className="mt-2 inline-block w-fit rounded-lg bg-accent px-3 py-1 text-xs font-bold">
                        {b.buttonText}
                      </span>
                    )}
                  </div>
                </button>
              ))}
            </section>

            {/* Category Row: Oil & Ghee */}
            <section>
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-xl font-bold text-stone-900">তেল ও ঘি</h2>
                <button
                  type="button"
                  onClick={() => navigate({ type: 'shop', category: 'oil-ghee' })}
                  className="inline-flex items-center gap-1 text-sm font-semibold text-brand hover:underline"
                >
                  সব দেখুন <ChevronRight className="h-4 w-4" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-5">
                {oilGheeProducts.map((p) => (
                  <ProductCard
                    key={p.id}
                    product={p}
                    onOpen={(slug) => navigate({ type: 'product', slug })}
                    onQuickAdd={(prod) => addToCart(prod)}
                  />
                ))}
              </div>
            </section>

            {/* All Products */}
            <section>
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-xl font-bold text-stone-900">সব পণ্য</h2>
                <button
                  type="button"
                  onClick={() => navigate({ type: 'shop' })}
                  className="inline-flex items-center gap-1 text-sm font-semibold text-brand hover:underline"
                >
                  ফিল্টার করুন <ChevronRight className="h-4 w-4" />
                </button>
              </div>
              <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-5">
                {products.slice(0, 10).map((p) => (
                  <ProductCard
                    key={p.id}
                    product={p}
                    onOpen={(slug) => navigate({ type: 'product', slug })}
                    onQuickAdd={(prod) => addToCart(prod)}
                  />
                ))}
              </div>
            </section>

            {/* Reviews */}
            <section>
              <div className="mb-4">
                <h2 className="text-xl font-bold text-stone-900">ক্রেতাদের মতামত</h2>
                <p className="text-xs text-stone-500">আমাদের যাচাইকৃত গ্রাহকদের অভিজ্ঞতা</p>
              </div>
              <div className="grid gap-4 md:grid-cols-3">
                {reviews.slice(0, 3).map((r) => (
                  <div key={r.id} className="rounded-xl border border-stone-200 bg-white p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex gap-0.5">
                        {Array.from({ length: 5 }).map((_, i) => (
                          <Star
                            key={i}
                            className={`h-4 w-4 ${
                              i < r.rating ? 'fill-amber-400 text-amber-400' : 'text-stone-200'
                            }`}
                          />
                        ))}
                      </div>
                      {r.isDemo && (
                        <span className="rounded bg-stone-100 px-2 py-0.5 text-[10px] font-medium text-stone-500">
                          Sample review
                        </span>
                      )}
                    </div>
                    <p className="mt-3 text-sm leading-relaxed text-stone-700">{r.body}</p>
                    <div className="mt-3 border-t border-stone-100 pt-2.5 text-xs">
                      <div className="font-bold text-stone-900">{r.name}</div>
                      <div className="text-stone-500">{r.productName}</div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {/* Shop / Category View */}
        {view.type === 'shop' && (
          <div className="mx-auto max-w-7xl px-4 py-6 pb-16">
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-2xl font-bold text-stone-900">
                  {view.category
                    ? categories.find((c) => c.slug === view.category)?.nameBn || 'ক্যাটাগরি'
                    : 'সব পণ্য'}
                </h1>
                <p className="text-sm text-stone-500">{filteredProducts.length}টি পণ্য পাওয়া গেছে</p>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                  className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm focus:border-brand focus:outline-none"
                >
                  <option value="featured">বিশেষ পণ্য</option>
                  <option value="popular">জনপ্রিয়</option>
                  <option value="price-asc">দাম: কম থেকে বেশি</option>
                  <option value="price-desc">দাম: বেশি থেকে কম</option>
                </select>
              </div>
            </div>

            <div className="mb-5 flex gap-2 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => navigate({ type: 'shop' })}
                className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                  !view.category
                    ? 'border-brand bg-brand text-white'
                    : 'border-stone-300 bg-white text-stone-700 hover:border-brand'
                }`}
              >
                সব
              </button>
              {topCategories.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => navigate({ type: 'shop', category: c.slug })}
                  className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                    view.category === c.slug
                      ? 'border-brand bg-brand text-white'
                      : 'border-stone-300 bg-white text-stone-700 hover:border-brand'
                  }`}
                >
                  {c.nameBn}
                </button>
              ))}
            </div>

            {filteredProducts.length === 0 ? (
              <div className="rounded-2xl border border-stone-200 bg-white py-16 text-center">
                <p className="text-stone-600">কোনো পণ্য পাওয়া যায়নি।</p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    navigate({ type: 'shop' });
                  }}
                  className="mt-4 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-white"
                >
                  সব পণ্য দেখুন
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-5">
                {filteredProducts.map((p) => (
                  <ProductCard
                    key={p.id}
                    product={p}
                    onOpen={(slug) => navigate({ type: 'product', slug })}
                    onQuickAdd={(prod) => addToCart(prod)}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* Product Detail View */}
        {view.type === 'product' && activeProduct && (() => {
          const variant = activeProduct.variants[selectedVariantIdx];
          const price = variant?.price ?? activeProduct.price;
          const compare = variant?.compareAtPrice ?? activeProduct.compareAtPrice;
          const stock = variant?.stock ?? activeProduct.stock;
          const productReviews = reviews.filter((r) => r.productSlug === activeProduct.slug);
          const related = products
            .filter((p) => p.categorySlug === activeProduct.categorySlug && p.id !== activeProduct.id)
            .slice(0, 5);

          return (
            <div className="mx-auto max-w-7xl px-4 py-6 pb-16">
              <button
                type="button"
                onClick={() => navigate({ type: 'shop', category: activeProduct.categorySlug })}
                className="mb-4 inline-flex items-center gap-1.5 text-sm text-stone-600 hover:text-brand"
              >
                <ArrowLeft className="h-4 w-4" />
                {activeProduct.categoryName}
              </button>

              <div className="grid gap-8 rounded-2xl border border-stone-200 bg-white p-5 sm:p-8 lg:grid-cols-2">
                <div className="overflow-hidden rounded-xl bg-stone-100">
                  <img
                    src={activeProduct.image}
                    alt={activeProduct.name}
                    className="aspect-square w-full object-cover"
                  />
                </div>

                <div className="flex flex-col">
                  <div className="text-xs font-semibold uppercase tracking-wide text-brand">
                    {activeProduct.categoryName} · SKU: {variant?.sku ?? activeProduct.sku}
                  </div>
                  <h1 className="mt-1.5 text-2xl font-bold text-stone-900 sm:text-3xl">
                    {activeProduct.name}
                  </h1>
                  <p className="mt-2 text-sm text-stone-600">{activeProduct.shortDescription}</p>

                  <div className="mt-4 flex items-baseline gap-3">
                    <span className="text-3xl font-extrabold text-brand">{formatBDT(price)}</span>
                    {compare && compare > price && (
                      <span className="text-lg text-stone-400 line-through">{formatBDT(compare)}</span>
                    )}
                    <span
                      className={`rounded-md px-2.5 py-0.5 text-xs font-bold ${
                        stock === 0
                          ? 'bg-red-50 text-red-700'
                          : stock <= 5
                            ? 'bg-amber-50 text-amber-800'
                            : 'bg-emerald-50 text-emerald-700'
                      }`}
                    >
                      {stock === 0 ? 'স্টক শেষ' : stock <= 5 ? `মাত্র ${stock}টি বাকি` : 'স্টকে আছে'}
                    </span>
                  </div>

                  {/* Variants */}
                  {activeProduct.variants.length > 0 && (
                    <div className="mt-6">
                      <div className="mb-2 text-sm font-semibold text-stone-800">
                        {activeProduct.optionName || 'সাইজ'}:{' '}
                        <span className="text-brand">{variant?.title}</span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {activeProduct.variants.map((v, i) => (
                          <button
                            key={v.id}
                            type="button"
                            onClick={() => setSelectedVariantIdx(i)}
                            className={`rounded-lg border-2 px-4 py-2 text-sm font-semibold transition ${
                              selectedVariantIdx === i
                                ? 'border-brand bg-brand-50 text-brand'
                                : 'border-stone-200 text-stone-700 hover:border-stone-400'
                            }`}
                          >
                            {v.title} — {formatBDT(v.price)}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Qty & Actions */}
                  <div className="mt-6 flex flex-wrap items-center gap-3">
                    <div className="flex items-center rounded-xl border border-stone-300 bg-stone-50">
                      <button
                        type="button"
                        onClick={() => setDetailQty((q) => Math.max(1, q - 1))}
                        className="p-3 text-stone-700 hover:text-brand"
                      >
                        <Minus className="h-4 w-4" />
                      </button>
                      <span className="w-10 text-center text-sm font-bold">{detailQty}</span>
                      <button
                        type="button"
                        onClick={() => setDetailQty((q) => Math.min(Math.max(1, stock), q + 1))}
                        className="p-3 text-stone-700 hover:text-brand"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>

                    <button
                      type="button"
                      disabled={stock <= 0}
                      onClick={() => addToCart(activeProduct, variant?.title, price, detailQty, true)}
                      className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-brand px-6 py-3 text-sm font-bold text-white transition hover:bg-brand-700 disabled:bg-stone-300"
                    >
                      <ShoppingCart className="h-4 w-4" />
                      কার্টে যোগ করুন
                    </button>

                    <button
                      type="button"
                      disabled={stock <= 0}
                      onClick={() => {
                        addToCart(activeProduct, variant?.title, price, detailQty, false);
                        navigate({ type: 'checkout' });
                      }}
                      className="inline-flex flex-1 items-center justify-center rounded-xl bg-accent px-6 py-3 text-sm font-bold text-white transition hover:bg-accent-700 disabled:bg-stone-300"
                    >
                      এখনই কিনুন
                    </button>
                  </div>

                  {/* Description & Highlights */}
                  <div className="mt-7 border-t border-stone-100 pt-5">
                    <p className="text-sm leading-relaxed text-stone-700">{activeProduct.description}</p>
                    <ul className="mt-3 space-y-1.5">
                      {activeProduct.highlights.map((h) => (
                        <li key={h} className="flex items-start gap-2 text-sm text-stone-700">
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
                          <span>{h}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-6 rounded-xl bg-stone-50 p-4 text-xs text-stone-600">
                    <div>
                      <strong className="text-stone-900">ঢাকার ভিতরে:</strong>{' '}
                      {formatBDT(settings.deliveryInsideDhaka)} ({settings.estimatedDaysInside} দিন)
                    </div>
                    <div className="mt-1">
                      <strong className="text-stone-900">ঢাকার বাইরে:</strong>{' '}
                      {formatBDT(settings.deliveryOutsideDhaka)} ({settings.estimatedDaysOutside} দিন)
                    </div>
                  </div>
                </div>
              </div>

              {/* Product Reviews */}
              {productReviews.length > 0 && (
                <section className="mt-10">
                  <h2 className="mb-4 text-lg font-bold text-stone-900">ক্রেতাদের রিভিউ ({productReviews.length})</h2>
                  <div className="grid gap-4 md:grid-cols-2">
                    {productReviews.map((r) => (
                      <div key={r.id} className="rounded-xl border border-stone-200 bg-white p-4">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-stone-900">{r.name}</span>
                          {r.isDemo && (
                            <span className="rounded bg-stone-100 px-2 py-0.5 text-[10px] text-stone-500">
                              Sample review
                            </span>
                          )}
                        </div>
                        <div className="mt-1 flex gap-0.5">
                          {Array.from({ length: 5 }).map((_, i) => (
                            <Star
                              key={i}
                              className={`h-3.5 w-3.5 ${
                                i < r.rating ? 'fill-amber-400 text-amber-400' : 'text-stone-200'
                              }`}
                            />
                          ))}
                        </div>
                        <p className="mt-2 text-sm text-stone-700">{r.body}</p>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {related.length > 0 && (
                <section className="mt-10">
                  <h2 className="mb-4 text-lg font-bold text-stone-900">একই ক্যাটাগরির আরও পণ্য</h2>
                  <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-5">
                    {related.map((p) => (
                      <ProductCard
                        key={p.id}
                        product={p}
                        onOpen={(slug) => navigate({ type: 'product', slug })}
                        onQuickAdd={(prod) => addToCart(prod)}
                      />
                    ))}
                  </div>
                </section>
              )}
            </div>
          );
        })()}

        {/* Checkout View */}
        {view.type === 'checkout' && (
          <div className="mx-auto max-w-5xl px-4 py-8 pb-16">
            <h1 className="mb-6 text-2xl font-bold text-stone-900">চেকআউট</h1>
            {cart.length === 0 ? (
              <div className="rounded-2xl border border-stone-200 bg-white py-16 text-center">
                <ShoppingCart className="mx-auto h-10 w-10 text-stone-300" />
                <p className="mt-3 text-stone-600">আপনার কার্ট খালি।</p>
                <button
                  type="button"
                  onClick={() => navigate({ type: 'shop' })}
                  className="mt-4 rounded-lg bg-brand px-5 py-2.5 text-sm font-semibold text-white"
                >
                  কেনাকাটা শুরু করুন
                </button>
              </div>
            ) : (
              <form onSubmit={placeOrder} className="grid gap-6 lg:grid-cols-5">
                <div className="space-y-5 rounded-2xl border border-stone-200 bg-white p-5 sm:p-6 lg:col-span-3">
                  <h2 className="text-lg font-bold text-stone-900">ডেলিভারি তথ্য</h2>
                  {checkoutError && (
                    <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                      {checkoutError}
                    </div>
                  )}

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-sm font-medium text-stone-700">পুরো নাম *</label>
                      <input
                        required
                        value={coName}
                        onChange={(e) => setCoName(e.target.value)}
                        placeholder="যেমন: আয়েশা রহমান"
                        className="w-full rounded-lg border border-stone-300 px-3 py-2.5 text-sm focus:border-brand focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-sm font-medium text-stone-700">মোবাইল নম্বর *</label>
                      <input
                        required
                        value={coPhone}
                        onChange={(e) => setCoPhone(e.target.value)}
                        placeholder="017XXXXXXXX"
                        className="w-full rounded-lg border border-stone-300 px-3 py-2.5 text-sm focus:border-brand focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-sm font-medium text-stone-700">জেলা</label>
                      <select
                        value={coDistrict}
                        onChange={(e) => {
                          setCoDistrict(e.target.value);
                          const d = districts.find((x) => x.name === e.target.value);
                          if (d) setCoThana(d.thanas[0]);
                        }}
                        className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-sm focus:border-brand focus:outline-none"
                      >
                        {districts.map((d) => (
                          <option key={d.name} value={d.name}>
                            {d.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-sm font-medium text-stone-700">থানা / এলাকা</label>
                      <select
                        value={coThana}
                        onChange={(e) => setCoThana(e.target.value)}
                        className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-sm focus:border-brand focus:outline-none"
                      >
                        {(activeDistrict?.thanas || ['Sadar']).map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-sm font-medium text-stone-700">সম্পূর্ণ ঠিকানা *</label>
                    <textarea
                      required
                      rows={2}
                      value={coAddress}
                      onChange={(e) => setCoAddress(e.target.value)}
                      placeholder="বাসা, রোড, এলাকা, পরিচিত স্থান"
                      className="w-full rounded-lg border border-stone-300 px-3 py-2.5 text-sm focus:border-brand focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-sm font-medium text-stone-700">অর্ডার নোট (ঐচ্ছিক)</label>
                    <input
                      value={coNote}
                      onChange={(e) => setCoNote(e.target.value)}
                      placeholder="ডেলিভারির আগে কল করবেন..."
                      className="w-full rounded-lg border border-stone-300 px-3 py-2.5 text-sm focus:border-brand focus:outline-none"
                    />
                  </div>

                  {/* Payment Method */}
                  <div>
                    <h3 className="mb-2.5 text-sm font-bold text-stone-800">পেমেন্ট পদ্ধতি</h3>
                    <div className="grid gap-2.5 sm:grid-cols-2">
                      {(['cod', 'bkash', 'nagad', 'rocket', 'card'] as PaymentMethod[])
                        .filter((m) => settings.payments[m])
                        .map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => setCoPayment(m)}
                            className={`flex items-center gap-3 rounded-xl border-2 px-3.5 py-2.5 text-left text-sm transition ${
                              coPayment === m
                                ? 'border-brand bg-brand-50 font-semibold text-brand'
                                : 'border-stone-200 hover:border-stone-300'
                            }`}
                          >
                            <input type="radio" checked={coPayment === m} readOnly className="accent-[#0d5652]" />
                            {PAYMENT_LABELS[m].logo && (
                              <img src={PAYMENT_LABELS[m].logo} alt={m} className="h-5 w-8 object-contain" />
                            )}
                            <span>{m === 'cod' ? 'ক্যাশ অন ডেলিভারি' : PAYMENT_LABELS[m].label}</span>
                          </button>
                        ))}
                    </div>
                  </div>
                </div>

                {/* Order Summary */}
                <div className="space-y-4 rounded-2xl border border-stone-200 bg-white p-5 sm:p-6 lg:col-span-2 lg:self-start">
                  <h2 className="text-lg font-bold text-stone-900">অর্ডার সারাংশ</h2>
                  <div className="divide-y divide-stone-100">
                    {cart.map((item) => (
                      <div key={item.key} className="flex items-center gap-3 py-3">
                        <img src={item.image} alt={item.productName} className="h-12 w-12 rounded-lg object-cover" />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-semibold text-stone-900">{item.productName}</div>
                          <div className="text-xs text-stone-500">
                            {item.variantTitle ? `${item.variantTitle} · ` : ''}
                            {formatBDT(item.unitPrice)} × {item.quantity}
                          </div>
                        </div>
                        <div className="text-sm font-bold text-stone-900">
                          {formatBDT(item.unitPrice * item.quantity)}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Coupon */}
                  <div className="border-t border-stone-100 pt-3">
                    <div className="flex gap-2">
                      <input
                        value={couponInput}
                        onChange={(e) => setCouponInput(e.target.value)}
                        placeholder="কুপন (যেমন: WELCOME10)"
                        className="flex-1 rounded-lg border border-stone-300 px-3 py-2 text-sm uppercase focus:border-brand focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={applyCoupon}
                        className="rounded-lg bg-stone-800 px-4 py-2 text-sm font-semibold text-white hover:bg-stone-900"
                      >
                        প্রয়োগ
                      </button>
                    </div>
                    {couponError && <p className="mt-1 text-xs text-red-600">{couponError}</p>}
                    {appliedCoupon && (
                      <p className="mt-1 text-xs font-medium text-emerald-700">
                        {appliedCoupon.code} প্রয়োগ হয়েছে (-{formatBDT(appliedCoupon.discount)})
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5 border-t border-stone-100 pt-3 text-sm">
                    <div className="flex justify-between text-stone-600">
                      <span>সাবটোটাল</span>
                      <span className="font-semibold text-stone-900">{formatBDT(cartSubtotal)}</span>
                    </div>
                    <div className="flex justify-between text-stone-600">
                      <span>ডেলিভারি ({insideDhaka ? 'ঢাকার ভিতরে' : 'ঢাকার বাইরে'})</span>
                      <span className="font-semibold text-stone-900">{formatBDT(deliveryCharge)}</span>
                    </div>
                    {discountAmount > 0 && (
                      <div className="flex justify-between text-emerald-700">
                        <span>ছাড় ({appliedCoupon?.code})</span>
                        <span>-{formatBDT(discountAmount)}</span>
                      </div>
                    )}
                    <div className="flex justify-between border-t border-stone-200 pt-2 text-base font-extrabold text-stone-900">
                      <span>পরিশোধযোগ্য টাকা</span>
                      <span className="text-brand">{formatBDT(orderTotal)}</span>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={placingOrder}
                    className="w-full rounded-xl bg-brand py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-brand-700 disabled:opacity-60"
                  >
                    {placingOrder ? 'অর্ডার নিশ্চিত হচ্ছে...' : `অর্ডার নিশ্চিত করুন (${formatBDT(orderTotal)})`}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {/* Thank You View */}
        {view.type === 'thank-you' && (
          <div className="mx-auto max-w-2xl px-4 py-12 pb-16">
            <div className="rounded-2xl border border-stone-200 bg-white p-6 text-center shadow-xs sm:p-8">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                <CheckCircle2 className="h-8 w-8" />
              </div>
              <h1 className="mt-4 text-2xl font-bold text-stone-900">ধন্যবাদ! আপনার অর্ডার পাওয়া গেছে</h1>
              <p className="mt-1 text-sm text-stone-600">
                অর্ডার ট্র্যাক করতে এই নম্বরটি সংরক্ষণ করুন।
              </p>
              <div className="mx-auto mt-4 inline-block rounded-xl border-2 border-dashed border-brand/30 bg-brand-50 px-6 py-2.5 text-xl font-extrabold text-brand">
                {view.order.orderNumber}
              </div>

              <div className="mt-6 rounded-xl bg-stone-50 p-4 text-left text-sm">
                <div className="flex justify-between py-1">
                  <span className="text-stone-500">ক্রেতা</span>
                  <span className="font-semibold">{view.order.customerName}</span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-stone-500">মোবাইল</span>
                  <span className="font-semibold">{view.order.phone}</span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-stone-500">ঠিকানা</span>
                  <span className="text-right font-semibold">
                    {view.order.address}, {view.order.thana}, {view.order.district}
                  </span>
                </div>
                <div className="mt-2 flex justify-between border-t border-stone-200 pt-2 text-base font-bold">
                  <span>মোট টাকা</span>
                  <span className="text-brand">{formatBDT(view.order.total)}</span>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setTrackQuery(view.order.orderNumber);
                    setTrackedOrder(view.order);
                    navigate({ type: 'track' });
                  }}
                  className="rounded-xl bg-brand px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-700"
                >
                  অর্ডার ট্র্যাক করুন
                </button>
                <button
                  type="button"
                  onClick={() => navigate({ type: 'home' })}
                  className="rounded-xl border border-stone-300 bg-white px-5 py-2.5 text-sm font-semibold text-stone-700 hover:bg-stone-50"
                >
                  আরও কেনাকাটা করুন
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Track Order View */}
        {view.type === 'track' && (
          <div className="mx-auto max-w-2xl px-4 py-10 pb-16">
            <h1 className="text-center text-2xl font-bold text-stone-900">অর্ডার ট্র্যাক করুন</h1>
            <p className="mt-1 text-center text-sm text-stone-500">
              অর্ডার নম্বর (যেমন: HS-2026-1003) অথবা মোবাইল নম্বর দিন।
            </p>

            <form onSubmit={(e) => handleTrack(e)} className="mt-6 flex gap-2">
              <input
                value={trackQuery}
                onChange={(e) => setTrackQuery(e.target.value)}
                placeholder="HS-2026-1003 বা 01700000103"
                className="flex-1 rounded-xl border border-stone-300 bg-white px-4 py-3 text-sm focus:border-brand focus:outline-none"
              />
              <button
                type="submit"
                className="rounded-xl bg-brand px-6 py-3 text-sm font-bold text-white hover:bg-brand-700"
              >
                খুঁজুন
              </button>
            </form>

            {trackError && (
              <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-center text-sm text-red-700">
                {trackError}
              </div>
            )}

            {trackedOrder && (
              <div className="mt-6 rounded-2xl border border-stone-200 bg-white p-6">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-4">
                  <div>
                    <div className="text-lg font-extrabold text-brand">{trackedOrder.orderNumber}</div>
                    <div className="text-xs text-stone-500">{trackedOrder.customerName} · {trackedOrder.district}</div>
                  </div>
                  <span className={`rounded-lg border px-3 py-1 text-xs font-bold ${ORDER_STATUS_META[trackedOrder.status].cls}`}>
                    {ORDER_STATUS_META[trackedOrder.status].labelBn}
                  </span>
                </div>

                {trackedOrder.shipment && (
                  <div className="mt-4 flex items-center justify-between rounded-xl bg-stone-50 p-3 text-xs">
                    <div className="flex items-center gap-2">
                      <img
                        src={`/images/couriers/${trackedOrder.shipment.provider}.png`}
                        alt={trackedOrder.shipment.provider}
                        className="h-5 object-contain"
                      />
                      <span className="font-semibold text-stone-800">{trackedOrder.shipment.trackingCode}</span>
                    </div>
                    <span className="font-semibold text-brand">{trackedOrder.shipment.status}</span>
                  </div>
                )}

                <div className="mt-5 space-y-3">
                  {trackedOrder.timeline.map((ev, i) => (
                    <div key={`${ev.at}-${i}`} className="flex gap-3">
                      <div className="flex flex-col items-center">
                        <div className="mt-1 h-2.5 w-2.5 rounded-full bg-brand" />
                        {i < trackedOrder.timeline.length - 1 && (
                          <div className="h-full w-0.5 bg-stone-200" />
                        )}
                      </div>
                      <div className="pb-3">
                        <div className="text-sm font-semibold text-stone-900">{ev.note}</div>
                        <div className="text-xs text-stone-500">{formatDateTime(ev.at)}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="mt-auto border-t border-stone-200 bg-white">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent font-extrabold text-white">
                {siteInitial}
              </div>
              <span className="text-base font-extrabold text-brand">{settings.name}</span>
            </div>
            <p className="mt-3 text-sm text-stone-600">{settings.tagline}</p>
          </div>
          <div>
            <h3 className="mb-3 text-sm font-bold text-stone-900">সহায়তা</h3>
            <ul className="space-y-2 text-sm text-stone-600">
              <li>
                <button type="button" onClick={() => navigate({ type: 'track' })} className="hover:text-brand">
                  অর্ডার ট্র্যাক করুন
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate({ type: 'shop' })} className="hover:text-brand">
                  সব পণ্য
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate({ type: 'landing', slug: 'mustard-oil-5-ltr-offer' })} className="hover:text-brand">
                  বিশেষ অফার
                </button>
              </li>
            </ul>
          </div>
          <div>
            <h3 className="mb-3 text-sm font-bold text-stone-900">যোগাযোগ</h3>
            <p className="text-sm text-stone-600">{settings.address}</p>
            <p className="mt-1 text-sm font-semibold text-stone-900">{settings.phone}</p>
            <p className="text-xs text-stone-500">{settings.email}</p>
          </div>
          <div>
            <h3 className="mb-3 text-sm font-bold text-stone-900">পেমেন্ট পদ্ধতি</h3>
            <div className="flex flex-wrap items-center gap-2">
              {['bkash.svg', 'nagad.png', 'rocket.png', 'visa.svg', 'mastercard.svg', 'amex.svg'].map((file) => (
                <div
                  key={file}
                  className="flex h-8 w-12 items-center justify-center rounded border border-stone-200 bg-white p-1"
                >
                  <img src={`/images/payments/${file}`} alt={file} className="max-h-full max-w-full object-contain" />
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="border-t border-stone-100 bg-stone-50 px-4 pt-4 pb-24 text-center text-xs text-stone-500">
          © {new Date().getFullYear()} {settings.name}. সর্বস্বত্ব সংরক্ষিত। ·{' '}
          <span className="font-semibold text-stone-700">Powered by HelloSquare, by Jahid Ibna Sinha</span>
        </div>
      </footer>

      {/* Cart Drawer */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="absolute inset-0 bg-black/40" onClick={() => setCartOpen(false)} />
          <aside className="relative flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-stone-200 px-5 py-4">
              <h2 className="text-lg font-bold text-stone-900">কার্ট ({cartCount})</h2>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              {cart.length === 0 ? (
                <div className="py-16 text-center text-stone-500">
                  <ShoppingCart className="mx-auto mb-3 h-10 w-10 text-stone-300" />
                  আপনার কার্টে কোনো পণ্য নেই।
                </div>
              ) : (
                <div className="divide-y divide-stone-100">
                  {cart.map((item) => (
                    <div key={item.key} className="flex gap-3 py-3.5">
                      <img
                        src={item.image}
                        alt={item.productName}
                        className="h-16 w-16 shrink-0 rounded-lg object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-semibold text-stone-900">
                          {item.productName}
                        </div>
                        {item.variantTitle && (
                          <div className="text-xs text-stone-500">{item.variantTitle}</div>
                        )}
                        <div className="mt-1.5 flex items-center justify-between">
                          <div className="inline-flex items-center rounded-lg border border-stone-200">
                            <button
                              type="button"
                              onClick={() => updateCartQty(item.key, -1)}
                              className="px-2 py-1 text-stone-600 hover:text-brand"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="px-2 text-xs font-bold">{item.quantity}</span>
                            <button
                              type="button"
                              onClick={() => updateCartQty(item.key, 1)}
                              className="px-2 py-1 text-stone-600 hover:text-brand"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-bold text-brand">
                              {formatBDT(item.unitPrice * item.quantity)}
                            </span>
                            <button
                              type="button"
                              onClick={() => removeFromCart(item.key)}
                              className="text-stone-400 hover:text-red-600"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {cart.length > 0 && (
              <div className="border-t border-stone-200 bg-stone-50 p-5">
                <div className="mb-3 flex items-center justify-between text-base font-bold text-stone-900">
                  <span>সাবটোটাল</span>
                  <span className="text-brand">{formatBDT(cartSubtotal)}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setCartOpen(false);
                    navigate({ type: 'checkout' });
                  }}
                  className="w-full rounded-xl bg-brand py-3 text-sm font-bold text-white hover:bg-brand-700"
                >
                  চেকআউট করুন
                </button>
              </div>
            )}
          </aside>
        </div>
      )}

      {/* Dynamic Rounded Liquid Glass Floating Menu */}
      <LiquidGlassMenu
        expandLabel="মেনু"
        items={[
          {
            id: 'home',
            label: 'হোম',
            icon: Home,
            active: view.type === 'home',
            onClick: () => {
              setSearchQuery('');
              navigate({ type: 'home' });
            },
          },
          {
            id: 'shop',
            label: 'পণ্য',
            icon: ShoppingBag,
            active: view.type === 'shop' || view.type === 'product',
            onClick: () => navigate({ type: 'shop' }),
          },
          {
            id: 'track',
            label: 'ট্র্যাক',
            icon: MapPin,
            active: view.type === 'track',
            onClick: () => navigate({ type: 'track' }),
          },
          {
            id: 'cart',
            label: 'কার্ট',
            icon: ShoppingCart,
            active: cartOpen,
            badge: cartCount,
            onClick: () => setCartOpen(true),
          },
        ]}
        expandedContent={(close) => (
          <div className="space-y-3.5">
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-semibold text-stone-700">ক্যাটাগরি ও দ্রুত লিংক</span>
              <button
                type="button"
                onClick={() => {
                  close();
                  onSwitchToAdmin();
                }}
                className="inline-flex items-center gap-1 rounded-full bg-brand px-3 py-1 text-xs font-semibold text-white transition hover:bg-brand-700"
              >
                <LayoutDashboard className="h-3.5 w-3.5" />
                Admin Panel
              </button>
            </div>

            <div className="grid grid-cols-4 gap-2">
              {homeCategories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => {
                    close();
                    navigate({ type: 'shop', category: cat.slug });
                  }}
                  className="flex flex-col items-center gap-1.5 rounded-2xl bg-white/55 p-2 text-center transition hover:bg-white/90"
                >
                  <img
                    src={cat.image}
                    alt={cat.name}
                    className="h-9 w-9 object-contain"
                  />
                  <span className="line-clamp-1 text-[11px] font-semibold text-stone-800">
                    {cat.nameBn}
                  </span>
                </button>
              ))}
            </div>

            <div className="flex gap-2 border-t border-white/50 pt-3">
              <button
                type="button"
                onClick={() => {
                  close();
                  navigate({ type: 'landing', slug: 'mustard-oil-5-ltr-offer' });
                }}
                className="flex-1 rounded-2xl bg-accent px-3 py-2 text-xs font-bold text-white transition hover:bg-accent-700"
              >
                বিশেষ অফার (ফ্রি ডেলিভারি)
              </button>
              <button
                type="button"
                onClick={() => {
                  close();
                  navigate({ type: 'checkout' });
                }}
                className="rounded-2xl border border-white/70 bg-white/60 px-4 py-2 text-xs font-semibold text-stone-900 transition hover:bg-white"
              >
                চেকআউট
              </button>
            </div>
          </div>
        )}
      />

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-full bg-stone-900 px-4 py-2.5 text-sm font-medium text-white shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}
