import { useState } from 'react';
import { BookOpen, ExternalLink, Search, Filter, Clock, Tag, ChevronRight, Lightbulb, AlertTriangle, Scale } from 'lucide-react';
import { Input } from '@/components/ui/input';

const resources = [
  {
    id: 1, category: 'Research',
    title: 'Algorithmic Fairness: A Technical Overview',
    description: 'A comprehensive look at the technical definitions of fairness in machine learning systems, covering demographic parity, equalized odds, and calibration.',
    readTime: '12 min', tags: ['AI Fairness', 'ML', 'Technical'],
    url: 'https://arxiv.org/abs/1908.09635',
    level: 'Advanced',
  },
  {
    id: 2, category: 'Guide',
    title: 'The 4/5ths Rule: EEOC Uniform Guidelines on Adverse Impact',
    description: 'Official EEOC guidance on the 4/5ths rule for detecting adverse impact in selection procedures — the legal standard for disparate impact in hiring.',
    readTime: '7 min', tags: ['Legal', 'EEOC', 'Compliance'],
    url: 'https://www.eeoc.gov/laws/guidance/questions-and-answers-clarify-and-provide-common-interpretation-uniform-guidelines',
    level: 'Beginner',
  },
  {
    id: 3, category: 'Research',
    title: 'Gender Bias in Hiring Algorithms: Reuters Investigation',
    description: 'Reuters investigation into Amazon\'s AI recruiting tool that showed systematic bias against women, and the broader lessons for algorithmic hiring.',
    readTime: '15 min', tags: ['Case Study', 'Gender Bias'],
    url: 'https://web.archive.org/web/20181015015741/https://www.reuters.com/article/us-amazon-com-jobs-automation-insight/amazon-scraps-secret-ai-recruiting-tool-that-showed-bias-against-women-idUSKCN1MK08G',
    level: 'Intermediate',
  },
  {
    id: 4, category: 'Best Practice',
    title: 'Bias Auditing: NIST AI Risk Management Framework',
    description: 'The National Institute of Standards and Technology\'s official framework for identifying and managing bias risks in AI hiring systems.',
    readTime: '10 min', tags: ['Audit', 'Framework', 'NIST'],
    url: 'https://airc.nist.gov/RMF_Overview',
    level: 'Intermediate',
  },
  {
    id: 5, category: 'Legal',
    title: 'NYC Local Law 144: Automated Employment Decision Tools',
    description: 'Full text and explanation of New York City\'s law requiring bias audits for automated employment decision tools — the first such law in the US.',
    readTime: '8 min', tags: ['Legal', 'Regulation', 'NYC'],
    url: 'https://legistar.council.nyc.gov/LegislationDetail.aspx?ID=4344524&GUID=B051915D-A9AC-451E-81F8-6596032FA3F9',
    level: 'Beginner',
  },
  {
    id: 6, category: 'Research',
    title: 'Fairness and Abstraction in Sociotechnical Systems',
    description: 'Explores why purely technical solutions to fairness often fall short and how sociotechnical context shapes what fairness means in hiring contexts.',
    readTime: '20 min', tags: ['Philosophy', 'Sociotechnical', 'Research'],
    url: 'https://arxiv.org/abs/1901.09784',
    level: 'Advanced',
  },
  {
    id: 7, category: 'Guide',
    title: 'Structured Interviews: SHRM Guide to Reducing Bias',
    description: 'Society for Human Resource Management\'s practical guide on how structured interviews with standardized scoring dramatically reduce interviewer bias.',
    readTime: '6 min', tags: ['Interviews', 'Best Practice', 'HR'],
    url: 'https://www.shrm.org/topics-tools/tools/how-to-guides/how-to-conduct-structured-interviews',
    level: 'Beginner',
  },
  {
    id: 8, category: 'Best Practice',
    title: 'Diverse Slates & the Rooney Rule: Harvard Business Review',
    description: 'Harvard Business Review analysis of how requiring diverse interview slates — the "Rooney Rule" — affects hiring outcomes and long-term representation.',
    readTime: '9 min', tags: ['Diversity', 'Pipeline', 'Strategy'],
    url: 'https://www.shrm.org/topics-tools/news/diversity-equity-inclusion/diverse-interview-slates',
    level: 'Beginner',
  },
  {
    id: 9, category: 'Legal',
    title: 'Title VII of the Civil Rights Act — Employment Discrimination',
    description: 'Full text of Title VII, the foundational US law prohibiting employment discrimination based on race, color, religion, sex, or national origin.',
    readTime: '10 min', tags: ['Legal', 'Title VII', 'Federal'],
    url: 'https://www.eeoc.gov/statutes/title-vii-civil-rights-act-1964',
    level: 'Beginner',
  },
  {
    id: 10, category: 'Research',
    title: 'Measuring Fairness in Ranked Outputs — Google AI',
    description: 'Google AI research on measuring and mitigating bias in ranked lists and scoring systems commonly used in resume screening.',
    readTime: '18 min', tags: ['AI Fairness', 'Ranking', 'Google'],
    url: 'https://ai.google/responsibility/responsible-ai-practices/',
    level: 'Advanced',
  },
  {
    id: 11, category: 'Guide',
    title: 'MIT OpenCourseWare: Ethics of AI in Hiring',
    description: 'MIT\'s open course materials covering the ethical dimensions of deploying AI in hiring, including bias, accountability, and fairness tradeoffs.',
    readTime: '30 min', tags: ['Education', 'MIT', 'Ethics'],
    url: 'https://ocw.mit.edu/courses/res-ec-001-exploring-fairness-in-machine-learning-for-international-development-spring-2020/',
    level: 'Intermediate',
  },
  {
    id: 12, category: 'Best Practice',
    title: 'Blind Resume Screening: Evidence from Field Experiments',
    description: 'Research evidence on whether anonymizing resumes actually reduces bias in initial screening, and best practices for implementation.',
    readTime: '11 min', tags: ['Blind Screening', 'Evidence', 'Research'],
    url: 'https://www.nber.org/system/files/working_papers/w9873/w9873.pdf',
    level: 'Intermediate',
  },
];

