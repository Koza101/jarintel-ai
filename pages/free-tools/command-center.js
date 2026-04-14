import Head from 'next/head'
import { useRouter } from 'next/router'
import { useState, useEffect, useRef } from 'react'

const SUGGESTED_QUERIES = [
  'Who needs immediate attention?',
  "Summarize Bennett's DOR trend",
  'Show me all red flags',
  'What training needs stand out?',
  'Compare evaluations this quarter',
]

function flagLevel(flags) {
  if (!flags || flags.length === 0) return 'green'
  const text = flags.join(' ').toLowerCase()
  if (text.includes('ia review') || text.includes('below acceptable') || text.includes('accidental discharge') || text.includes('multiple categories')) return 'red'
  if (flags.length >= 2) return 'red'
  return 'yellow'
}

const DOT_COLORS = { green: '#2d5', yellow: '#ea3', red: '#e44' }

export default function CommandCenter() {
  const router = useRouter()
  const [menuOpen, setMenuOpen] = useState(false)
  const [reports, setReports] = useState([])
  const [filter, setFilter] = useState('all')
  const [selectedReport, setSelectedReport] = useState(null)
  const [briefing, setBriefing] = useState('')
  const [briefingLoading, setBriefingLoading] = useState(false)
  const [messages, setMessages] = useState([])
  const [chatInput, setChatInput] = useState('')
  const [chatLoading, setChatLoading] = useState(false)
  const [seeding, setSeeding] = useState(false)
  const chatEndRef = useRef(null)

  const navItems = [
    { label: 'Home', href: '/' },
    { label: 'Free Tools', href: '/free-tools' },
    { label: 'Solutions', href: '/solutions' },
    { label: 'Contact', href: '/contact' },
  ]

  async function fetchReports() {
    try {
      const res = await fetch('/api/command-center/reports')
      if (res.ok) {
        const data = await res.json()
        setReports(data.reports || [])
        return data.reports || []
      }
    } catch (err) {
      console.error('Failed to fetch reports:', err)
    }
    return []
  }

  async function generateBriefing() {
    setBriefingLoading(true)
    try {
      const res = await fetch('/api/command-center/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: 'Generate a concise daily command briefing summarizing the current state of all personnel reports in the database. Highlight any red flags, notable trends, and items requiring immediate supervisor attention. Format it as a professional law enforcement briefing.',
        }),
      })
      if (res.ok) {
        const data = await res.json()
        setBriefing(data.response || '')
      }
    } catch (err) {
      console.error('Failed to generate briefing:', err)
    }
    setBriefingLoading(false)
  }

  useEffect(() => {
    fetchReports().then(rpts => {
      if (rpts.length > 0) generateBriefing()
    })
  }, [])

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  async function sendChat(msg) {
    const text = msg || chatInput.trim()
    if (!text) return
    setChatInput('')
    setMessages(prev => [...prev, { role: 'user', text }])
    setChatLoading(true)
    try {
      const res = await fetch('/api/command-center/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: text }),
      })
      if (res.ok) {
        const data = await res.json()
        setMessages(prev => [...prev, { role: 'assistant', text: data.response }])
      } else {
        setMessages(prev => [...prev, { role: 'assistant', text: 'Error: Failed to get response.' }])
      }
    } catch {
      setMessages(prev => [...prev, { role: 'assistant', text: 'Error: Network failure.' }])
    }
    setChatLoading(false)
  }

  async function seedData() {
    setSeeding(true)
    try {
      const res = await fetch('/api/command-center/seed', { method: 'POST' })
      if (res.ok) {
        const rpts = await fetchReports()
        if (rpts.length > 0) generateBriefing()
      }
    } catch (err) {
      console.error('Seed failed:', err)
    }
    setSeeding(false)
  }

  const filtered = reports.filter(r => {
    if (filter === 'evals') return r.report_type === 'Performance Evaluation'
    if (filter === 'dors') return r.report_type === 'FTO Daily Observation Report'
    if (filter === 'flags') return r.flags && r.flags.length > 0
    return true
  })

  const today = new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })

  return (
    <>
      <Head>
        <title>Command Center — JAR Intelligence</title>
      </Head>

      <main style={{ background: '#000', minHeight: '100vh', fontFamily: "'JetBrains Mono', monospace", color: '#bbb' }}>

        {/* NAV */}
        <nav style={{ position: 'fixed', top: 0, left: 0, right: 0, zIndex: 100, background: 'rgba(0,0,0,0.96)', borderBottom: '0.5px solid #1a1a1a' }}>
          <div className="mob-nav-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '18px 40px' }}>
            <div onClick={() => router.push('/')} style={{ cursor: 'pointer', height: '28px' }}>
              <svg viewBox="0 0 300 100" xmlns="http://www.w3.org/2000/svg" style={{ height: '28px', width: 'auto', fillRule:'evenodd', clipRule:'evenodd' }}>
                <g transform="matrix(1,0,0,1,1.5,1.48917)" style={{fill:'#fff',stroke:'#fff',strokeWidth:'0.42px'}}>
                  <path d="M286,71L11,71L11,74L286,74L286,71"/><path d="M125,47L132,40L150,40L156,47L125,47Z"/><path d="M92,63L130,7L154,7L191,63L171,63L142,18L109,63L92,63"/><rect x="193" y="28" width="19" height="35"/><path d="M193,8L193,21L248,21C248,21 252.966,20.964 253,26C253.034,31.036 249.822,32.016 248,32C246.178,31.984 220,32 220,32L254,63L279,63L254,43C254,43 272.271,44.746 272,26C271.729,7.254 255,8 255,8L193,8Z"/><path d="M24,80L27,80L27,90L24,90L24,80"/><path d="M39,80L39,90L42,90L42,83L49,90L52,90L52,80L49,80L49,87L42,80L39,80"/><path d="M70,90L67,90L67,82L62,82L62,80L75,80L75,82L70,82L70,90"/><path d="M86,80L86,90L97,90L97,88L89,88L89,86L97,86L97,84L89,84L89,82L97,82L97,80L86,80"/><path d="M109,90L109,80L112,80L112,88L120,88L120,90L109,90Z"/><path d="M131,90L131,80L134,80L134,88L142,88L142,90L131,90"/><path d="M154,80L157,80L157,90L154,90L154,80"/><path d="M171,83L171,87L172,88L179,88L180,87L180,86L175,86L175,84L182,84L182,87C182,87 181.446,89.951 179,90C176.554,90.049 172,90 172,90C172,90 169.042,89.884 169,87C168.958,84.116 169,83 169,83C169,83 168.81,79.925 172,80C175.19,80.075 179,80 179,80C179,80 181.981,79.938 182,83L180,83L179,82L172,82L171,83"/><path d="M29,50L68,50C68,50 74.945,50.27 75,45L75,7L95,7L95,45C95.003,64.931 75,63 75,63L18,63L29,50L18,63"/>
                </g>
                <g transform="matrix(1,0,0,1,72.587072,1.48917)" style={{fill:'#fff',stroke:'#fff',strokeWidth:'0.42px'}}>
                  <path d="M171,83L171,86.991L172,87.991L178,87.991L179,86.991L181,86.991C180.981,90.053 179,89.991 179,89.991C179,89.991 175.19,89.917 172,89.991C168.81,90.066 169,86.991 169,86.991L168.984,83.993C168.989,83.3 169,83 169,83C169,83 168.81,79.925 172,80C175.19,80.075 179,80 179,80C179,80 180.981,79.938 181,83L179,83L178,82L172,82L171,83Z"/>
                </g>
                <g transform="matrix(1,0,0,1,178.392261,1.48917)" style={{fill:'#fff',stroke:'#fff',strokeWidth:'0.42px'}}>
                  <path d="M39,80L39,90L42,90L42,83L49,90L52,90L52,80L49,80L49,87L42,80L39,80"/>
                </g>
                <g transform="matrix(1,0,0,1,108.444042,1.48917)" style={{fill:'#fff',stroke:'#fff',strokeWidth:'0.42px'}}>
                  <path d="M86,80L86,90L97,90L97,88L89,88L89,86L97,86L97,84L89,84L89,82L97,82L97,80L86,80"/>
                </g>
                <g transform="matrix(1,0,0,1,178.929888,1.48917)" style={{fill:'#fff',stroke:'#fff',strokeWidth:'0.42px'}}>
                  <path d="M86,80L86,90L97,90L97,88L89,88L89,86L97,86L97,84L89,84L89,82L97,82L97,80L86,80"/>
                </g>
              </svg>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
              <div className="mob-nav-links" style={{ display: 'flex', gap: '36px' }}>
                {navItems.map(({ label, href }) => (
                  <span
                    key={label}
                    onClick={() => router.push(href)}
                    style={{ fontFamily: "'Space Mono', monospace", fontSize: '12px', letterSpacing: '0.18em', textTransform: 'uppercase', color: label === 'Free Tools' ? '#fff' : '#888', cursor: 'pointer' }}
                    onMouseEnter={e => { if (label !== 'Free Tools') e.target.style.color = '#fff' }}
                    onMouseLeave={e => { if (label !== 'Free Tools') e.target.style.color = '#888' }}
                  >
                    {label}
                  </span>
                ))}
              </div>
              <button
                className="mob-hamburger"
                onClick={() => setMenuOpen(o => !o)}
                style={{ display: 'none', background: 'transparent', border: 'none', cursor: 'pointer', padding: '6px', flexDirection: 'column', gap: '5px' }}
                aria-label="Toggle navigation"
              >
                <span style={{ display: 'block', width: '22px', height: '1.5px', background: '#888' }} />
                <span style={{ display: 'block', width: '22px', height: '1.5px', background: '#888' }} />
                <span style={{ display: 'block', width: '22px', height: '1.5px', background: '#888' }} />
              </button>
            </div>
          </div>
          {menuOpen && (
            <div style={{ borderTop: '0.5px solid #111', display: 'flex', flexDirection: 'column' }}>
              {navItems.map(({ label, href }) => (
                <span
                  key={label}
                  onClick={() => { setMenuOpen(false); router.push(href) }}
                  style={{ fontFamily: "'Space Mono', monospace", fontSize: '13px', letterSpacing: '0.18em', textTransform: 'uppercase', color: label === 'Free Tools' ? '#fff' : '#888', padding: '16px 20px', cursor: 'pointer', borderBottom: '0.5px solid #111', display: 'block' }}
                >
                  {label}
                </span>
              ))}
            </div>
          )}
        </nav>

        {/* THREE-COLUMN LAYOUT */}
        <div className="cc-layout" style={{ display: 'flex', paddingTop: '65px', minHeight: '100vh' }}>

          {/* LEFT SIDEBAR */}
          <div className="cc-sidebar" style={{ width: '280px', minWidth: '280px', borderRight: '0.5px solid #1a1a1a', display: 'flex', flexDirection: 'column', height: 'calc(100vh - 65px)', position: 'sticky', top: '65px' }}>
            <div style={{ padding: '24px 20px 16px' }}>
              <div style={{ fontFamily: "'Space Mono', monospace", fontSize: '12px', fontWeight: 700, color: '#fff', letterSpacing: '0.04em', marginBottom: '4px' }}>Hernando County Sheriff&#39;s Office</div>
              <div style={{ fontFamily: "'Space Mono', monospace", fontSize: '9px', letterSpacing: '0.2em', color: '#555', textTransform: 'uppercase' }}>// Command Center</div>
            </div>

            <div style={{ display: 'flex', borderTop: '0.5px solid #1a1a1a', borderBottom: '0.5px solid #1a1a1a' }}>
              {[
                { key: 'all', label: 'All' },
                { key: 'evals', label: 'Evals' },
                { key: 'dors', label: 'DORs' },
                { key: 'flags', label: 'Flags' },
              ].map(tab => (
                <button
                  key={tab.key}
                  onClick={() => { setFilter(tab.key); setSelectedReport(null) }}
                  style={{
                    flex: 1,
                    padding: '10px 0',
                    background: filter === tab.key ? '#111' : 'transparent',
                    border: 'none',
                    color: filter === tab.key ? '#fff' : '#555',
                    fontFamily: "'Space Mono', monospace",
                    fontSize: '9px',
                    letterSpacing: '0.15em',
                    textTransform: 'uppercase',
                    cursor: 'pointer',
                  }}
                >
                  {tab.label}
                  {tab.key === 'flags' && (() => {
                    const count = reports.filter(r => r.flags && r.flags.length > 0).length
                    return count > 0 ? ` (${count})` : ''
                  })()}
                </button>
              ))}
            </div>

            <div style={{ flex: 1, overflowY: 'auto' }}>
              {filtered.length === 0 && (
                <div style={{ padding: '20px', color: '#444', fontSize: '11px', textAlign: 'center' }}>
                  {reports.length === 0 ? 'No reports. Seed demo data below.' : 'No reports match this filter.'}
                </div>
              )}
              {filtered.map(r => {
                const level = flagLevel(r.flags)
                const isSelected = selectedReport?.id === r.id
                return (
                  <div
                    key={r.id}
                    onClick={() => setSelectedReport(r)}
                    style={{
                      padding: '14px 20px',
                      borderBottom: '0.5px solid #111',
                      cursor: 'pointer',
                      background: isSelected ? '#111' : 'transparent',
                    }}
                    onMouseEnter={e => { if (!isSelected) e.currentTarget.style.background = '#0a0a0a' }}
                    onMouseLeave={e => { if (!isSelected) e.currentTarget.style.background = 'transparent' }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                      <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: DOT_COLORS[level], flexShrink: 0 }} />
                      <span style={{ fontFamily: "'Space Mono', monospace", fontSize: '11px', color: '#fff', fontWeight: 500 }}>{r.subject_name}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginLeft: '15px' }}>
                      <span style={{ fontSize: '9px', color: '#555', letterSpacing: '0.1em' }}>
                        {r.report_type === 'Performance Evaluation' ? 'EVAL' : 'DOR'}
                        {r.phase ? ` · ${r.phase}` : ''}
                      </span>
                      <span style={{ fontSize: '9px', color: '#444' }}>{r.report_date}</span>
                    </div>
                  </div>
                )
              })}
            </div>

            <div style={{ padding: '16px 20px', borderTop: '0.5px solid #1a1a1a' }}>
              <button
                onClick={seedData}
                disabled={seeding}
                style={{
                  width: '100%',
                  padding: '10px',
                  background: 'transparent',
                  border: '0.5px solid #222',
                  color: seeding ? '#444' : '#888',
                  fontFamily: "'Space Mono', monospace",
                  fontSize: '9px',
                  letterSpacing: '0.15em',
                  textTransform: 'uppercase',
                  cursor: seeding ? 'default' : 'pointer',
                }}
              >
                {seeding ? 'Seeding...' : 'Seed Demo Data'}
              </button>
            </div>
          </div>

          {/* CENTER PANEL */}
          <div className="cc-center" style={{ flex: 1, overflowY: 'auto', height: 'calc(100vh - 65px)', padding: '28px 32px' }}>
            {selectedReport ? (
              <>
                <button
                  onClick={() => setSelectedReport(null)}
                  style={{ background: 'transparent', border: 'none', color: '#555', fontFamily: "'Space Mono', monospace", fontSize: '9px', letterSpacing: '0.15em', textTransform: 'uppercase', cursor: 'pointer', marginBottom: '20px', padding: 0 }}
                >
                  ← Back to Briefing
                </button>

                <div style={{ fontFamily: "'Space Mono', monospace", fontSize: '9px', letterSpacing: '0.2em', color: '#555', textTransform: 'uppercase', marginBottom: '8px' }}>
                  // {selectedReport.report_type}
                </div>
                <div style={{ fontFamily: "'Space Mono', monospace", fontSize: '20px', fontWeight: 700, color: '#fff', marginBottom: '4px' }}>
                  {selectedReport.subject_name}
                </div>
                <div style={{ fontSize: '11px', color: '#555', marginBottom: '24px' }}>
                  {selectedReport.report_date}
                  {selectedReport.phase && ` · ${selectedReport.phase}`}
                  {selectedReport.submitted_by && ` · by ${selectedReport.submitted_by}`}
                </div>

                {selectedReport.flags && selectedReport.flags.length > 0 && (
                  <div style={{ marginBottom: '24px', padding: '14px 18px', background: '#1a0a0a', border: '0.5px solid #331111' }}>
                    <div style={{ fontFamily: "'Space Mono', monospace", fontSize: '9px', letterSpacing: '0.15em', color: '#e44', textTransform: 'uppercase', marginBottom: '8px' }}>Flags</div>
                    {selectedReport.flags.map((f, i) => (
                      <div key={i} style={{ fontSize: '11px', color: '#c88', marginBottom: '4px' }}>• {f}</div>
                    ))}
                  </div>
                )}

                {selectedReport.summary && (
                  <div style={{ marginBottom: '24px' }}>
                    <div style={{ fontFamily: "'Space Mono', monospace", fontSize: '9px', letterSpacing: '0.15em', color: '#888', textTransform: 'uppercase', marginBottom: '8px' }}>Summary</div>
                    <div style={{ fontSize: '12px', lineHeight: 1.7, color: '#bbb' }}>{selectedReport.summary}</div>
                  </div>
                )}

                {selectedReport.content?.scores && (
                  <div style={{ marginBottom: '24px' }}>
                    <div style={{ fontFamily: "'Space Mono', monospace", fontSize: '9px', letterSpacing: '0.15em', color: '#888', textTransform: 'uppercase', marginBottom: '12px' }}>Category Scores</div>
                    <div style={{ display: 'grid', gap: '1px', background: '#111' }}>
                      {Object.entries(selectedReport.content.scores).map(([cat, score]) => (
                        <div key={cat} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 14px', background: '#000' }}>
                          <span style={{ fontSize: '11px', color: '#bbb' }}>{cat}</span>
                          <span style={{
                            fontFamily: "'Space Mono', monospace",
                            fontSize: '12px',
                            fontWeight: 700,
                            color: score <= 2 ? '#e44' : score >= 4 ? '#2d5' : '#888',
                          }}>
                            {score}/5
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {selectedReport.content?.narrative && (
                  <div style={{ marginBottom: '24px' }}>
                    <div style={{ fontFamily: "'Space Mono', monospace", fontSize: '9px', letterSpacing: '0.15em', color: '#888', textTransform: 'uppercase', marginBottom: '8px' }}>Narrative</div>
                    <div style={{ fontSize: '12px', lineHeight: 1.8, color: '#bbb', padding: '16px 20px', background: '#080808', border: '0.5px solid #1a1a1a' }}>
                      {selectedReport.content.narrative}
                    </div>
                  </div>
                )}
              </>
            ) : (
              <>
                <div style={{ fontFamily: "'Space Mono', monospace", fontSize: '9px', letterSpacing: '0.2em', color: '#555', textTransform: 'uppercase', marginBottom: '8px' }}>
                  // Daily Command Briefing — {today}
                </div>
                <div style={{ fontFamily: "'Space Mono', monospace", fontSize: '20px', fontWeight: 700, color: '#fff', marginBottom: '24px' }}>
                  Command Briefing
                </div>

                {reports.length === 0 ? (
                  <div style={{ padding: '40px', border: '0.5px solid #1a1a1a', textAlign: 'center' }}>
                    <div style={{ fontSize: '12px', color: '#555', marginBottom: '12px' }}>No reports in the database.</div>
                    <div style={{ fontSize: '11px', color: '#444' }}>Click &quot;Seed Demo Data&quot; in the sidebar to populate sample data.</div>
                  </div>
                ) : briefingLoading ? (
                  <div style={{ padding: '40px', textAlign: 'center' }}>
                    <div style={{ fontSize: '11px', color: '#555', letterSpacing: '0.1em' }}>Generating briefing...</div>
                  </div>
                ) : (
                  <div style={{ fontSize: '12px', lineHeight: 1.9, color: '#bbb', whiteSpace: 'pre-wrap' }}>
                    {briefing}
                  </div>
                )}

                {reports.length > 0 && (
                  <div style={{ marginTop: '32px', display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: '1px', background: '#111' }}>
                    <div style={{ padding: '18px', background: '#000' }}>
                      <div style={{ fontFamily: "'Space Mono', monospace", fontSize: '22px', fontWeight: 700, color: '#fff' }}>{reports.length}</div>
                      <div style={{ fontSize: '9px', color: '#555', letterSpacing: '0.12em', textTransform: 'uppercase', marginTop: '4px' }}>Total Reports</div>
                    </div>
                    <div style={{ padding: '18px', background: '#000' }}>
                      <div style={{ fontFamily: "'Space Mono', monospace", fontSize: '22px', fontWeight: 700, color: '#fff' }}>{reports.filter(r => r.report_type === 'Performance Evaluation').length}</div>
                      <div style={{ fontSize: '9px', color: '#555', letterSpacing: '0.12em', textTransform: 'uppercase', marginTop: '4px' }}>Evaluations</div>
                    </div>
                    <div style={{ padding: '18px', background: '#000' }}>
                      <div style={{ fontFamily: "'Space Mono', monospace", fontSize: '22px', fontWeight: 700, color: '#fff' }}>{reports.filter(r => r.report_type === 'FTO Daily Observation Report').length}</div>
                      <div style={{ fontSize: '9px', color: '#555', letterSpacing: '0.12em', textTransform: 'uppercase', marginTop: '4px' }}>FTO DORs</div>
                    </div>
                    <div style={{ padding: '18px', background: '#000' }}>
                      <div style={{ fontFamily: "'Space Mono', monospace", fontSize: '22px', fontWeight: 700, color: '#e44' }}>{reports.filter(r => r.flags && r.flags.length > 0).length}</div>
                      <div style={{ fontSize: '9px', color: '#555', letterSpacing: '0.12em', textTransform: 'uppercase', marginTop: '4px' }}>Flagged</div>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          {/* RIGHT PANEL — AI CHAT */}
          <div className="cc-chat" style={{ width: '340px', minWidth: '340px', borderLeft: '0.5px solid #1a1a1a', display: 'flex', flexDirection: 'column', height: 'calc(100vh - 65px)', position: 'sticky', top: '65px' }}>
            <div style={{ padding: '20px', borderBottom: '0.5px solid #1a1a1a' }}>
              <div style={{ fontFamily: "'Space Mono', monospace", fontSize: '9px', letterSpacing: '0.2em', color: '#555', textTransform: 'uppercase' }}>// AI Assistant</div>
            </div>

            <div style={{ flex: 1, overflowY: 'auto', padding: '16px' }}>
              {messages.length === 0 && (
                <div style={{ marginBottom: '16px' }}>
                  <div style={{ fontSize: '11px', color: '#444', marginBottom: '14px' }}>Suggested queries:</div>
                  {SUGGESTED_QUERIES.map((q, i) => (
                    <button
                      key={i}
                      onClick={() => sendChat(q)}
                      disabled={chatLoading}
                      style={{
                        display: 'block',
                        width: '100%',
                        textAlign: 'left',
                        padding: '10px 12px',
                        marginBottom: '6px',
                        background: '#080808',
                        border: '0.5px solid #1a1a1a',
                        color: '#888',
                        fontFamily: "'JetBrains Mono', monospace",
                        fontSize: '10px',
                        lineHeight: 1.5,
                        cursor: chatLoading ? 'default' : 'pointer',
                      }}
                      onMouseEnter={e => { e.currentTarget.style.borderColor = '#333'; e.currentTarget.style.color = '#bbb' }}
                      onMouseLeave={e => { e.currentTarget.style.borderColor = '#1a1a1a'; e.currentTarget.style.color = '#888' }}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              )}

              {messages.map((m, i) => (
                <div key={i} style={{ marginBottom: '16px' }}>
                  <div style={{ fontFamily: "'Space Mono', monospace", fontSize: '8px', letterSpacing: '0.15em', color: m.role === 'user' ? '#555' : '#335', textTransform: 'uppercase', marginBottom: '6px' }}>
                    {m.role === 'user' ? 'You' : 'Command Center AI'}
                  </div>
                  <div style={{
                    fontSize: '11px',
                    lineHeight: 1.8,
                    color: m.role === 'user' ? '#bbb' : '#999',
                    whiteSpace: 'pre-wrap',
                    padding: m.role === 'assistant' ? '12px 14px' : '0',
                    background: m.role === 'assistant' ? '#060608' : 'transparent',
                    border: m.role === 'assistant' ? '0.5px solid #111' : 'none',
                  }}>
                    {m.text}
                  </div>
                </div>
              ))}

              {chatLoading && (
                <div style={{ fontSize: '10px', color: '#444', letterSpacing: '0.1em' }}>Analyzing...</div>
              )}
              <div ref={chatEndRef} />
            </div>

            <div style={{ padding: '14px', borderTop: '0.5px solid #1a1a1a' }}>
              <div style={{ display: 'flex', gap: '8px' }}>
                <input
                  value={chatInput}
                  onChange={e => setChatInput(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendChat() } }}
                  placeholder="Ask anything about your personnel..."
                  style={{
                    flex: 1,
                    padding: '10px 12px',
                    background: '#080808',
                    border: '0.5px solid #1a1a1a',
                    color: '#bbb',
                    fontFamily: "'JetBrains Mono', monospace",
                    fontSize: '11px',
                    outline: 'none',
                  }}
                />
                <button
                  onClick={() => sendChat()}
                  disabled={chatLoading || !chatInput.trim()}
                  style={{
                    padding: '10px 16px',
                    background: chatInput.trim() ? '#fff' : '#222',
                    border: 'none',
                    color: chatInput.trim() ? '#000' : '#555',
                    fontFamily: "'Space Mono', monospace",
                    fontSize: '9px',
                    letterSpacing: '0.1em',
                    textTransform: 'uppercase',
                    cursor: chatInput.trim() ? 'pointer' : 'default',
                  }}
                >
                  Send
                </button>
              </div>
            </div>
          </div>

        </div>

        {/* RESPONSIVE STYLES */}
        <style jsx>{`
          @media (max-width: 1024px) {
            .cc-layout { flex-direction: column !important; }
            .cc-sidebar {
              width: 100% !important;
              min-width: 100% !important;
              height: auto !important;
              position: relative !important;
              top: auto !important;
              max-height: 50vh;
            }
            .cc-center {
              height: auto !important;
              min-height: 50vh;
            }
            .cc-chat {
              width: 100% !important;
              min-width: 100% !important;
              height: 60vh !important;
              position: relative !important;
              top: auto !important;
            }
          }
        `}</style>
      </main>
    </>
  )
}
