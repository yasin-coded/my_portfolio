import { lazy } from 'react';
import PageContainer from '../components/layout/PageContainer';
import Hero from '../components/home/Hero';
import ErrorBoundary from '../components/ui/ErrorBoundary';
import {
  DeferredHomeSection,
  BelowFoldSectionPlaceholder,
} from '../components/home/DeferredHomeSection';

const About = lazy(() => import('../components/home/About'));
const GitHubContributions = lazy(() => import('../components/home/GitHubContributions'));
const Projects = lazy(() => import('../components/home/Projects'));
const Blog = lazy(() => import('../components/home/Blog'));
const Contact = lazy(() => import('../components/home/Contact'));

const SECTION_PLACEHOLDER = <BelowFoldSectionPlaceholder />;

export function HomePage() {
  return (
    <PageContainer as="main" className="py-0 min-w-0">
      <ErrorBoundary>
        <Hero />
      </ErrorBoundary>

      <DeferredHomeSection
        sectionId="about"
        minHeight={420}
        fallback={SECTION_PLACEHOLDER}
      >
        <About />
      </DeferredHomeSection>

      <DeferredHomeSection
        sectionId="contributions"
        minHeight={200}
        fallback={SECTION_PLACEHOLDER}
      >
        <GitHubContributions />
      </DeferredHomeSection>

      <DeferredHomeSection
        sectionId="projects"
        minHeight={520}
        fallback={SECTION_PLACEHOLDER}
      >
        <Projects />
      </DeferredHomeSection>

      <DeferredHomeSection
        sectionId="blog"
        minHeight={520}
        fallback={SECTION_PLACEHOLDER}
      >
        <Blog />
      </DeferredHomeSection>

      <DeferredHomeSection
        sectionId="contact"
        minHeight={400}
        fallback={SECTION_PLACEHOLDER}
      >
        <Contact />
      </DeferredHomeSection>
    </PageContainer>
  );
}

export default HomePage;