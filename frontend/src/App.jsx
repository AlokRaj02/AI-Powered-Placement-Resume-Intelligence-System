import React, { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, useLocation, Link } from 'react-router-dom';
import Navbar from './components/Navbar';
import UploadForm from './components/UploadForm';
import { Spinner } from './components/ui/feedback';
import ChatWidget from './components/ChatWidget';
import { Toaster } from './components/ui/brand';
import { Button } from './components/ui/button';
import { EmptyState } from './components/ui/page';
import { Compass } from 'lucide-react';

const Dashboard = lazy(() => import('./components/Dashboard'));
const History = lazy(() => import('./components/History'));
const Docs = lazy(() => import('./components/Docs'));
const Optimizer = lazy(() => import('./components/Optimizer'));
const PlacementModule = lazy(() => import('./components/PlacementModule/PlacementModule'));
const PlacementAdmin = lazy(() => import('./components/PlacementModule/PlacementAdmin'));

function PageFallback() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center text-muted-foreground">
      <Spinner className="size-5" />
    </div>
  );
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [pathname]);
  return null;
}

function NotFound() {
  return (
    <EmptyState
      icon={Compass}
      title="Page not found"
      description="The page you're looking for doesn't exist or has moved."
      action={
        <Button asChild>
          <Link to="/">Back to home</Link>
        </Button>
      }
      className="mt-10"
    />
  );
}

function Footer() {
  return (
    <footer className="border-t">
      <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-2 px-4 py-6 text-xs text-muted-foreground sm:flex-row sm:px-6">
        <span>© {new Date().getFullYear()} Resume AI. Resume & placement intelligence.</span>
        <span>Analysis powered by Google Gemini</span>
      </div>
    </footer>
  );
}

function App() {
  return (
    <Router>
      <ScrollToTop />
      <div className="relative isolate flex min-h-dvh flex-col">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[520px] bg-[radial-gradient(60%_70%_at_50%_0%,var(--brand-glow),transparent)]"
        />
        <Navbar />
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
          <Suspense fallback={<PageFallback />}>
          <Routes>
            <Route path="/" element={<UploadForm />} />
            <Route path="/placement" element={<PlacementModule />} />
            <Route path="/placement/admin" element={<PlacementAdmin />} />
            <Route path="/admin" element={<PlacementAdmin />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/history" element={<History />} />
            <Route path="/docs" element={<Docs />} />
            <Route path="/optimizer" element={<Optimizer />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
          </Suspense>
        </main>
        <Footer />
      </div>
      <ChatWidget />
      <Toaster />
    </Router>
  );
}

export default App;
