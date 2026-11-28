import { Link, useLocation } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { LayoutDashboard, Bell, FileText, BookOpen, Settings, Shield, ChevronRight, X, Users, UserCog } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { db } from '@/api/supabaseData';

const navItems = [
  { label: 'Dashboard', icon: LayoutDashboard, path: '/' },
  { label: 'Candidates', icon: Users, path: '/candidates' },
  { label: 'Alerts', icon: Bell, path: '/alerts', badge: true },
  { label: 'Reports', icon: FileText, path: '/reports' },
  { label: 'Education', icon: BookOpen, path: '/education' },
  { label: 'Settings', icon: Settings, path: '/settings' },
  { label: 'My Account', icon: UserCog, path: '/account' },
];

export default function Sidebar({ open, onClose }) {
  const location = useLocation();

  const { data: alerts = [] } = useQuery({
    queryKey: ['alerts'],
    queryFn: () => db.entities.BiasAlert.list(),
    refetchInterval: 30000,
    select: (data) => data.filter(a => a.status === 'Active'),
  });
  const activeCount = alerts.length;


  return (
    <>
      {open && <div className="fixed inset-0 bg-black/60 z-40 lg:hidden" onClick={onClose} />}

      <aside className={cn(
        "fixed top-0 left-0 h-full w-64 bg-sidebar border-r border-sidebar-border z-50 flex flex-col",
        "transition-transform duration-300 ease-in-out lg:translate-x-0",
        open ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
      )}>
        {/* Logo */}
        <div className="flex items-center justify-between px-5 py-5 border-b border-sidebar-border">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center shadow-lg shadow-primary/30">
              <Shield className="w-4 h-4 text-white" />
            </div>
            <div>
              <span className="font-dm font-semibold text-base text-white tracking-tight block leading-none">BiasGuard</span>
              <span className="text-xs text-sidebar-foreground/50 leading-none">HR Analytics</span>
            </div>
          </div>
          <button onClick={onClose} className="lg:hidden text-sidebar-foreground hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Bias Status Banner */}
        <div className="mx-3 mt-4 px-3 py-2.5 rounded-lg bg-destructive/10 border border-destructive/20">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-destructive animate-pulse flex-shrink-0" />
            <span className="text-xs text-destructive font-medium">{activeCount} Active Alerts</span>
          </div>
          <p className="text-xs text-destructive/60 mt-0.5">{activeCount > 0 ? "Review open alerts" : "No active alerts"}</p>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 py-4 space-y-0.5">
          {navItems.map(({ label, icon: Icon, path, badge }) => {
            const active = location.pathname === path;
            return (
              <Link
                key={path}
                to={path}
                onClick={onClose}
                className={cn(
                  "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-150 group",
                  active
                    ? "bg-primary/20 text-primary border border-primary/30"
                    : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-white"
                )}
              >
                <Icon size={17} className={cn("flex-shrink-0", active ? "text-primary" : "text-sidebar-foreground group-hover:text-white")} />
                <span className="flex-1">{label}</span>
                {badge && activeCount > 0 && (
                  <span className="bg-destructive text-white text-xs rounded-full w-4 h-4 flex items-center justify-center font-semibold">
                    {activeCount > 9 ? '9+' : activeCount}
                  </span>
                )}
                {active && <ChevronRight className="w-3.5 h-3.5 text-primary" />}
              </Link>
            );
          })}
        </nav>


        <div className="px-5 py-3 border-t border-sidebar-border">
          <p className="text-xs text-sidebar-foreground/40">BiasGuard v1.0 · HR Platform</p>
        </div>
      </aside>
    </>
  );
}