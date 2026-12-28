import type { OrderStatus } from '../../shared/types.ts';

export function formatBDT(amount: number): string {
  return `৳${Math.round(amount).toLocaleString('en-US')}`;
}

export function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}

export function formatDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString('en-GB', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; labelBn: string; cls: string; dot: string }
> = {
  pending: {
    label: 'Pending',
    labelBn: 'অপেক্ষমাণ',
    cls: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
    dot: 'bg-amber-500',
  },
  confirmed: {
    label: 'Confirmed',
    labelBn: 'নিশ্চিত হয়েছে',
    cls: 'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800',
    dot: 'bg-sky-500',
  },
  ready_to_ship: {
    label: 'Ready to ship',
    labelBn: 'প্যাক হয়েছে',
    cls: 'bg-indigo-50 text-indigo-800 border-indigo-200 dark:bg-indigo-950/50 dark:text-indigo-300 dark:border-indigo-800',
    dot: 'bg-indigo-500',
  },
  shipped: {
    label: 'Shipped',
    labelBn: 'পথে আছে',
    cls: 'bg-violet-50 text-violet-800 border-violet-200 dark:bg-violet-950/50 dark:text-violet-300 dark:border-violet-800',
    dot: 'bg-violet-500',
  },
  delivered: {
    label: 'Delivered',
    labelBn: 'ডেলিভারি হয়েছে',
    cls: 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800',
    dot: 'bg-emerald-500',
  },
  on_hold: {
    label: 'On hold',
    labelBn: 'হোল্ড',
    cls: 'bg-orange-50 text-orange-800 border-orange-200 dark:bg-orange-950/50 dark:text-orange-300 dark:border-orange-800',
    dot: 'bg-orange-500',
  },
  cancelled: {
    label: 'Cancelled',
    labelBn: 'বাতিল',
    cls: 'bg-stone-100 text-stone-700 border-stone-300 dark:bg-stone-800 dark:text-stone-300 dark:border-stone-700',
    dot: 'bg-stone-500',
  },
  returned: {
    label: 'Returned',
    labelBn: 'রিটার্ন',
    cls: 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800',
    dot: 'bg-rose-500',
  },
};

export const PAYMENT_LABELS: Record<string, { label: string; logo?: string }> = {
  cod: { label: 'Cash on Delivery' },
  bkash: { label: 'bKash', logo: '/images/payments/bkash.svg' },
  nagad: { label: 'Nagad', logo: '/images/payments/nagad.png' },
  rocket: { label: 'Rocket', logo: '/images/payments/rocket.png' },
  card: { label: 'Card (Visa/MC)', logo: '/images/payments/visa.svg' },
};
