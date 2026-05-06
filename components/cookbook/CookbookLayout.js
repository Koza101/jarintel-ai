import React, { useState, useEffect, createContext, useContext, useCallback } from 'react';
import { useRouter } from 'next/router';
import { supabase } from '../../lib/supabase';

const ALLOWED_EMAILS = ['stearns.justin1@gmail.com', 'mason@jarintel.ai'];

const CookbookContext = createContext(null);
export const useCookbook = () => useContext(CookbookContext);

const NAV_SECTIONS = [
  { label: 'WORKSPACE', items: [{ name: 'Dashboard', href: '/cookbook' }] },
  { label: 'TRIAGE', items: [{ name: 'Triage', href: '/cookbook/triage' }] },
  { label: 'CHAT', items: [{ name: 'Chat', href: '/cookbook/chat' }] },
  { label: 'PROJECTS', items: [{ name: 'Projects', href: '/cookbook/projects' }] },
];

export default function CookbookLayout({ children }) {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  const getAuthHeaders = useCallback(async () => {
    const { data: { session } } = await supabase.auth.getSession();
    return {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${session?.access_token}`,
    };
  }, []);

  useEffect(() => {
    const checkSession = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session || !ALLOWED_EMAILS.includes(session.user.email)) {
        router.push('/cookbook/login');
        return;
      }
      setUser({ email: session.user.email });
      setLoading(false);
    };

    checkSession();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session || !ALLOWED_EMAILS.includes(session.user.email)) {
        setUser(null);
        router.push('/cookbook/login');
        return;
      }
      setUser({ email: session.user.email });
      setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, [router]);

  // Close sidebar on navigation
  useEffect(() => {
    setSidebarOpen(false);
  }, [router.pathname]);

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    router.push('/cookbook/login');
  };

  if (loading) {
    return (
      <div style={{
        background: '#000',
        color: '#aaa',
        height: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontFamily: "'Space Mono', monospace",
        fontSize: 14,
      }}>
        Loading...
      </div>
    );
  }

  const sidebarWidth = 220;

  return (
    <CookbookContext.Provider value={{ user, getAuthHeaders }}>
      <div style={{ background: '#000', color: '#fff', minHeight: '100vh', fontFamily: "'JetBrains Mono', monospace" }}>
        {/* Top Bar */}
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          height: 56,
          background: '#000',
          borderBottom: '1px solid #222',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 16px',
          zIndex: 100,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            {isMobile && (
              <button
                onClick={() => setSidebarOpen(!sidebarOpen)}
                style={{
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  padding: '4px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 4,
                }}
                aria-label="Toggle menu"
              >
                <span style={{ display: 'block', width: 20, height: 1.5, background: '#888' }} />
                <span style={{ display: 'block', width: 20, height: 1.5, background: '#888' }} />
                <span style={{ display: 'block', width: 20, height: 1.5, background: '#888' }} />
              </button>
            )}
            <span style={{
              fontFamily: "'Space Mono', monospace",
              fontWeight: 700,
              fontSize: 15,
              color: '#fff',
              letterSpacing: 1,
            }}>
              JAR Intelligence
            </span>
            {!isMobile && (
              <span style={{
                fontFamily: "'Space Mono', monospace",
                fontSize: 11,
                color: '#555',
                letterSpacing: 2,
                textTransform: 'uppercase',
                borderLeft: '1px solid #333',
                paddingLeft: 12,
              }}>
                COOKBOOK
              </span>
            )}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            {!isMobile && (
              <span style={{
                fontFamily: "'Space Mono', monospace",
                fontSize: 12,
                color: '#aaa',
              }}>
                {user?.email}
              </span>
            )}
            <button
              onClick={handleSignOut}
              style={{
                background: 'none',
                border: '1px solid #333',
                color: '#aaa',
                fontFamily: "'Space Mono', monospace",
                fontSize: 11,
                padding: '6px 12px',
                cursor: 'pointer',
                borderRadius: 3,
              }}
            >
              Sign Out
            </button>
          </div>
        </div>

        {/* Mobile overlay */}
        {isMobile && sidebarOpen && (
          <div
            style={{
              position: 'fixed',
              top: 56,
              left: 0,
              right: 0,
              bottom: 0,
              background: 'rgba(0,0,0,0.6)',
              zIndex: 98,
            }}
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* Sidebar */}
        <div style={{
          position: 'fixed',
          top: 56,
          left: isMobile && !sidebarOpen ? -sidebarWidth : 0,
          bottom: 0,
          width: sidebarWidth,
          background: '#000',
          borderRight: '1px solid #222',
          padding: '16px 0',
          overflowY: 'auto',
          zIndex: 99,
          transition: 'left 0.2s ease',
        }}>
          {NAV_SECTIONS.map((section) => (
            <div key={section.label} style={{ marginBottom: 24 }}>
              <div style={{
                fontFamily: "'Space Mono', monospace",
                fontSize: 10,
                color: '#555',
                letterSpacing: 2,
                textTransform: 'uppercase',
                padding: '0 16px',
                marginBottom: 8,
              }}>
                {section.label}
              </div>
              {section.items.map((item) => {
                const isActive = router.pathname === item.href;
                return (
                  <a
                    key={item.href}
                    href={item.href}
                    onClick={(e) => {
                      e.preventDefault();
                      router.push(item.href);
                    }}
                    style={{
                      display: 'block',
                      padding: '8px 16px',
                      fontFamily: "'Space Mono', monospace",
                      fontSize: 13,
                      color: isActive ? '#fff' : '#aaa',
                      background: isActive ? '#111' : 'transparent',
                      textDecoration: 'none',
                      cursor: 'pointer',
                    }}
                  >
                    {item.name}
                  </a>
                );
              })}
            </div>
          ))}
        </div>

        {/* Main Content */}
        <div style={{
          marginLeft: isMobile ? 0 : sidebarWidth,
          marginTop: 56,
          padding: isMobile ? 16 : 32,
          minHeight: 'calc(100vh - 56px)',
        }}>
          {children}
        </div>
      </div>
    </CookbookContext.Provider>
  );
}
