import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import Head from 'next/head';
import { supabase } from '../../lib/supabase';
import CookbookLogin from '../../components/cookbook/CookbookLogin';

const ALLOWED_EMAILS = ['stearns.justin1@gmail.com', 'mason@jarintel.ai'];

function ResetPasswordForm() {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    const { error: updateError } = await supabase.auth.updateUser({ password });

    if (updateError) {
      setError(updateError.message);
      setLoading(false);
      return;
    }

    setSuccess(true);
    setTimeout(() => router.replace('/cookbook'), 1500);
  };

  const inputStyle = {
    width: '100%',
    padding: '10px 12px',
    background: '#111',
    border: '1px solid #333',
    borderRadius: 3,
    color: '#fff',
    fontFamily: "'JetBrains Mono', monospace",
    fontSize: 13,
    outline: 'none',
    boxSizing: 'border-box',
  };

  const labelStyle = {
    fontFamily: "'Space Mono', monospace",
    fontSize: 11,
    color: '#aaa',
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginBottom: 6,
    display: 'block',
  };

  return (
    <div style={{
      background: '#000',
      color: '#fff',
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontFamily: "'JetBrains Mono', monospace",
    }}>
      <div style={{ width: 360 }}>
        <div style={{
          fontFamily: "'Space Mono', monospace",
          fontWeight: 700,
          fontSize: 15,
          color: '#fff',
          letterSpacing: 1,
          marginBottom: 4,
        }}>
          JAR Intelligence
        </div>
        <div style={{
          fontFamily: "'Space Mono', monospace",
          fontSize: 11,
          color: '#555',
          letterSpacing: 2,
          textTransform: 'uppercase',
          marginBottom: 32,
        }}>
          SET NEW PASSWORD
        </div>

        {success ? (
          <div style={{
            fontFamily: "'Space Mono', monospace",
            fontSize: 13,
            color: '#4caf50',
          }}>
            Password updated. Redirecting...
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <div style={{ marginBottom: 16 }}>
              <label style={labelStyle}>New Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                style={inputStyle}
                placeholder="Enter new password"
                required
              />
            </div>

            <div style={{ marginBottom: 24 }}>
              <label style={labelStyle}>Confirm Password</label>
              <input
                type="password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                style={inputStyle}
                placeholder="Confirm new password"
                required
              />
            </div>

            {error && (
              <div style={{
                color: '#ff4444',
                fontFamily: "'Space Mono', monospace",
                fontSize: 12,
                marginBottom: 16,
              }}>
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              style={{
                width: '100%',
                padding: '10px 0',
                background: loading ? '#222' : '#fff',
                color: '#000',
                border: 'none',
                borderRadius: 3,
                fontFamily: "'Space Mono', monospace",
                fontSize: 13,
                fontWeight: 700,
                cursor: loading ? 'not-allowed' : 'pointer',
                letterSpacing: 1,
              }}
            >
              {loading ? 'Updating...' : 'Set New Password'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export default function CookbookLoginPage() {
  const router = useRouter();
  const [isRecovery, setIsRecovery] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const hash = window.location.hash;
    if (hash && hash.includes('type=recovery')) {
      setIsRecovery(true);
      setReady(true);
      return;
    }

    const checkSession = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session && ALLOWED_EMAILS.includes(session.user.email)) {
        router.replace('/cookbook');
        return;
      }
      setReady(true);
    };
    checkSession();
  }, [router]);

  if (!ready) {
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

  return (
    <>
      <Head>
        <title>{isRecovery ? 'Set New Password' : 'Sign In'} - Cookbook</title>
        <link rel="manifest" href="/manifest.json" />
        <meta name="theme-color" content="#000000" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black" />
        <meta name="apple-mobile-web-app-title" content="JAR Cookbook" />
        <link rel="apple-touch-icon" href="/icon-192.png" />
      </Head>
      {isRecovery ? (
        <ResetPasswordForm />
      ) : (
        <CookbookLogin onSuccess={() => router.replace('/cookbook')} />
      )}
    </>
  );
}
