import { cn } from '../../utils/cn';

/**
 * Remount with `key` on the parent to replay enter animation (tabs, pagination).
 */
export function AnimatedPanel({ children, className }) {
  return (
    <div className={cn('animate-fade-up motion-reduce:animate-none', className)}>
      {children}
    </div>
  );
}

export default AnimatedPanel;