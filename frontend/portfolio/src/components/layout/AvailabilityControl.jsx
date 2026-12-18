import { useEffect, useId, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import api from '../../api/axios';
import { cn } from '../../utils/cn';
import { parseIsAvailableForHire } from '../../utils/profileAvailability';
import AvailabilityStatusBox from '../ui/AvailabilityStatusBox';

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
        aria-haspopup="region"
        aria-label={open ? 'Close availability status' : 'Show availability status'}
        onClick={() => setOpen((v) => !v)}
        className={cn(
          'flex items-center justify-center min-h-[38px] min-w-[38px] rounded-md border border-border/60',
          'text-text-muted hover:text-accent hover:border-accent/50 hover:bg-surface-2 transition-colors',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60',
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
            'absolute right-0 top-[calc(100%+0.35rem)] z-50 w-[min(calc(100vw-1.5rem),16.5rem)]',
          open &&
            'motion-safe:animate-in motion-safe:fade-in motion-safe:zoom-in-95 motion-reduce:animate-none',
          open && 'motion-safe:duration-200 motion-reduce:duration-0',
          open && 'shadow-lg pointer-events-auto',
        )}
      >
        {open ? (
          <AvailabilityStatusBox
            available={available}
            showHeading
            compact
            className={cn(
              'shadow-none',
              available ? 'border-success/50' : 'border-danger/50',
            )}
          />
        ) : null}
      </div>
    </div>
  );
}

export default AvailabilityControl;