import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { X, Download, Loader2 } from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
  PieChart, Pie, Cell, Legend, LineChart, Line, ReferenceLine
} from 'recharts';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

const PIE_COLORS = ['#3b82f6','#8b5cf6','#22c55e','#f59e0b','#ef4444'];

function Section({ title, children }) {
  return (
    <div className="mb-8">
      <div className="flex items-center gap-3 mb-4 pb-2 border-b-2 border-gray-200">
        <div className="w-1 h-5 bg-blue-600 rounded-full" />
        <h2 className="text-base font-bold text-gray-800 uppercase tracking-wide">{title}</h2>
      </div>
      {children}
    </div>
  );
}

function MetricBox({ label, value, status, description }) {
  const colors = {
    Compliant: { bg: '#f0fdf4', border: '#bbf7d0', text: '#15803d', badge: '#dcfce7', badgeText: '#166534' },
    Warning:   { bg: '#fffbeb', border: '#fde68a', text: '#b45309', badge: '#fef3c7', badgeText: '#92400e' },
    'Non-Compliant': { bg: '#fef2f2', border: '#fecaca', text: '#dc2626', badge: '#fee2e2', badgeText: '#991b1b' },
  };
  const c = colors[status] || colors.Warning;
  return (
    <div style={{ background: c.bg, border: `1.5px solid ${c.border}`, borderRadius: 8, padding: '14px 16px' }}>
      <div className="flex items-start justify-between mb-1">
        <p style={{ color: '#374151', fontWeight: 600, fontSize: 13 }}>{label}</p>
        <span style={{ background: c.badge, color: c.badgeText, fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 999 }}>{status}</span>
      </div>
      <p style={{ color: c.text, fontSize: 26, fontWeight: 800, lineHeight: 1, marginBottom: 4 }}>{value}</p>
      {description && <p style={{ color: '#6b7280', fontSize: 11, marginTop: 4 }}>{description}</p>}
    </div>
  );
}

