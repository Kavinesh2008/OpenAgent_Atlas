import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { PageShell } from './components/layout/PageShell';
import { HomePage } from './pages/HomePage';
import { PlaceholderPage } from './pages/PlaceholderPage';

export function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <PageShell>
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route
              path="/directory"
              element={
                <PlaceholderPage
                  title="Agent Directory"
                  description="Curated and user-added public agentic websites conforming to the Worldwide Agentic Web specification."
                  plannedPhase="Phase 2 — Discovery & Validator"
                />
              }
            />
            <Route
              path="/inspector"
              element={
                <PlaceholderPage
                  title="Manifest & Network Inspector"
                  description="Live URL fetching, CORS diagnostics, JSON inspection, and MVP Profile 0.3 conformance validation."
                  plannedPhase="Phase 2 — Discovery & Validator"
                />
              }
            />
            <Route
              path="/lab"
              element={
                <PlaceholderPage
                  title="Multi-Agent Collaboration Lab"
                  description="Consent-gated cross-origin runtime playground demonstrating interoperability between independent agents."
                  plannedPhase="Phase 4 & 5 — Runtime & Multi-Agent Lab"
                />
              }
            />
            <Route
              path="/docs"
              element={
                <PlaceholderPage
                  title="Specification & Architecture Docs"
                  description="Reference guide for OpenAgent Atlas architecture, self-publishing artifacts, and MVP Profile 0.3."
                  plannedPhase="Phase 1 — Self-Publishing & Docs"
                />
              }
            />
            <Route
              path="*"
              element={
                <PlaceholderPage
                  title="Page Not Found"
                  description="The requested route does not exist in OpenAgent Atlas."
                  plannedPhase="Home Navigation"
                />
              }
            />
          </Routes>
        </PageShell>
      </BrowserRouter>
    </ErrorBoundary>
  );
}

export default App;
