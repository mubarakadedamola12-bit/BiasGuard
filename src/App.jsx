import { Toaster } from '@/components/ui/toaster';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClientInstance } from '@/lib/query-client';
import { BrowserRouter as Router, Route, Routes } from 'react-router-dom';
import PageNotFound from './lib/PageNotFound';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import AppLayout from '@/components/layout/AppLayout';
import Dashboard from '@/pages/Dashboard';
import Alerts from '@/pages/Alerts';
import Reports from '@/pages/Reports';
import Education from '@/pages/Education';
import Settings from '@/pages/Settings';
import Candidates from '@/pages/Candidates';
import AccountSettings from '@/pages/AccountSettings';
import About from '@/pages/About';
import Contact from '@/pages/Contact';
import Login from '@/pages/Login';
import AIAssistant from '@/components/AIAssistant';

function AuthenticatedApp() {
  const { isAuthenticated, isLoadingAuth, authError } = useAuth();

  if (isLoadingAuth) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <div className="h-10 w-10 rounded-xl bg-primary/20 flex items-center justify-center">
            <div className="h-5 w-5 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          </div>
          <p className="text-sm text-muted-foreground">Loading BiasGuard...</p>
        </div>
      </div>
    );
  }

  if (authError) {
    return (
      <div role="alert" className="min-h-screen flex items-center justify-center p-6 text-center">
        <div className="max-w-lg space-y-3">
          <h1 className="text-lg font-semibold">Unable to load your BiasGuard account</h1>
          <p className="text-sm text-destructive">{authError.message}</p>
          <button className="text-sm underline" onClick={() => window.location.assign('/login')}>Return to sign in</button>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) return <Login />;

  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/" element={<Dashboard />} />
        <Route path="/candidates" element={<Candidates />} />
        <Route path="/alerts" element={<Alerts />} />
        <Route path="/reports" element={<Reports />} />
        <Route path="/education" element={<Education />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/account" element={<AccountSettings />} />
        <Route path="/about" element={<About />} />
        <Route path="/contact" element={<Contact />} />
      </Route>
      <Route path="*" element={<PageNotFound />} />
    </Routes>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <QueryClientProvider client={queryClientInstance}>
        <Router>
          <AuthenticatedApp />
          <AIAssistant />
        </Router>
        <Toaster />
      </QueryClientProvider>
    </AuthProvider>
  );
}
