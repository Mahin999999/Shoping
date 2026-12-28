import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  BANGLADESH_DISTRICTS,
  buildDashboard,
  computeFraudCheck,
  COURIER_META,
  defaultSettings,
  initialBanners,
  initialCategories,
  initialCoupons,
  initialLandingPages,
  initialOrders,
  initialProducts,
  initialReviews,
  normalizeBdPhone,
} from './server/data.ts';
import type {
  Coupon,
  CourierProvider,
  Order,
  OrderStatus,
  PaymentMethod,
  Product,
  Review,
  StoreSettings,
} from './shared/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// In-memory store seeded with HelloSquare's authentic demo data
let settings: StoreSettings = structuredClone(defaultSettings);
const categories = structuredClone(initialCategories);
const banners = structuredClone(initialBanners);
let products: Product[] = structuredClone(initialProducts);
let reviews: Review[] = structuredClone(initialReviews);
let coupons: Coupon[] = structuredClone(initialCoupons);
const landingPages = structuredClone(initialLandingPages);
let orders: Order[] = structuredClone(initialOrders);
let nextOrderSeq = 1013;
let nextProductId = 25;

const app = express();
app.use(express.json());

// Storefront bootstrap endpoint
app.get('/api/bootstrap', (_req, res) => {
  res.json({
    settings,
    categories,
    banners,
    products: products.filter((p) => p.status === 'active'),
    reviews: reviews.filter((r) => r.status === 'approved'),
    coupons: coupons.filter((c) => c.isActive),
    landingPages,
    districts: BANGLADESH_DISTRICTS,
  });
});

app.get('/api/products', (_req, res) => {
  res.json(products);
});

app.get('/api/products/:slug', (req, res) => {
  const product = products.find((p) => p.slug === req.params.slug);
  if (!product) {
    res.status(404).json({ error: 'Product not found' });
    return;
  }
  const productReviews = reviews.filter((r) => r.productSlug === product.slug && r.status === 'approved');
  res.json({ product, reviews: productReviews });
});

// Place order (Storefront checkout + Landing page)
app.post('/api/orders', (req, res) => {
  const {
    customerName,
    phone,
    address,
    district,
    thana,
    note,
    items,
    paymentMethod = 'cod',
    couponCode,
    freeDelivery = false,
  } = req.body ?? {};

  if (!customerName || typeof customerName !== 'string' || !customerName.trim()) {
    res.status(400).json({ error: 'নাম লিখুন (Please enter your full name).' });
    return;
  }
  const normalizedPhone = normalizeBdPhone(String(phone || ''));
  if (!/^01[3-9]\d{8}$/.test(normalizedPhone)) {
    res.status(400).json({ error: 'সঠিক ১১ সংখ্যার মোবাইল নম্বর দিন (e.g. 017XXXXXXXX).' });
    return;
  }
  if (!address || typeof address !== 'string' || !address.trim()) {
    res.status(400).json({ error: 'ডেলিভারি ঠিকানা লিখুন (Please enter your delivery address).' });
    return;
  }
  if (!Array.isArray(items) || items.length === 0) {
    res.status(400).json({ error: 'কার্টে কোনো পণ্য নেই (Cart is empty).' });
    return;
  }

  const orderItems: Order['items'] = [];
  let subtotal = 0;

  for (const rawItem of items) {
    const product = products.find((p) => p.id === Number(rawItem.productId) || p.slug === rawItem.productSlug);
    if (!product) continue;
    const qty = Math.max(1, Math.min(20, Number(rawItem.quantity) || 1));
    const variant = rawItem.variantTitle
      ? product.variants.find((v) => v.title === rawItem.variantTitle)
      : undefined;
    const unitPrice = Number(rawItem.overridePrice) > 0
      ? Number(rawItem.overridePrice)
      : variant
        ? variant.price
        : product.price;

    orderItems.push({
      productId: product.id,
      productName: product.name,
      productSlug: product.slug,
      variantTitle: variant?.title || rawItem.variantTitle,
      image: product.image,
      unitPrice,
      quantity: qty,
    });
    subtotal += unitPrice * qty;

    // Decrement stock cleanly
    if (variant) {
      variant.stock = Math.max(0, variant.stock - qty);
      product.stock = product.variants.reduce((s, v) => s + v.stock, 0);
    } else {
      product.stock = Math.max(0, product.stock - qty);
    }
    product.soldCount += qty;
  }

  if (orderItems.length === 0) {
    res.status(400).json({ error: 'Invalid order items.' });
    return;
  }

  const insideDhaka = String(district || 'Dhaka').toLowerCase() === 'dhaka';
  const deliveryCharge = freeDelivery
    ? 0
    : insideDhaka
      ? settings.deliveryInsideDhaka
      : settings.deliveryOutsideDhaka;

  let discount = 0;
  let appliedCoupon: string | undefined;
  if (couponCode) {
    const code = String(couponCode).trim().toUpperCase();
    const coupon = coupons.find((c) => c.code === code && c.isActive);
    if (coupon && subtotal >= coupon.minOrder) {
      discount = coupon.type === 'percent' ? Math.round((subtotal * coupon.value) / 100) : coupon.value;
      coupon.usageCount += 1;
      appliedCoupon = coupon.code;
    }
  }

  const total = Math.max(0, subtotal + deliveryCharge - discount);
  const fraud = computeFraudCheck(normalizedPhone, orders);
  const riskScore = fraud.riskLevel === 'high' ? 74 : fraud.riskLevel === 'medium' ? 42 : 12;
  const riskLevel = fraud.riskLevel === 'high' ? 'high' : fraud.riskLevel === 'medium' ? 'medium' : 'low';
  const method = (['cod', 'bkash', 'nagad', 'rocket', 'card'].includes(paymentMethod)
    ? paymentMethod
    : 'cod') as PaymentMethod;

  const order: Order = {
    id: nextOrderSeq,
    orderNumber: `HS-2026-${nextOrderSeq}`,
    customerName: customerName.trim(),
    phone: normalizedPhone,
    address: address.trim(),
    district: String(district || 'Dhaka'),
    thana: String(thana || 'Sadar'),
    note: note ? String(note).trim() : undefined,
    items: orderItems,
    subtotal,
    deliveryCharge,
    discount,
    couponCode: appliedCoupon,
    total,
    paymentMethod: method,
    paymentStatus: method === 'cod' ? 'cod' : 'paid',
    status: 'pending',
    riskScore,
    riskLevel,
    printed: false,
    placedAt: new Date().toISOString(),
    timeline: [
      {
        status: 'pending',
        note: method === 'cod' ? 'Order placed (Cash on Delivery)' : `Order placed (${method.toUpperCase()})`,
        at: new Date().toISOString(),
      },
    ],
  };

  nextOrderSeq += 1;
  orders.unshift(order);
  res.status(201).json(order);
});

