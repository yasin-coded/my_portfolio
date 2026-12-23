/** Public GitHub contribution heatmap helpers (no token). */

export const GITHUB_CONTRIBUTIONS_USERNAME = 'yasin-coded';
export const GITHUB_CONTRIBUTIONS_API = `https://github-contributions-api.jogruber.de/v4/${GITHUB_CONTRIBUTIONS_USERNAME}?y=last`;

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function toDateKey(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseDay(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/**
 * GitHub-style grid: columns = weeks (Sun–Sat), rows = 7 weekdays.
 */
export function buildContributionWeeks(contributions) {
  if (!contributions?.length) return { weeks: [], monthLabels: [] };

  const byDate = new Map(contributions.map((c) => [c.date, c]));
  const sorted = [...contributions].sort((a, b) => a.date.localeCompare(b.date));
  const start = parseDay(sorted[0].date);
  const end = parseDay(sorted[sorted.length - 1].date);

  const gridStart = new Date(start);
  gridStart.setDate(gridStart.getDate() - gridStart.getDay());

  const weeks = [];
  const monthLabels = [];
  const cursor = new Date(gridStart);

  while (cursor <= end || weeks.length < 53) {
    const week = [];
    let monthLabel = '';

    for (let day = 0; day < 7; day += 1) {
      const key = toDateKey(cursor);
      if (day === 0) {
        const month = cursor.getMonth();
        const prevWeek = weeks[weeks.length - 1];
        const prevMonth = prevWeek?.[0]?.date ? parseDay(prevWeek[0].date).getMonth() : -1;
        if (month !== prevMonth) {
          monthLabel = MONTH_SHORT[month];
        }
      }
      week.push(byDate.get(key) || { date: key, count: 0, level: 0 });
      cursor.setDate(cursor.getDate() + 1);
    }

    weeks.push(week);
    monthLabels.push(monthLabel);

    if (cursor > end && weeks.length >= 52) break;
  }

  return { weeks, monthLabels, weekdayLabels: WEEKDAY_SHORT };
}

export function formatContributionTitle(day) {
  if (!day?.date) return 'No contributions';
  const count = day.count ?? 0;
  const noun = count === 1 ? 'contribution' : 'contributions';
  return `${count} ${noun} on ${day.date}`;
}