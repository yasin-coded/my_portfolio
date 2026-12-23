import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Github } from 'lucide-react';
import {
  GITHUB_CONTRIBUTIONS_API,
  GITHUB_CONTRIBUTIONS_USERNAME,
  buildContributionWeeks,
  formatContributionTitle,
} from '../../utils/githubContributions';
import { Card, CardContent } from '../ui/Card';
import Skeleton from '../ui/Skeleton';
import {
  SectionKicker,
  SectionDescription,
  ShellHeading,
  CmdKeyword,
  CmdString,
} from './TerminalSectionHeading';
import { cn } from '../../utils/cn';

async function fetchContributions() {
  const res = await fetch(GITHUB_CONTRIBUTIONS_API, {
    credentials: 'omit',
    headers: { Accept: 'application/json' },
  });
  if (res.status === 429) {
    const err = new Error('GitHub contribution data rate-limited. Try again later.');
    err.code = 'RATE_LIMIT';
    throw err;
  }
  if (!res.ok) {
    const err = new Error(`Contribution feed unavailable (${res.status}).`);
    err.code = 'HTTP';
    throw err;
  }
  const data = await res.json();
  if (!Array.isArray(data?.contributions)) {
    throw new Error('Unexpected contribution feed shape.');
  }
  return data.contributions;
}

function GraphSkeleton() {
  return (
    <div className="space-y-3" aria-hidden>
      <Skeleton className="h-4 w-40" />
      <Skeleton className="h-[120px] w-full max-w-3xl" />
    </div>
  );
}

export function GitHubContributions() {
  const { data, isLoading, isError, error, isFetching } = useQuery({
    queryKey: ['github-contributions', GITHUB_CONTRIBUTIONS_USERNAME],
    queryFn: fetchContributions,
    staleTime: 1000 * 60 * 30,
    retry: (failureCount, err) => err?.code !== 'RATE_LIMIT' && failureCount < 2,
  });

  const grid = useMemo(
    () => (data ? buildContributionWeeks(data) : null),
    [data],
  );

  const total = useMemo(
    () => (data ? data.reduce((sum, d) => sum + (d.count || 0), 0) : 0),
    [data],
  );

  return (
    <section
      id="contributions"
      className="scroll-mt-20 py-16 border-t border-border/40"
      aria-labelledby="contributions-heading"
    >
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <SectionKicker icon={Github} index="—" label="github_activity" />
          <ShellHeading>
            <CmdKeyword>git</CmdKeyword>{' '}
            <CmdString>{`log --graph --author=${GITHUB_CONTRIBUTIONS_USERNAME}`}</CmdString>
          </ShellHeading>
          <SectionDescription>
            Live contribution activity from{' '}
            <a
              href={`https://github.com/${GITHUB_CONTRIBUTIONS_USERNAME}`}
              className="text-accent hover:text-accent-hover underline-offset-2 hover:underline font-mono text-sm"
              target="_blank"
              rel="noopener noreferrer"
            >
              @{GITHUB_CONTRIBUTIONS_USERNAME}
            </a>
            .
          </SectionDescription>
        </div>

        <Card className="border-border/80 bg-surface/90 overflow-hidden">
          <CardContent className="pt-6 pb-5 px-4 sm:px-6">
            {isLoading && <GraphSkeleton />}

            {!isLoading && isError && (
              <p className="font-mono text-sm text-text-muted" role="status">
                // {error?.message || 'Could not load contribution graph.'}
              </p>
            )}

            {!isLoading && !isError && grid && (
              <div className="flex flex-col gap-3">
                <p className="font-mono text-xs text-text-muted">
                  {total.toLocaleString()} contributions in the last year
                  {isFetching ? ' · refreshing…' : ''}
                </p>
                <div className="w-full overflow-x-auto pb-1 -mx-1 px-1">
                  <HeatmapGrid grid={grid} />
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </section>
  );
}

function HeatmapGrid({ grid }) {
  const { weeks, monthLabels, weekdayLabels } = grid;
  const labelRows = [1, 3, 5];

  return (
    <div className="inline-flex flex-col gap-1 min-w-min">
      <div className="flex gap-[3px] pl-9 sm:pl-10 mb-1">
        {monthLabels.map((label, wi) => (
          <span
            key={`m-${wi}`}
            className="w-[11px] sm:w-[12px] flex-shrink-0 font-mono text-[10px] text-text-muted leading-none overflow-visible whitespace-nowrap"
            aria-hidden
          >
            {label}
          </span>
        ))}
      </div>
      <div className="flex gap-[3px]">
        <div className="flex flex-col gap-[3px] pr-1.5 text-[9px] sm:text-[10px] font-mono text-text-muted w-8 sm:w-9 flex-shrink-0">
          {weekdayLabels.map((name, row) => (
            <span
              key={name}
              className="h-[11px] sm:h-[12px] leading-[11px] sm:leading-[12px]"
              aria-hidden
            >
              {labelRows.includes(row) ? name : ''}
            </span>
          ))}
        </div>
        <div className="flex gap-[3px]" role="grid" aria-label="GitHub contribution heatmap">
          {weeks.map((week, wi) => (
            <div key={`w-${wi}`} className="flex flex-col gap-[3px]" role="row">
              {week.map((day) => (
                <span
                  key={day.date}
                  role="gridcell"
                  title={formatContributionTitle(day)}
                  data-level={Math.min(4, Math.max(0, day.level ?? 0))}
                  className={cn(
                    'vk-contrib-cell rounded-[2px] w-[11px] h-[11px] sm:w-[12px] sm:h-[12px]',
                    'border border-border/40',
                  )}
                />
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className="flex items-center justify-end gap-1.5 pt-2 font-mono text-[10px] text-text-muted">
        <span>Less</span>
        {[0, 1, 2, 3, 4].map((level) => (
          <span
            key={level}
            data-level={level}
            className="vk-contrib-cell w-[11px] h-[11px] sm:w-[12px] sm:h-[12px] rounded-[2px] border border-border/40"
            aria-hidden
          />
        ))}
        <span>More</span>
      </div>
    </div>
  );
}

export default GitHubContributions;