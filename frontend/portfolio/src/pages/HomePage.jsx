import { lazy, Suspense } from 'react';
import PageContainer from '../components/layout/PageContainer';
import Hero from '../components/home/Hero';
import ErrorBoundary from '../components/ui/ErrorBoundary';
import Skeleton from '../components/ui/Skeleton';

const About = lazy(() => import('../components/home/About'));
const Projects = lazy(() => import('../components/home/Projects'));
const Blog = lazy(() => import('../components/home/Blog'));
const Contact = lazy(() => import('../components/home/Contact'));

function BelowFoldFallback() {
  return (
    <div className="py-20 border-t border-border/40 space-y-4" aria-hidden>
      <Skeleton className="h-8 w-48" />
      <Skeleton className="h-32 w-full max-w-2xl" />
    </div>
  );
}

export function HomePage() {
  return (
    <PageContainer as="main" className="py-0 min-w-0">
      <ErrorBoundary>
        <Hero />
      </ErrorBoundary>
      <ErrorBoundary>
        <Suspense fallback={<BelowFoldFallback />}>
          <About />
          <Projects />
          <Blog />
          <Contact />
        </Suspense>
      </ErrorBoundary>
    </PageContainer>
  );
}

export default HomePage;