const categoryConfig = {
  Research: { color: 'text-primary bg-primary/10 border-primary/20', icon: BookOpen },
  Guide: { color: 'text-success bg-success/10 border-success/20', icon: Lightbulb },
  'Best Practice': { color: 'text-accent bg-accent/10 border-accent/20', icon: Scale },
  Legal: { color: 'text-warning bg-warning/10 border-warning/20', icon: AlertTriangle },
};

const levelColors = {
  Beginner: 'text-success bg-success/10',
  Intermediate: 'text-warning bg-warning/10',
  Advanced: 'text-destructive bg-destructive/10',
};

export default function Education() {
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');

  const categories = ['All', 'Research', 'Guide', 'Best Practice', 'Legal'];

  const filtered = resources.filter(r => {
    const matchCategory = activeCategory === 'All' || r.category === activeCategory;
    const matchSearch = !search || r.title.toLowerCase().includes(search.toLowerCase()) ||
      r.description.toLowerCase().includes(search.toLowerCase()) ||
      r.tags.some(t => t.toLowerCase().includes(search.toLowerCase()));
    return matchCategory && matchSearch;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold font-dm text-foreground">Education Center</h1>
        <p className="text-muted-foreground text-sm mt-1">Resources on algorithmic bias, fairness, and mitigation strategies</p>
      </div>

      {/* Hero Banner */}
      <div className="relative overflow-hidden bg-gradient-to-br from-primary/20 via-accent/10 to-transparent border border-primary/20 rounded-2xl p-6">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,hsl(var(--primary)/0.15),transparent_60%)]" />
        <div className="relative">
          <div className="flex items-center gap-2 mb-2">
            <BookOpen className="w-5 h-5 text-primary" />
            <span className="text-xs font-semibold uppercase tracking-wider text-primary">Knowledge Base</span>
          </div>
          <h2 className="text-xl font-bold font-dm text-foreground">Understanding Algorithmic Bias</h2>
          <p className="text-muted-foreground text-sm mt-2 max-w-2xl">
            Algorithmic bias occurs when AI systems reflect existing human prejudices. Understanding how bias enters hiring pipelines — and how to detect and mitigate it — is essential for equitable employment practices.
          </p>
          <div className="flex flex-wrap gap-3 mt-4">
            {['Disparate Impact', 'Fairness Metrics', 'Bias Auditing', 'EEOC Compliance'].map(tag => (
              <span key={tag} className="px-3 py-1 bg-primary/10 border border-primary/20 text-primary text-xs rounded-full font-medium">{tag}</span>
            ))}
          </div>
        </div>
      </div>

      {/* Search & Filter */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="Search articles, topics, tags..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9 bg-secondary border-border" />
        </div>
        <div className="flex gap-2 flex-wrap">
          {categories.map(cat => (
            <button
              key={cat}
              onClick={() => setActiveCategory(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                activeCategory === cat
                  ? 'bg-primary text-white'
                  : 'bg-secondary text-muted-foreground hover:text-foreground'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Total Resources', value: resources.length },
          { label: 'Research Papers', value: resources.filter(r => r.category === 'Research').length },
          { label: 'Practical Guides', value: resources.filter(r => r.category === 'Guide' || r.category === 'Best Practice').length },
          { label: 'Legal Resources', value: resources.filter(r => r.category === 'Legal').length },
        ].map(({ label, value }) => (
          <div key={label} className="bg-card border border-border rounded-xl p-3 text-center">
            <p className="text-2xl font-bold font-dm text-foreground">{value}</p>
            <p className="text-xs text-muted-foreground mt-0.5">{label}</p>
          </div>
        ))}
      </div>

      {/* Resource Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filtered.map(resource => {
          const catConfig = categoryConfig[resource.category] || categoryConfig.Research;
          const CatIcon = catConfig.icon;
          return (
            <a
              key={resource.id}
              href={resource.url}
              target={resource.url !== '#' ? '_blank' : undefined}
              rel="noopener noreferrer"
              className="bg-card border border-border rounded-xl p-5 card-hover flex flex-col gap-3 group cursor-pointer"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2">
                  <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium border ${catConfig.color}`}>
                    <CatIcon className="w-3 h-3" />
                    {resource.category}
                  </span>
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${levelColors[resource.level]}`}>
                    {resource.level}
                  </span>
                </div>
                <ExternalLink className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors flex-shrink-0 mt-0.5" />
              </div>

              <div>
                <h3 className="text-sm font-semibold text-foreground group-hover:text-primary transition-colors leading-snug">{resource.title}</h3>
                <p className="text-xs text-muted-foreground mt-1.5 leading-relaxed line-clamp-2">{resource.description}</p>
              </div>

              <div className="flex items-center justify-between mt-auto">
                <div className="flex items-center gap-3 flex-wrap">
                  {resource.tags.slice(0, 2).map(tag => (
                    <span key={tag} className="text-xs text-muted-foreground/70 flex items-center gap-1">
                      <Tag className="w-2.5 h-2.5" />{tag}
                    </span>
                  ))}
                </div>
                <span className="text-xs text-muted-foreground flex items-center gap-1">
                  <Clock className="w-3 h-3" />{resource.readTime}
                </span>
              </div>
            </a>
          );
        })}
      </div>

      {filtered.length === 0 && (
        <div className="text-center py-16 bg-card border border-border rounded-xl">
          <BookOpen className="w-12 h-12 text-muted-foreground mx-auto mb-3 opacity-30" />
          <p className="text-foreground font-medium">No resources found</p>
          <p className="text-muted-foreground text-sm mt-1">Try different search terms or categories</p>
        </div>
      )}
    </div>
  );
}