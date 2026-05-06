import React, { useState, useEffect } from 'react';
import Head from 'next/head';
import CookbookLayout, { useCookbook } from '../../components/cookbook/CookbookLayout';
import { EMAIL_ACCOUNTS } from '../../utils/mockData';

function formatTime(dateStr) {
  const d = new Date(dateStr);
  const now = new Date();
  const diffMs = now - d;
  const diffHr = diffMs / 3600000;
  if (diffHr < 1) return `${Math.floor(diffMs / 60000)}m ago`;
  if (diffHr < 24) return `${Math.floor(diffHr)}h ago`;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function formatEventTime(dateStr) {
  return new Date(dateStr).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
}

function MiniCalendar({ events, selectedDate, onSelectDate }) {
  const today = new Date();
  const year = today.getFullYear();
  const month = today.getMonth();
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const monthName = today.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  const days = [];
  for (let i = 0; i < firstDay; i++) days.push(null);
  for (let i = 1; i <= daysInMonth; i++) days.push(i);

  const eventDates = new Set(events.map((e) => new Date(e.start).getDate()));
  const todayDate = today.getDate();
  const selectedDay = selectedDate ? new Date(selectedDate).getDate() : null;

  return (
    <div>
      <div style={{
        fontFamily: "'Space Mono', monospace",
        fontSize: 11,
        color: '#888',
        letterSpacing: 1,
        marginBottom: 12,
        textAlign: 'center',
      }}>
        {monthName}
      </div>
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(7, 1fr)',
        gap: 2,
        textAlign: 'center',
      }}>
        {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
          <div key={i} style={{
            fontFamily: "'Space Mono', monospace",
            fontSize: 9,
            color: '#555',
            padding: '4px 0',
          }}>{d}</div>
        ))}
        {days.map((day, i) => (
          <div
            key={i}
            onClick={() => day && onSelectDate(new Date(year, month, day).toISOString())}
            style={{
              fontFamily: "'JetBrains Mono', monospace",
              fontSize: 11,
              color: day === todayDate ? '#fff' : day === selectedDay ? '#4a9a4a' : day ? '#888' : 'transparent',
              background: day === todayDate ? '#1a1a1a' : 'transparent',
              borderRadius: 3,
              padding: '4px 0',
              cursor: day ? 'pointer' : 'default',
              position: 'relative',
            }}
          >
            {day || ''}
            {day && eventDates.has(day) && (
              <span style={{
                position: 'absolute',
                bottom: 1,
                left: '50%',
                transform: 'translateX(-50%)',
                width: 3,
                height: 3,
                borderRadius: '50%',
                background: '#4a9a4a',
              }} />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function TriageContent() {
  const { user, getAuthHeaders } = useCookbook();
  const [emails, setEmails] = useState([]);
  const [calendarEvents, setCalendarEvents] = useState([]);
  const [selectedAccount, setSelectedAccount] = useState(null);
  const [selectedEmail, setSelectedEmail] = useState(null);
  const [selectedDate, setSelectedDate] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isMobile, setIsMobile] = useState(false);
  const [showLeftPanel, setShowLeftPanel] = useState(false);
  const [showTaskPanel, setShowTaskPanel] = useState(false);

  // Task form
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDescription, setTaskDescription] = useState('');
  const [taskDueDate, setTaskDueDate] = useState('');
  const [taskProject, setTaskProject] = useState('');
  const [creatingTask, setCreatingTask] = useState(false);

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  useEffect(() => {
    if (!user?.email) return;
    const fetchData = async () => {
      try {
        const headers = await getAuthHeaders();
        const [emailRes, calRes] = await Promise.all([
          fetch(`/api/cookbook/gmail${selectedAccount ? `?account=${encodeURIComponent(selectedAccount)}` : ''}`, { headers }),
          fetch('/api/cookbook/calendar', { headers }),
        ]);
        if (emailRes.ok) {
          const data = await emailRes.json();
          setEmails(Array.isArray(data) ? data : []);
        }
        if (calRes.ok) {
          const data = await calRes.json();
          setCalendarEvents(Array.isArray(data.events) ? data.events : []);
        }
      } catch (err) {
        console.error('Triage fetch error:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [user?.email, getAuthHeaders, selectedAccount]);

  const handleCreateTask = async () => {
    if (!taskTitle.trim() || creatingTask) return;
    setCreatingTask(true);
    try {
      const headers = await getAuthHeaders();
      const body = {
        title: taskTitle,
        description: taskDescription,
        due_date: taskDueDate || null,
        project_id: taskProject || null,
        assignee: user.email,
        status: 'To Do',
      };
      if (selectedEmail) {
        body.email_id = selectedEmail.id;
        body.email_content = {
          from: selectedEmail.from,
          fromName: selectedEmail.fromName,
          subject: selectedEmail.subject,
          body: selectedEmail.body,
          date: selectedEmail.date,
          account: selectedEmail.account,
        };
      }
      const res = await fetch('/api/cookbook/tasks', {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
      });
      if (res.ok) {
        setTaskTitle('');
        setTaskDescription('');
        setTaskDueDate('');
        setTaskProject('');
        if (isMobile) setShowTaskPanel(false);
      }
    } catch (err) {
      console.error('Create task error:', err);
    } finally {
      setCreatingTask(false);
    }
  };

  const handleEmailAction = async (action, emailId) => {
    try {
      const headers = await getAuthHeaders();
      await fetch('/api/cookbook/gmail', {
        method: 'POST',
        headers,
        body: JSON.stringify({ action, emailId }),
      });
      if (action === 'archive' || action === 'delete') {
        setEmails((prev) => prev.filter((e) => e.id !== emailId));
        if (selectedEmail?.id === emailId) setSelectedEmail(null);
      }
    } catch (err) {
      console.error('Email action error:', err);
    }
  };

  const handleEmailToTask = (email) => {
    setSelectedEmail(email);
    setTaskTitle(email.subject);
    setTaskDescription(`From: ${email.fromName} (${email.from})\n\n${email.body}`);
    setTaskDueDate('');
    if (isMobile) setShowTaskPanel(true);
  };

  const todayEvents = calendarEvents.filter((e) => {
    const eventDate = new Date(e.start).toISOString().split('T')[0];
    const target = selectedDate ? new Date(selectedDate).toISOString().split('T')[0] : new Date().toISOString().split('T')[0];
    return eventDate === target;
  });

  if (!user) return null;

  const labelStyle = {
    fontFamily: "'Space Mono', monospace",
    fontSize: 10,
    color: '#555',
    letterSpacing: 2,
    textTransform: 'uppercase',
    marginBottom: 8,
    fontWeight: 400,
  };

  const inputStyle = {
    width: '100%',
    padding: '8px 10px',
    background: '#0a0a0a',
    border: '1px solid #222',
    borderRadius: 3,
    color: '#fff',
    fontFamily: "'JetBrains Mono', monospace",
    fontSize: 12,
    outline: 'none',
    boxSizing: 'border-box',
  };

  const btnStyle = {
    background: 'none',
    border: '1px solid #333',
    color: '#aaa',
    fontFamily: "'Space Mono', monospace",
    fontSize: 10,
    padding: '4px 8px',
    cursor: 'pointer',
    borderRadius: 3,
  };

  // Left Panel content
  const leftPanel = (
    <div style={{ padding: 16 }}>
      <div style={labelStyle}>Accounts</div>
      <div
        onClick={() => setSelectedAccount(null)}
        style={{
          padding: '8px 10px',
          fontFamily: "'Space Mono', monospace",
          fontSize: 12,
          color: !selectedAccount ? '#fff' : '#888',
          background: !selectedAccount ? '#111' : 'transparent',
          borderRadius: 3,
          cursor: 'pointer',
          marginBottom: 4,
        }}
      >
        All Accounts
      </div>
      {EMAIL_ACCOUNTS.map((acct) => (
        <div
          key={acct.email}
          onClick={() => setSelectedAccount(acct.email)}
          style={{
            padding: '8px 10px',
            fontFamily: "'Space Mono', monospace",
            fontSize: 12,
            color: selectedAccount === acct.email ? '#fff' : '#888',
            background: selectedAccount === acct.email ? '#111' : 'transparent',
            borderRadius: 3,
            cursor: 'pointer',
            marginBottom: 2,
            display: 'flex',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <span style={{ width: 6, height: 6, borderRadius: '50%', background: acct.color, flexShrink: 0 }} />
          {acct.label}
        </div>
      ))}

      <div style={{ ...labelStyle, marginTop: 24 }}>Calendar</div>
      <MiniCalendar
        events={calendarEvents}
        selectedDate={selectedDate}
        onSelectDate={setSelectedDate}
      />

      {todayEvents.length > 0 && (
        <div style={{ marginTop: 16 }}>
          <div style={{ ...labelStyle, fontSize: 9 }}>
            {selectedDate ? new Date(selectedDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : 'Today'}
          </div>
          {todayEvents.map((ev) => (
            <div key={ev.id} style={{
              padding: '6px 0',
              borderBottom: '0.5px solid #1a1a1a',
            }}>
              <div style={{
                fontFamily: "'JetBrains Mono', monospace",
                fontSize: 11,
                color: '#ccc',
              }}>
                {ev.title}
              </div>
              <div style={{
                fontFamily: "'Space Mono', monospace",
                fontSize: 10,
                color: '#555',
                marginTop: 2,
              }}>
                {formatEventTime(ev.start)} - {formatEventTime(ev.end)}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );

  // Right Panel (task creation)
  const rightPanel = (
    <div style={{ padding: 16 }}>
      <div style={labelStyle}>
        {selectedEmail ? 'Create Task from Email' : 'Quick Task'}
      </div>

      {selectedEmail && (
        <div style={{
          padding: '8px 10px',
          background: '#060608',
          border: '0.5px solid #1a1a1a',
          borderRadius: 3,
          marginBottom: 12,
        }}>
          <div style={{
            fontFamily: "'Space Mono', monospace",
            fontSize: 10,
            color: '#555',
            marginBottom: 4,
          }}>
            Linked Email
          </div>
          <div style={{
            fontFamily: "'JetBrains Mono', monospace",
            fontSize: 11,
            color: '#ccc',
          }}>
            {selectedEmail.subject}
          </div>
          <div style={{
            fontFamily: "'Space Mono', monospace",
            fontSize: 10,
            color: '#666',
            marginTop: 2,
          }}>
            From: {selectedEmail.fromName}
          </div>
        </div>
      )}

      <div style={{ marginBottom: 12 }}>
        <div style={{ ...labelStyle, fontSize: 9 }}>Title</div>
        <input
          type="text"
          value={taskTitle}
          onChange={(e) => setTaskTitle(e.target.value)}
          placeholder="Task title"
          style={inputStyle}
        />
      </div>

      <div style={{ marginBottom: 12 }}>
        <div style={{ ...labelStyle, fontSize: 9 }}>Description</div>
        <textarea
          value={taskDescription}
          onChange={(e) => setTaskDescription(e.target.value)}
          placeholder="Details..."
          rows={4}
          style={{ ...inputStyle, resize: 'vertical' }}
        />
      </div>

      <div style={{ marginBottom: 12 }}>
        <div style={{ ...labelStyle, fontSize: 9 }}>Due Date</div>
        <input
          type="date"
          value={taskDueDate}
          onChange={(e) => setTaskDueDate(e.target.value)}
          style={inputStyle}
        />
      </div>

      <button
        onClick={handleCreateTask}
        disabled={!taskTitle.trim() || creatingTask}
        style={{
          width: '100%',
          padding: '10px 0',
          background: !taskTitle.trim() || creatingTask ? '#111' : '#1a1a1a',
          border: '1px solid #333',
          color: !taskTitle.trim() || creatingTask ? '#555' : '#fff',
          fontFamily: "'Space Mono', monospace",
          fontSize: 12,
          fontWeight: 700,
          cursor: !taskTitle.trim() || creatingTask ? 'default' : 'pointer',
          borderRadius: 3,
          letterSpacing: 1,
        }}
      >
        {creatingTask ? 'Creating...' : selectedEmail ? 'Create Task from Email' : 'Create Task'}
      </button>

      {selectedEmail && (
        <button
          onClick={() => { setSelectedEmail(null); setTaskTitle(''); setTaskDescription(''); }}
          style={{ ...btnStyle, width: '100%', marginTop: 8, textAlign: 'center' }}
        >
          Clear Email Link
        </button>
      )}
    </div>
  );

  return (
    <>
      <Head>
        <title>Triage - Cookbook</title>
        <link rel="manifest" href="/manifest.json" />
        <meta name="theme-color" content="#000000" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black" />
        <meta name="apple-mobile-web-app-title" content="JAR Cookbook" />
        <link rel="apple-touch-icon" href="/icon-192.png" />
      </Head>

      {/* Mobile toggle bar */}
      {isMobile && (
        <div style={{
          display: 'flex',
          gap: 8,
          marginBottom: 12,
        }}>
          <button
            onClick={() => { setShowLeftPanel(!showLeftPanel); setShowTaskPanel(false); }}
            style={{
              ...btnStyle,
              flex: 1,
              padding: '8px 0',
              color: showLeftPanel ? '#fff' : '#888',
              background: showLeftPanel ? '#111' : 'transparent',
            }}
          >
            Accounts
          </button>
          <button
            onClick={() => { setShowTaskPanel(!showTaskPanel); setShowLeftPanel(false); }}
            style={{
              ...btnStyle,
              flex: 1,
              padding: '8px 0',
              color: showTaskPanel ? '#fff' : '#888',
              background: showTaskPanel ? '#111' : 'transparent',
            }}
          >
            + Task
          </button>
        </div>
      )}

      {/* Mobile collapsible panels */}
      {isMobile && showLeftPanel && (
        <div style={{
          background: '#050505',
          border: '0.5px solid #1a1a1a',
          borderRadius: 4,
          marginBottom: 12,
        }}>
          {leftPanel}
        </div>
      )}

      {isMobile && showTaskPanel && (
        <div style={{
          background: '#050505',
          border: '0.5px solid #1a1a1a',
          borderRadius: 4,
          marginBottom: 12,
        }}>
          {rightPanel}
        </div>
      )}

      {/* Desktop three-column layout */}
      <div style={{
        display: 'flex',
        gap: 16,
        height: isMobile ? 'auto' : 'calc(100vh - 56px - 64px)',
      }}>
        {/* Left sidebar - accounts + calendar */}
        {!isMobile && (
          <div style={{
            width: 220,
            flexShrink: 0,
            background: '#050505',
            border: '0.5px solid #1a1a1a',
            borderRadius: 4,
            overflowY: 'auto',
          }}>
            {leftPanel}
          </div>
        )}

        {/* Main area - email list */}
        <div style={{
          flex: 1,
          overflowY: 'auto',
          minWidth: 0,
        }}>
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 16,
          }}>
            <h1 style={{
              fontFamily: "'Space Mono', monospace",
              fontSize: 18,
              fontWeight: 700,
              color: '#fff',
              margin: 0,
            }}>
              Triage
            </h1>
            <span style={{
              fontFamily: "'Space Mono', monospace",
              fontSize: 11,
              color: '#555',
            }}>
              {emails.length} email{emails.length !== 1 ? 's' : ''}
            </span>
          </div>

          {loading ? (
            <div style={{
              fontFamily: "'JetBrains Mono', monospace",
              fontSize: 13,
              color: '#555',
              padding: 20,
            }}>
              Loading...
            </div>
          ) : emails.length === 0 ? (
            <div style={{
              fontFamily: "'JetBrains Mono', monospace",
              fontSize: 13,
              color: '#555',
              padding: 20,
            }}>
              No emails to triage.
            </div>
          ) : (
            emails.map((email) => {
              const acct = EMAIL_ACCOUNTS.find((a) => a.email === email.account);
              return (
                <div
                  key={email.id}
                  style={{
                    padding: '12px 14px',
                    borderBottom: '0.5px solid #1a1a1a',
                    background: selectedEmail?.id === email.id ? '#0a0a0a' : 'transparent',
                    cursor: 'pointer',
                  }}
                  onClick={() => setSelectedEmail(email)}
                >
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    marginBottom: 4,
                  }}>
                    {acct && (
                      <span style={{
                        width: 6,
                        height: 6,
                        borderRadius: '50%',
                        background: acct.color,
                        flexShrink: 0,
                      }} />
                    )}
                    <span style={{
                      fontFamily: "'Space Mono', monospace",
                      fontSize: 12,
                      color: email.read ? '#888' : '#fff',
                      fontWeight: email.read ? 400 : 700,
                      flex: 1,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}>
                      {email.fromName}
                    </span>
                    <span style={{
                      fontFamily: "'Space Mono', monospace",
                      fontSize: 10,
                      color: '#555',
                      flexShrink: 0,
                    }}>
                      {formatTime(email.date)}
                    </span>
                  </div>
                  <div style={{
                    fontFamily: "'JetBrains Mono', monospace",
                    fontSize: 12,
                    color: email.read ? '#888' : '#ccc',
                    fontWeight: email.read ? 400 : 600,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                    marginBottom: isMobile ? 0 : 4,
                  }}>
                    {email.subject}
                  </div>
                  {!isMobile && (
                    <div style={{
                      fontFamily: "'JetBrains Mono', monospace",
                      fontSize: 11,
                      color: '#555',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}>
                      {email.preview}
                    </div>
                  )}

                  {/* Action buttons */}
                  <div style={{
                    display: 'flex',
                    gap: 6,
                    marginTop: 8,
                  }}>
                    <button
                      onClick={(e) => { e.stopPropagation(); handleEmailToTask(email); }}
                      style={{ ...btnStyle, color: '#4a9a4a', borderColor: '#1a3a1a' }}
                    >
                      + Task
                    </button>
                    <button
                      onClick={(e) => { e.stopPropagation(); handleEmailAction('archive', email.id); }}
                      style={btnStyle}
                    >
                      Archive
                    </button>
                    <button
                      onClick={(e) => { e.stopPropagation(); handleEmailAction('delete', email.id); }}
                      style={{ ...btnStyle, color: '#aa4444', borderColor: '#3a1a1a' }}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Right sidebar - task creation */}
        {!isMobile && (
          <div style={{
            width: 280,
            flexShrink: 0,
            background: '#050505',
            border: '0.5px solid #1a1a1a',
            borderRadius: 4,
            overflowY: 'auto',
          }}>
            {rightPanel}
          </div>
        )}
      </div>
    </>
  );
}

export default function CookbookTriage() {
  return (
    <CookbookLayout>
      <TriageContent />
    </CookbookLayout>
  );
}
