import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Briefcase,
  GraduationCap,
  Terminal,
  MapPin,
  Calendar,
  ExternalLink,
  CheckCircle2,
  Code2,
  Award,
} from 'lucide-react';
import api from '../../api/axios';
import { Card, CardHeader, CardTitle, CardContent } from '../ui/Card';
import Badge from '../ui/Badge';
import Skeleton from '../ui/Skeleton';
import SkillGrid from './SkillGrid';
import CollapsibleBio from './CollapsibleBio';
import AnimatedPanel from '../ui/AnimatedPanel';
import {
  SectionKicker,
  SectionDescription,
  ShellHeading,
  SectionSubheading,
  ShellTabLabel,
  CmdPrompt,
  CmdKeyword,
  CmdString,
} from './TerminalSectionHeading';
import { formatDate, formatMonthYear } from '../../utils/formatDate';
import { parseIsAvailableForHire } from '../../utils/profileAvailability';
import { cn } from '../../utils/cn';

export function About() {
  const [activeTab, setActiveTab] = useState('experience');

  // ── Profile data query ──────────────────────────────────────────
  const { data: profile, isLoading: profileLoading } = useQuery({
    queryKey: ['profile'],
    queryFn: async () => {
      const res = await api.get('/profile/');
      return res.data;
    },
    staleTime: 1000 * 60 * 5,
  });

  // ── Experiences query ───────────────────────────────────────────
  const { data: experiences = [], isLoading: expLoading } = useQuery({
    queryKey: ['experiences'],
    queryFn: async () => {
      const res = await api.get('/experiences/');
      return Array.isArray(res.data) ? res.data : res.data?.results || [];
    },
    staleTime: 1000 * 60 * 5,
  });

  // ── Education query ─────────────────────────────────────────────
  const { data: education = [], isLoading: eduLoading } = useQuery({
    queryKey: ['education'],
    queryFn: async () => {
      const res = await api.get('/education/');
      return Array.isArray(res.data) ? res.data : res.data?.results || [];
    },
    staleTime: 1000 * 60 * 5,
  });

  const bioText = profile?.bio?.trim() || profile?.hero_pitch?.trim() || '';
  const yearsExp = profile?.years_of_experience ?? 0;
  const location = profile?.location?.trim() || '—';
  const isAvailable = profile ? parseIsAvailableForHire(profile.is_available_for_hire) : false;

  const educationEntries = education.filter(
    (e) => (e.entry_type || 'EDUCATION') === 'EDUCATION',
  );
  const certificationEntries = education.filter((e) => e.entry_type === 'CERTIFICATION');

  return (
    <section id="about" className="scroll-mt-20 py-20 border-t border-border/40">
      <div className="flex flex-col gap-12">
        {/* ── Section Title ──────────────────────────────────────── */}
        <div className="flex flex-col gap-2">
          <SectionKicker icon={Terminal} index="02" label="about_me" />
          <ShellHeading>
            <CmdKeyword>cat</CmdKeyword> <CmdString>bio.txt</CmdString>
          </ShellHeading>
          <SectionDescription>
            Developer background, skill breakdown, career journey and education.
          </SectionDescription>
        </div>

        {/* ── Bio & Highlights Card ──────────────────────────────── */}
        <Card className="border-border/80 bg-surface/90">
          <CardHeader className="pb-4">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-accent animate-pulse" />
              <CardTitle as="h3" className="text-base vk-section-title">
                <CmdString>bio.txt</CmdString>
              </CardTitle>
            </div>
          </CardHeader>
          <CardContent className="pt-4 flex flex-col gap-6">
            {profileLoading ? (
              <div className="space-y-3">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-5/6" />
                <Skeleton className="h-4 w-4/6" />
              </div>
            ) : bioText ? (
              <CollapsibleBio text={bioText} />
            ) : (
              <p className="font-mono text-sm text-text-muted">
                // add your bio in dashboard profile
              </p>
            )}

            {/* Quick Metrics Bar */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-border/60">
              <div className="vk-light-panel flex items-center gap-3 p-3 rounded-lg bg-surface-2/60 border border-border/50">
                <Briefcase className="w-5 h-5 text-accent shrink-0" />
                <div>
                  <p className="font-mono text-xs text-text-muted">Experience</p>
                  <p className="font-mono text-sm font-semibold text-text">{yearsExp}+ Years</p>
                </div>
              </div>

              <div className="vk-light-panel flex items-center gap-3 p-3 rounded-lg bg-surface-2/60 border border-border/50">
                <MapPin className="w-5 h-5 text-accent shrink-0" />
                <div>
                  <p className="font-mono text-xs text-text-muted">Location</p>
                  <p className="font-mono text-sm font-semibold text-text">{location}</p>
                </div>
              </div>

              <div
                className={cn(
                  'vk-light-panel flex items-center gap-3 p-3 rounded-lg border font-mono',
                  isAvailable ? 'vk-avail-panel--yes' : 'vk-avail-panel--no',
                )}
              >
                <CheckCircle2
                  className={cn(
                    'w-5 h-5 shrink-0',
                    isAvailable ? 'vk-avail-icon--yes' : 'vk-avail-icon--no',
                  )}
                />
                <div>
                  <p className="text-xs text-text-muted">Availability</p>
                  <p
                    className={cn(
                      'text-sm font-semibold',
                      isAvailable ? 'vk-avail-text--yes' : 'vk-avail-text--no',
                    )}
                  >
                    {isAvailable ? 'Open for Opportunities' : 'Not Available'}
                  </p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* ── Skills Breakdown ───────────────────────────────────── */}
        <div className="flex flex-col gap-6">
          <div className="flex items-center border-b border-border/60 pb-3">
            <SectionSubheading>
              <Code2 className="w-5 h-5 text-accent shrink-0" aria-hidden />
              <span>
                <CmdPrompt>$</CmdPrompt> <CmdKeyword>ls</CmdKeyword> <CmdString>skills/</CmdString>
              </span>
            </SectionSubheading>
          </div>

          <SkillGrid />
        </div>

        {/* ── Career Journey & Education Tabs ────────────────────── */}
        <div className="flex flex-col gap-6">
          <div className="flex items-center justify-between border-b border-border/60 pb-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setActiveTab('experience')}
                className={`font-mono text-sm sm:text-base font-bold pb-2 transition-colors relative ${
                  activeTab === 'experience'
                    ? 'text-accent border-b-2 border-accent -mb-[13px]'
                    : 'text-text-muted hover:text-text'
                }`}
              >
                <ShellTabLabel command="log" flag="--experience" />
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('education')}
                className={`font-mono text-sm sm:text-base font-bold pb-2 transition-colors relative ${
                  activeTab === 'education'
                    ? 'text-accent border-b-2 border-accent -mb-[13px]'
                    : 'text-text-muted hover:text-text'
                }`}
              >
                <ShellTabLabel command="log" flag="--education" />
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('certification')}
                className={`font-mono text-sm sm:text-base font-bold pb-2 transition-colors relative ${
                  activeTab === 'certification'
                    ? 'text-accent border-b-2 border-accent -mb-[13px]'
                    : 'text-text-muted hover:text-text'
                }`}
              >
                <ShellTabLabel command="log" flag="--certification" />
              </button>
            </div>
          </div>

          <AnimatedPanel key={activeTab}>
          {activeTab === 'experience' ? (
            expLoading ? (
              <div className="space-y-4">
                <Skeleton className="h-24 w-full rounded-lg" />
                <Skeleton className="h-24 w-full rounded-lg" />
              </div>
            ) : experiences.length === 0 ? (
              <div className="p-8 rounded-lg bg-surface border border-border text-center font-mono text-sm text-text-muted">
                // No experience entries found.
              </div>
            ) : (
              <div className="relative pl-6 sm:pl-8 border-l-2 border-accent/30 space-y-8 my-2">
                {experiences.map((exp) => (
                  <div key={exp.id} className="relative group">
                    {/* Node dot on timeline */}
                    <div className="absolute -left-[31px] sm:-left-[39px] top-1.5 w-3.5 h-3.5 rounded-full bg-surface border-2 border-accent group-hover:scale-125 transition-transform" />

                    <div className="vk-light-panel flex flex-col gap-2 p-4 sm:p-5 rounded-lg bg-surface/80 border border-border/70 hover:border-accent/40 transition-colors">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <h4 className="font-mono text-base font-bold text-text">{exp.role}</h4>
                          <span className="text-text-muted font-mono text-sm">@</span>
                          {exp.company_url ? (
                            <a
                              href={exp.company_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="font-mono text-sm font-semibold text-accent hover:underline inline-flex items-center gap-1"
                            >
                              <span>{exp.company}</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          ) : (
                            <span className="font-mono text-sm font-semibold text-accent">
                              {exp.company}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          {exp.employment_type && (
                            <Badge variant="outline" size="sm">
                              {exp.employment_type.replace('_', ' ')}
                            </Badge>
                          )}
                          <span className="font-mono text-xs text-text-muted flex items-center gap-1">
                            <Calendar className="w-3 h-3" />
                            {formatMonthYear(exp.start_date)} —{' '}
                            {exp.is_current ? (
                              <span className="text-success font-semibold">Present</span>
                            ) : (
                              formatMonthYear(exp.end_date)
                            )}
                          </span>
                        </div>
                      </div>

                      {exp.location && (
                        <p className="font-mono text-xs text-text-muted flex items-center gap-1">
                          <MapPin className="w-3 h-3" />
                          <span>{exp.location}</span>
                        </p>
                      )}

                      {exp.description && (
                        <p className="font-sans text-sm text-text/80 leading-relaxed whitespace-pre-line mt-1">
                          {exp.description}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : activeTab === 'certification' ? (
            eduLoading ? (
              <div className="space-y-4">
                <Skeleton className="h-24 w-full rounded-lg" />
                <Skeleton className="h-24 w-full rounded-lg" />
              </div>
            ) : certificationEntries.length === 0 ? (
              <div className="p-8 rounded-lg bg-surface border border-border text-center font-mono text-sm text-text-muted">
                // No certifications found.
              </div>
            ) : (
              <div className="relative pl-6 sm:pl-8 border-l-2 border-accent/30 space-y-8 my-2">
                {certificationEntries.map((edu) => (
                  <div key={edu.id} className="relative group">
                    <div className="absolute -left-[31px] sm:-left-[39px] top-1.5 w-3.5 h-3.5 rounded-full bg-surface border-2 border-accent group-hover:scale-125 transition-transform" />
                    <div className="vk-light-panel flex flex-col gap-2 p-4 sm:p-5 rounded-lg bg-surface/80 border border-border/70 hover:border-accent/40 transition-colors">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <Award className="w-4 h-4 text-accent shrink-0" />
                          <h4 className="font-mono text-base font-bold text-text truncate">
                            {edu.degree}
                          </h4>
                        </div>
                        <span className="font-mono text-xs text-text-muted flex items-center gap-1 shrink-0">
                          <Calendar className="w-3 h-3" />
                          {edu.start_year}
                          {edu.end_year ? ` — ${edu.end_year}` : ''}
                        </span>
                      </div>
                      <p className="font-mono text-sm text-accent font-semibold">{edu.institution}</p>
                      {edu.field_of_study ? (
                        <p className="font-mono text-xs text-text-muted">{edu.field_of_study}</p>
                      ) : null}
                      {edu.description ? (
                        <p className="font-sans text-sm text-text/80 leading-relaxed whitespace-pre-line mt-1">
                          {edu.description}
                        </p>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : eduLoading ? (
            <div className="space-y-4">
              <Skeleton className="h-24 w-full rounded-lg" />
              <Skeleton className="h-24 w-full rounded-lg" />
            </div>
          ) : educationEntries.length === 0 ? (
            <div className="p-8 rounded-lg bg-surface border border-border text-center font-mono text-sm text-text-muted">
              // No education records found.
            </div>
          ) : (
            <div className="relative pl-6 sm:pl-8 border-l-2 border-accent/30 space-y-8 my-2">
              {educationEntries.map((edu) => (
                <div key={edu.id} className="relative group">
                  {/* Node dot on timeline */}
                  <div className="absolute -left-[31px] sm:-left-[39px] top-1.5 w-3.5 h-3.5 rounded-full bg-surface border-2 border-accent group-hover:scale-125 transition-transform" />

                  <div className="vk-light-panel flex flex-col gap-2 p-4 sm:p-5 rounded-lg bg-surface/80 border border-border/70 hover:border-accent/40 transition-colors">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <GraduationCap className="w-4 h-4 text-accent shrink-0" />
                        <h4 className="font-mono text-base font-bold text-text">
                          {edu.degree} in {edu.field_of_study}
                        </h4>
                      </div>

                      <span className="font-mono text-xs text-text-muted flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        {edu.start_year} — {edu.end_year || 'Present'}
                      </span>
                    </div>

                    <p className="font-mono text-sm text-accent font-semibold">{edu.institution}</p>

                    {edu.grade && (
                      <p className="font-mono text-xs text-text-muted">
                        Grade / GPA: <span className="text-text font-medium">{edu.grade}</span>
                      </p>
                    )}

                    {edu.description && (
                      <p className="font-sans text-sm text-text/80 leading-relaxed whitespace-pre-line mt-1">
                        {edu.description}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
          </AnimatedPanel>
        </div>
      </div>
    </section>
  );
}

export default About;
