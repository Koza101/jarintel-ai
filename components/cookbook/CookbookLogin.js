import React, { useState } from 'react';
import { supabase } from '../../lib/supabase';

const ALLOWED_EMAILS = ['stearns.justin1@gmail.com', 'mason@jarintel.ai'];

export default function CookbookLogin({ onSuccess }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    if (!ALLOWED_EMAILS.includes(email.trim().toLowerCase())) {
      setError('Access denied');
      setLoading(false);
      return;
    }

    const { error: authError } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    if (authError) {
      setError(authError.message);
      setLoading(false);
      return;
    }

    if (onSuccess) onSuccess();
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
          COOKBOOK
        </div>

        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom: 16 }}>
            <label style={labelStyle}>Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              style={inputStyle}
              placeholder="you@jarintel.ai"
              required
            />
          </div>

          <div style={{ marginBottom: 24 }}>
            <label style={labelStyle}>Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              style={inputStyle}
              placeholder="Enter password"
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
            {loading ? 'Signing in...' : 'Sign In'}
          </button>
        </form>
      </div>
    </div>
  );
}
