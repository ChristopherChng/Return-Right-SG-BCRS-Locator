/**
 * @fileoverview Application Bootstrap Entry Point for ReturnRight SG.
 *
 * Mounts the React root application wrapped in a friendly `ErrorBoundary` so any unexpected
 * runtime or cloud permission errors recover gracefully for children, seniors, and tourists.
 */

import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { LanguageProvider } from './context/LanguageContext.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <LanguageProvider>
      <App />
    </LanguageProvider>
  </ErrorBoundary>,
);
