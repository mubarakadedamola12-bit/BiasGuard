export default function About() {
  return (
    <div className="max-w-3xl mx-auto px-6 py-12 text-foreground">
      <h1 className="text-3xl font-bold font-dm mb-6 gradient-text">About BiasGuard</h1>

      <div className="space-y-5 text-[15px] leading-relaxed text-muted-foreground">
        <p>
          BiasGuard is an AI-powered HR analytics platform designed to help organizations identify, monitor, and eliminate bias in their hiring and recruitment processes. By analyzing candidate data across every stage of the pipeline — from initial application through final decision — BiasGuard surfaces disparities that might otherwise go unnoticed, giving HR teams and hiring managers the insight they need to make fairer, more equitable decisions.
        </p>
        <p>
          The platform is built for HR professionals, talent acquisition leaders, DEI (Diversity, Equity & Inclusion) officers, and executive stakeholders who are serious about building diverse, high-performing teams. Whether you are a fast-growing startup or a large enterprise, BiasGuard provides the compliance metrics, real-time alerts, and detailed reports your team needs to stay accountable and audit-ready.
        </p>
        <p>
          BiasGuard tracks key fairness indicators such as disparate impact ratios, selection rates by demographic group, score gaps across gender and ethnicity, and pipeline drop-off patterns. When a metric falls outside accepted compliance thresholds, the system automatically generates alerts so your team can investigate and act quickly.
        </p>
        <p>
          Beyond detection, BiasGuard includes a built-in Education module with resources to help recruiters and hiring managers understand unconscious bias, structured interviewing best practices, and legal compliance requirements. Our goal is not just to flag problems — it is to help teams build better habits and more equitable processes over time.
        </p>
        <p>
          BiasGuard is developed by a team passionate about the intersection of technology, fairness, and workplace inclusion. We believe that data, when used responsibly, is one of the most powerful tools available for creating workplaces where every candidate is evaluated on merit.
        </p>
      </div>

      <div className="mt-10 grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          { label: 'Real-Time Alerts', desc: 'Instant notifications when bias thresholds are breached.' },
          { label: 'Compliance Reports', desc: 'Audit-ready PDF reports with approval workflows.' },
          { label: 'Education Hub', desc: 'Resources to build fairer hiring practices.' },
        ].map(({ label, desc }) => (
          <div key={label} className="bg-card border border-border rounded-xl p-4">
            <p className="text-sm font-semibold text-primary mb-1">{label}</p>
            <p className="text-xs text-muted-foreground">{desc}</p>
          </div>
        ))}
      </div>
    </div>
  );
}