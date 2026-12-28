import { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, ChevronDown, ShieldCheck, Truck } from 'lucide-react';
import type { LandingPage, Order } from '../../shared/types.ts';
import { formatBDT } from '../lib/format.ts';

interface District {
  name: string;
  thanas: string[];
}

interface LandingPageViewProps {
  page: LandingPage;
  districts: District[];
  onBack: () => void;
  onOrderCreated: (order: Order) => void;
}

export function LandingPageView({ page, districts, onBack, onOrderCreated }: LandingPageViewProps) {
  const [selected, setSelected] = useState<string[]>(
    page.products.filter((p) => p.defaultSelected).map((p) => p.productSlug),
  );
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [district, setDistrict] = useState('Dhaka');
  const [thana, setThana] = useState('Mirpur');
  const [address, setAddress] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [timeLeft, setTimeLeft] = useState({ d: 4, h: 12, m: 34, s: 50 });

  useEffect(() => {
    const tick = () => {
      const diff = Math.max(0, new Date(page.endsAt).getTime() - Date.now());
      setTimeLeft({
        d: Math.floor(diff / 86400000),
        h: Math.floor((diff % 86400000) / 3600000),
        m: Math.floor((diff % 3600000) / 60000),
        s: Math.floor((diff % 60000) / 1000),
      });
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [page.endsAt]);

  const currentDistrict = districts.find((d) => d.name === district) || districts[0];
  const chosenProducts = page.products.filter((p) => selected.includes(p.productSlug));
  const subtotal = chosenProducts.reduce((s, p) => s + p.offerPrice, 0);

  const toggleProduct = (slug: string) => {
    setSelected((prev) =>
      prev.includes(slug) ? (prev.length > 1 ? prev.filter((s) => s !== slug) : prev) : [...prev, slug],
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: name,
          phone,
          district,
          thana,
          address,
          paymentMethod: 'cod',
          freeDelivery: page.freeDelivery,
          items: chosenProducts.map((p) => ({
            productSlug: p.productSlug,
            variantTitle: p.variantTitle,
            quantity: 1,
            overridePrice: p.offerPrice,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'অর্ডার সম্পন্ন করা যায়নি।');
        return;
      }
      onOrderCreated(data);
    } catch {
      setError('নেটওয়ার্ক সমস্যা হয়েছে। আবার চেষ্টা করুন।');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#faf8f3]">
      <div className="sticky top-0 z-20 border-b border-stone-200 bg-white/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-stone-700 hover:text-brand"
          >
            <ArrowLeft className="h-4 w-4" />
            দোকানে ফিরে যান
          </button>
          <span className="rounded-md bg-accent-50 px-2.5 py-1 text-xs font-bold text-accent-700">
            ফ্রি ডেলিভারি অফার
          </span>
        </div>
      </div>

      {/* Hero */}
      <section className="bg-brand px-4 py-12 text-center text-white">
        <div className="mx-auto max-w-3xl">
          <span className="inline-block rounded-full bg-white/15 px-3.5 py-1 text-xs font-semibold">
            সীমিত সময়ের বিশেষ অফার
          </span>
          <h1 className="mt-4 text-3xl font-bold leading-tight sm:text-4xl">{page.headline}</h1>
          <p className="mx-auto mt-3 max-w-xl text-base text-white/90">{page.subheadline}</p>

          {/* Countdown */}
          <div className="mx-auto mt-6 flex max-w-sm justify-center gap-3">
            {[
              { v: timeLeft.d, l: 'দিন' },
              { v: timeLeft.h, l: 'ঘণ্টা' },
              { v: timeLeft.m, l: 'মিনিট' },
              { v: timeLeft.s, l: 'সেকেন্ড' },
            ].map((item) => (
              <div key={item.l} className="w-16 rounded-xl bg-white/15 py-2.5 backdrop-blur-xs">
                <div className="text-2xl font-bold tabular-nums">{String(item.v).padStart(2, '0')}</div>
                <div className="text-[11px] text-white/80">{item.l}</div>
              </div>
            ))}
          </div>

          <a
            href="#order-form"
            className="mt-7 inline-flex items-center gap-2 rounded-xl bg-accent px-8 py-3.5 text-base font-bold text-white shadow-lg transition hover:bg-accent-700"
          >
            {page.buttonText}
          </a>
        </div>
      </section>

      {/* Features */}
      <section className="mx-auto max-w-4xl px-4 py-10">
        <h2 className="mb-6 text-center text-2xl font-bold text-stone-900">কেন আমাদের তেল?</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {page.features.map((f) => (
            <div key={f.title} className="flex gap-3 rounded-xl border border-stone-200 bg-white p-4">
              <CheckCircle2 className="h-5 w-5 shrink-0 text-brand" />
              <div>
                <h3 className="font-bold text-stone-900">{f.title}</h3>
                <p className="mt-1 text-sm text-stone-600">{f.text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Order Form */}
      <section id="order-form" className="mx-auto max-w-4xl px-4 pb-12">
        <div className="rounded-2xl border-2 border-brand/20 bg-white p-5 shadow-sm sm:p-8">
          <h2 className="text-center text-2xl font-bold text-stone-900">অর্ডার করতে নিচের ফর্মটি পূরণ করুন</h2>
          <p className="mt-1 text-center text-sm text-stone-500">পণ্য হাতে পেয়ে ডেলিভারি ম্যানকে টাকা দিন।</p>

          <form onSubmit={handleSubmit} className="mt-6 grid gap-6 lg:grid-cols-2">
            <div className="space-y-3">
              <h3 className="text-sm font-bold text-stone-800">আপনার পণ্য নির্বাচন করুন</h3>
              {page.products.map((p) => {
                const active = selected.includes(p.productSlug);
                return (
                  <button
                    key={p.productSlug}
                    type="button"
                    onClick={() => toggleProduct(p.productSlug)}
                    className={`flex w-full items-center gap-3 rounded-xl border-2 p-3 text-left transition ${
                      active ? 'border-brand bg-brand-50' : 'border-stone-200 bg-white hover:border-stone-300'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={active}
                      readOnly
                      className="h-4 w-4 accent-[#0d5652]"
                    />
                    <img src={p.image} alt={p.name} className="h-14 w-14 rounded-lg object-cover" />
                    <div className="min-w-0 flex-1">
                      <span className="inline-block rounded bg-accent-50 px-1.5 py-0.5 text-[10px] font-bold text-accent-700">
                        {p.label}
                      </span>
                      <div className="truncate text-sm font-semibold text-stone-900">{p.name}</div>
                      <div className="flex items-baseline gap-2">
                        <span className="font-bold text-brand">{formatBDT(p.offerPrice)}</span>
                        <span className="text-xs text-stone-400 line-through">{formatBDT(p.regularPrice)}</span>
                      </div>
                    </div>
                  </button>
                );
              })}

              <div className="rounded-xl bg-stone-50 p-4 text-sm">
                <div className="flex justify-between py-1 text-stone-600">
                  <span>সাবটোটাল</span>
                  <span className="font-semibold text-stone-900">{formatBDT(subtotal)}</span>
                </div>
                <div className="flex justify-between py-1 text-stone-600">
                  <span>ডেলিভারি চার্জ</span>
                  <span className="font-bold text-emerald-700">ফ্রি</span>
                </div>
                <div className="mt-2 flex justify-between border-t border-stone-200 pt-2 text-base font-bold text-stone-900">
                  <span>মোট পরিশোধযোগ্য</span>
                  <span className="text-brand">{formatBDT(subtotal)}</span>
                </div>
              </div>
            </div>

            <div className="space-y-4">
              {error && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                  {error}
                </div>
              )}
              <div>
                <label className="mb-1 block text-sm font-medium text-stone-700">পুরো নাম *</label>
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="আপনার নাম লিখুন"
                  className="w-full rounded-lg border border-stone-300 px-3 py-2.5 text-sm focus:border-brand focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-stone-700">মোবাইল নম্বর *</label>
                <input
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="017XXXXXXXX"
                  className="w-full rounded-lg border border-stone-300 px-3 py-2.5 text-sm focus:border-brand focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-sm font-medium text-stone-700">জেলা</label>
                  <select
                    value={district}
                    onChange={(e) => {
                      setDistrict(e.target.value);
                      const d = districts.find((x) => x.name === e.target.value);
                      if (d) setThana(d.thanas[0]);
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
                  <label className="mb-1 block text-sm font-medium text-stone-700">থানা</label>
                  <select
                    value={thana}
                    onChange={(e) => setThana(e.target.value)}
                    className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-sm focus:border-brand focus:outline-none"
                  >
                    {(currentDistrict?.thanas || ['Sadar']).map((t) => (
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
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="বাসা, রোড, এলাকা, পরিচিত স্থান"
                  className="w-full rounded-lg border border-stone-300 px-3 py-2.5 text-sm focus:border-brand focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-accent py-3.5 text-base font-bold text-white shadow-sm transition hover:bg-accent-700 disabled:opacity-60"
              >
                {submitting ? 'অর্ডার হচ্ছে...' : `${page.buttonText} — ${formatBDT(subtotal)}`}
              </button>
              <div className="flex items-center justify-center gap-4 text-xs text-stone-500">
                <span className="inline-flex items-center gap-1">
                  <Truck className="h-3.5 w-3.5 text-brand" /> ফ্রি ডেলিভারি
                </span>
                <span className="inline-flex items-center gap-1">
                  <ShieldCheck className="h-3.5 w-3.5 text-brand" /> ক্যাশ অন ডেলিভারি
                </span>
              </div>
            </div>
          </form>
        </div>
      </section>

      {/* FAQ */}
      <section className="mx-auto max-w-2xl px-4 pb-16">
        <h2 className="mb-5 text-center text-xl font-bold text-stone-900">সাধারণ জিজ্ঞাসা</h2>
        <div className="space-y-2.5">
          {page.faqs.map((faq, i) => (
            <div key={faq.question} className="overflow-hidden rounded-xl border border-stone-200 bg-white">
              <button
                type="button"
                onClick={() => setOpenFaq(openFaq === i ? null : i)}
                className="flex w-full items-center justify-between px-4 py-3.5 text-left text-sm font-semibold text-stone-900"
              >
                <span>{faq.question}</span>
                <ChevronDown className={`h-4 w-4 text-stone-500 transition ${openFaq === i ? 'rotate-180' : ''}`} />
              </button>
              {openFaq === i && (
                <div className="border-t border-stone-100 px-4 py-3 text-sm text-stone-600">{faq.answer}</div>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
