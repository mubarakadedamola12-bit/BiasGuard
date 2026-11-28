import { Menu, Bell, User, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useQuery } from '@tanstack/react-query';
import { db } from '@/api/supabaseData';
import { Link } from 'react-router-dom';

export default function Header({ onMenuClick }) {
  const { data: alerts = [] } = useQuery({
    queryKey: ['active-alerts-count'],
    queryFn: () => db.entities.BiasAlert.filter({ status: 'Active' }),
    refetchInterval: 30000,
  });

  const criticalCount = alerts.filter(a => a.severity === 'Critical' || a.severity === 'High').length;

  return (
    <header className="h-16 border-b border-border bg-card/50 backdrop-blur-sm flex items-center justify-between px-4 lg:px-6 sticky top-0 z-30">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={onMenuClick} className="lg:hidden">
          <Menu className="w-5 h-5" />
        </Button>
        <div className="hidden md:flex items-center gap-2 bg-secondary rounded-lg px-3 py-2 w-64">
          <Search className="w-4 h-4 text-muted-foreground" />
          <span className="text-sm text-muted-foreground">Search candidates, alerts...</span>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <Link to="/alerts">
          <Button variant="ghost" size="icon" className="relative">
            <Bell className="w-5 h-5" />
            {criticalCount > 0 && (
              <Badge className="absolute -top-1 -right-1 h-5 w-5 p-0 flex items-center justify-center bg-destructive text-white text-xs rounded-full animate-pulse-ring">
                {criticalCount}
              </Badge>
            )}
          </Button>
        </Link>
        <div className="flex items-center gap-2 bg-secondary rounded-lg px-3 py-2">
          <div className="w-7 h-7 rounded-full bg-primary/30 flex items-center justify-center">
            <User className="w-4 h-4 text-primary" />
          </div>
          <span className="text-sm font-medium hidden md:block">HR Admin</span>
        </div>
      </div>
    </header>
  );
}