export type ProductType = 'simple' | 'variable' | 'bundle';

export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'ready_to_ship'
  | 'shipped'
  | 'delivered'
  | 'on_hold'
  | 'cancelled'
  | 'returned';

export type PaymentMethod = 'cod' | 'bkash' | 'nagad' | 'rocket' | 'card';

export type CourierProvider = 'steadfast' | 'pathao' | 'carrybee';

export interface Category {
  id: number;
  name: string;
  nameBn: string;
  slug: string;
  image: string;
  parentId: number | null;
  showOnHome: boolean;
  position: number;
}

export interface ProductVariant {
  id: number;
  title: string;
  sku: string;
  price: number; // BDT
  compareAtPrice?: number | null;
  stock: number;
}

export interface Product {
  id: number;
  type: ProductType;
  name: string;
  slug: string;
  sku: string;
  categorySlug: string;
  categoryName: string;
  shortDescription: string;
  description: string;
  highlights: string[];
  price: number; // starting/default price in BDT
  compareAtPrice?: number | null;
  stock: number;
  unitLabel?: string;
  image: string;
  isFeatured: boolean;
  status: 'active' | 'draft';
  soldCount: number;
  rating: number;
  reviewCount: number;
  tags: string[];
  optionName?: string;
  variants: ProductVariant[];
  daysOld: number;
}

export interface Banner {
  id: number;
  placement: 'home_hero' | 'home_side' | 'home_middle';
  title?: string;
  subtitle?: string;
  buttonText?: string;
  link: string;
  image: string;
}

export interface Review {
  id: number;
  productSlug: string;
  productName: string;
  name: string;
  rating: number;
  body: string;
  status: 'approved' | 'pending' | 'hidden';
  isVerified: boolean;
  isDemo: boolean;
  createdAt: string;
}

export interface OrderItem {
  productId: number;
  productName: string;
  productSlug: string;
  variantTitle?: string;
  image: string;
  unitPrice: number;
  quantity: number;
}

export interface OrderTimelineEvent {
  status: string;
  note: string;
  at: string;
}

export interface CourierShipment {
  provider: CourierProvider;
  trackingCode: string;
  status: string;
  bookedAt: string;
}

export interface Order {
  id: number;
  orderNumber: string;
  customerName: string;
  phone: string;
  address: string;
  district: string;
  thana: string;
  note?: string;
  items: OrderItem[];
  subtotal: number;
  deliveryCharge: number;
  discount: number;
  couponCode?: string;
  total: number;
  paymentMethod: PaymentMethod;
  paymentStatus: 'unpaid' | 'paid' | 'cod';
  status: OrderStatus;
  riskScore: number; // 0-100
  riskLevel: 'low' | 'medium' | 'high';
  shipment?: CourierShipment;
  printed: boolean;
  placedAt: string;
  timeline: OrderTimelineEvent[];
}

export interface Coupon {
  id: number;
  code: string;
  type: 'percent' | 'fixed';
  value: number;
  minOrder: number;
  usageCount: number;
  isActive: boolean;
  description: string;
}

export interface LandingPage {
  id: number;
  slug: string;
  title: string;
  headline: string;
  subheadline: string;
  status: 'active' | 'draft';
  freeDelivery: boolean;
  buttonText: string;
  endsAt: string;
  products: Array<{
    productSlug: string;
    variantTitle?: string;
    label: string;
    offerPrice: number;
    regularPrice: number;
    image: string;
    name: string;
    defaultSelected: boolean;
  }>;
  features: Array<{ title: string; text: string }>;
  faqs: Array<{ question: string; answer: string }>;
  views: number;
  orders: number;
}

export interface StoreSettings {
  name: string;
  tagline: string;
  phone: string;
  whatsapp: string;
  email: string;
  address: string;
  brandColor: string;
  accentColor: string;
  deliveryInsideDhaka: number;
  deliveryOutsideDhaka: number;
  estimatedDaysInside: string;
  estimatedDaysOutside: string;
  couriers: Record<CourierProvider, boolean>;
  payments: Record<PaymentMethod, boolean>;
}

export interface FraudCourierStat {
  provider: CourierProvider;
  label: string;
  logo: string;
  total: number;
  delivered: number;
  cancelled: number;
  successRate: number;
}

export interface FraudCheckResult {
  phone: string;
  totalParcels: number;
  delivered: number;
  cancelled: number;
  successRate: number;
  riskLevel: 'low' | 'medium' | 'high' | 'new';
  couriers: FraudCourierStat[];
  recentOrders: Array<{
    orderNumber: string;
    status: OrderStatus;
    total: number;
    placedAt: string;
  }>;
  checkedAt: string;
}

export interface BootstrapData {
  settings: StoreSettings;
  categories: Category[];
  banners: Banner[];
  products: Product[];
  reviews: Review[];
  coupons: Coupon[];
  landingPages: LandingPage[];
}

export interface DashboardData {
  kpis: {
    todaySales: number;
    totalSales: number;
    todayOrders: number;
    totalOrders: number;
    pendingOrders: number;
    confirmationRate: number;
    deliveryRate: number;
    returnRate: number;
    lowStockCount: number;
  };
  dailyTrend: Array<{
    date: string;
    label: string;
    sales: number;
    orders: number;
  }>;
  statusBreakdown: Array<{
    status: OrderStatus;
    label: string;
    count: number;
  }>;
  courierBreakdown: Array<{
    provider: CourierProvider;
    label: string;
    logo: string;
    count: number;
  }>;
  attention: Array<{
    key: string;
    title: string;
    count: number;
    tone: 'brand' | 'bad' | 'accent';
    tab: string;
  }>;
  topProducts: Array<{
    id: number;
    name: string;
    slug: string;
    image: string;
    soldCount: number;
    price: number;
    stock: number;
  }>;
  recentOrders: Order[];
}

export interface CartItem {
  key: string;
  productId: number;
  productSlug: string;
  productName: string;
  variantTitle?: string;
  unitPrice: number;
  image: string;
  quantity: number;
  maxStock: number;
}