// Track order
app.get('/api/orders/track', (req, res) => {
  const orderNumber = String(req.query.orderNumber || '').trim().toUpperCase();
  const phone = normalizeBdPhone(String(req.query.phone || ''));
  const order = orders.find(
    (o) =>
      (orderNumber && o.orderNumber.toUpperCase() === orderNumber) ||
      (phone && phone.length >= 11 && normalizeBdPhone(o.phone) === phone),
  );
  if (!order) {
    res.status(404).json({ error: 'এই নম্বর দিয়ে কোনো অর্ডার পাওয়া যায়নি।' });
    return;
  }
  res.json(order);
});

// Coupon validation
app.post('/api/coupons/check', (req, res) => {
  const code = String(req.body?.code || '').trim().toUpperCase();
  const subtotal = Number(req.body?.subtotal) || 0;
  const coupon = coupons.find((c) => c.code === code && c.isActive);
  if (!coupon) {
    res.status(404).json({ error: 'কুপন কোডটি সঠিক নয়।' });
    return;
  }
  if (subtotal < coupon.minOrder) {
    res.status(400).json({ error: `এই কুপন ব্যবহার করতে কমপক্ষে ৳${coupon.minOrder} এর পণ্য যোগ করুন।` });
    return;
  }
  const discount = coupon.type === 'percent' ? Math.round((subtotal * coupon.value) / 100) : coupon.value;
  res.json({ code: coupon.code, discount, description: coupon.description });
});

// Admin API
app.get('/api/admin/dashboard', (_req, res) => {
  res.json(buildDashboard(orders, products, reviews));
});

app.get('/api/admin/orders', (req, res) => {
  const status = String(req.query.status || 'all');
  const search = String(req.query.search || '').trim().toLowerCase();
  let list = [...orders];
  if (status !== 'all') {
    list = list.filter((o) => o.status === status);
  }
  if (search) {
    list = list.filter(
      (o) =>
        o.orderNumber.toLowerCase().includes(search) ||
        o.customerName.toLowerCase().includes(search) ||
        o.phone.includes(search) ||
        o.district.toLowerCase().includes(search),
    );
  }
  list.sort((a, b) => b.placedAt.localeCompare(a.placedAt));
  res.json(list);
});

app.patch('/api/admin/orders/:id/status', (req, res) => {
  const order = orders.find((o) => o.id === Number(req.params.id));
  if (!order) {
    res.status(404).json({ error: 'Order not found' });
    return;
  }
  const status = String(req.body?.status || '') as OrderStatus;
  const note = String(req.body?.note || '').trim();
  const validStatuses: OrderStatus[] = [
    'pending',
    'confirmed',
    'ready_to_ship',
    'shipped',
    'delivered',
    'on_hold',
    'cancelled',
    'returned',
  ];
  if (!validStatuses.includes(status)) {
    res.status(400).json({ error: 'Invalid status' });
    return;
  }
  order.status = status;
  if (status === 'delivered') {
    order.paymentStatus = 'paid';
  }
  order.timeline.push({
    status,
    note: note || `Status updated to ${status.replace(/_/g, ' ')}`,
    at: new Date().toISOString(),
  });
  res.json(order);
});

