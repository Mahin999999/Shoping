import { ShoppingCart, Star } from 'lucide-react';
import type { Product } from '../../shared/types.ts';
import { formatBDT } from '../lib/format.ts';

interface ProductCardProps {
  product: Product;
  onOpen: (slug: string) => void;
  onQuickAdd: (product: Product) => void;
}

export function ProductCard({ product, onOpen, onQuickAdd }: ProductCardProps) {
  const outOfStock = product.stock <= 0;
  const discountPct =
    product.compareAtPrice && product.compareAtPrice > product.price
      ? Math.round(((product.compareAtPrice - product.price) / product.compareAtPrice) * 100)
      : 0;

  return (
    <article className="group flex flex-col overflow-hidden rounded-xl border border-stone-200/80 bg-white transition hover:border-brand-200 hover:shadow-md">
      <button
        type="button"
        onClick={() => onOpen(product.slug)}
        className="relative aspect-square w-full overflow-hidden bg-stone-100 text-left"
      >
        <img
          src={product.image}
          alt={product.name}
          loading="lazy"
          className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
        />
        <div className="absolute top-2.5 left-2.5 flex flex-col gap-1">
          {discountPct > 0 && (
            <span className="rounded-md bg-accent px-2 py-0.5 text-[11px] font-bold text-white shadow-xs">
              -{discountPct}%
            </span>
          )}
          {product.daysOld <= 5 && !outOfStock && (
            <span className="rounded-md bg-brand px-2 py-0.5 text-[11px] font-semibold text-white shadow-xs">
              নতুন
            </span>
          )}
          {product.type === 'bundle' && (
            <span className="rounded-md bg-emerald-700 px-2 py-0.5 text-[11px] font-semibold text-white shadow-xs">
              কম্বো
            </span>
          )}
        </div>
        {outOfStock && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/45">
            <span className="rounded-md bg-white px-3 py-1 text-xs font-bold text-stone-900">
              স্টক শেষ
            </span>
          </div>
        )}
      </button>

      <div className="flex flex-1 flex-col p-3.5">
        <div className="mb-1 flex items-center justify-between gap-2 text-[11px] text-stone-500">
          <span className="truncate">{product.categoryName}</span>
          {product.rating > 0 && (
            <span className="inline-flex items-center gap-0.5 font-medium text-amber-600">
              <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
              {product.rating.toFixed(1)}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => onOpen(product.slug)}
          className="mb-1.5 line-clamp-2 text-left text-[14px] font-semibold leading-snug text-stone-900 hover:text-brand"
        >
          {product.name}
        </button>

        {product.variants.length > 0 ? (
          <p className="mb-2 text-xs text-stone-500">
            {product.variants.map((v) => v.title).join(' · ')}
          </p>
        ) : product.unitLabel ? (
          <p className="mb-2 text-xs text-stone-500">{product.unitLabel}</p>
        ) : null}

        <div className="mt-auto flex items-end justify-between gap-2 pt-1">
          <div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-[16px] font-bold text-brand">
                {product.variants.length > 1 ? `${formatBDT(product.price)}` : formatBDT(product.price)}
              </span>
              {product.compareAtPrice && product.compareAtPrice > product.price && (
                <span className="text-xs text-stone-400 line-through">
                  {formatBDT(product.compareAtPrice)}
                </span>
              )}
            </div>
            {product.stock > 0 && product.stock <= 5 && (
              <p className="text-[11px] font-medium text-red-600">মাত্র {product.stock}টি বাকি</p>
            )}
          </div>

          <button
            type="button"
            disabled={outOfStock}
            onClick={() => onQuickAdd(product)}
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-brand px-3 text-xs font-semibold text-white transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:bg-stone-300"
          >
            <ShoppingCart className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{outOfStock ? 'শেষ' : 'যোগ করুন'}</span>
          </button>
        </div>
      </div>
    </article>
  );
}
