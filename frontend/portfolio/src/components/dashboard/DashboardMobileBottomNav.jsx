import { useEffect, useId, useRef, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { MoreHorizontal, X } from 'lucide-react';
import { cn } from '../../utils/cn';

function NavCell({ item, onNavigate }) {
  const Icon = item.icon;
  const label = item.shortLabel || item.label;

  return (
    <NavLink
      key={item.to}
      to={item.to}
      end={item.end}
      onClick={onNavigate}
      className={({ isActive }) =>
        cn(
          'relative flex flex-col items-center justify-center gap-1 min-h-[3.5rem] px-1 py-2',
          'font-mono text-[10px] sm:text-[11px] leading-tight text-center',
          'transition-colors touch-manipulation',
          isActive
            ? 'text-accent bg-surface-2 font-semibold'
            : 'text-text-muted hover:text-text hover:bg-surface-2/80',
        )
      }
    >
      <span className="relative inline-flex">
        <Icon className="w-5 h-5 shrink-0" aria-hidden />
        {item.badge != null && item.badge > 0 ? (
          <span
            className={cn(
              'absolute -top-1.5 -right-2 min-w-[0.9rem] h-[0.9rem] px-0.5 rounded-full',
              'font-mono text-[8px] font-bold leading-none flex items-center justify-center',
              item.badgeColor,
            )}
          >
            {item.badge > 9 ? '9+' : item.badge}
          </span>
        ) : null}
      </span>
      <span className="max-w-full truncate w-full px-0.5" title={item.label}>
        {label}
      </span>
    </NavLink>
  );
}

/**
 * Mobile dashboard nav: 4 primary destinations + More sheet for the rest.
 */
export function DashboardMobileBottomNav({ primaryItems, overflowItems }) {
  const [moreOpen, setMoreOpen] = useState(false);
  const sheetId = useId();
  const location = useLocation();
  const sheetRef = useRef(null);

  const overflowActive = overflowItems.some((item) => {
    if (item.end) return location.pathname === item.to;
    return location.pathname === item.to || location.pathname.startsWith(`${item.to}/`);
  });

  useEffect(() => {
    setMoreOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!moreOpen) return undefined;

    const onPointerDown = (event) => {
      if (sheetRef.current && !sheetRef.current.contains(event.target)) {
        const bar = document.getElementById('dashboard-mobile-bottom-bar');
        if (bar && bar.contains(event.target)) return;
        setMoreOpen(false);
      }
    };
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setMoreOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [moreOpen]);

  return (
    <>
      {moreOpen ? (
        <div
          className="md:hidden fixed inset-0 z-30 bg-bg/50 motion-safe:animate-in motion-safe:fade-in motion-reduce:animate-none"
          aria-hidden
        />
      ) : null}

      <div
        ref={sheetRef}
        id={sheetId}
        role="dialog"
        aria-modal="true"
        aria-label="More dashboard destinations"
        hidden={!moreOpen}
        className={cn(
          'md:hidden fixed inset-x-0 z-40 border-t border-border bg-surface shadow-2xl',
          'pb-[calc(3.5rem+env(safe-area-inset-bottom,0px))]',
          !moreOpen && 'hidden pointer-events-none',
          moreOpen &&
            'motion-safe:animate-in motion-safe:slide-in-from-bottom motion-reduce:animate-none',
        )}
        style={{ bottom: 0 }}
      >
        <div className="flex items-center justify-between px-3 py-2 border-b border-border">
          <p className="font-mono text-xs font-semibold text-text uppercase tracking-wider">
            More
          </p>
          <button
            type="button"
            className="min-h-[2.5rem] min-w-[2.5rem] flex items-center justify-center rounded-md text-text-muted hover:text-text hover:bg-surface-2"
            aria-label="Close more menu"
            onClick={() => setMoreOpen(false)}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="grid grid-cols-3 gap-px bg-border/40">
          {overflowItems.map((item) => (
            <NavCell key={item.to} item={item} onNavigate={() => setMoreOpen(false)} />
          ))}
        </div>
      </div>

      <nav
        id="dashboard-mobile-bottom-bar"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-border bg-surface/95 backdrop-blur-md pb-[env(safe-area-inset-bottom,0px)]"
        aria-label="Dashboard navigation"
      >
        <div className="grid grid-cols-5">
          {primaryItems.map((item) => (
            <NavCell key={item.to} item={item} />
          ))}
          <button
            type="button"
            aria-expanded={moreOpen}
            aria-controls={sheetId}
            className={cn(
              'relative flex flex-col items-center justify-center gap-1 min-h-[3.5rem] px-1 py-2',
              'font-mono text-[10px] sm:text-[11px] leading-tight text-center touch-manipulation',
              'transition-colors',
              moreOpen || overflowActive
                ? 'text-accent bg-surface-2 font-semibold'
                : 'text-text-muted hover:text-text hover:bg-surface-2/80',
            )}
            onClick={() => setMoreOpen((v) => !v)}
          >
            <MoreHorizontal className="w-5 h-5 shrink-0" aria-hidden />
            <span>More</span>
          </button>
        </div>
      </nav>
    </>
  );
}

export default DashboardMobileBottomNav;