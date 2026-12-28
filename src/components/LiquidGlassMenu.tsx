import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Grid2X2, X, type LucideIcon } from 'lucide-react';

export interface LiquidMenuItem {
  id: string;
  label: string;
  icon: LucideIcon;
  active?: boolean;
  badge?: number;
  onClick: () => void;
}

interface LiquidGlassMenuProps {
  items: LiquidMenuItem[];
  dark?: boolean;
  expandLabel?: string;
  expandedContent?: (close: () => void) => React.ReactNode;
}

export function LiquidGlassMenu({
  items,
  dark = false,
  expandLabel = 'Menu',
  expandedContent,
}: LiquidGlassMenuProps) {
  const [expanded, setExpanded] = useState(false);
  const [compact, setCompact] = useState(false);
  const [thumb, setThumb] = useState<{ left: number; width: number; visible: boolean }>({
    left: 0,
    width: 0,
    visible: false,
  });

  const containerRef = useRef<HTMLDivElement | null>(null);
  const navRef = useRef<HTMLDivElement | null>(null);
  const itemRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const activeId = expanded ? '__expand__' : items.find((i) => i.active)?.id;

  const measureThumb = useCallback(() => {
    const navEl = navRef.current;
    if (!navEl || !activeId) {
      setThumb((prev) => ({ ...prev, visible: false }));
      return;
    }
    const btn = itemRefs.current[activeId];
    if (!btn) {
      setThumb((prev) => ({ ...prev, visible: false }));
      return;
    }
    setThumb({
      left: btn.offsetLeft,
      width: btn.offsetWidth,
      visible: true,
    });
  }, [activeId]);

  useLayoutEffect(() => {
    measureThumb();
  }, [measureThumb, items.length, compact, expanded]);

  useEffect(() => {
    window.addEventListener('resize', measureThumb);
    return () => window.removeEventListener('resize', measureThumb);
  }, [measureThumb]);

  // Subtle dynamic shrink while scrolling down, restores when scrolling up
  useEffect(() => {
    let lastY = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      if (expanded) return;
      if (y > 140 && y > lastY + 8) {
        setCompact(true);
      } else if (y < lastY - 8 || y < 80) {
        setCompact(false);
      }
      lastY = y;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [expanded]);

  // Click outside & Escape key dismiss expanded sheet
  useEffect(() => {
    if (!expanded) return;
    const onDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setExpanded(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExpanded(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [expanded]);

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    e.currentTarget.style.setProperty('--mx', `${x.toFixed(1)}%`);
    e.currentTarget.style.setProperty('--my', `${y.toFixed(1)}%`);
  };

  return (
    <div
      ref={containerRef}
      className="pointer-events-none fixed right-0 bottom-4 left-0 z-40 flex flex-col items-center px-3"
    >
      {/* Expanded Dynamic Glass Popover */}
      {expanded && expandedContent && (
        <div
          onPointerMove={handlePointerMove}
          className={`liquid-glass-surface liquid-glass-panel pointer-events-auto mb-2.5 w-full max-w-md overflow-hidden rounded-[28px] p-4 ${
            dark ? 'text-stone-100' : 'text-stone-900'
          }`}
        >
          <div className="relative z-10">{expandedContent(() => setExpanded(false))}</div>
        </div>
      )}

      {/* Floating Rounded Liquid Glass Capsule */}
      <nav
        aria-label="Quick navigation"
        onPointerMove={handlePointerMove}
        onMouseEnter={() => setCompact(false)}
        className={`liquid-glass-surface pointer-events-auto max-w-full rounded-full transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          compact ? 'scale-[0.94] opacity-95' : 'scale-100 opacity-100'
        }`}
      >
        <div
          ref={navRef}
          className="relative z-10 flex items-center gap-0.5 overflow-x-auto p-1.5 scrollbar-none"
        >
          {/* Sliding Morphing Liquid Thumb */}
          <span
            aria-hidden="true"
            className="liquid-glass-thumb pointer-events-none absolute top-1.5 bottom-1.5 left-0 rounded-full"
            style={{
              width: `${thumb.width}px`,
              transform: `translateX(${thumb.left}px)`,
              opacity: thumb.visible ? 1 : 0,
            }}
          />

          {items.map((item) => {
            const isActive = activeId === item.id;
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                ref={(el) => {
                  itemRefs.current[item.id] = el;
                }}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => {
                  setExpanded(false);
                  item.onClick();
                }}
                className={`relative z-10 inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-2 text-[13px] font-semibold transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
                  isActive
                    ? 'text-white'
                    : dark
                      ? 'text-stone-200 hover:text-white'
                      : 'text-stone-800 hover:text-stone-950'
                }`}
              >
                <span className="relative flex items-center">
                  <Icon className="h-4 w-4 shrink-0" />
                  {item.badge !== undefined && item.badge > 0 && (
                    <span
                      className={`absolute -top-2 -right-2.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] font-bold leading-none ${
                        isActive ? 'bg-accent text-white' : 'bg-accent text-white'
                      }`}
                    >
                      {item.badge > 99 ? '99+' : item.badge}
                    </span>
                  )}
                </span>
                <span className={compact ? 'hidden sm:inline' : 'inline'}>{item.label}</span>
              </button>
            );
          })}

          {expandedContent && (
            <button
              ref={(el) => {
                itemRefs.current.__expand__ = el;
              }}
              type="button"
              aria-expanded={expanded}
              aria-label={expandLabel}
              onClick={() => setExpanded((prev) => !prev)}
              className={`relative z-10 inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-2 text-[13px] font-semibold transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
                expanded
                  ? 'text-white'
                  : dark
                    ? 'text-stone-200 hover:text-white'
                    : 'text-stone-800 hover:text-stone-950'
              }`}
            >
              {expanded ? <X className="h-4 w-4 shrink-0" /> : <Grid2X2 className="h-4 w-4 shrink-0" />}
              <span className={compact ? 'hidden sm:inline' : 'inline'}>{expandLabel}</span>
            </button>
          )}
        </div>
      </nav>
    </div>
  );
}
