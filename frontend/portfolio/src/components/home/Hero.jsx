import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Terminal, User, FileText, MapPin } from 'lucide-react';
import { cn } from '../../utils/cn';
import api from '../../api/axios';
import Button from '../ui/Button';
import Skeleton from '../ui/Skeleton';
import { heroCtaClass } from '../../styles/heroCta';
import { parseIsAvailableForHire } from '../../utils/profileAvailability';
import { getProfileBootstrap } from '../../api/profileBootstrap';
import { optimizeCloudinaryUrl } from '../../utils/cloudinaryImage';
import MacWindowTrafficLights from '../ui/MacWindowTrafficLights';

/* ── Typing effect hook ──────────────────────────────────────────────── */
function useTypingEffect(lines, speed = 38) {
  const fullText = lines.join('\n');
  const [displayed, setDisplayed] = useState('');
  const [done, setDone] = useState(false);

  useEffect(() => {
    setDisplayed('');
    setDone(false);
    let i = 0;
    const id = setInterval(() => {
      i++;
      setDisplayed(fullText.slice(0, i));
      if (i >= fullText.length) { clearInterval(id); setDone(true); }
    }, speed);
    return () => clearInterval(id);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fullText]);

  return { displayed, done };
}

/* ── Code-window card ────────────────────────────────────────────────── */
function CodeWindow({ name, role, focus }) {
  const safeName = name ?? '';
  const safeRole = role ?? '';
  const focusBlock =
    focus.length > 0
      ? [
          '    focus = [',
          ...focus.map((f, i) => `        "${f}"${i < focus.length - 1 ? ',' : ''}`),
          '    ]',
        ]
      : ['    focus = []'];

  const lines = [
    'class Developer:',
    `    name  = "${safeName}"`,
    `    role  = "${safeRole}"`,
    ...focusBlock,
    'print(Developer())',
  ];

  const { displayed, done } = useTypingEffect(lines);
  const fullText = lines.join('\n');

  return (
    <div className="vk-code-window vk-light-panel w-full min-w-0 rounded-lg border border-border bg-surface overflow-hidden">
      {/* Window chrome */}
      <div className="flex items-center justify-between px-4 py-2.5 bg-surface-2 border-b border-border select-none">
        <MacWindowTrafficLights />
        <span className="vk-code-window-title font-mono text-xs">profile.py</span>
        <Terminal className="w-3.5 h-3.5 text-text-muted" />
      </div>

      {/* Code body — ghost layer matches final line layout (no extra padding below) */}
      <div className="vk-profile-code p-4 sm:p-5 font-mono text-xs sm:text-sm text-text leading-[1.45] overflow-x-auto max-w-full">
        <div className="relative">
          <div className="invisible select-none pointer-events-none" aria-hidden="true">
            <SyntaxHighlight text={fullText} />
          </div>
          <div
            className="absolute inset-0 overflow-hidden"
            aria-label="Developer profile code"
          >
            <span className="sr-only">{fullText}</span>
            <SyntaxHighlight text={displayed} showCursor={!done} />
          </div>
        </div>
      </div>
    </div>
  );
}

/* Very lightweight syntax colouring – no extra dependency */
function SyntaxHighlight({ text, showCursor = false }) {
  if (!text && !showCursor) return null;
  const lines = text ? text.split('\n') : [''];
  const lastIndex = lines.length - 1;

  return lines.map((line, li) => (
    <span key={li} className="block min-h-[1.45em] whitespace-pre">
      {line
        .split(
          /(\bclass\b|\bprint\b|\bDeveloper\b|\b(?:name|role|focus)\b|"[^"]*"|\[|\]|=|:)/g,
        )
        .filter((part) => part !== '')
        .map((part, pi) => {
          if (/^"/.test(part))
            return <span key={pi} className="vk-py-string">{part}</span>;
          if (part === 'class')
            return <span key={pi} className="vk-py-keyword">{part}</span>;
          if (part === 'print')
            return <span key={pi} className="vk-py-builtin">{part}</span>;
          if (part === 'Developer')
            return <span key={pi} className="vk-py-class">{part}</span>;
          if (/^(name|role|focus)$/.test(part))
            return <span key={pi} className="vk-py-attr">{part}</span>;
          if (/^[=\[\]:]$/.test(part))
            return <span key={pi} className="vk-py-punct">{part}</span>;
          return <span key={pi} className="vk-py-muted">{part}</span>;
        })}
      {showCursor && li === lastIndex ? (
        <span className="vk-py-cursor inline-block w-[0.55em] h-[1.1em] align-middle ml-px animate-blink" />
      ) : null}
    </span>
  ));
}

const PROFILE_TIME_ZONE = 'Asia/Dhaka';

function formatLocationTwoLines(location) {
  const trimmed = (location || '').trim();
  if (!trimmed) {
    return { line1: '—', line2: null };
  }
  const parts = trimmed
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length <= 1) {
    return { line1: (parts[0] || 'Dhaka').toUpperCase(), line2: null };
  }
  if (parts.length === 2) {
    return { line1: parts[0].toUpperCase(), line2: parts[1].toUpperCase() };
  }
  return {
    line1: parts.slice(0, -1).join(', ').toUpperCase(),
    line2: parts[parts.length - 1].toUpperCase(),
  };
}

