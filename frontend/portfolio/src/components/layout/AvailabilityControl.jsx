import { useEffect, useId, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Search, Circle } from 'lucide-react';
import api from '../../api/axios';
import { cn } from '../../utils/cn';
import { parseIsAvailableForHire } from '../../utils/profileAvailability';

export function AvailabilityControl() {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const panelId = useId();

  const { data: profile } = useQuery({
    queryKey: ['profile'],
    queryFn: async () => (await api.get('/profile/')).data,
    staleTime: 1000 * 60 * 5,
  });

  const available = profile ? parseIsAvailableForHire(profile.is_available_for_hire) : false;

  useEffect(() => {
    if (!open) return undefined;

    const onPointerDown = (event) => {
      if (rootRef.current && !rootRef.current.contains(event.target)) {
        setOpen(false);
      }
    };

    const onKeyDown = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };

    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative shrink-0 max-w-full">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={open ? 'Close availability status' : 'Show availability status'}
        onClick={() => setOpen((v) => !v)}
        className={cn(
          'flex items-center justify-center min-h-[38px] min-w-[38px] rounded-md border border-border/60',
          'text-text-muted hover:text-accent hover:border-accent/50 hover:bg-surface-2 transition-colors',
          open && 'border-accent/60 text-accent bg-surface-2',
        )}
      >
        <Search className="w-4 h-4" aria-hidden />
      </button>

      <div
        id={panelId}
        role="region"
        aria-label="Availability"
        hidden={!open}
        className={cn(
          !open && 'hidden',
          open &&
            'absolute right-0 top-full mt-2 z-50 origin-top-right opacity-100 scale-100 pointer-events-auto',
          open &&
            'rounded-lg border border-border/80 bg-surface shadow-lg font-mono text-xs overflow-hidden',
          open && 'w-max max-w-[min(calc(100vw-1.5rem),18rem)]',
          open &&
            'motion-safe:transition-all motion-safe:duration-200 motion-reduce:transition-none',
        )}
      >
        <div className="px-3 py-2.5 space-y-2 max-w-full">
          <p className="text-[10px] uppercase tracking-widest text-text-muted">Availability</p>
          <div className="flex items-start gap-2">
            <Circle
              className={cn(
                'w-3 h-3 mt-0.5 shrink-0 fill-current',
                available ? 'text-success' : 'text-danger',
              )}
              aria-hidden
            />
            <p className="text-text font-medium leading-snug break-words">
              {available ? 'Open for Opportunities' : 'Not Available'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default AvailabilityControl;