
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { AlertTriangle, Clock, CheckCircle, ArrowRight } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { db } from '@/api/supabaseData';

export default function RecentAlertsList() {
  const {
    data: alerts = [],
    isLoading,
    isError,
  } = useQuery({
    queryKey: ['alerts'],
    queryFn: () => db.entities.BiasAlert.list('-created_date', 5),
    refetchInterval: 30000,
  });

  return (
    <div className="rounded-xl border border-border bg-card p-5">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-primary" />
          <h3 className="text-sm font-semibold text-foreground">
            Recent Alerts
          </h3>
        </div>

        <Link
          to="/alerts"
          className="flex items-center gap-1 text-xs text-primary hover:underline"
        >
          View all <ArrowRight className="h-3 w-3" />
        </Link>
      </div>

      {isLoading ? (
        <p className="py-6 text-center text-sm text-muted-foreground">
          Loading alerts...
        </p>
      ) : isError ? (
        <p className="py-6 text-center text-sm text-destructive">
          Unable to load alerts. Please try again.
        </p>
      ) : alerts.length === 0 ? (
        <div className="py-8 text-center">
          <CheckCircle className="mx-auto mb-2 h-8 w-8 text-green-500" />
          <p className="text-sm font-medium text-foreground">
            No alerts yet
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            New alerts will appear here when available.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {alerts.map((alert) => {
            const severity = alert.severity || 'Medium';
            const description =
              alert.description ||
              alert.message ||
              alert.alert_type ||
              alert.type ||
              'Bias monitoring alert';

            const createdAt = alert.created_date || alert.created_at;

            return (
              <div
                key={alert.id}
                className="rounded-lg border border-border p-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground">
                      {alert.alert_type || alert.type || 'Bias Alert'}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {description}
                    </p>
                  </div>

                  <span className={`shrink-0 rounded-full px-2 py-1 text-xs ${
                    severity.toLowerCase() === 'critical'
                      ? 'bg-red-500/10 text-red-500'
                      : severity.toLowerCase() === 'high'
                      ? 'bg-orange-500/10 text-orange-500'
                      : 'bg-yellow-500/10 text-yellow-600'
                  }`}>
                    {severity}
                  </span>
                </div>

                <div className="mt-3 flex items-center justify-between">
                  <span className="flex items-center gap-1 text-xs text-muted-foreground">
                    <Clock className="h-3 w-3" />
                    {createdAt
                      ? formatDistanceToNow(new Date(createdAt), {
                          addSuffix: true,
                        })
                      : 'Date unavailable'}
                  </span>

                  <span className="text-xs text-muted-foreground">
                    {alert.status || 'Open'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
