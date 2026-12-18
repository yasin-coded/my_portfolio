import { Circle } from 'lucide-react';
import { cn } from '../../utils/cn';

const STATUS_COPY = {
  available: 'Open for Opportunities',
  unavailable: 'Not Available',
};

/**
 * Stable-height availability status for hero and header panels.
 */
export function AvailabilityStatusBox({
  available,
  className,
  showHeading = false,
  compact = false,
}) {
  const statusText = available ? STATUS_COPY.available : STATUS_COPY.unavailable;

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'rounded-lg border font-mono flex items-center gap-2.5 min-h-[3.25rem]',
        compact ? 'px-3 py-2 text-xs' : 'px-4 py-3 text-sm',
        available ? 'vk-avail-panel--yes' : 'vk-avail-panel--no',
        className,
      )}
    >
      <Circle
        className={cn(
          'shrink-0 fill-current',
          compact ? 'w-3 h-3' : 'w-3.5 h-3.5',
          available ? 'vk-avail-icon--yes' : 'vk-avail-icon--no',
        )}
        aria-hidden
      />
      <div className="min-w-0 flex-1">
        {showHeading ? (
          <p className="text-[10px] uppercase tracking-widest text-text-muted mb-0.5">
            Availability
          </p>
        ) : null}
        <p
          className={cn(
            'font-semibold leading-snug break-words',
            available ? 'vk-avail-text--yes' : 'vk-avail-text--no',
          )}
        >
          <span className="sr-only">Availability status: </span>
          {statusText}
        </p>
      </div>
    </div>
  );
}

export default AvailabilityStatusBox;