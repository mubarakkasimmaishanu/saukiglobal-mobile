import React, { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import * as Sentry from '@sentry/react';
import App from './App.tsx';
import './index.css';
import { UserProvider } from './context/UserContext';
import { ThemeProvider } from './context/ThemeContext';
import { AppMirrorProvider } from './context/AppMirrorContext';

const sentryDsn = import.meta.env.VITE_SENTRY_DSN;
if (sentryDsn) {
  const isDev = Boolean(import.meta.env.DEV);
  Sentry.init({
    dsn: sentryDsn,
    environment: isDev ? 'development' : 'production',
    integrations: [
      Sentry.browserTracingIntegration(),
      Sentry.replayIntegration({
        maskAllText: true,
        blockAllMedia: true,
      }),
    ],
    tracesSampleRate: isDev ? 1.0 : 0.2,
    replaysSessionSampleRate: 0,
    replaysOnErrorSampleRate: isDev ? 1.0 : 0.2,
  });
}

// Global error catcher for unhandled exceptions
if (typeof window !== 'undefined') {
  window.addEventListener('error', (event) => {
    console.error('Global window error:', event.error || event.message);
  });
  window.addEventListener('unhandledrejection', (event) => {
    console.error('Unhandled promise rejection:', event.reason);
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Sentry.ErrorBoundary
      fallback={({ resetError }) => (
        <div
          style={{
            minHeight: '100vh',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            background: '#020d08',
            color: '#f4f4f5',
            padding: '24px',
            textAlign: 'center',
            fontFamily: 'system-ui, sans-serif',
          }}
        >
          <h2 style={{ fontSize: '1.25rem', fontWeight: 700, marginBottom: '8px' }}>
            Something went wrong
          </h2>
          <p style={{ color: '#a1a1aa', marginBottom: '20px', maxWidth: '320px' }}>
            We&apos;ve been notified and are looking into it. Please try again.
          </p>
          <button
            type="button"
            onClick={resetError}
            style={{
              background: '#10b981',
              color: '#020d08',
              fontWeight: 600,
              padding: '10px 20px',
              borderRadius: '10px',
              border: 'none',
              cursor: 'pointer',
            }}
          >
            Reload Screen
          </button>
        </div>
      )}
    >
      <AppMirrorProvider>
        <ThemeProvider>
          <UserProvider>
            <App />
          </UserProvider>
        </ThemeProvider>
      </AppMirrorProvider>
    </Sentry.ErrorBoundary>
  </StrictMode>,
);
