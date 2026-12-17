import { useState, useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { User, RefreshCw, LogOut, ChevronDown } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useClickOutside } from '../hooks'
import MyAccountModal from './MyAccountModal'
import SyncInboxModal from './SyncInboxModal'
import { RoleIcon } from './Icons'

const navTextShadow = '0 1px 6px rgba(255, 255, 255, 0.45), 0 1px 2px rgba(69, 7, 23, 0.16)'
const navTextShadowHover = '0 2px 10px rgba(255, 255, 255, 0.65), 0 2px 6px rgba(229, 22, 76, 0.22)'

const navLinks = [
  { label: 'Home',     href: '#home' },
  { label: 'Calendar', href: '#calendar' },
  { label: 'Footer',   href: '#footer' },
]

export default function Navbar() {
  const { currentUser, logout, incomingSyncRequests } = useAuth()
  const [active, setActive] = useState('Home')
  const [menuOpen, setMenuOpen] = useState(false)

  // Profile popup state
  const [isProfileOpen, setIsProfileOpen] = useState(false)
  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false)
  const [isSyncModalOpen, setIsSyncModalOpen] = useState(false)
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const userZoneRef = useRef<HTMLDivElement>(null)

  const incomingCount = incomingSyncRequests.length

  // Close menu on resize to desktop
  useEffect(() => {
    const onResize = () => { if (window.innerWidth >= 640) setMenuOpen(false) }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  // Cleanup close timer on unmount
  useEffect(() => {
    return () => {
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current)
    }
  }, [])

  // Timer helpers for 1-second auto-dismissal
  const startCloseTimer = () => {
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current)
    closeTimerRef.current = setTimeout(() => {
      setIsProfileOpen(false)
      closeTimerRef.current = null
    }, 1000)
  }

  const cancelCloseTimer = () => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current)
      closeTimerRef.current = null
    }
  }

  useClickOutside(
    userZoneRef,
    () => {
      cancelCloseTimer()
      setIsProfileOpen(false)
    },
    {
      enabled: isProfileOpen,
      onEscape: () => {
        cancelCloseTimer()
        setIsProfileOpen(false)
      },
    }
  )

  const handleIconClick = (e: React.MouseEvent) => {
    e.stopPropagation()
    setIsProfileOpen(prev => {
      const next = !prev
      if (!next) {
        cancelCloseTimer()
      }
      return next
    })
  }

  const handleZoneMouseEnter = () => {
    // Continue to be visible while mouse pointer is within the pop up box / zone
    cancelCloseTimer()
  }

  const handleZoneMouseLeave = () => {
    // If not within the zone for more than 1 second, visibility will be turned off
    startCloseTimer()
  }

  const handleNav = (label: string) => {
    setActive(label)
    setMenuOpen(false)
  }

  return (
    <>
      <header
        style={{
          position: 'fixed',
          top: 0, left: 0, right: 0,
          zIndex: 50,
          backgroundColor: 'transparent',
          borderBottom: 'none',
          boxShadow: 'none',
        }}
      >
        {/* ── Top bar ── */}
        <nav
          style={{
            maxWidth: '1280px',
            margin: '0 auto',
            padding: '0 20px',
            height: '60px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '16px',
          }}
        >
          {/* Desktop links — hidden on mobile via CSS class */}
          <ul
            className="nav-desktop-links"
            role="list"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              listStyle: 'none',
              margin: '0 auto 0 0',
              padding: 0,
            }}
          >
            {navLinks.map(({ label, href }) => {
              const isActive = active === label
              return (
                <li key={label}>
                  <a
                    href={href}
                    onClick={() => handleNav(label)}
                    style={{
                      display: 'inline-block',
                      padding: '8px 16px',
                      borderRadius: '10px',
                      fontSize: '0.92rem',
                      fontWeight: 600,
                      fontFamily: "'Average Sans', sans-serif",
                      textDecoration: 'none',
                      color: isActive ? '#e5164c' : '#000000',
                      textShadow: isActive ? navTextShadowHover : navTextShadow,
                      backgroundColor: 'transparent',
                      border: '1px solid transparent',
                      transition: 'color 0.25s cubic-bezier(0.16, 1, 0.3, 1), transform 0.25s cubic-bezier(0.16, 1, 0.3, 1), text-shadow 0.25s ease',
                    }}
                    onMouseEnter={e => {
                      const el = e.currentTarget as HTMLAnchorElement
                      el.style.transform = 'translateY(-1px)'
                      el.style.textShadow = navTextShadowHover
                      if (!isActive) {
                        el.style.color = '#e5164c'
                      }
                    }}
                    onMouseLeave={e => {
                      const el = e.currentTarget as HTMLAnchorElement
                      el.style.transform = 'translateY(0)'
                      el.style.textShadow = isActive ? navTextShadowHover : navTextShadow
                      if (!isActive) {
                        el.style.color = '#000000'
                      }
                    }}
                  >
                    {label}
                  </a>
                </li>
              )
            })}
          </ul>

          {/* ── Far Right Controls: User Profile Icon + Mobile Hamburger ── */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginLeft: 'auto' }}>
            {/* User Icon Container & Pop Up Zone */}
            {currentUser && (
              <div
                ref={userZoneRef}
                id="navbar-user-zone"
                style={{ position: 'relative' }}
                onMouseEnter={handleZoneMouseEnter}
                onMouseLeave={handleZoneMouseLeave}
              >
                {/* User Icon on far right hand side */}
                <button
                  id="navbar-user-btn"
                  onClick={handleIconClick}
                  aria-label="User profile menu"
                  aria-expanded={isProfileOpen}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    padding: '6px 12px',
                    borderRadius: '999px',
                    border: '1px solid transparent',
                    background: 'transparent',
                    cursor: 'pointer',
                    fontFamily: "'Average Sans', sans-serif",
                    color: isProfileOpen ? '#e5164c' : '#000000',
                    textShadow: isProfileOpen ? navTextShadowHover : navTextShadow,
                    boxShadow: 'none',
                    transition: 'color 0.25s cubic-bezier(0.16, 1, 0.3, 1), transform 0.25s cubic-bezier(0.16, 1, 0.3, 1), text-shadow 0.25s ease',
                  }}
                  onMouseEnter={e => {
                    const el = e.currentTarget as HTMLButtonElement
                    el.style.color = '#e5164c'
                    el.style.transform = 'translateY(-1px)'
                    el.style.textShadow = navTextShadowHover
                  }}
                  onMouseLeave={e => {
                    const el = e.currentTarget as HTMLButtonElement
                    el.style.transform = 'translateY(0)'
                    if (!isProfileOpen) {
                      el.style.color = '#000000'
                      el.style.textShadow = navTextShadow
                    }
                  }}
                >
                  <RoleIcon role={currentUser.role} size={16} />
                  <span style={{ fontSize: '0.84rem', fontWeight: 600 }}>
                    {currentUser.role === 'admin'
                      ? 'Admin'
                      : currentUser.role === 'pookie'
                      ? 'Pookie'
                      : currentUser.firstName}
                  </span>
                  {incomingCount > 0 && (
                    <span
                      id="navbar-user-badge"
                      style={{
                        background: '#e5164c',
                        color: '#fff',
                        fontSize: '0.65rem',
                        borderRadius: '999px',
                        padding: '1px 6px',
                        fontWeight: 'bold',
                        lineHeight: 1.2,
                      }}
                    >
                      {incomingCount}
                    </span>
                  )}
                  <ChevronDown
                    size={13}
                    strokeWidth={2.2}
                    style={{ opacity: 0.75, transform: isProfileOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s ease' }}
                  />
                </button>

                {/* Pop Up with smooth opening transition */}
                <AnimatePresence>
                  {isProfileOpen && (
                    <motion.div
                      id="navbar-profile-popup"
                      key="navbar-profile-popup"
                      initial={{ opacity: 0, scale: 0.95, y: -8 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.96, y: -6 }}
                      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                      style={{
                        position: 'absolute',
                        top: 'calc(100% + 10px)',
                        right: 0,
                        width: '230px',
                        borderRadius: '18px',
                        background: 'rgba(199, 146, 158, 0.45)',
                        backdropFilter: 'blur(18px)',
                        WebkitBackdropFilter: 'blur(18px)',
                        border: '1px solid rgba(69, 7, 23, 0.25)',
                        boxShadow: '0 12px 36px rgba(69, 7, 23, 0.18), 0 2px 8px rgba(69, 7, 23, 0.08)',
                        padding: '14px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '10px',
                        fontFamily: "'Average Sans', sans-serif",
                        zIndex: 60,
                      }}
                    >
                      {/* User info preview */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', paddingBottom: '8px', borderBottom: '1px solid rgba(69, 7, 23, 0.15)' }}>
                        <div
                          style={{
                            width: '36px',
                            height: '36px',
                            borderRadius: '10px',
                            background: 'rgba(69, 7, 23, 0.10)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <RoleIcon role={currentUser.role} size={18} />
                        </div>
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <p style={{ margin: 0, fontSize: '0.84rem', color: '#000000', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {currentUser.firstName} {currentUser.lastName}
                          </p>
                          <p style={{ margin: 0, fontSize: '0.72rem', color: '#000000', opacity: 0.65 }}>
                            @{currentUser.username}
                          </p>
                        </div>
                      </div>

                      {/* Pop up menu text links */}
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        {/* My Account text link */}
                        <button
                          id="profile-my-account-link"
                          onClick={() => {
                            setIsProfileOpen(false)
                            cancelCloseTimer()
                            setIsAccountModalOpen(true)
                          }}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                            width: '100%',
                            padding: '9px 12px',
                            background: 'none',
                            border: 'none',
                            borderRadius: '10px',
                            textAlign: 'left',
                            fontSize: '0.84rem',
                            color: '#000000',
                            fontFamily: "'Average Sans', sans-serif",
                            cursor: 'pointer',
                            transition: 'background 0.15s, color 0.15s',
                          }}
                          onMouseEnter={e => {
                            ;(e.currentTarget as HTMLButtonElement).style.background = 'rgba(229, 22, 76, 0.10)'
                            ;(e.currentTarget as HTMLButtonElement).style.color = '#e5164c'
                          }}
                          onMouseLeave={e => {
                            ;(e.currentTarget as HTMLButtonElement).style.background = 'none'
                            ;(e.currentTarget as HTMLButtonElement).style.color = '#000000'
                          }}
                        >
                          <User size={15} strokeWidth={2} />
                          <span>My account</span>
                        </button>

                        {/* Sync Inbox text link */}
                        <button
                          id="profile-sync-inbox-link"
                          onClick={() => {
                            setIsProfileOpen(false)
                            cancelCloseTimer()
                            setIsSyncModalOpen(true)
                          }}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            width: '100%',
                            padding: '9px 12px',
                            background: 'none',
                            border: 'none',
                            borderRadius: '10px',
                            textAlign: 'left',
                            fontSize: '0.84rem',
                            color: '#000000',
                            fontFamily: "'Average Sans', sans-serif",
                            cursor: 'pointer',
                            transition: 'background 0.15s, color 0.15s',
                          }}
                          onMouseEnter={e => {
                            ;(e.currentTarget as HTMLButtonElement).style.background = 'rgba(229, 22, 76, 0.10)'
                            ;(e.currentTarget as HTMLButtonElement).style.color = '#e5164c'
                          }}
                          onMouseLeave={e => {
                            ;(e.currentTarget as HTMLButtonElement).style.background = 'none'
                            ;(e.currentTarget as HTMLButtonElement).style.color = '#000000'
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <RefreshCw size={15} strokeWidth={2} />
                            <span>Sync Inbox</span>
                          </div>
                          {incomingCount > 0 && (
                            <span
                              id="sync-inbox-badge"
                              style={{
                                background: '#e5164c',
                                color: '#fff',
                                fontSize: '0.68rem',
                                borderRadius: '999px',
                                padding: '1px 7px',
                                fontWeight: 'bold',
                              }}
                            >
                              {incomingCount}
                            </span>
                          )}
                        </button>

                        {/* Logout text link */}
                        <button
                          id="profile-logout-link"
                          onClick={() => {
                            setIsProfileOpen(false)
                            cancelCloseTimer()
                            logout()
                          }}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: '8px',
                            width: '100%',
                            padding: '9px 12px',
                            background: 'none',
                            border: 'none',
                            borderRadius: '10px',
                            textAlign: 'left',
                            fontSize: '0.84rem',
                            color: '#e5164c',
                            fontFamily: "'Average Sans', sans-serif",
                            cursor: 'pointer',
                            transition: 'background 0.15s',
                          }}
                          onMouseEnter={e => {
                            ;(e.currentTarget as HTMLButtonElement).style.background = 'rgba(229, 22, 76, 0.12)'
                          }}
                          onMouseLeave={e => {
                            ;(e.currentTarget as HTMLButtonElement).style.background = 'none'
                          }}
                        >
                          <LogOut size={15} strokeWidth={2} />
                          <span>Log out</span>
                        </button>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            )}

            {/* Hamburger button — visible only on mobile */}
            <button
              className="nav-hamburger"
              aria-label={menuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen(o => !o)}
              style={{
                background: 'none',
                border: '1px solid transparent',
                borderRadius: '8px',
                padding: '6px 10px',
                cursor: 'pointer',
                color: '#000000',
                filter: 'drop-shadow(0 1px 4px rgba(255, 255, 255, 0.85))',
                display: 'none', // shown via CSS on mobile
                flexDirection: 'column',
                gap: '4px',
                alignItems: 'center',
                justifyContent: 'center',
                width: '40px',
                height: '40px',
                transition: 'background 0.15s',
              }}
            >
              <span
                style={{
                  display: 'block',
                  width: '18px',
                  height: '2px',
                  background: '#000000',
                  borderRadius: '2px',
                  transform: menuOpen ? 'translateY(6px) rotate(45deg)' : 'none',
                  transition: 'transform 0.25s ease',
                }}
              />
              <span
                style={{
                  display: 'block',
                  width: '18px',
                  height: '2px',
                  background: '#000000',
                  borderRadius: '2px',
                  opacity: menuOpen ? 0 : 1,
                  transition: 'opacity 0.2s ease',
                }}
              />
              <span
                style={{
                  display: 'block',
                  width: '18px',
                  height: '2px',
                  background: '#000000',
                  borderRadius: '2px',
                  transform: menuOpen ? 'translateY(-6px) rotate(-45deg)' : 'none',
                  transition: 'transform 0.25s ease',
                }}
              />
            </button>
          </div>
        </nav>

        {/* ── Mobile dropdown menu ── */}
        <AnimatePresence>
          {menuOpen && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
              style={{ overflow: 'hidden' }}
              aria-hidden={!menuOpen}
            >
              <ul
                role="list"
                style={{
                  listStyle: 'none',
                  margin: 0,
                  padding: '8px 20px 16px',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'flex-end',
                  gap: '4px',
                }}
              >
                {navLinks.map(({ label, href }) => {
                  const isActive = active === label
                  return (
                    <li key={label} style={{ width: '100%', textAlign: 'right' }}>
                      <a
                        href={href}
                        onClick={() => handleNav(label)}
                        style={{
                          display: 'inline-block',
                          padding: '10px 16px',
                          borderRadius: '10px',
                          fontSize: '1rem',
                          fontWeight: 600,
                          fontFamily: "'Average Sans', sans-serif",
                          textDecoration: 'none',
                          textAlign: 'right',
                          color: isActive ? '#e5164c' : '#000000',
                          textShadow: navTextShadow,
                          backgroundColor: 'transparent',
                          border: '1px solid transparent',
                          transition: 'all 0.15s ease',
                        }}
                      >
                        {label}
                      </a>
                    </li>
                  )
                })}
              </ul>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* My Account Modal */}
      <MyAccountModal
        isOpen={isAccountModalOpen}
        onClose={() => setIsAccountModalOpen(false)}
      />

      {/* Sync Inbox Modal */}
      <SyncInboxModal
        isOpen={isSyncModalOpen}
        onClose={() => setIsSyncModalOpen(false)}
      />
    </>
  )
}
