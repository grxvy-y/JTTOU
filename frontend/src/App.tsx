import { Component, type ErrorInfo, type ReactNode } from 'react'
import { AlertTriangle } from 'lucide-react'
import { AuthProvider, useAuth } from './context/AuthContext'
import { useSmoothScroll } from './hooks'
import Navbar from './components/Navbar'
import FileDropZone from './components/FileDropZone'
import Calendar from './components/Calendar'
import AuthPage from './components/AuthPage'
import { RoleIcon } from './components/Icons'

interface ErrorBoundaryProps {
  children: ReactNode
}

interface ErrorBoundaryState {
  hasError: boolean
  error: Error | null
}

class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error }
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('App runtime error caught by boundary:', error, errorInfo)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{
          minHeight: '100vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: '#c7929e',
          padding: '24px',
          fontFamily: "'Average Sans', sans-serif",
          color: '#000000',
          textAlign: 'center',
        }}>
          <div style={{
            background: 'rgba(219, 184, 190, 0.94)',
            padding: '32px',
            borderRadius: '24px',
            border: '1px solid rgba(69, 7, 23, 0.25)',
            boxShadow: '0 12px 40px rgba(69, 7, 23, 0.18)',
            maxWidth: '480px',
            width: '100%',
          }}>
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '12px' }}>
              <AlertTriangle size={36} strokeWidth={2} color="#e5164c" />
            </div>
            <h2 style={{ margin: '0 0 10px 0', fontSize: '1.25rem', fontFamily: "'Rammetto One', cursive", color: '#450717' }}>Something went wrong</h2>
            <p style={{ margin: '0 0 20px 0', fontSize: '0.85rem', color: '#000000', opacity: 0.8 }}>
              {this.state.error?.message || 'An unexpected error occurred.'}
            </p>
            <button
              onClick={() => {
                this.setState({ hasError: false, error: null })
                window.location.reload()
              }}
              style={{
                padding: '10px 20px',
                borderRadius: '12px',
                background: '#e5164c',
                color: '#ffffff',
                border: 'none',
                fontFamily: 'inherit',
                fontSize: '0.9rem',
                cursor: 'pointer',
              }}
            >
              Reload Page
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

function AppContent() {
  const { currentUser } = useAuth()
  useSmoothScroll()

  // Before a user can view both the first and second hero section: have them in a login page
  if (!currentUser) {
    return <AuthPage />
  }

  const roleBadgeText =
    currentUser.role === 'admin'
      ? 'Master Admin Mode • Shared Calendar'
      : currentUser.role === 'pookie'
      ? 'Pookie Mode • Synced with Admin'
      : `${currentUser.firstName}'s Calendar • Previewing Admin's Busy Days`

  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        overflowX: 'clip',
        backgroundColor: 'var(--color-bg)',
        color: 'var(--color-text)',
        display: 'flex',
        flexDirection: 'column',
        fontFamily: "'Average Sans', sans-serif",
      }}
    >
      {/* Smooth blurred background layer to reduce grain */}
      <div
        aria-hidden="true"
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 0,
          backgroundImage: 'url(/bg3.jpg)',
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          backgroundRepeat: 'no-repeat',
          filter: 'blur(6px)',
          transform: 'scale(1.04)',
          pointerEvents: 'none',
        }}
      />

      <Navbar />

      {/* Dropbox (First Hero Section) */}
      <main
        id="home"
        style={{
          minHeight: '100vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'flex-start',
          gap: '32px',
          paddingTop: 'clamp(132px, 17vh, 190px)',
          paddingBottom: '40px',
          paddingInline: '24px',
          position: 'relative',
          zIndex: 1,
          textAlign: 'center',
          boxSizing: 'border-box',
        }}
      >
        <FileDropZone />
      </main>

      {/* Calendar section (Second Hero Section) */}
      <section
        id="calendar"
        style={{
          minHeight: '100vh',
          position: 'relative',
          zIndex: 1,
          padding: '80px 24px 40px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          gap: '16px',
          boxSizing: 'border-box',
        }}
      >
        {/* Section heading */}
        <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <p
            style={{
              fontSize: '0.72rem',
              letterSpacing: '0.2em',
              textTransform: 'uppercase',
              color: '#450717',
              opacity: 0.85,
              margin: 0,
              fontFamily: "'Average Sans', sans-serif",
            }}
          >
            Schedule
          </p>
          <h2
            style={{
              fontSize: 'clamp(1.6rem, 4vw, 2.4rem)',
              fontWeight: 400,
              color: '#450717',
              margin: 0,
              fontFamily: "'Rammetto One', cursive",
              textShadow: '0 2px 16px rgba(199, 146, 158, 0.7)',
            }}
          >
            Calendar
          </h2>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '7px',
              padding: '5px 16px',
              borderRadius: '999px',
              background: 'rgba(199, 146, 158, 0.88)',
              backdropFilter: 'blur(12px)',
              WebkitBackdropFilter: 'blur(12px)',
              border: '1px solid rgba(69, 7, 23, 0.25)',
              boxShadow: '0 2px 14px rgba(69, 7, 23, 0.10)',
              fontSize: '0.74rem',
              fontWeight: 600,
              color: '#000000',
              margin: '2px auto 0',
            }}
          >
            <RoleIcon role={currentUser.role} size={14} />
            <span>{roleBadgeText}</span>
          </div>
        </div>

        <Calendar />
      </section>

      {/* Footer */}
      <footer
        id="footer"
        style={{
          borderTop: '1px solid rgba(69, 7, 23, 0.22)',
          background: 'rgba(219, 184, 190, 0.84)',
          backdropFilter: 'blur(16px)',
          WebkitBackdropFilter: 'blur(16px)',
          padding: '28px 24px',
          textAlign: 'center',
          position: 'relative',
          zIndex: 1,
        }}
      >
        <p style={{ fontSize: '0.78rem', color: '#000000', opacity: 0.75, margin: 0 }}>
          JTTOU © 2026
        </p>
      </footer>
    </div>
  )
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <AppContent />
      </AuthProvider>
    </ErrorBoundary>
  )
}
