import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { X, ShieldCheck } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import PrivacyPolicyModal from './PrivacyPolicyModal'
import { RoleIcon } from './Icons'

interface MyAccountModalProps {
  isOpen: boolean
  onClose: () => void
}

export default function MyAccountModal({ isOpen, onClose }: MyAccountModalProps) {
  const { currentUser } = useAuth()
  const [isPolicyOpen, setIsPolicyOpen] = useState(false)

  const roleTitle = currentUser?.role === 'admin' ? 'Administrator' : currentUser?.role === 'pookie' ? 'Pookie (Partner)' : 'JTTOU User'

  return (
    <>
      <AnimatePresence>
        {isOpen && currentUser && (
          <motion.div
            key="my-account-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 100,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '20px',
              backgroundColor: 'rgba(69, 7, 23, 0.28)',
              backdropFilter: 'blur(8px)',
              WebkitBackdropFilter: 'blur(8px)',
            }}
            onClick={onClose}
          >
            <motion.div
              key="my-account-card"
              initial={{ opacity: 0, scale: 0.95, y: 18 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 14 }}
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              style={{
                width: '100%',
                maxWidth: '440px',
                background: 'rgba(199, 146, 158, 0.45)',
                backdropFilter: 'blur(20px)',
                WebkitBackdropFilter: 'blur(20px)',
                borderRadius: '24px',
                padding: '28px 28px',
                border: '1px solid rgba(229, 22, 76, 0.16)',
                boxShadow: '0 16px 48px rgba(69, 7, 23, 0.2)',
                fontFamily: "'Average Sans', sans-serif",
                position: 'relative',
              }}
              onClick={e => e.stopPropagation()}
            >
        {/* Close button */}
        <button
          onClick={onClose}
          aria-label="Close modal"
          style={{
            position: 'absolute',
            top: '20px',
            right: '20px',
            background: 'none',
            border: 'none',
            fontSize: '18px',
            cursor: 'pointer',
            color: 'var(--color-accent)',
            opacity: 0.5,
            padding: '4px 8px',
            borderRadius: '8px',
          }}
          onMouseEnter={e => (e.currentTarget.style.opacity = '1')}
          onMouseLeave={e => (e.currentTarget.style.opacity = '0.5')}
        >
          <X size={16} strokeWidth={2.2} />
        </button>

        {/* Header with avatar */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '20px' }}>
          <div
            style={{
              width: '56px',
              height: '56px',
              borderRadius: '16px',
              background: 'rgba(69, 7, 23, 0.08)',
              border: '1px solid rgba(69, 7, 23, 0.12)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <RoleIcon role={currentUser.role} size={26} />
          </div>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.25rem', color: 'var(--color-accent)' }}>
              {currentUser.firstName} {currentUser.lastName}
            </h2>
            <p style={{ margin: '3px 0 0', fontSize: '0.8rem', color: 'var(--color-text)', opacity: 0.65 }}>
              @{currentUser.username} • {roleTitle}
            </p>
          </div>
        </div>

        {/* Account Details Box */}
        <div
          style={{
            background: 'rgba(69, 7, 23, 0.04)',
            borderRadius: '16px',
            padding: '16px',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
            border: '1px solid rgba(69, 7, 23, 0.08)',
            marginBottom: '20px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem' }}>
            <span style={{ color: 'var(--color-text)', opacity: 0.6 }}>Role</span>
            <span style={{ color: 'var(--color-accent)', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '6px' }}>{roleTitle} <RoleIcon role={currentUser.role} size={14} /></span>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem' }}>
            <span style={{ color: 'var(--color-text)', opacity: 0.6 }}>Username</span>
            <span style={{ color: 'var(--color-accent)', fontWeight: 600 }}>{currentUser.username}</span>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem' }}>
            <span style={{ color: 'var(--color-text)', opacity: 0.6 }}>Name</span>
            <span style={{ color: 'var(--color-accent)', fontWeight: 600 }}>
              {currentUser.firstName} {currentUser.lastName}
            </span>
          </div>

          {currentUser.country && (
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem' }}>
              <span style={{ color: 'var(--color-text)', opacity: 0.6 }}>Country</span>
              <span style={{ color: 'var(--color-accent)', fontWeight: 600 }}>{currentUser.country}</span>
            </div>
          )}

          {currentUser.province && (
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem' }}>
              <span style={{ color: 'var(--color-text)', opacity: 0.6 }}>Province / State</span>
              <span style={{ color: 'var(--color-accent)', fontWeight: 600 }}>{currentUser.province}</span>
            </div>
          )}

          {/* Privacy Policy Row */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.82rem' }}>
            <span style={{ color: 'var(--color-text)', opacity: 0.6 }}>Privacy Policy</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ color: '#450717', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '5px' }}>Standard Level <ShieldCheck size={14} strokeWidth={2.1} color="#e5164c" /></span>
              <button
                id="view-account-privacy-btn"
                onClick={() => setIsPolicyOpen(true)}
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'var(--color-accent)',
                  fontSize: '0.74rem',
                  textDecoration: 'underline',
                  cursor: 'pointer',
                  padding: 0,
                  fontFamily: "'Average Sans', sans-serif",
                }}
              >
                View
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem' }}>
            <span style={{ color: 'var(--color-text)', opacity: 0.6 }}>Calendar Sync</span>
            <span style={{ color: '#5a8a6a', fontWeight: 600 }}>
              {currentUser.role === 'admin'
                ? 'Master Sync (Pookie + Users)'
                : currentUser.role === 'pookie'
                ? 'Synced with Admin (2705)'
                : 'Previewing Admin Calendar'}
            </span>
          </div>
        </div>

        {/* Action Button */}
        <button
          onClick={onClose}
          style={{
            width: '100%',
            padding: '12px 20px',
            borderRadius: '12px',
            border: 'none',
            background: 'var(--color-accent)',
            color: '#FEFAFF',
            fontFamily: "'Average Sans', sans-serif",
            fontSize: '0.88rem',
            cursor: 'pointer',
            transition: 'opacity 0.2s',
          }}
          onMouseEnter={e => (e.currentTarget.style.opacity = '0.9')}
          onMouseLeave={e => (e.currentTarget.style.opacity = '1')}
        >
          Close
        </button>
      </motion.div>
    </motion.div>
        )}
      </AnimatePresence>

    {/* User's Standard Level Privacy Policy Modal */}
    <PrivacyPolicyModal
      isOpen={isPolicyOpen}
      onClose={() => setIsPolicyOpen(false)}
      user={currentUser}
    />
  </>
  )
}
