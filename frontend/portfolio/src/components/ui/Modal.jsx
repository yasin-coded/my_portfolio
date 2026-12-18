import { useEffect, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { cn } from '../../utils/cn';
import { MacWindowTrafficLights } from './MacWindowTrafficLights';

export function Modal({
  isOpen,
  onClose,
  title,
  children,
  footer,
  className,
  maxWidth = 'max-w-md',
}) {
  const modalRef = useRef(null);
  const modalBodyRef = useRef(null);
  const previousActiveElement = useRef(null);
  const onCloseRef = useRef(onClose);

  useLayoutEffect(() => {
    if (!isOpen) return;
    modalBodyRef.current?.scrollTo(0, 0);
  }, [isOpen, title]);

  useEffect(() => {
    onCloseRef.current = onClose;
  });

  // Focus trap & focus return (only runs when isOpen changes)
  useEffect(() => {
    if (!isOpen) return;

    previousActiveElement.current = document.activeElement;

    const focusableElementsSelector =
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

    const timer = setTimeout(() => {
      if (modalRef.current && !modalRef.current.contains(document.activeElement)) {
        const firstField = modalRef.current.querySelector(
          'input:not([disabled]), textarea:not([disabled]), select:not([disabled])',
        );
        if (firstField) {
          firstField.focus();
        } else {
          const focusableElements = modalRef.current.querySelectorAll(focusableElementsSelector);
          if (focusableElements.length > 0) {
            focusableElements[0].focus();
          } else {
            modalRef.current.focus();
          }
        }
      }
    }, 20);

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onCloseRef.current?.();
        return;
      }

      if (e.key === 'Tab' && modalRef.current) {
        const focusable = Array.from(
          modalRef.current.querySelectorAll(focusableElementsSelector),
        ).filter((el) => !el.disabled && el.offsetParent !== null);

        if (focusable.length === 0) {
          e.preventDefault();
          return;
        }

        const first = focusable[0];
        const last = focusable[focusable.length - 1];

        if (e.shiftKey) {
          if (document.activeElement === first) {
            e.preventDefault();
            last.focus();
          }
        } else if (document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      clearTimeout(timer);
      window.removeEventListener('keydown', handleKeyDown);
      if (
        previousActiveElement.current &&
        typeof previousActiveElement.current.focus === 'function'
      ) {
        previousActiveElement.current.focus();
      }
    };
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-bg/80 backdrop-blur-sm animate-in fade-in duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget) onCloseRef.current?.();
      }}
      role="dialog"
      aria-modal="true"
    >
      <div
        ref={modalRef}
        tabIndex={-1}
        className={cn(
          'w-full bg-surface border border-border rounded-lg shadow-xl overflow-hidden flex flex-col max-h-[90vh] outline-none',
          maxWidth,
          className,
        )}
      >
        <div className="flex items-center justify-between px-4 py-3 bg-surface-2 border-b border-border select-none shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <MacWindowTrafficLights />
            {title ? (
              <h3 className="font-mono text-xs font-semibold text-text uppercase tracking-wider ml-2 truncate">
                {title}
              </h3>
            ) : null}
          </div>
          <button
            type="button"
            onClick={() => onCloseRef.current?.()}
            className="text-text-muted hover:text-text rounded p-1 transition-colors hover:bg-surface cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div
          ref={modalBodyRef}
          className="p-5 overflow-y-auto text-text text-sm flex-1"
        >
          {children}
        </div>

        {footer ? (
          <div className="px-5 py-3.5 bg-surface-2 border-t border-border flex items-center justify-end gap-2.5 shrink-0">
            {footer}
          </div>
        ) : null}
      </div>
    </div>,
    document.body,
  );
}

export default Modal;