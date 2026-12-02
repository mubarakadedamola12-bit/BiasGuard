
export default function MetricCard({
  title,
  value,
  subtitle,
  icon: Icon,
  color = "blue",
  alert,
}) {
  const colorStyles = {
    blue: "bg-blue-500/10 text-blue-500",
    red: "bg-red-500/10 text-red-500",
    yellow: "bg-yellow-500/10 text-yellow-500",
    green: "bg-green-500/10 text-green-500",
  };

  return (
    <div className="h-full rounded-xl border border-border bg-card p-5 transition-colors hover:border-primary/40">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-muted-foreground">
            {title}
          </p>
          <p className="mt-2 text-3xl font-bold text-foreground">
            {value ?? "—"}
          </p>
        </div>

        {Icon && (
          <div className={`rounded-lg p-3 ${colorStyles[color] || colorStyles.blue}`}>
            <Icon className="h-5 w-5" />
          </div>
        )}
      </div>

      {subtitle && (
        <p className="mt-3 text-xs text-muted-foreground">
          {subtitle}
        </p>
      )}

      {alert && (
        <p className="mt-3 rounded-md bg-red-500/10 px-2 py-1.5 text-xs font-medium text-red-500">
          {alert}
        </p>
      )}
    </div>
  );
}