function useProfileLocalTime(timeZone = PROFILE_TIME_ZONE) {
  const [stamp, setStamp] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setStamp(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  return new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(stamp);
}

/* ── Profile photo + info card (Tausif-style stack) ───────────────────── */
function ProfilePortrait({ src, bootstrapLcpUrl, name, location, openToWork }) {
  const { line1: locationLine1, line2: locationLine2 } = formatLocationTwoLines(location);
  const localTime = useProfileLocalTime();
  const portraitSrc = src
    ? optimizeCloudinaryUrl(src, { width: 640 })
    : bootstrapLcpUrl || null;

  return (
    <div className="w-full max-w-[min(100%,19rem)] sm:max-w-[min(100%,21rem)] lg:max-w-[23rem] flex flex-col items-center shrink-0 min-w-0">
      <h2 className="sr-only">{name}</h2>
      <div className="vk-hero-portrait-glow relative z-20 w-full aspect-square rounded-full">
        {portraitSrc ? (
          <img
            src={portraitSrc}
            alt={`${name} profile photo`}
            width={460}
            height={460}
            decoding="async"
            fetchPriority="high"
            className="w-full h-full rounded-full object-cover ring-2 ring-accent/90 ring-offset-2 ring-offset-bg"
          />
        ) : (
          <div className="w-full h-full rounded-full bg-surface-2 ring-2 ring-accent/50 ring-offset-2 ring-offset-bg flex flex-col items-center justify-center gap-3">
            <User className="w-20 h-20 text-accent/30" />
            <span className="font-mono text-xs text-text-muted text-center px-4">
              // add photo via dashboard profile
            </span>
          </div>
        )}
        <div
          className={cn(
            'vk-open-to-work-badge absolute bottom-3 right-0 sm:bottom-4 z-30 font-mono text-[10px] sm:text-[11px] px-2.5 py-1 rounded-full shadow-lg select-none whitespace-nowrap border',
            openToWork ? 'vk-open-to-work--true' : 'vk-open-to-work--false',
          )}
        >
          {openToWork ? 'open_to_work = True' : 'open_to_work = False'}
          <span className="sr-only">
            {openToWork ? 'Available for work' : 'Not available for work'}
          </span>
        </div>
      </div>

      <div
        className="vk-hero-info-card vk-glass-panel vk-light-panel mt-6 sm:mt-7 w-full max-w-full rounded-2xl border border-accent/35 px-5 py-4 sm:px-6 sm:py-4 ring-1 ring-accent/40 flex items-center justify-between gap-4 text-left"
      >
        <div className="flex min-w-0 flex-1 items-center gap-2.5 pr-2">
          <MapPin
            className="h-4 w-4 shrink-0 text-accent sm:h-[1.125rem] sm:w-[1.125rem]"
            aria-hidden="true"
          />
          <div className="min-w-0">
            {locationLine2 ? (
              <>
                <p className="font-vk-display text-sm sm:text-base leading-tight text-text/85 uppercase">
                  {locationLine1}
                </p>
                <p className="font-vk-display mt-0.5 text-lg sm:text-xl leading-tight text-text uppercase">
                  {locationLine2}
                </p>
              </>
            ) : (
              <p className="font-vk-display text-lg sm:text-xl leading-tight text-text uppercase">
                {locationLine1}
              </p>
            )}
          </div>
        </div>
        <div className="flex shrink-0 flex-col justify-center text-right self-center">
          <p className="font-sans text-[10px] font-light text-text-muted uppercase tracking-[0.2em] leading-none mb-1">
            my time
          </p>
          <p className="font-vk-display text-xl sm:text-2xl leading-none text-text tabular-nums whitespace-nowrap">
            {localTime}
          </p>
        </div>
      </div>
    </div>
  );
}

/* ── Main Hero section ───────────────────────────────────────────────── */
export function Hero() {
  const [bootstrapLcpUrl, setBootstrapLcpUrl] = useState(null);

  useEffect(() => {
    let cancelled = false;
    getProfileBootstrap().then((data) => {
      if (!cancelled && data?.avatar_lcp_url) {
        setBootstrapLcpUrl(data.avatar_lcp_url);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const { data: apiProfile, isLoading: profileLoading } = useQuery({
    queryKey: ['profile'],
    queryFn: async () => { const r = await api.get('/profile/'); return r.data; },
    staleTime: 1000 * 60 * 10,
  });

  const typedRoles = Array.isArray(apiProfile?.typed_roles)
    ? apiProfile.typed_roles.filter((r) => typeof r === 'string' && r.trim())
    : [];

  const p = {
    name: apiProfile?.full_name?.trim() || '',
    role: apiProfile?.headline?.trim() || '',
    focus: typedRoles,
    description: apiProfile?.hero_pitch?.trim() || apiProfile?.bio?.trim() || '',
    photo: apiProfile?.avatar || null,
    openToWork: apiProfile ? parseIsAvailableForHire(apiProfile.is_available_for_hire) : false,
    location: apiProfile?.location?.trim() || '',
    resumeUrl: apiProfile?.resume || null,
  };

  const scrollTo = (id) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });

  return (
    <section
      id="home"
      className="scroll-mt-20 min-h-[calc(100vh-4rem)] flex items-center py-20 lg:py-24"
    >
      <div className="w-full grid lg:grid-cols-2 gap-12 lg:gap-16 items-center min-w-0">

        {/* ── Left column ── */}
        <div className="flex flex-col gap-8 order-2 lg:order-1 min-w-0">
          {profileLoading ? (
            <Skeleton className="h-52 w-full rounded-lg" />
          ) : (
            <CodeWindow name={p.name} role={p.role} focus={p.focus} />
          )}

          {/* Headline + description + CTAs */}
          <div className="flex flex-col gap-5 animate-fade-up" style={{ animationDelay: '0.3s' }}>
            <div>
              <p className="font-mono text-xs text-accent mb-2 tracking-widest uppercase">
                // Hello, I&rsquo;m
              </p>
              {profileLoading ? (
                <>
                  <Skeleton className="h-9 w-56 mb-2" />
                  <Skeleton className="h-9 w-40" />
                </>
              ) : (
                <h1 className="font-mono text-3xl sm:text-4xl font-bold text-text leading-tight tracking-tight">
                  {p.name || '—'}
                  <br />
                  <span className="text-accent">{p.role || '—'}</span>
                </h1>
              )}
            </div>

            {profileLoading ? (
              <Skeleton className="h-16 w-full max-w-md" />
            ) : p.description ? (
              <p className="text-text-muted text-base leading-relaxed max-w-md font-sans">
                {p.description}
              </p>
            ) : null}

            <div className="flex flex-wrap gap-3">
              <Button
                variant="primary"
                size="md"
                className={heroCtaClass}
                onClick={() => scrollTo('projects')}
              >
                run(projects)
              </Button>
              <Button
                variant="primary"
                size="md"
                className={heroCtaClass}
                onClick={() => scrollTo('blog')}
              >
                read(blog)
              </Button>
              {p.resumeUrl ? (
                <a href={p.resumeUrl} download target="_blank" rel="noopener noreferrer" className="inline-flex">
                  <Button
                    variant="primary"
                    size="md"
                    type="button"
                    leftIcon={<FileText className="w-4 h-4" />}
                    className={heroCtaClass}
                  >
                    view(resume)
                  </Button>
                </a>
              ) : null}
            </div>
          </div>
        </div>

        {/* ── Right column ── */}
        <div className="flex justify-center order-1 lg:order-2 animate-fade-up w-full">
          <ProfilePortrait
            src={p.photo}
            bootstrapLcpUrl={bootstrapLcpUrl}
            name={p.name}
            location={p.location}
            openToWork={p.openToWork}
          />
        </div>
      </div>
    </section>
  );
}

export default Hero;
