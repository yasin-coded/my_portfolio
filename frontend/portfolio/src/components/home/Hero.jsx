import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Terminal, User, BadgeCheck, CircleX, FileText } from 'lucide-react';
import api from '../../api/axios';
import localProfile from '../../data/profile.js';
import Button from '../ui/Button';
import { heroCtaClass } from '../../styles/heroCta';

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
  const lines = [
    `class Developer:`,
    `    name  = "${name}"`,
    `    role  = "${role}"`,
    `    focus = [`,
    ...focus.map((f, i) => `        "${f}"${i < focus.length - 1 ? ',' : ''}`),
    `    ]`,
    `print(Developer())`,
  ];

  const { displayed, done } = useTypingEffect(lines);
  const fullText = lines.join('\n');

  return (
    <div className="vk-light-panel w-full min-w-0 rounded-lg border border-border bg-surface shadow-lg overflow-hidden">
      {/* Window chrome */}
      <div className="flex items-center justify-between px-4 py-2.5 bg-surface-2 border-b border-border select-none">
        <div className="flex gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-danger/80" />
          <span className="w-2.5 h-2.5 rounded-full bg-warning/80" />
          <span className="w-2.5 h-2.5 rounded-full bg-success/80" />
        </div>
        <span className="font-mono text-xs text-text-muted">profile.py</span>
        <Terminal className="w-3.5 h-3.5 text-text-muted" />
      </div>

      {/* Code body — ghost layer matches final line layout (no extra padding below) */}
      <div className="p-5 font-mono text-[13px] sm:text-sm text-text leading-[1.45]">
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
        .split(/(\b(?:class|print|Developer)\b|"[^"]*"|\[|\]|=|:)/g)
        .filter((part) => part !== '')
        .map((part, pi) => {
          if (/^"/.test(part))
            return <span key={pi} className="text-success">{part}</span>;
          if (/^(class|print|Developer)$/.test(part))
            return <span key={pi} className="text-accent font-semibold">{part}</span>;
          if (/^(name|role|focus)$/.test(part))
            return <span key={pi} className="text-text">{part}</span>;
          if (/^[=\[\]:]$/.test(part))
            return <span key={pi} className="text-warning">{part}</span>;
          return <span key={pi} className="text-text-muted">{part}</span>;
        })}
      {showCursor && li === lastIndex ? (
        <span className="inline-block w-[0.55em] h-[1.1em] bg-accent align-middle ml-px animate-blink" />
      ) : null}
    </span>
  ));
}

function formatLocationLine(location) {
  const base = (location || 'Dhaka, Bangladesh').trim();
  return `${base.toUpperCase()} · UTC+6`;
}

/* ── Profile photo + info card (Tausif-style stack) ───────────────────── */
function ProfilePortrait({ src, name, location, openToWork }) {
  const locationLine = formatLocationLine(location);

  return (
    <div className="w-full max-w-[19rem] sm:max-w-[21rem] lg:max-w-[23rem] flex flex-col items-center shrink-0">
      <h2 className="sr-only">{name}</h2>
      <div className="relative z-20 w-full aspect-square shadow-[0_0_90px_12px] shadow-accent/30 rounded-full">
        {src ? (
          <img
            src={src}
            alt={`${name} profile photo`}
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
          className={`absolute bottom-3 right-3 sm:bottom-4 sm:right-4 z-30 flex items-center justify-center w-10 h-10 sm:w-11 sm:h-11 rounded-full border-[3px] border-bg shadow-lg ${
            openToWork ? 'bg-success text-bg' : 'bg-danger text-bg'
          }`}
          title={openToWork ? 'Available for work' : 'Not available for work'}
        >
          {openToWork ? (
            <BadgeCheck className="w-5 h-5" strokeWidth={2.25} aria-hidden />
          ) : (
            <CircleX className="w-5 h-5" strokeWidth={2.25} aria-hidden />
          )}
          <span className="sr-only">
            {openToWork ? 'Available for work' : 'Not available for work'}
          </span>
        </div>
      </div>

      <div className="vk-light-panel mt-6 sm:mt-7 w-[calc(100%+2.5rem)] sm:w-[calc(100%+3.5rem)] max-w-[min(100vw-2rem,28rem)] sm:max-w-[30rem] rounded-2xl border border-border/50 bg-surface/75 backdrop-blur-md px-5 py-4 sm:px-6 sm:py-5 flex items-center justify-between gap-4">
        <div className="min-w-0 flex-1 text-left">
          <p className="font-sans text-lg sm:text-xl font-bold text-text leading-tight truncate">
            {name}
          </p>
          <p className="font-sans text-[11px] sm:text-xs text-text-muted uppercase tracking-[0.14em] mt-1.5 leading-snug">
            {locationLine}
          </p>
        </div>
        {openToWork ? (
          <span className="shrink-0 rounded-full border border-accent/80 px-4 py-1.5 font-sans text-xs font-medium text-accent">
            Remote
          </span>
        ) : null}
      </div>
    </div>
  );
}

/* ── Main Hero section ───────────────────────────────────────────────── */
export function Hero() {
  const { data: apiProfile } = useQuery({
    queryKey: ['profile'],
    queryFn: async () => { const r = await api.get('/profile/'); return r.data; },
    staleTime: 1000 * 60 * 10,
  });

  // Merge: API wins over local fallback
  const p = {
    name:       apiProfile?.full_name   ?? localProfile.name,
    role:       apiProfile?.headline    ?? localProfile.role,
    focus:      localProfile.focus,           // only in local file
    description:apiProfile?.hero_pitch  ?? localProfile.description,
    photo:      apiProfile?.avatar      ?? localProfile.photo,
    openToWork: apiProfile?.is_available_for_hire ?? localProfile.openToWork,
    location: apiProfile?.location ?? 'Dhaka, Bangladesh',
    resumeUrl: apiProfile?.resume ? apiProfile.resume : null,
  };

  const scrollTo = (id) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });

  return (
    <section
      id="home"
      className="scroll-mt-20 min-h-[calc(100vh-4rem)] flex items-center py-20 lg:py-24"
    >
      <div className="w-full grid lg:grid-cols-2 gap-12 lg:gap-16 items-center">

        {/* ── Left column ── */}
        <div className="flex flex-col gap-8 order-2 lg:order-1">
          <CodeWindow name={p.name} role={p.role} focus={p.focus} />

          {/* Headline + description + CTAs */}
          <div className="flex flex-col gap-5 animate-fade-up" style={{ animationDelay: '0.3s' }}>
            <div>
              <p className="font-mono text-xs text-accent mb-2 tracking-widest uppercase">
                // Hello, I&rsquo;m
              </p>
              <h1 className="font-mono text-3xl sm:text-4xl font-bold text-text leading-tight tracking-tight">
                {p.name}
                <br />
                <span className="text-accent">{p.role}</span>
              </h1>
            </div>

            <p className="text-text-muted text-base leading-relaxed max-w-md font-sans">
              {p.description}
            </p>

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
                    download(cv)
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
