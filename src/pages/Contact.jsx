import { Mail, MessageSquare, Twitter, Linkedin } from 'lucide-react';

export default function Contact() {
  return (
    <div className="max-w-2xl mx-auto px-6 py-12 text-foreground">
      <h1 className="text-3xl font-bold font-dm mb-3 gradient-text">Contact Us</h1>
      <p className="text-muted-foreground text-[15px] mb-10">
        Have a question, a partnership inquiry, or need support? We'd love to hear from you.
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <a href="mailto:hello@biasguard.app"
          className="flex items-start gap-4 bg-card border border-border rounded-xl p-5 hover:border-primary/50 transition-colors group">
          <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
            <Mail className="w-5 h-5 text-primary" />
          </div>
          <div>
            <p className="text-sm font-semibold text-foreground group-hover:text-primary transition-colors">Email</p>
            <p className="text-xs text-muted-foreground mt-0.5">hello@biasguard.app</p>
            <p className="text-xs text-muted-foreground">General inquiries &amp; support</p>
          </div>
        </a>

        <a href="mailto:sales@biasguard.app"
          className="flex items-start gap-4 bg-card border border-border rounded-xl p-5 hover:border-primary/50 transition-colors group">
          <div className="w-10 h-10 rounded-lg bg-accent/10 flex items-center justify-center flex-shrink-0">
            <MessageSquare className="w-5 h-5 text-accent" />
          </div>
          <div>
            <p className="text-sm font-semibold text-foreground group-hover:text-primary transition-colors">Sales</p>
            <p className="text-xs text-muted-foreground mt-0.5">sales@biasguard.app</p>
            <p className="text-xs text-muted-foreground">Enterprise &amp; partnerships</p>
          </div>
        </a>

        <a href="https://twitter.com/biasguardapp" target="_blank" rel="noopener noreferrer"
          className="flex items-start gap-4 bg-card border border-border rounded-xl p-5 hover:border-primary/50 transition-colors group">
          <div className="w-10 h-10 rounded-lg bg-info/10 flex items-center justify-center flex-shrink-0">
            <Twitter className="w-5 h-5 text-info" />
          </div>
          <div>
            <p className="text-sm font-semibold text-foreground group-hover:text-primary transition-colors">Twitter / X</p>
            <p className="text-xs text-muted-foreground mt-0.5">@biasguardapp</p>
            <p className="text-xs text-muted-foreground">Updates &amp; announcements</p>
          </div>
        </a>

        <a href="https://linkedin.com/company/biasguard" target="_blank" rel="noopener noreferrer"
          className="flex items-start gap-4 bg-card border border-border rounded-xl p-5 hover:border-primary/50 transition-colors group">
          <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
            <Linkedin className="w-5 h-5 text-primary" />
          </div>
          <div>
            <p className="text-sm font-semibold text-foreground group-hover:text-primary transition-colors">LinkedIn</p>
            <p className="text-xs text-muted-foreground mt-0.5">BiasGuard</p>
            <p className="text-xs text-muted-foreground">Follow our company page</p>
          </div>
        </a>
      </div>
    </div>
  );
}