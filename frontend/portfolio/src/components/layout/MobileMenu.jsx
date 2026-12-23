import { useEffect, useRef, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { X, LayoutDashboard } from 'lucide-react';
import { cn } from '../../utils/cn';

const PANEL_MS = 300;

function prefersReducedMotion() {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function MobileMenu({
  isOpen,
  onClose,
  sections = [],
  activeSection,
  isOwner,
  authLoading,
  isHomePage,
  onSectionClick,
}) {
  const [mounted, setMounted] = useState(isOpen);
  const [visible, setVisible] = useState(false);
  const closeTimer = useRef(null);

  useEffect(() => {
    if (isOpen) {
      if (closeTimer.current) clearTimeout(closeTimer.current);
      setMounted(true);
      const frame = requestAnimationFrame(() => setVisible(true));
      return () => cancelAnimationFrame(frame);
    }

    setVisible(false);
    const delay = prefersReducedMotion() ? 0 : PANEL_MS;
    closeTimer.current = setTimeout(() => setMounted(false), delay);
    return () => {
      if (closeTimer.current) clearTimeout(closeTimer.current);
    };
  }, [isOpen]);

  useEffect(() => {
    if (mounted && visible) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [mounted, visible]);

  useEffect(() => {
    if (!mounted || !visible) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mounted, visible, onClose]);

  if (!mounted) return null;

  const showItems = visible;

  return (
    <div
      id="mobile-navigation-menu"
      role="dialog"
      aria-modal="true"
      aria-label="Navigation menu"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className={cn(
        'fixed inset-0 z-50 md:hidden flex flex-col justify-between backdrop-blur-md',
        'bg-bg/95 transition-opacity ease-out motion-reduce:transition-none',
        visible ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none',
      )}
      style={{ transitionDuration: prefersReducedMotion() ? '0ms' : `${PANEL_MS}ms` }}
    >
      <div
        className={cn(
          'flex items-center justify-between px-6 h-16 border-b border-border/70 shrink-0',
          'transition-transform ease-out motion-reduce:transition-none',
          visible ? 'translate-y-0' : '-translate-y-2',
        )}
        style={{ transitionDuration: prefersReducedMotion() ? '0ms' : `${PANEL_MS}ms` }}
      >
        <div className="flex items-center gap-2 font-mono text-xs text-text-muted">
          <span className="w-2 h-2 rounded-full bg-accent animate-pulse" />
          <span>// navigation_menu</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-2 text-text-muted hover:text-text rounded-md min-h-[44px] min-w-[44px] flex items-center justify-center transition-colors hover:bg-surface-2"
          aria-label="Close menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div
        className={cn(
          'flex-1 flex flex-col justify-center px-6 py-6 max-w-sm mx-auto w-full',
          'transition-all ease-out motion-reduce:transition-none',
          visible ? 'opacity-100 translate-y-0 scale-100' : 'opacity-0 translate-y-3 scale-[0.98]',
        )}
        style={{ transitionDuration: prefersReducedMotion() ? '0ms' : `${PANEL_MS}ms` }}
      >
        <p className="font-mono text-[11px] text-text-muted/70 uppercase tracking-widest mb-3 px-1">
          // destination
        </p>

        <nav className="flex flex-col gap-2.5" aria-label="Mobile site sections">
          {sections.map(({ id, label }, index) => {
            const isActive = isHomePage && activeSection === id;
            return (
              <a
                key={id}
                href={`/#${id}`}
                onClick={(e) => onSectionClick(e, id)}
                className={cn(
                  'group flex items-center justify-between px-5 py-3.5 rounded-lg font-mono text-base border min-h-[48px]',
                  'transition-all duration-200 ease-out motion-reduce:transition-none',
                  showItems ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2',
                  isActive
                    ? 'vk-nav-mobile--active font-semibold shadow-sm shadow-accent/10'
                    : 'bg-surface/80 border-border/70 text-text hover:bg-surface-2 hover:border-accent/50 hover:text-accent',
                )}
                style={{
                  transitionDelay: showItems && !prefersReducedMotion() ? `${index * 45}ms` : '0ms',
                }}
              >
                <div className="flex items-center gap-3">
                  <span
                    className={cn(
                      'text-xs transition-colors',
                      isActive ? 'text-inherit opacity-90' : 'text-text-muted group-hover:text-accent',
                    )}
                  >
                    $
                  </span>
                  <span>{label}</span>
                </div>
                <span
                  className={cn(
                    'text-xs font-mono tracking-wider transition-colors',
                    isActive ? 'text-inherit opacity-80' : 'text-text-muted group-hover:text-accent',
                  )}
                >
                  0{index + 1}
                </span>
              </a>
            );
          })}

          {!authLoading && isOwner && (
            <div
              className={cn(
                'pt-2 border-t border-border/60 mt-1 transition-all duration-200 motion-reduce:transition-none',
                showItems ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2',
              )}
              style={{
                transitionDelay: showItems && !prefersReducedMotion() ? `${sections.length * 45}ms` : '0ms',
              }}
            >
              <NavLink
                to="/dashboard"
                onClick={onClose}
                className={({ isActive }) =>
                  cn(
                    'flex items-center justify-between px-5 py-3.5 rounded-lg font-mono text-base transition-all duration-150 border min-h-[48px]',
                    isActive
                      ? 'bg-accent/20 border-accent text-accent font-semibold shadow-sm shadow-accent/10'
                      : 'bg-surface/80 border-border/70 text-accent hover:bg-surface-2 hover:border-accent/50',
                  )
                }
              >
                <div className="flex items-center gap-3">
                  <LayoutDashboard className="w-4 h-4" />
                  <span>/dashboard</span>
                </div>
                <span className="text-xs text-accent tracking-wider">owner</span>
              </NavLink>
            </div>
          )}
        </nav>
      </div>

      <div
        className={cn(
          'px-6 py-4 border-t border-border/40 text-center shrink-0',
          'transition-opacity ease-out motion-reduce:transition-none',
          visible ? 'opacity-100' : 'opacity-0',
        )}
        style={{ transitionDuration: prefersReducedMotion() ? '0ms' : `${PANEL_MS}ms` }}
      >
        <span className="font-mono text-[11px] text-text-muted select-none">
          the highlighted is the section that you were on
          press [esc] or tap outside to dismiss
        </span>
      </div>
    </div>
  );
}

export default MobileMenu;