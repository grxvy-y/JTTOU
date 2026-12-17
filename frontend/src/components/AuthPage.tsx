import { useState } from 'react'
import { Lock, Sparkles, AlertTriangle } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import type { UserRole } from '../types/auth'
import jttouLogo from '../assets/JTTOU.svg'
import PrivacyPolicyModal from './PrivacyPolicyModal'
import { RoleIcon } from './Icons'

type AuthMode = 'login' | 'signup'

const ease = 'cubic-bezier(0.4, 0, 0.2, 1)'

export default function AuthPage() {
  const { loginAsAdmin, loginAsPookie, loginAsUser, registerUser } = useAuth()

  // Default role is 'user' (JTTOU registered user)
  const [selectedRole, setSelectedRole] = useState<UserRole>('user')
  const [authMode, setAuthMode] = useState<AuthMode>('login')

  // Form fields
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [country, setCountry] = useState('')
  const [province, setProvince] = useState('')
  const [agreeToPolicy, setAgreeToPolicy] = useState(false)
  const [isPolicyModalOpen, setIsPolicyModalOpen] = useState(false)

  // UI state
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)

  // Switch role handler: resets inputs and errors
  const handleRoleSelect = (role: UserRole) => {
    setSelectedRole(role)
    setError(null)
    setPassword('')
    if (role !== 'user') {
      setAuthMode('login')
    }
  }

  // Handle Login submission
  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setSubmitting(true)

    try {
      if (selectedRole === 'admin') {
        const res = loginAsAdmin(password)
        if (!res.success) setError(res.error || 'Invalid admin credentials')
      } else if (selectedRole === 'pookie') {
        const res = loginAsPookie(password)
        if (!res.success) setError(res.error || 'Invalid pookie credentials')
      } else {
        const res = loginAsUser(username, password)
        if (!res.success) setError(res.error || 'Invalid username or password')
      }
    } finally {
      setSubmitting(false)
    }
  }

  // Handle Sign Up submission
  const handleSignUp = (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (!username.trim() || !password.trim() || !firstName.trim() || !lastName.trim()) {
      setError('Please fill in all required fields (Username, Password, First & Last Name).')
      return
    }

    if (!agreeToPolicy) {
      setError('Please review and agree to the Standard Level Privacy Policy to create your account.')
      return
    }

    setSubmitting(true)
    try {
      const res = registerUser({
        username,
        password,
        firstName,
        lastName,
        country,
        province,
        acceptPrivacyPolicy: true,
      })
      if (!res.success) {
        setError(res.error || 'Registration failed')
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div
      style={{
        minHeight: '100vh',
        width: '100%',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
        padding: '32px 20px',
        boxSizing: 'border-box',
        overflow: 'hidden',
        fontFamily: "'Average Sans', sans-serif",
        backgroundColor: 'var(--color-bg)',
      }}
    >
      {/* Smooth blurred background layer to reduce grain */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          zIndex: 0,
          background: 'url(/bg3.jpg) center center / cover no-repeat',
          filter: 'blur(6px)',
          transform: 'scale(1.04)',
          pointerEvents: 'none',
        }}
      />

      {/* Main Glassmorphic Card */}
      <div
        style={{
          width: '100%',
          maxWidth: authMode === 'signup' ? '480px' : '440px',
          background: 'rgba(199, 146, 158, 0.90)',
          backdropFilter: 'blur(20px)',
          WebkitBackdropFilter: 'blur(20px)',
          border: '1px solid rgba(229, 22, 76, 0.18)',
          borderRadius: '24px',
          padding: '36px 32px',
          boxShadow: '0 16px 48px rgba(69, 7, 23, 0.16), 0 2px 8px rgba(229, 22, 76, 0.08)',
          position: 'relative',
          zIndex: 2,
          transition: `all 0.4s ${ease}`,
        }}
      >
        {/* Brand Header */}
        <div style={{ textAlign: 'center', marginBottom: '24px' }}>
          <img
            src={jttouLogo}
            alt="JTTOU Logo"
            style={{ height: '36px', width: 'auto', margin: '0 auto 10px', display: 'block' }}
          />
          <h1
            style={{
              fontSize: '1.65rem',
              fontWeight: 400,
              color: 'var(--color-accent)',
              margin: '0 0 6px',
              letterSpacing: '0.02em',
            }}
          >
            {authMode === 'signup' ? 'Create Account' : 'Welcome to JTTOU'}
          </h1>
          <p
            style={{
              fontSize: '0.84rem',
              color: 'var(--color-text)',
              opacity: 0.68,
              margin: 0,
              lineHeight: 1.45,
            }}
          >
            {authMode === 'signup'
              ? 'Join to access your personalized schedule & preview admin availability'
              : 'Sign in to access your roster, calendar, and schedule sync'}
          </p>
        </div>

        {/* ── 3 Role Icon Indicators (Visible on Login) ── */}
        {authMode === 'login' && (
          <div style={{ marginBottom: '22px' }}>
            <p
              style={{
                fontSize: '0.72rem',
                letterSpacing: '0.12em',
                textTransform: 'uppercase',
                color: 'var(--color-accent)',
                opacity: 0.6,
                margin: '0 0 10px',
                textAlign: 'center',
              }}
            >
              Select Login Role
            </p>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3, 1fr)',
                gap: '8px',
                background: 'rgba(69, 7, 23, 0.05)',
                padding: '5px',
                borderRadius: '16px',
                border: '1px solid rgba(229, 22, 76, 0.12)',
              }}
            >
              {/* 1. Admin */}
              <button
                type="button"
                id="role-btn-admin"
                onClick={() => handleRoleSelect('admin')}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '4px',
                  padding: '10px 6px',
                  borderRadius: '12px',
                  border: selectedRole === 'admin' ? '1px solid rgba(229, 22, 76, 0.35)' : '1px solid transparent',
                  background: selectedRole === 'admin' ? '#c7929e' : 'transparent',
                  color: 'var(--color-accent)',
                  cursor: 'pointer',
                  boxShadow: selectedRole === 'admin' ? '0 2px 10px rgba(69, 7, 23, 0.10)' : 'none',
                  transition: `all 0.25s ${ease}`,
                }}
              >
                <RoleIcon role="admin" size={20} />
                <span style={{ fontSize: '0.78rem', fontFamily: "'Average Sans', sans-serif" }}>Admin</span>
              </button>

              {/* 2. JTTOU User (DEFAULT) */}
              <button
                type="button"
                id="role-btn-user"
                onClick={() => handleRoleSelect('user')}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '4px',
                  padding: '10px 6px',
                  borderRadius: '12px',
                  border: selectedRole === 'user' ? '1px solid rgba(229, 22, 76, 0.35)' : '1px solid transparent',
                  background: selectedRole === 'user' ? '#c7929e' : 'transparent',
                  color: 'var(--color-accent)',
                  cursor: 'pointer',
                  boxShadow: selectedRole === 'user' ? '0 2px 10px rgba(69, 7, 23, 0.10)' : 'none',
                  transition: `all 0.25s ${ease}`,
                }}
              >
                <RoleIcon role="user" size={20} />
                <span style={{ fontSize: '0.78rem', fontFamily: "'Average Sans', sans-serif" }}>JTTOU User</span>
              </button>

              {/* 3. Pookie */}
              <button
                type="button"
                id="role-btn-pookie"
                onClick={() => handleRoleSelect('pookie')}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '4px',
                  padding: '10px 6px',
                  borderRadius: '12px',
                  border: selectedRole === 'pookie' ? '1px solid rgba(229, 22, 76, 0.35)' : '1px solid transparent',
                  background: selectedRole === 'pookie' ? '#c7929e' : 'transparent',
                  color: 'var(--color-accent)',
                  cursor: 'pointer',
                  boxShadow: selectedRole === 'pookie' ? '0 2px 10px rgba(69, 7, 23, 0.10)' : 'none',
                  transition: `all 0.25s ${ease}`,
                }}
              >
                <RoleIcon role="pookie" size={20} />
                <span style={{ fontSize: '0.78rem', fontFamily: "'Average Sans', sans-serif" }}>Pookie</span>
              </button>
            </div>
          </div>
        )}

        {/* Informational banner based on role */}
        {authMode === 'login' && selectedRole !== 'user' && (
          <div
            style={{
              padding: '10px 14px',
              borderRadius: '12px',
              background: 'rgba(229, 22, 76, 0.08)',
              border: '1px solid rgba(229, 22, 76, 0.18)',
              marginBottom: '18px',
              fontSize: '0.78rem',
              color: 'var(--color-accent)',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            {selectedRole === 'admin'
              ? <Lock size={15} strokeWidth={2.1} color="#450717" />
              : <Sparkles size={15} strokeWidth={2.1} color="#e5164c" />}
            <span>
              {selectedRole === 'admin'
                ? 'Admin portal — Enter your administrative master key.'
                : 'Pookie portal — Sync your shared calendars with Admin.'}
            </span>
          </div>
        )}

        {/* Error notification */}
        {error && (
          <div
            role="alert"
            style={{
              padding: '10px 14px',
              borderRadius: '12px',
              background: 'rgba(229, 22, 76, 0.12)',
              border: '1px solid rgba(229, 22, 76, 0.30)',
              color: '#e5164c',
              fontSize: '0.8rem',
              marginBottom: '16px',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
            }}
          >
            <AlertTriangle size={15} strokeWidth={2.1} color="#e5164c" />
            <span>{error}</span>
          </div>
        )}

        {/* ── FORM ── */}
        {authMode === 'login' ? (
          <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {/* Username field (ONLY for JTTOU User) */}
            {selectedRole === 'user' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <label
                  htmlFor="login-username"
                  style={{ fontSize: '0.8rem', color: 'var(--color-accent)', opacity: 0.8 }}
                >
                  Username
                </label>
                <input
                  id="login-username"
                  type="text"
                  required
                  placeholder="Enter your username"
                  value={username}
                  onChange={e => setUsername(e.target.value)}
                  style={{
                    padding: '12px 16px',
                    borderRadius: '12px',
                    border: '1.5px solid rgba(229, 22, 76, 0.18)',
                    background: 'rgba(255, 255, 255, 0.90)',
                    fontFamily: "'Average Sans', sans-serif",
                    fontSize: '0.9rem',
                    color: 'var(--color-accent)',
                    outline: 'none',
                    transition: 'border-color 0.2s, box-shadow 0.2s',
                  }}
                  onFocus={e => {
                    e.currentTarget.style.borderColor = '#e5164c'
                    e.currentTarget.style.boxShadow = '0 0 0 3px rgba(229, 22, 76, 0.16)'
                  }}
                  onBlur={e => {
                    e.currentTarget.style.borderColor = 'rgba(229, 22, 76, 0.18)'
                    e.currentTarget.style.boxShadow = 'none'
                  }}
                />
              </div>
            )}

            {/* Password field (For ALL roles) */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <label
                  htmlFor="login-password"
                  style={{ fontSize: '0.8rem', color: 'var(--color-accent)', opacity: 0.8 }}
                >
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => setShowPassword(s => !s)}
                  style={{
                    background: 'none',
                    border: 'none',
                    fontSize: '0.72rem',
                    color: '#e5164c',
                    opacity: 0.75,
                    cursor: 'pointer',
                    padding: 0,
                  }}
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                required
                placeholder={
                  selectedRole === 'admin'
                    ? 'Admin password'
                    : selectedRole === 'pookie'
                    ? 'Pookie password'
                    : 'Enter your password'
                }
                value={password}
                onChange={e => setPassword(e.target.value)}
                style={{
                  padding: '12px 16px',
                  borderRadius: '12px',
                  border: '1.5px solid rgba(229, 22, 76, 0.18)',
                  background: 'rgba(255, 255, 255, 0.90)',
                  fontFamily: "'Average Sans', sans-serif",
                  fontSize: '0.9rem',
                  color: 'var(--color-accent)',
                  outline: 'none',
                  transition: 'border-color 0.2s, box-shadow 0.2s',
                }}
                onFocus={e => {
                  e.currentTarget.style.borderColor = '#e5164c'
                  e.currentTarget.style.boxShadow = '0 0 0 3px rgba(229, 22, 76, 0.16)'
                }}
                onBlur={e => {
                  e.currentTarget.style.borderColor = 'rgba(229, 22, 76, 0.18)'
                  e.currentTarget.style.boxShadow = 'none'
                }}
              />
            </div>

            {/* Confirm button */}
            <button
              id="auth-submit-btn"
              type="submit"
              disabled={submitting}
              style={{
                marginTop: '4px',
                padding: '13px 24px',
                borderRadius: '12px',
                border: 'none',
                background: 'linear-gradient(135deg, #e5164c 0%, #450717 100%)',
                color: '#FEFAFF',
                fontSize: '0.94rem',
                fontWeight: 600,
                fontFamily: "'Average Sans', sans-serif",
                letterSpacing: '0.03em',
                cursor: submitting ? 'wait' : 'pointer',
                boxShadow: '0 4px 18px rgba(69, 7, 23, 0.28)',
                transition: 'all 0.2s ease',
              }}
              onMouseEnter={e => {
                e.currentTarget.style.transform = 'translateY(-1px)'
                e.currentTarget.style.boxShadow = '0 8px 24px rgba(229, 22, 76, 0.36)'
              }}
              onMouseLeave={e => {
                e.currentTarget.style.transform = 'translateY(0)'
                e.currentTarget.style.boxShadow = '0 4px 18px rgba(69, 7, 23, 0.28)'
              }}
            >
              {submitting
                ? 'Verifying…'
                : selectedRole === 'admin'
                ? 'Confirm Admin Sign In'
                : selectedRole === 'pookie'
                ? 'Confirm Pookie Sign In'
                : 'Confirm & Sign In'}
            </button>

            {/* Sign up text link (underneath username and password box for JTTOU User) */}
            {selectedRole === 'user' && (
              <div style={{ textAlign: 'center', marginTop: '4px' }}>
                <span style={{ fontSize: '0.8rem', color: 'var(--color-text)', opacity: 0.65 }}>
                  Don't have an account?{' '}
                </span>
                <button
                  type="button"
                  id="switch-to-signup-btn"
                  onClick={() => {
                    setAuthMode('signup')
                    setError(null)
                  }}
                  style={{
                    background: 'none',
                    border: 'none',
                    padding: 0,
                    fontSize: '0.82rem',
                    color: '#e5164c',
                    fontWeight: 700,
                    textDecoration: 'underline',
                    cursor: 'pointer',
                    fontFamily: "'Average Sans', sans-serif",
                  }}
                >
                  Sign up
                </button>
              </div>
            )}
          </form>
        ) : (
          /* ── SIGN UP FORM ── */
          <form onSubmit={handleSignUp} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {/* First & Last Name (Required) */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                <label htmlFor="reg-first-name" style={{ fontSize: '0.78rem', color: 'var(--color-accent)' }}>
                  First Name <span style={{ color: '#e5164c' }}>*</span>
                </label>
                <input
                  id="reg-first-name"
                  type="text"
                  required
                  placeholder="First name"
                  value={firstName}
                  onChange={e => setFirstName(e.target.value)}
                  style={{
                    padding: '11px 14px',
                    borderRadius: '12px',
                    border: '1.5px solid rgba(229, 22, 76, 0.18)',
                    background: 'rgba(255, 255, 255, 0.90)',
                    fontFamily: "'Average Sans', sans-serif",
                    fontSize: '0.86rem',
                    color: 'var(--color-accent)',
                    outline: 'none',
                    transition: 'border-color 0.2s, box-shadow 0.2s',
                  }}
                  onFocus={e => {
                    e.currentTarget.style.borderColor = '#e5164c'
                    e.currentTarget.style.boxShadow = '0 0 0 3px rgba(229, 22, 76, 0.16)'
                  }}
                  onBlur={e => {
                    e.currentTarget.style.borderColor = 'rgba(229, 22, 76, 0.18)'
                    e.currentTarget.style.boxShadow = 'none'
                  }}
                />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                <label htmlFor="reg-last-name" style={{ fontSize: '0.78rem', color: 'var(--color-accent)' }}>
                  Last Name <span style={{ color: '#e5164c' }}>*</span>
                </label>
                <input
                  id="reg-last-name"
                  type="text"
                  required
                  placeholder="Last name"
                  value={lastName}
                  onChange={e => setLastName(e.target.value)}
                  style={{
                    padding: '11px 14px',
                    borderRadius: '12px',
                    border: '1.5px solid rgba(229, 22, 76, 0.18)',
                    background: 'rgba(255, 255, 255, 0.90)',
                    fontFamily: "'Average Sans', sans-serif",
                    fontSize: '0.86rem',
                    color: 'var(--color-accent)',
                    outline: 'none',
                    transition: 'border-color 0.2s, box-shadow 0.2s',
                  }}
                  onFocus={e => {
                    e.currentTarget.style.borderColor = '#e5164c'
                    e.currentTarget.style.boxShadow = '0 0 0 3px rgba(229, 22, 76, 0.16)'
                  }}
                  onBlur={e => {
                    e.currentTarget.style.borderColor = 'rgba(229, 22, 76, 0.18)'
                    e.currentTarget.style.boxShadow = 'none'
                  }}
                />
              </div>
            </div>

            {/* Username (Required) */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
              <label htmlFor="reg-username" style={{ fontSize: '0.78rem', color: 'var(--color-accent)' }}>
                Username <span style={{ color: '#e5164c' }}>*</span>
              </label>
              <input
                id="reg-username"
                type="text"
                required
                placeholder="Choose a username"
                value={username}
                onChange={e => setUsername(e.target.value)}
                style={{
                  padding: '11px 14px',
                  borderRadius: '12px',
                  border: '1.5px solid rgba(229, 22, 76, 0.18)',
                  background: 'rgba(255, 255, 255, 0.90)',
                  fontFamily: "'Average Sans', sans-serif",
                  fontSize: '0.86rem',
                  color: 'var(--color-accent)',
                  outline: 'none',
                  transition: 'border-color 0.2s, box-shadow 0.2s',
                }}
                onFocus={e => {
                  e.currentTarget.style.borderColor = '#e5164c'
                  e.currentTarget.style.boxShadow = '0 0 0 3px rgba(229, 22, 76, 0.16)'
                }}
                onBlur={e => {
                  e.currentTarget.style.borderColor = 'rgba(229, 22, 76, 0.18)'
                  e.currentTarget.style.boxShadow = 'none'
                }}
              />
            </div>

            {/* Password (Required) */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <label htmlFor="reg-password" style={{ fontSize: '0.78rem', color: 'var(--color-accent)' }}>
                  Password <span style={{ color: '#e5164c' }}>*</span>
                </label>
                <button
                  type="button"
                  onClick={() => setShowPassword(s => !s)}
                  style={{
                    background: 'none',
                    border: 'none',
                    fontSize: '0.72rem',
                    color: '#e5164c',
                    opacity: 0.75,
                    cursor: 'pointer',
                    padding: 0,
                  }}
                >
                  {showPassword ? 'Hide' : 'Show'}
                </button>
              </div>
              <input
                id="reg-password"
                type={showPassword ? 'text' : 'password'}
                required
                placeholder="Create a password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                style={{
                  padding: '11px 14px',
                  borderRadius: '12px',
                  border: '1.5px solid rgba(229, 22, 76, 0.18)',
                  background: 'rgba(255, 255, 255, 0.90)',
                  fontFamily: "'Average Sans', sans-serif",
                  fontSize: '0.86rem',
                  color: 'var(--color-accent)',
                  outline: 'none',
                  transition: 'border-color 0.2s, box-shadow 0.2s',
                }}
                onFocus={e => {
                  e.currentTarget.style.borderColor = '#e5164c'
                  e.currentTarget.style.boxShadow = '0 0 0 3px rgba(229, 22, 76, 0.16)'
                }}
                onBlur={e => {
                  e.currentTarget.style.borderColor = 'rgba(229, 22, 76, 0.18)'
                  e.currentTarget.style.boxShadow = 'none'
                }}
              />
            </div>

            {/* Country & Province (Optional) */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                <label htmlFor="reg-country" style={{ fontSize: '0.78rem', color: 'var(--color-accent)', opacity: 0.75 }}>
                  Country <span style={{ opacity: 0.55 }}>(optional)</span>
                </label>
                <input
                  id="reg-country"
                  type="text"
                  placeholder="e.g. Canada"
                  value={country}
                  onChange={e => setCountry(e.target.value)}
                  style={{
                    padding: '11px 14px',
                    borderRadius: '12px',
                    border: '1.5px solid rgba(229, 22, 76, 0.16)',
                    background: 'rgba(255, 255, 255, 0.90)',
                    fontFamily: "'Average Sans', sans-serif",
                    fontSize: '0.86rem',
                    color: 'var(--color-accent)',
                    outline: 'none',
                    transition: 'border-color 0.2s, box-shadow 0.2s',
                  }}
                  onFocus={e => {
                    e.currentTarget.style.borderColor = '#e5164c'
                    e.currentTarget.style.boxShadow = '0 0 0 3px rgba(229, 22, 76, 0.16)'
                  }}
                  onBlur={e => {
                    e.currentTarget.style.borderColor = 'rgba(229, 22, 76, 0.16)'
                    e.currentTarget.style.boxShadow = 'none'
                  }}
                />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                <label htmlFor="reg-province" style={{ fontSize: '0.78rem', color: 'var(--color-accent)', opacity: 0.75 }}>
                  Province / State <span style={{ opacity: 0.55 }}>(optional)</span>
                </label>
                <input
                  id="reg-province"
                  type="text"
                  placeholder="e.g. Ontario"
                  value={province}
                  onChange={e => setProvince(e.target.value)}
                  style={{
                    padding: '11px 14px',
                    borderRadius: '12px',
                    border: '1.5px solid rgba(229, 22, 76, 0.16)',
                    background: 'rgba(255, 255, 255, 0.90)',
                    fontFamily: "'Average Sans', sans-serif",
                    fontSize: '0.86rem',
                    color: 'var(--color-accent)',
                    outline: 'none',
                    transition: 'border-color 0.2s, box-shadow 0.2s',
                  }}
                  onFocus={e => {
                    e.currentTarget.style.borderColor = '#e5164c'
                    e.currentTarget.style.boxShadow = '0 0 0 3px rgba(229, 22, 76, 0.16)'
                  }}
                  onBlur={e => {
                    e.currentTarget.style.borderColor = 'rgba(229, 22, 76, 0.16)'
                    e.currentTarget.style.boxShadow = 'none'
                  }}
                />
              </div>
            </div>

            {/* Standard Level Privacy Policy Agreement Checkbox */}
            <div
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: '10px',
                padding: '10px 12px',
                borderRadius: '12px',
                background: 'rgba(69, 7, 23, 0.04)',
                border: '1px solid rgba(229, 22, 76, 0.12)',
                marginTop: '2px',
              }}
            >
              <input
                id="agree-privacy-policy"
                type="checkbox"
                checked={agreeToPolicy}
                onChange={e => setAgreeToPolicy(e.target.checked)}
                style={{
                  marginTop: '3px',
                  cursor: 'pointer',
                  accentColor: '#e5164c',
                  width: '16px',
                  height: '16px',
                }}
              />
              <label
                htmlFor="agree-privacy-policy"
                style={{
                  fontSize: '0.78rem',
                  color: 'var(--color-text)',
                  lineHeight: 1.4,
                  cursor: 'pointer',
                  flex: 1,
                }}
              >
                I agree to the{' '}
                <button
                  type="button"
                  id="view-signup-privacy-btn"
                  onClick={() => setIsPolicyModalOpen(true)}
                  style={{
                    background: 'none',
                    border: 'none',
                    padding: 0,
                    color: '#e5164c',
                    fontWeight: 700,
                    textDecoration: 'underline',
                    cursor: 'pointer',
                    fontFamily: "'Average Sans', sans-serif",
                    fontSize: '0.78rem',
                  }}
                >
                  Standard Level Privacy Policy
                </button>{' '}
                <span style={{ color: '#e5164c' }}>*</span>
                <span style={{ display: 'block', opacity: 0.65, fontSize: '0.72rem', marginTop: '2px' }}>
                  Ensures personal shifts & notes stay private and requires mutual consent for calendar sync.
                </span>
              </label>
            </div>

            {/* Confirm Registration Button */}
            <button
              id="confirm-signup-btn"
              type="submit"
              disabled={submitting}
              style={{
                marginTop: '4px',
                padding: '13px 24px',
                borderRadius: '12px',
                border: 'none',
                background: 'linear-gradient(135deg, #e5164c 0%, #450717 100%)',
                color: '#FEFAFF',
                fontSize: '0.94rem',
                fontWeight: 600,
                fontFamily: "'Average Sans', sans-serif",
                letterSpacing: '0.03em',
                cursor: submitting ? 'wait' : 'pointer',
                boxShadow: '0 4px 18px rgba(69, 7, 23, 0.28)',
                transition: 'all 0.2s ease',
              }}
              onMouseEnter={e => {
                e.currentTarget.style.transform = 'translateY(-1px)'
                e.currentTarget.style.boxShadow = '0 8px 24px rgba(229, 22, 76, 0.36)'
              }}
              onMouseLeave={e => {
                e.currentTarget.style.transform = 'translateY(0)'
                e.currentTarget.style.boxShadow = '0 4px 18px rgba(69, 7, 23, 0.28)'
              }}
            >
              {submitting ? 'Creating account…' : 'Confirm Registration & Enter'}
            </button>

            {/* Back to Login link */}
            <div style={{ textAlign: 'center', marginTop: '2px' }}>
              <span style={{ fontSize: '0.8rem', color: 'var(--color-text)', opacity: 0.65 }}>
                Already have an account?{' '}
              </span>
              <button
                type="button"
                id="back-to-login-btn"
                onClick={() => {
                  setAuthMode('login')
                  setError(null)
                }}
                style={{
                  background: 'none',
                  border: 'none',
                  padding: 0,
                  fontSize: '0.82rem',
                  color: 'var(--color-accent)',
                  fontWeight: 700,
                  textDecoration: 'underline',
                  cursor: 'pointer',
                  fontFamily: "'Average Sans', sans-serif",
                }}
              >
                Log in
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Standard Level Privacy Policy Modal Preview */}
      <PrivacyPolicyModal
        isOpen={isPolicyModalOpen}
        onClose={() => setIsPolicyModalOpen(false)}
        onAccept={() => {
          setAgreeToPolicy(true)
          setIsPolicyModalOpen(false)
        }}
        showAcceptButton={true}
      />

      {/* Footer copyright note */}
      <p style={{ marginTop: '24px', fontSize: '0.72rem', color: 'var(--color-accent)', opacity: 0.45 }}>
        JTTOU © 2026 • Secure Role-Based Scheduling
      </p>
    </div>
  )
}
