import { Suspense } from 'react';
import { NavLink, Link, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  FileText,
  FolderGit2,
  Wrench,
  GraduationCap,
  Tags,
  MessageSquare,
  Mail,
  User,
  UserCog,
  Briefcase,
  LogOut,
  Home,
  Sun,
  Moon,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import api from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useDashboardStats } from '../../hooks/useDashboardData';
import { cn } from '../../utils/cn';
import Button from '../ui/Button';
import { OWNER_LOGIN_PATH } from '../../routes/routePaths';
import DashboardMobileBottomNav from './DashboardMobileBottomNav';
import { DashboardOutletFallback } from '../../routes/RouteChunkFallback';

export function DashboardLayout() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const { data: stats } = useDashboardStats();
  const { data: profile } = useQuery({
    queryKey: ['profile'],
    queryFn: async () => { const r = await api.get('/profile/'); return r.data; },
    staleTime: 1000 * 60 * 10,
  });
  const shellUser =
    profile?.logo_text?.trim() || user?.username || 'owner';

  const handleLogout = async () => {
    await logout();
    navigate(OWNER_LOGIN_PATH);
  };

  const menuItems = [
    { to: '/dashboard', label: 'Overview', shortLabel: 'Home', icon: LayoutDashboard, end: true },
    { to: '/dashboard/posts', label: 'Posts', shortLabel: 'Posts', icon: FileText },
    { to: '/dashboard/projects', label: 'Projects', shortLabel: 'Proj', icon: FolderGit2 },
    { to: '/dashboard/skills', label: 'Skills', shortLabel: 'Skills', icon: Wrench },
    { to: '/dashboard/experience', label: 'Experience', shortLabel: 'Exp', icon: GraduationCap },
    { to: '/dashboard/taxonomy', label: 'Taxonomy', shortLabel: 'Tags', icon: Tags },
    {
      to: '/dashboard/comments',
      label: 'Comments',
      shortLabel: 'Cmnt',
      icon: MessageSquare,
      badge: stats?.pending_comments > 0 ? stats.pending_comments : null,
      badgeColor: 'bg-warning text-bg',
    },
    {
      to: '/dashboard/messages',
      label: 'Messages',
      shortLabel: 'Mail',
      icon: Mail,
      badge: stats?.unread_messages > 0 ? stats.unread_messages : null,
      badgeColor: 'bg-accent text-on-accent',
    },
    { to: '/dashboard/profile', label: 'Profile', shortLabel: 'Prof', icon: User },
    { to: '/dashboard/availability', label: 'Availability', shortLabel: 'Avail', icon: Briefcase },
    { to: '/dashboard/account', label: 'Account Settings', shortLabel: 'Acct', icon: UserCog },
  ];

  const primaryMobileTo = new Set([
    '/dashboard',
    '/dashboard/posts',
    '/dashboard/projects',
    '/dashboard/messages',
  ]);
  const primaryItems = menuItems.filter((item) => primaryMobileTo.has(item.to));
  const overflowItems = menuItems.filter((item) => !primaryMobileTo.has(item.to));

  return (
    <div className="min-h-screen bg-bg text-text flex flex-col md:flex-row transition-colors duration-200 min-w-0">
      {/* Sidebar Navigation */}
      <aside className="w-full md:w-64 bg-surface border-r border-border flex flex-col shrink-0">
        {/* Sidebar Header */}
        <div className="p-4 border-b border-border flex items-center justify-between">
          <Link
            to="/"
            className="flex items-center gap-2 hover:opacity-80 transition-opacity"
            title="Go to website home page"
          >
            <span className="w-2.5 h-2.5 rounded-full bg-accent animate-pulse" />
            <span className="font-mono text-sm font-bold text-text">
              root@{shellUser}
            </span>
          </Link>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={toggleTheme}
              className="p-1.5 rounded hover:bg-surface-2 text-text-muted hover:text-text border border-border/60 transition-colors min-h-[34px] min-w-[34px] flex items-center justify-center"
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
              title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-warning" />
              ) : (
                <Moon className="w-4 h-4 text-accent" />
              )}
            </button>
            <NavLink
              to="/"
              className="p-1.5 rounded hover:bg-surface-2 text-text-muted hover:text-text transition-colors border border-transparent"
              title="View Live Site"
            >
              <Home className="w-4 h-4" />
            </NavLink>
            <button
              type="button"
              onClick={handleLogout}
              className="vk-exit-terminal p-1.5 rounded transition-colors md:hidden border border-transparent"
              title="Exit Terminal"
            >
              <LogOut className="w-4 h-4" aria-hidden />
            </button>
          </div>
        </div>

        {/* User bar */}
        <div className="px-4 py-3 bg-surface-2/60 border-b border-border/60 font-mono text-xs text-text-muted flex items-center justify-between">
          <span>// superuser</span>
          <span className="text-accent font-semibold">{user?.username || 'admin'}</span>
        </div>

        {/* Nav Items — desktop sidebar only */}
        <nav className="hidden md:flex flex-1 p-3 flex-col gap-1 overflow-y-auto min-w-0">
          {menuItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    'flex items-center justify-between px-3 py-2 rounded-md font-mono text-xs transition-colors min-h-[38px] gap-2 min-w-0',
                    isActive
                      ? 'bg-accent text-on-accent font-semibold'
                      : 'text-text-muted hover:bg-surface-2 hover:text-text'
                  )
                }
              >
                <div className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </div>
                {item.badge !== null && (
                  <span
                    className={cn(
                      'px-1.5 py-0.5 rounded-full font-mono text-[10px] font-bold leading-none shrink-0',
                      item.badgeColor
                    )}
                  >
                    {item.badge}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>

        {/* Logout CTA Desktop */}
        <div className="p-3 border-t border-border mt-auto hidden md:block">
          <Button
            variant="ghost"
            size="sm"
            onClick={handleLogout}
            leftIcon={<LogOut className="w-4 h-4" aria-hidden />}
            className="vk-exit-terminal w-full justify-start"
          >
            Exit Terminal
          </Button>
        </div>
      </aside>

      {/* Main Dashboard Content Area */}
      <main
        data-dashboard-scroll-root
        className="flex-1 flex flex-col min-w-0 overflow-y-auto"
      >
        <div className="p-6 md:p-8 flex-1 pb-[calc(4.75rem+env(safe-area-inset-bottom,0px))] md:pb-8">
          <Suspense fallback={<DashboardOutletFallback />}>
            <Outlet />
          </Suspense>
        </div>
      </main>

      <DashboardMobileBottomNav
        primaryItems={primaryItems}
        overflowItems={overflowItems}
      />
    </div>
  );
}

export default DashboardLayout;
