import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import CookbookLayout, { useCookbook } from '../../components/cookbook/CookbookLayout';

function getFirstName(email) {
  if (!email) return '';
  const local = email.split('@')[0];
  return local.charAt(0).toUpperCase() + local.slice(1);
}

function formatDate(date) {
  return date.toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

function relativeTime(dateStr) {
  const now = new Date();
  const then = new Date(dateStr);
  const diffMs = now - then;
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return 'just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d ago`;
}

function getActivityIcon(type) {
  switch (type) {
    case 'message': return '>';
    case 'task': return '*';
    case 'project': return '#';
    case 'file': return '+';
    default: return '-';
  }
}

function DashboardContent() {
  const { user, getAuthHeaders } = useCookbook();
  const [projects, setProjects] = useState([]);
  const [activity, setActivity] = useState([]);
  const [loading, setLoading] = useState(true);

  const email = user?.email;
  const firstName = getFirstName(email);
  const today = new Date();

  useEffect(() => {
    if (!email) return;

    const fetchData = async () => {
      try {
        const headers = await getAuthHeaders();

        const [projRes, actRes] = await Promise.all([
          fetch('/api/cookbook/projects', { headers }),
          fetch('/api/cookbook/activity', { headers }),
        ]);

        if (projRes.ok) {
          const projData = await projRes.json();
          setProjects(Array.isArray(projData) ? projData : projData.projects || []);
        }

        if (actRes.ok) {
          const actData = await actRes.json();
          setActivity(Array.isArray(actData) ? actData : actData.activity || []);
        }
      } catch (err) {
        console.error('Dashboard fetch error:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [email, getAuthHeaders]);

  if (!user) return null;

  const activeProjects = projects.filter((p) => p.status === 'Active').length;

  const todayStr = today.toISOString().split('T')[0];
  const messagesToday = activity.filter((a) => {
    if (a.type !== 'message') return false;
    const aDate = new Date(a.created_at || a.timestamp).toISOString().split('T')[0];
    return aDate === todayStr;
  }).length;

  const openTasks = projects.reduce((sum, p) => {
    const total = p.total_tasks || 0;
    const done = p.done_tasks || 0;
    return sum + (total - done);
  }, 0);

  const recentActivity = activity.slice(0, 10);

  const statBoxStyle = {
    flex: 1,
    background: '#0a0a0a',
    border: '0.5px solid #1a1a1a',
    padding: '24px 20px',
    borderRadius: 4,
  };

  const statLabelStyle = {
    fontFamily: "'Space Mono', monospace",
    fontSize: 10,
    color: '#555',
    letterSpacing: 2,
    textTransform: 'uppercase',
    marginBottom: 8,
  };

  const statValueStyle = {
    fontFamily: "'JetBrains Mono', monospace",
    fontSize: 28,
    color: '#fff',
    fontWeight: 600,
  };

  return (
    <>
      <Head>
        <title>Dashboard - Cookbook</title>
        <link rel="manifest" href="/manifest.json" />
        <meta name="theme-color" content="#000000" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black" />
        <meta name="apple-mobile-web-app-title" content="JAR Cookbook" />
        <link rel="apple-touch-icon" href="/icon-192.png" />
      </Head>

      {/* Welcome Section */}
      <div style={{ marginBottom: 40 }}>
        <h1 style={{
          fontFamily: "'JetBrains Mono', monospace",
          fontSize: 24,
          fontWeight: 600,
          color: '#fff',
          margin: 0,
          marginBottom: 6,
        }}>
          Welcome back, {firstName}
        </h1>
        <p style={{
          fontFamily: "'Space Mono', monospace",
          fontSize: 13,
          color: '#555',
          margin: 0,
        }}>
          {formatDate(today)}
        </p>
      </div>

      {/* Quick Stats */}
      <div style={{
        display: 'flex',
        gap: 16,
        marginBottom: 48,
      }}>
        <div style={statBoxStyle}>
          <div style={statLabelStyle}>Open Tasks</div>
          <div style={statValueStyle}>{loading ? '--' : openTasks}</div>
        </div>
        <div style={statBoxStyle}>
          <div style={statLabelStyle}>Active Projects</div>
          <div style={statValueStyle}>{loading ? '--' : activeProjects}</div>
        </div>
        <div style={statBoxStyle}>
          <div style={statLabelStyle}>Messages Today</div>
          <div style={statValueStyle}>{loading ? '--' : messagesToday}</div>
        </div>
      </div>

      {/* Recent Activity */}
      <div>
        <h2 style={{
          fontFamily: "'Space Mono', monospace",
          fontSize: 10,
          color: '#555',
          letterSpacing: 2,
          textTransform: 'uppercase',
          marginBottom: 16,
          fontWeight: 400,
        }}>
          Recent Activity
        </h2>

        {loading ? (
          <p style={{
            fontFamily: "'JetBrains Mono', monospace",
            fontSize: 13,
            color: '#555',
          }}>
            Loading...
          </p>
        ) : recentActivity.length === 0 ? (
          <p style={{
            fontFamily: "'JetBrains Mono', monospace",
            fontSize: 13,
            color: '#555',
          }}>
            No recent activity.
          </p>
        ) : (
          <div>
            {recentActivity.map((item, i) => (
              <div
                key={item.id || i}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  padding: '12px 0',
                  borderBottom: i < recentActivity.length - 1 ? '0.5px solid #1a1a1a' : 'none',
                }}
              >
                <span style={{
                  fontFamily: "'JetBrains Mono', monospace",
                  fontSize: 14,
                  color: '#444',
                  width: 16,
                  textAlign: 'center',
                  flexShrink: 0,
                }}>
                  {getActivityIcon(item.type)}
                </span>
                <span style={{
                  fontFamily: "'JetBrains Mono', monospace",
                  fontSize: 13,
                  color: '#ccc',
                  flex: 1,
                }}>
                  {item.description || item.message || 'Activity'}
                </span>
                <span style={{
                  fontFamily: "'Space Mono', monospace",
                  fontSize: 11,
                  color: '#555',
                  flexShrink: 0,
                }}>
                  {getFirstName(item.user_email || item.user || email)}
                </span>
                <span style={{
                  fontFamily: "'Space Mono', monospace",
                  fontSize: 11,
                  color: '#444',
                  flexShrink: 0,
                  minWidth: 60,
                  textAlign: 'right',
                }}>
                  {relativeTime(item.created_at || item.timestamp)}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}

export default function CookbookDashboard() {
  return (
    <CookbookLayout>
      <DashboardContent />
    </CookbookLayout>
  );
}