app.post('/api/admin/orders/:id/shipment', (req, res) => {
  const order = orders.find((o) => o.id === Number(req.params.id));
  if (!order) {
    res.status(404).json({ error: 'Order not found' });
    return;
  }
  const provider = String(req.body?.provider || 'steadfast') as CourierProvider;
  if (!COURIER_META[provider]) {
    res.status(400).json({ error: 'Invalid courier provider' });
    return;
  }
  const prefix = provider === 'steadfast' ? 'SF' : provider === 'pathao' ? 'PT' : 'CB';
  const code = `${prefix}-${Math.floor(1000000 + Math.random() * 8999999)}`;
  order.shipment = {
    provider,
    trackingCode: code,
    status: 'Booked for pickup',
    bookedAt: new Date().toISOString(),
  };
  order.status = 'shipped';
  order.printed = true;
  order.timeline.push({
    status: 'shipped',
    note: `Booked with ${COURIER_META[provider].label} (${code})`,
    at: new Date().toISOString(),
  });
  res.json(order);
});

app.post('/api/admin/products', (req, res) => {
  const { name, sku, categorySlug, price, compareAtPrice, stock, shortDescription, unitLabel, image } = req.body ?? {};
  if (!name || !price) {
    res.status(400).json({ error: 'Name and price are required' });
    return;
  }
  const cat = categories.find((c) => c.slug === categorySlug) || categories[0];
  const slug = String(name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '') + '-' + nextProductId;

  const product: Product = {
    id: nextProductId++,
    type: 'simple',
    name: String(name).trim(),
    slug,
    sku: String(sku || `HS-${nextProductId}`).toUpperCase(),
    categorySlug: cat.slug,
    categoryName: cat.name,
    shortDescription: String(shortDescription || 'Freshly packed quality product.'),
    description: String(shortDescription || 'Freshly packed quality product.'),
    highlights: ['Quality checked before packing', 'Cash on delivery across Bangladesh'],
    price: Number(price),
    compareAtPrice: compareAtPrice ? Number(compareAtPrice) : null,
    stock: Number(stock ?? 20),
    unitLabel: String(unitLabel || '1 pc'),
    image: image || '/images/products/healthy-kitchen-combo.jpg',
    isFeatured: false,
    status: 'active',
    soldCount: 0,
    rating: 0,
    reviewCount: 0,
    tags: ['new'],
    variants: [],
    daysOld: 0,
  };
  products.unshift(product);
  res.status(201).json(product);
});

app.patch('/api/admin/products/:id', (req, res) => {
  const product = products.find((p) => p.id === Number(req.params.id));
  if (!product) {
    res.status(404).json({ error: 'Product not found' });
    return;
  }
  const { name, price, compareAtPrice, stock, status, isFeatured } = req.body ?? {};
  if (name !== undefined) product.name = String(name).trim();
  if (price !== undefined) product.price = Math.max(1, Number(price));
  if (compareAtPrice !== undefined) product.compareAtPrice = compareAtPrice ? Number(compareAtPrice) : null;
  if (stock !== undefined) product.stock = Math.max(0, Number(stock));
  if (status === 'active' || status === 'draft') product.status = status;
  if (typeof isFeatured === 'boolean') product.isFeatured = isFeatured;
  res.json(product);
});

app.delete('/api/admin/products/:id', (req, res) => {
  const idx = products.findIndex((p) => p.id === Number(req.params.id));
  if (idx === -1) {
    res.status(404).json({ error: 'Product not found' });
    return;
  }
  products.splice(idx, 1);
  res.json({ ok: true });
});

app.get('/api/admin/fraud-check', (req, res) => {
  const phone = String(req.query.phone || '').trim();
  if (!phone) {
    res.status(400).json({ error: 'Enter a phone number to check.' });
    return;
  }
  res.json(computeFraudCheck(phone, orders));
});

app.get('/api/admin/reviews', (_req, res) => {
  res.json(reviews);
});

app.patch('/api/admin/reviews/:id', (req, res) => {
  const review = reviews.find((r) => r.id === Number(req.params.id));
  if (!review) {
    res.status(404).json({ error: 'Review not found' });
    return;
  }
  const status = req.body?.status;
  if (status === 'approved' || status === 'pending' || status === 'hidden') {
    review.status = status;
  }
  res.json(review);
});

app.get('/api/admin/coupons', (_req, res) => {
  res.json(coupons);
});

app.patch('/api/admin/coupons/:id', (req, res) => {
  const coupon = coupons.find((c) => c.id === Number(req.params.id));
  if (!coupon) {
    res.status(404).json({ error: 'Coupon not found' });
    return;
  }
  if (typeof req.body?.isActive === 'boolean') coupon.isActive = req.body.isActive;
  res.json(coupon);
});

app.patch('/api/admin/settings', (req, res) => {
  const patch = req.body ?? {};
  settings = {
    ...settings,
    ...patch,
    couriers: { ...settings.couriers, ...(patch.couriers ?? {}) },
    payments: { ...settings.payments, ...(patch.payments ?? {}) },
  };
  res.json(settings);
});

// Mount Vite middleware in dev, or serve static dist/ in production
async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, host: '0.0.0.0', port: PORT },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.use((_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('App not built. Run npm run build.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`HelloSquare running at http://0.0.0.0:${PORT}`);
  });
}

startServer();