function SmallTable({ headers, rows }) {
  return (
    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
      <thead>
        <tr style={{ background: '#f3f4f6' }}>
          {headers.map((h, i) => (
            <th key={i} style={{ padding: '8px 12px', textAlign: i === 0 ? 'left' : 'right', color: '#374151', fontWeight: 600, borderBottom: '1px solid #e5e7eb' }}>{h}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, i) => (
          <tr key={i} style={{ borderBottom: '1px solid #f3f4f6' }}>
            {row.map((cell, j) => (
              <td key={j} style={{ padding: '8px 12px', textAlign: j === 0 ? 'left' : 'right', color: '#4b5563' }}>{cell}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default function BiasReportDocument({ candidates, metrics, alerts, period, dept, onClose }) {
  const page1Ref = useRef();
  const page2Ref = useRef();
  const [downloading, setDownloading] = useState(false);

  const handleDownloadPDF = async () => {
    setDownloading(true);
    try {
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();

      for (const [i, ref] of [[0, page1Ref], [1, page2Ref]]) {
        const canvas = await html2canvas(ref.current, {
          scale: 2,
          useCORS: true,
          backgroundColor: '#ffffff',
          logging: false,
          width: ref.current.scrollWidth,
          height: ref.current.scrollHeight,
        });
        const imgData = canvas.toDataURL('image/png');
        const imgWidth = pdfWidth;
        const imgHeight = (canvas.height * pdfWidth) / canvas.width;

        if (i > 0) pdf.addPage();

        // If content taller than one page, scale to fit
        if (imgHeight <= pdfHeight) {
          pdf.addImage(imgData, 'PNG', 0, 0, imgWidth, imgHeight);
        } else {
          pdf.addImage(imgData, 'PNG', 0, 0, imgWidth, pdfHeight);
        }
      }

      pdf.save(`BiasGuard_Screening_Report_${period.replace(/ /g, '_')}.pdf`);
    } finally {
      setDownloading(false);
    }
  };

  const now = new Date();
  const dateStr = now.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
  const filteredCandidates = dept === 'All' ? candidates : candidates.filter(c => c.department === dept);

  // ---- Derived data ----
  const hired = filteredCandidates.filter(c => c.status === 'Hired');
  const rejected = filteredCandidates.filter(c => c.status === 'Rejected');
  const flagged = filteredCandidates.filter(c => c.bias_flag);
  const overallHireRate = filteredCandidates.length ? Math.round((hired.length / filteredCandidates.length) * 100) : 0;

  const genderGroups = ['Male', 'Female', 'Non-binary'];
  const genderStats = genderGroups.map(g => {
    const group = filteredCandidates.filter(c => c.gender === g);
    const hiredG = group.filter(c => c.status === 'Hired');
    const rate = group.length ? Math.round((hiredG.length / group.length) * 100) : 0;
    const avgScore = group.filter(c => c.final_score).length
      ? Math.round(group.filter(c => c.final_score).reduce((a, c) => a + c.final_score, 0) / group.filter(c => c.final_score).length)
      : 'N/A';
    return { gender: g, count: group.length, hired: hiredG.length, rate, avgScore };
  }).filter(g => g.count >= 10);

  const ethnicityGroups = [...new Set(filteredCandidates.map(c => c.ethnicity).filter(Boolean).filter(e => e !== 'Prefer not to say'))];
  const ethnicityStats = ethnicityGroups.map(e => {
    const group = filteredCandidates.filter(c => c.ethnicity === e);
    const hiredE = group.filter(c => c.status === 'Hired');
    const rate = group.length ? Math.round((hiredE.length / group.length) * 100) : 0;
    return { ethnicity: e.split('/')[0], count: group.length, hired: hiredE.length, rate };
  }).filter(group => group.count >= 10).sort((a, b) => b.count - a.count);

  const deptBreakdown = ['Engineering','Marketing','Finance','Operations','HR','Sales','Legal','Product']
    .map(department => {
      const group = filteredCandidates.filter(c => c.department === department);
      return {
        dept: department.slice(0, 4),
        male: Math.round((group.filter(c => c.gender === 'Male').length / group.length) * 100),
        female: Math.round((group.filter(c => c.gender === 'Female').length / group.length) * 100),
        count: group.length,
      };
    })
    .filter(group => group.count >= 10);

  const ethnicityPieData = (() => {
    const groups = {};
    filteredCandidates.forEach(c => {
      if (c.ethnicity && c.ethnicity !== 'Prefer not to say') {
        const k = c.ethnicity.split('/')[0];
        groups[k] = (groups[k] || 0) + 1;
      }
    });
    return Object.entries(groups).filter(([, value]) => value >= 10).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value).slice(0, 5);
  })();

  const sourceBreakdown = (() => {
    const groups = {};
    filteredCandidates.forEach(c => { if (c.source) groups[c.source] = (groups[c.source] || 0) + 1; });
    return Object.entries(groups).filter(([, value]) => value >= 10).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
  })();

  const statusBreakdown = (() => {
    const groups = {};
    filteredCandidates.forEach(c => { if (c.status) groups[c.status] = (groups[c.status] || 0) + 1; });
    return Object.entries(groups).filter(([, value]) => value >= 10).map(([name, value]) => ({ name, value }));
  })();

  const compliantCount = metrics.filter(m => m.status === 'Compliant').length;
  const violationCount = metrics.filter(m => m.status === 'Non-Compliant').length;
  const warningCount = metrics.filter(m => m.status === 'Warning').length;
  const overallCompliance = metrics.length ? Math.round((compliantCount / metrics.length) * 100) : null;

  const executiveSummaryText = (() => {
    const lines = [];
    lines.push(`This compliance report analyzes ${filteredCandidates.length} candidates${dept !== 'All' ? ` in the ${dept} department` : ' across all departments'} for the period ${period}.`);
    lines.push(`The overall hire rate is ${overallHireRate}%, with ${hired.length} candidates hired and ${rejected.length} rejected.`);
    if (violationCount > 0) {
      lines.push(`⚠ ${violationCount} metric(s) are non-compliant and require immediate remediation.`);
    } else {
      lines.push(metrics.length ? `✓ No calculated indicators are below the configured threshold.` : `No screening indicators could be calculated from the available data.`);
    }
    if (warningCount > 0) lines.push(`${warningCount} metric(s) are in the warning zone and should be monitored.`);
    if (flagged.length > 0) lines.push(`${flagged.length} candidate record(s) have been flagged for potential bias review.`);
    lines.push(overallCompliance === null ? `Overall screening summary: Insufficient data.` : `Share of calculated indicators above configured thresholds: ${overallCompliance}%.`);
    return lines;
  })();

  const recommendationsText = (() => {
    const recs = [];
    metrics.forEach(m => {
      if (m.status === 'Non-Compliant') {
        if (m.metric === 'Disparate Impact' && m.group === 'Gender') recs.push('Review hiring panels for gender bias; implement structured interviews and blind resume screening for gender-balanced selection.');
        if (m.metric === 'Disparate Impact' && m.group === 'Ethnicity') recs.push('Audit sourcing channels and job descriptions for culturally exclusive language; consider diverse slate policies.');
        if (m.metric === 'Score Gap') recs.push('Audit assessment instruments for differential item functioning; validate that scoring rubrics are culture-neutral.');
        if (m.metric === 'Bias Flag Rate') recs.push('Increase recruiter bias-awareness training; review flagged records for systematic patterns.');
      } else if (m.status === 'Warning') {
        if (m.metric === 'Disparate Impact') recs.push(`Monitor ${m.group} disparate impact closely — currently at ${m.value}, approaching the 80% threshold.`);
      }
    });
    if (recs.length === 0) recs.push('Maintain current practices — all metrics are compliant. Schedule quarterly re-evaluation to ensure sustained compliance.');
    recs.push('Ensure regular audits of AI-assisted screening tools for algorithmic bias on a bi-annual basis.');
    recs.push('Document all bias review decisions and resolutions to build an audit trail for EEOC compliance.');
    return recs;
  })();

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-black/80">
      {/* Toolbar */}
      <div className="flex items-center justify-between px-6 py-3 bg-card border-b border-border flex-shrink-0">
        <div>
          <p className="font-semibold text-foreground text-sm">Bias Compliance Report — {period}{dept !== 'All' ? ` · ${dept}` : ''}</p>
          <p className="text-xs text-muted-foreground">Full printable report · {filteredCandidates.length} candidates analyzed</p>
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" onClick={handleDownloadPDF} disabled={downloading} className="flex items-center gap-2">
            {downloading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            {downloading ? 'Generating PDF...' : 'Download PDF'}
          </Button>
          <Button size="sm" variant="outline" onClick={onClose}><X className="w-4 h-4" /></Button>
        </div>
      </div>

      {/* Scrollable Report Preview */}
      <div className="flex-1 overflow-y-auto bg-gray-200 p-6">
        <div>

          {/* ===== PAGE 1 ===== */}
          <div ref={page1Ref} style={{ width: '210mm', minHeight: '297mm', background: 'white', margin: '0 auto 24px', padding: '20mm', fontFamily: 'Arial, sans-serif', color: '#111' }}>

            {/* Cover / Header */}
            <div style={{ borderBottom: '3px solid #2563eb', paddingBottom: 20, marginBottom: 28 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
                    <div style={{ width: 32, height: 32, background: '#2563eb', borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <span style={{ color: 'white', fontWeight: 900, fontSize: 14 }}>B</span>
                    </div>
                    <span style={{ fontWeight: 800, fontSize: 20, color: '#1e40af', letterSpacing: -0.5 }}>BiasGuard</span>
                  </div>
                  <h1 style={{ fontSize: 24, fontWeight: 800, color: '#111827', marginBottom: 4 }}>Hiring Fairness Screening Report</h1>
                  <p style={{ fontSize: 13, color: '#6b7280' }}>Period: <strong>{period}</strong> &nbsp;·&nbsp; Scope: <strong>{dept !== 'All' ? dept : 'All Departments'}</strong></p>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <p style={{ fontSize: 11, color: '#9ca3af' }}>Generated</p>
                  <p style={{ fontSize: 12, fontWeight: 600, color: '#374151' }}>{dateStr}</p>
                  <div style={{ marginTop: 10, padding: '6px 14px', background: overallCompliance === null ? '#f3f4f6' : overallCompliance >= 80 ? '#dcfce7' : overallCompliance >= 60 ? '#fef3c7' : '#fee2e2', borderRadius: 999, display: 'inline-block' }}>
                    <span style={{ fontSize: 13, fontWeight: 800, color: overallCompliance === null ? '#4b5563' : overallCompliance >= 80 ? '#166534' : overallCompliance >= 60 ? '#92400e' : '#991b1b' }}>
                      Screening Indicators: {overallCompliance === null ? 'Insufficient data' : `${overallCompliance}% above threshold`}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Executive Summary */}
            <div style={{ marginBottom: 28 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10, paddingBottom: 6, borderBottom: '2px solid #e5e7eb' }}>
                <div style={{ width: 4, height: 18, background: '#2563eb', borderRadius: 2 }} />
                <h2 style={{ fontSize: 13, fontWeight: 700, color: '#1f2937', textTransform: 'uppercase', letterSpacing: 1 }}>Executive Summary</h2>
              </div>
              <div style={{ background: '#f8faff', border: '1px solid #bfdbfe', borderRadius: 8, padding: '14px 16px' }}>
                {executiveSummaryText.map((line, i) => (
                  <p key={i} style={{ fontSize: 12, color: '#374151', marginBottom: i < executiveSummaryText.length - 1 ? 8 : 0, lineHeight: 1.6 }}>{line}</p>
                ))}
              </div>
            </div>

            {/* Key Metrics Grid */}
            <div style={{ marginBottom: 28 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10, paddingBottom: 6, borderBottom: '2px solid #e5e7eb' }}>
                <div style={{ width: 4, height: 18, background: '#2563eb', borderRadius: 2 }} />
                <h2 style={{ fontSize: 13, fontWeight: 700, color: '#1f2937', textTransform: 'uppercase', letterSpacing: 1 }}>Key Metrics at a Glance</h2>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 1fr', gap: 10 }}>
                {[
                  { label: 'Candidates Analyzed', value: filteredCandidates.length, sub: dept !== 'All' ? dept : 'All Depts', color: '#2563eb', bg: '#eff6ff' },
                  { label: 'Overall Hire Rate', value: `${overallHireRate}%`, sub: `${hired.length} hired`, color: '#7c3aed', bg: '#f5f3ff' },
                  { label: 'Bias Flags', value: flagged.length, sub: `${Math.round((flagged.length / (filteredCandidates.length || 1)) * 100)}% of pool`, color: '#dc2626', bg: '#fef2f2' },
                  { label: 'Active Alerts', value: alerts.filter(a => a.status === 'Active').length, sub: `${alerts.length} total`, color: '#d97706', bg: '#fffbeb' },
                ].map((s, i) => (
                  <div key={i} style={{ background: s.bg, border: `1.5px solid ${s.color}22`, borderRadius: 8, padding: '12px 14px' }}>
                    <p style={{ fontSize: 11, color: '#6b7280', marginBottom: 4 }}>{s.label}</p>
                    <p style={{ fontSize: 24, fontWeight: 800, color: s.color, lineHeight: 1, marginBottom: 3 }}>{s.value}</p>
                    <p style={{ fontSize: 10, color: '#9ca3af' }}>{s.sub}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Compliance Metrics Table */}
            <div style={{ marginBottom: 28 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10, paddingBottom: 6, borderBottom: '2px solid #e5e7eb' }}>
                <div style={{ width: 4, height: 18, background: '#2563eb', borderRadius: 2 }} />
                <h2 style={{ fontSize: 13, fontWeight: 700, color: '#1f2937', textTransform: 'uppercase', letterSpacing: 1 }}>Compliance Metric Analysis</h2>
              </div>
              {metrics.length === 0 ? (
                <p style={{ fontSize: 12, color: '#9ca3af', padding: '12px 0' }}>No candidate data available for analysis.</p>
              ) : (
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                  <thead>
                    <tr style={{ background: '#1e40af', color: 'white' }}>
                      {['Metric', 'Demographic Group', 'Measured Value', 'Threshold', 'Status', 'Risk'].map((h, i) => (
                        <th key={i} style={{ padding: '8px 10px', textAlign: i < 2 ? 'left' : 'right', fontWeight: 600, fontSize: 11 }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {metrics.map((row, i) => {
                      const statusColor = row.status === 'Compliant' ? '#15803d' : row.status === 'Warning' ? '#b45309' : '#dc2626';
                      const statusBg = row.status === 'Compliant' ? '#dcfce7' : row.status === 'Warning' ? '#fef3c7' : '#fee2e2';
                      const risk = row.status === 'Non-Compliant' ? 'High' : row.status === 'Warning' ? 'Medium' : 'Low';
                      return (
                        <tr key={i} style={{ background: i % 2 === 0 ? '#f9fafb' : 'white', borderBottom: '1px solid #e5e7eb' }}>
                          <td style={{ padding: '9px 10px', fontWeight: 600, color: '#1f2937' }}>{row.metric}</td>
                          <td style={{ padding: '9px 10px', color: '#4b5563' }}>{row.group}</td>
                          <td style={{ padding: '9px 10px', textAlign: 'right', fontFamily: 'monospace', fontWeight: 700, color: '#111' }}>{row.value}</td>
                          <td style={{ padding: '9px 10px', textAlign: 'right', color: '#6b7280', fontFamily: 'monospace', fontSize: 11 }}>{row.threshold}</td>
                          <td style={{ padding: '9px 10px', textAlign: 'right' }}>
                            <span style={{ background: statusBg, color: statusColor, padding: '2px 8px', borderRadius: 999, fontSize: 10, fontWeight: 700 }}>{row.status}</span>
                          </td>
                          <td style={{ padding: '9px 10px', textAlign: 'right', color: risk === 'High' ? '#dc2626' : risk === 'Medium' ? '#b45309' : '#15803d', fontWeight: 600, fontSize: 11 }}>{risk}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>

            {/* Gender Hire Rate Breakdown */}
            <div style={{ marginBottom: 20 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10, paddingBottom: 6, borderBottom: '2px solid #e5e7eb' }}>
                <div style={{ width: 4, height: 18, background: '#2563eb', borderRadius: 2 }} />
                <h2 style={{ fontSize: 13, fontWeight: 700, color: '#1f2937', textTransform: 'uppercase', letterSpacing: 1 }}>Gender Breakdown</h2>
              </div>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                <thead>
                  <tr style={{ background: '#f3f4f6' }}>
                    {['Gender', 'Applicants', 'Hired', 'Hire Rate', 'Avg Final Score'].map((h, i) => (
                      <th key={i} style={{ padding: '8px 10px', textAlign: i === 0 ? 'left' : 'right', fontWeight: 600, color: '#374151', borderBottom: '1px solid #e5e7eb', fontSize: 11 }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {genderStats.map((r, i) => (
                    <tr key={i} style={{ borderBottom: '1px solid #f3f4f6', background: i % 2 === 0 ? '#f9fafb' : 'white' }}>
                      <td style={{ padding: '8px 10px', fontWeight: 600, color: '#1f2937' }}>{r.gender}</td>
                      <td style={{ padding: '8px 10px', textAlign: 'right', color: '#4b5563' }}>{r.count}</td>
                      <td style={{ padding: '8px 10px', textAlign: 'right', color: '#4b5563' }}>{r.hired}</td>
                      <td style={{ padding: '8px 10px', textAlign: 'right', fontWeight: 700, color: r.rate >= overallHireRate ? '#15803d' : '#dc2626' }}>{r.rate}%</td>
                      <td style={{ padding: '8px 10px', textAlign: 'right', color: '#4b5563' }}>{r.avgScore}</td>
                    </tr>
                  ))}
                  {genderStats.length === 0 && (
                    <tr><td colSpan={5} style={{ padding: 12, textAlign: 'center', color: '#9ca3af', fontSize: 11 }}>No gender data available</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* ===== PAGE 2 ===== */}
          <div ref={page2Ref} style={{ width: '210mm', minHeight: '297mm', background: 'white', margin: '0 auto 24px', padding: '20mm', fontFamily: 'Arial, sans-serif', color: '#111' }}>

            {/* Page 2 Header */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: 12, marginBottom: 20, borderBottom: '2px solid #e5e7eb' }}>
              <span style={{ fontWeight: 800, fontSize: 14, color: '#1e40af' }}>BiasGuard — Compliance Report {period}</span>
              <span style={{ fontSize: 11, color: '#9ca3af' }}>Page 2 of 2 · {dateStr}</span>
            </div>

            {/* Ethnicity Table */}
            <div style={{ marginBottom: 28 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10, paddingBottom: 6, borderBottom: '2px solid #e5e7eb' }}>
                <div style={{ width: 4, height: 18, background: '#7c3aed', borderRadius: 2 }} />
                <h2 style={{ fontSize: 13, fontWeight: 700, color: '#1f2937', textTransform: 'uppercase', letterSpacing: 1 }}>Ethnicity Hire Rate Breakdown</h2>
              </div>
              {ethnicityStats.length === 0 ? (
                <p style={{ fontSize: 12, color: '#9ca3af' }}>No ethnicity data available.</p>
              ) : (
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                  <thead>
                    <tr style={{ background: '#f3f4f6' }}>
                      {['Ethnicity', 'Applicants', 'Share of Pool', 'Hired', 'Hire Rate', 'vs. Overall'].map((h, i) => (
                        <th key={i} style={{ padding: '8px 10px', textAlign: i === 0 ? 'left' : 'right', fontWeight: 600, color: '#374151', borderBottom: '1px solid #e5e7eb', fontSize: 11 }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {ethnicityStats.map((r, i) => {
                      const share = filteredCandidates.length ? Math.round((r.count / filteredCandidates.length) * 100) : 0;
                      const diff = r.rate - overallHireRate;
                      return (
                        <tr key={i} style={{ borderBottom: '1px solid #f3f4f6', background: i % 2 === 0 ? '#f9fafb' : 'white' }}>
                          <td style={{ padding: '8px 10px', fontWeight: 600, color: '#1f2937' }}>{r.ethnicity}</td>
                          <td style={{ padding: '8px 10px', textAlign: 'right', color: '#4b5563' }}>{r.count}</td>
                          <td style={{ padding: '8px 10px', textAlign: 'right', color: '#6b7280' }}>{share}%</td>
                          <td style={{ padding: '8px 10px', textAlign: 'right', color: '#4b5563' }}>{r.hired}</td>
                          <td style={{ padding: '8px 10px', textAlign: 'right', fontWeight: 700, color: r.rate >= overallHireRate ? '#15803d' : '#dc2626' }}>{r.rate}%</td>
                          <td style={{ padding: '8px 10px', textAlign: 'right', fontWeight: 600, color: diff >= 0 ? '#15803d' : '#dc2626' }}>{diff >= 0 ? '+' : ''}{diff}pp</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>

            {/* Charts Row */}
            <div style={{ marginBottom: 28 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10, paddingBottom: 6, borderBottom: '2px solid #e5e7eb' }}>
                <div style={{ width: 4, height: 18, background: '#059669', borderRadius: 2 }} />
                <h2 style={{ fontSize: 13, fontWeight: 700, color: '#1f2937', textTransform: 'uppercase', letterSpacing: 1 }}>Visual Analysis</h2>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                {/* Gender by Dept Bar */}
                <div style={{ background: '#f9fafb', border: '1px solid #e5e7eb', borderRadius: 8, padding: '14px 10px' }}>
                  <p style={{ fontSize: 11, fontWeight: 600, color: '#374151', marginBottom: 8 }}>Gender Distribution by Department (%)</p>
                  <ResponsiveContainer width="100%" height={160}>
                    <BarChart data={deptBreakdown} margin={{ top: 0, right: 4, left: -24, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="2 2" stroke="#e5e7eb" vertical={false} />
                      <XAxis dataKey="dept" tick={{ fontSize: 8, fill: '#6b7280' }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 8, fill: '#6b7280' }} axisLine={false} tickLine={false} unit="%" />
                      <Tooltip formatter={(v, n) => [`${v}%`, n]} contentStyle={{ fontSize: 10, background: '#fff', border: '1px solid #e5e7eb' }} />
                      <Bar dataKey="male" name="Male" fill="#3b82f6" radius={[2,2,0,0]} />
                      <Bar dataKey="female" name="Female" fill="#8b5cf6" radius={[2,2,0,0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                {/* Ethnicity Pie */}
                <div style={{ background: '#f9fafb', border: '1px solid #e5e7eb', borderRadius: 8, padding: '14px 10px' }}>
                  <p style={{ fontSize: 11, fontWeight: 600, color: '#374151', marginBottom: 8 }}>Applicant Pool by Ethnicity</p>
                  {ethnicityPieData.length > 0 ? (
                    <ResponsiveContainer width="100%" height={160}>
                      <PieChart>
                        <Pie data={ethnicityPieData} cx="50%" cy="50%" innerRadius={40} outerRadius={65} dataKey="value" paddingAngle={2}
                          label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`} labelLine={false}
                          style={{ fontSize: 8, fill: '#374151' }}>
                          {ethnicityPieData.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                        </Pie>
                        <Tooltip formatter={(v, n) => [v, n]} contentStyle={{ fontSize: 10, background: '#fff', border: '1px solid #e5e7eb' }} />
                      </PieChart>
                    </ResponsiveContainer>
                  ) : (
                    <p style={{ fontSize: 11, color: '#9ca3af', padding: 20, textAlign: 'center' }}>No ethnicity data</p>
                  )}
                </div>
              </div>

              {/* Hire Rate by Ethnicity Bar */}
              {ethnicityStats.length > 0 && (
                <div style={{ background: '#f9fafb', border: '1px solid #e5e7eb', borderRadius: 8, padding: '14px 10px', marginTop: 12 }}>
                  <p style={{ fontSize: 11, fontWeight: 600, color: '#374151', marginBottom: 8 }}>Hire Rate by Ethnicity (%) — Dashed line = overall average ({overallHireRate}%)</p>
                  <ResponsiveContainer width="100%" height={120}>
                    <BarChart data={ethnicityStats} margin={{ top: 0, right: 8, left: -24, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="2 2" stroke="#e5e7eb" vertical={false} />
                      <XAxis dataKey="ethnicity" tick={{ fontSize: 8, fill: '#6b7280' }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 8, fill: '#6b7280' }} axisLine={false} tickLine={false} unit="%" />
                      <Tooltip formatter={(v) => [`${v}%`, 'Hire Rate']} contentStyle={{ fontSize: 10 }} />
                      <ReferenceLine y={overallHireRate} stroke="#ef4444" strokeDasharray="4 2" />
                      <Bar dataKey="rate" name="Hire Rate" fill="#3b82f6" radius={[3,3,0,0]}>
                        {ethnicityStats.map((entry, i) => <Cell key={i} fill={entry.rate >= overallHireRate ? '#3b82f6' : '#ef4444'} />)}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            {/* Application Source & Status */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 28 }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8, paddingBottom: 5, borderBottom: '2px solid #e5e7eb' }}>
                  <div style={{ width: 4, height: 14, background: '#f59e0b', borderRadius: 2 }} />
                  <h2 style={{ fontSize: 12, fontWeight: 700, color: '#1f2937', textTransform: 'uppercase', letterSpacing: 0.8 }}>Candidate Sources</h2>
                </div>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11 }}>
                  <thead>
                    <tr style={{ background: '#f3f4f6' }}>
                      <th style={{ padding: '6px 8px', textAlign: 'left', color: '#374151', fontWeight: 600, borderBottom: '1px solid #e5e7eb' }}>Source</th>
                      <th style={{ padding: '6px 8px', textAlign: 'right', color: '#374151', fontWeight: 600, borderBottom: '1px solid #e5e7eb' }}>Count</th>
                      <th style={{ padding: '6px 8px', textAlign: 'right', color: '#374151', fontWeight: 600, borderBottom: '1px solid #e5e7eb' }}>Share</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sourceBreakdown.length > 0 ? sourceBreakdown.map((r, i) => (
                      <tr key={i} style={{ borderBottom: '1px solid #f3f4f6' }}>
                        <td style={{ padding: '6px 8px', color: '#4b5563' }}>{r.name}</td>
                        <td style={{ padding: '6px 8px', textAlign: 'right', color: '#4b5563' }}>{r.value}</td>
                        <td style={{ padding: '6px 8px', textAlign: 'right', color: '#6b7280' }}>{Math.round((r.value / filteredCandidates.length) * 100)}%</td>
                      </tr>
                    )) : <tr><td colSpan={3} style={{ padding: 8, color: '#9ca3af', textAlign: 'center' }}>No data</td></tr>}
                  </tbody>
                </table>
              </div>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8, paddingBottom: 5, borderBottom: '2px solid #e5e7eb' }}>
                  <div style={{ width: 4, height: 14, background: '#10b981', borderRadius: 2 }} />
                  <h2 style={{ fontSize: 12, fontWeight: 700, color: '#1f2937', textTransform: 'uppercase', letterSpacing: 0.8 }}>Pipeline Status</h2>
                </div>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11 }}>
                  <thead>
                    <tr style={{ background: '#f3f4f6' }}>
                      <th style={{ padding: '6px 8px', textAlign: 'left', color: '#374151', fontWeight: 600, borderBottom: '1px solid #e5e7eb' }}>Status</th>
                      <th style={{ padding: '6px 8px', textAlign: 'right', color: '#374151', fontWeight: 600, borderBottom: '1px solid #e5e7eb' }}>Count</th>
                      <th style={{ padding: '6px 8px', textAlign: 'right', color: '#374151', fontWeight: 600, borderBottom: '1px solid #e5e7eb' }}>Share</th>
                    </tr>
                  </thead>
                  <tbody>
                    {statusBreakdown.length > 0 ? statusBreakdown.map((r, i) => (
                      <tr key={i} style={{ borderBottom: '1px solid #f3f4f6' }}>
                        <td style={{ padding: '6px 8px', color: '#4b5563' }}>{r.name}</td>
                        <td style={{ padding: '6px 8px', textAlign: 'right', color: '#4b5563' }}>{r.value}</td>
                        <td style={{ padding: '6px 8px', textAlign: 'right', color: '#6b7280' }}>{Math.round((r.value / filteredCandidates.length) * 100)}%</td>
                      </tr>
                    )) : <tr><td colSpan={3} style={{ padding: 8, color: '#9ca3af', textAlign: 'center' }}>No data</td></tr>}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Recommendations */}
            <div style={{ marginBottom: 28 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10, paddingBottom: 6, borderBottom: '2px solid #e5e7eb' }}>
                <div style={{ width: 4, height: 18, background: '#dc2626', borderRadius: 2 }} />
                <h2 style={{ fontSize: 13, fontWeight: 700, color: '#1f2937', textTransform: 'uppercase', letterSpacing: 1 }}>Recommendations & Action Items</h2>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {recommendationsText.map((rec, i) => (
                  <div key={i} style={{ display: 'flex', gap: 10, background: '#f9fafb', border: '1px solid #e5e7eb', borderRadius: 6, padding: '10px 12px' }}>
                    <div style={{ minWidth: 20, height: 20, background: '#2563eb', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginTop: 1 }}>
                      <span style={{ color: 'white', fontSize: 10, fontWeight: 700 }}>{i + 1}</span>
                    </div>
                    <p style={{ fontSize: 12, color: '#374151', lineHeight: 1.6, margin: 0 }}>{rec}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Footer */}
            <div style={{ borderTop: '1px solid #e5e7eb', paddingTop: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <p style={{ fontSize: 10, color: '#9ca3af' }}>This report is generated by BiasGuard and is intended for internal HR and compliance use only.</p>
                <p style={{ fontSize: 10, color: '#9ca3af' }}>Disparate Impact analysis follows EEOC 4/5ths (80%) rule. All metrics reference OFCCP compliance standards.</p>
              </div>
              <div style={{ textAlign: 'right' }}>
                <p style={{ fontSize: 10, color: '#9ca3af' }}>BiasGuard Platform</p>
                <p style={{ fontSize: 10, fontWeight: 600, color: '#6b7280' }}>Confidential</p>
              </div>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}