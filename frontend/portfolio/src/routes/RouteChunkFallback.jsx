import { Loader2 } from 'lucide-react';
import Skeleton from '../components/ui/Skeleton';

/** Full-screen fallback while dashboard shell chunk loads (after auth). */
export function DashboardShellFallback() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-bg text-text p-4">
      <div className="flex flex-col items-center gap-3">
        <Loader2 className="w-8 h-8 animate-spin text-accent" aria-hidden />
        <p className="font-mono text-sm text-text-muted">$ loading_dashboard...</p>
      </div>
    </div>
  );
}

/** In-layout fallback while a dashboard page chunk loads. */
export function DashboardOutletFallback() {
  return (
    <div className="space-y-4" aria-busy="true" aria-live="polite">
      <Skeleton className="h-8 w-56" />
      <Skeleton className="h-40 w-full" />
      <Skeleton className="h-40 w-full max-w-3xl" />
    </div>
  );
}

/** Fallback for lazy public detail routes (blog / project). */
export function PublicDetailFallback() {
  return (
    <div className="py-12 space-y-4 max-w-3xl mx-auto px-4" aria-busy="true" aria-live="polite">
      <Skeleton className="h-10 w-3/4" />
      <Skeleton className="h-6 w-full" />
      <Skeleton className="h-6 w-5/6" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}