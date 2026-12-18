import { useId, useRef, useState } from 'react';
import { Search } from 'lucide-react';
import { cn } from '../../utils/cn';

/**
 * Compact search control: square icon chip expands on hover, click, or focus.
 */
export function ExpandableSearchField({
  value,
  onChange,
  placeholder,
  searchLabel,
  className,
}) {
  const inputId = useId();
  const inputRef = useRef(null);
  const rootRef = useRef(null);
  const [active, setActive] = useState(false);

  const expanded = active || value.length > 0;

  const open = () => {
    setActive(true);
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  const tryClose = () => {
    if (value.length > 0) return;
    if (inputRef.current === document.activeElement) return;
    setActive(false);
  };

  return (
    <div
      ref={rootRef}
      className={cn(
        'relative shrink-0 self-end md:self-auto h-[2.375rem]',
        'transition-[width] duration-300 ease-out motion-reduce:transition-none',
        expanded ? 'w-full md:w-72' : 'w-[2.375rem]',
        className,
      )}
      onMouseEnter={() => setActive(true)}
      onMouseLeave={tryClose}
      onFocusOut={(event) => {
        if (rootRef.current?.contains(event.relatedTarget)) return;
        tryClose();
      }}
    >
      <div
        className={cn(
          'absolute inset-0 rounded-md border border-border/80 bg-surface-2/60 overflow-hidden',
          'transition-colors duration-200',
          expanded && 'border-accent/50 bg-surface-2',
        )}
      >
        <Search
          className={cn(
            'absolute top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted pointer-events-none',
            'transition-[left] duration-300 ease-out motion-reduce:transition-none',
            expanded ? 'left-3 translate-x-0' : 'left-1/2 -translate-x-1/2',
          )}
          aria-hidden
        />
        <input
          id={inputId}
          ref={inputRef}
          type="search"
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          aria-label={searchLabel || placeholder}
          onFocus={() => setActive(true)}
          className={cn(
            'h-full w-full bg-transparent font-mono text-xs text-text placeholder:text-text-muted/60',
            'focus:outline-none transition-opacity duration-200 motion-reduce:transition-none',
            expanded ? 'opacity-100 pl-9 pr-3' : 'opacity-0 pointer-events-none',
          )}
        />
      </div>

      {!expanded ? (
        <button
          type="button"
          className="absolute inset-0 z-[1] rounded-md cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
          aria-label={searchLabel || 'Open search'}
          aria-expanded={false}
          aria-controls={inputId}
          onClick={open}
        />
      ) : (
        <span className="sr-only" aria-live="polite">
          Search expanded
        </span>
      )}
    </div>
  );
}

export default ExpandableSearchField;