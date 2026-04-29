import Head from 'next/head'
import { useRouter } from 'next/router'
import { useState, useEffect, useRef } from 'react'

const SUGGESTED_QUERIES = [
  'Give me a tour of this Command Center',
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

const SCORE_LABELS = { 1: 'Unacceptable', 2: 'Below Standard', 3: 'Meets Standard', 4: 'Above Standard', 5: 'Exemplary' }

// ── PDF watermark ────────────────────────────────────────────────────────────

const WATERMARK_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 100" style="fill-rule:evenodd;clip-rule:evenodd">
  <g transform="matrix(1,0,0,1,1.5,1.48917)" style="fill:#000;stroke:#000;stroke-width:0.42px">
    <path d="M286,71L11,71L11,74L286,74L286,71"/><path d="M125,47L132,40L150,40L156,47L125,47Z"/><path d="M92,63L130,7L154,7L191,63L171,63L142,18L109,63L92,63"/><rect x="193" y="28" width="19" height="35"/><path d="M193,8L193,21L248,21C248,21 252.966,20.964 253,26C253.034,31.036 249.822,32.016 248,32C246.178,31.984 220,32 220,32L254,63L279,63L254,43C254,43 272.271,44.746 272,26C271.729,7.254 255,8 255,8L193,8Z"/><path d="M24,80L27,80L27,90L24,90L24,80"/><path d="M39,80L39,90L42,90L42,83L49,90L52,90L52,80L49,80L49,87L42,80L39,80"/><path d="M70,90L67,90L67,82L62,82L62,80L75,80L75,82L70,82L70,90"/><path d="M86,80L86,90L97,90L97,88L89,88L89,86L97,86L97,84L89,84L89,82L97,82L97,80L86,80"/><path d="M109,90L109,80L112,80L112,88L120,88L120,90L109,90Z"/><path d="M131,90L131,80L134,80L134,88L142,88L142,90L131,90"/><path d="M154,80L157,80L157,90L154,90L154,80"/><path d="M171,83L171,87L172,88L179,88L180,87L180,86L175,86L175,84L182,84L182,87C182,87 181.446,89.951 179,90C176.554,90.049 172,90 172,90C172,90 169.042,89.884 169,87C168.958,84.116 169,83 169,83C169,83 168.81,79.925 172,80C175.19,80.075 179,80 179,80C179,80 181.981,79.938 182,83L180,83L179,82L172,82L171,83"/><path d="M29,50L68,50C68,50 74.945,50.27 75,45L75,7L95,7L95,45C95.003,64.931 75,63 75,63L18,63L29,50L18,63"/>
  </g>
  <g transform="matrix(1,0,0,1,72.587072,1.48917)" style="fill:#000;stroke:#000;stroke-width:0.42px">
    <path d="M171,83L171,86.991L172,87.991L178,87.991L179,86.991L181,86.991C180.981,90.053 179,89.991 179,89.991C179,89.991 175.19,89.917 172,89.991C168.81,90.066 169,86.991 169,86.991L168.984,83.993C168.989,83.3 169,83 169,83C169,83 168.81,79.925 172,80C175.19,80.075 179,80 179,80C179,80 180.981,79.938 181,83L179,83L178,82L172,82L171,83Z"/>
  </g>
  <g transform="matrix(1,0,0,1,178.392261,1.48917)" style="fill:#000;stroke:#000;stroke-width:0.42px">
    <path d="M39,80L39,90L42,90L42,83L49,90L52,90L52,80L49,80L49,87L42,80L39,80"/>
  </g>
  <g transform="matrix(1,0,0,1,108.444042,1.48917)" style="fill:#000;stroke:#000;stroke-width:0.42px">
    <path d="M86,80L86,90L97,90L97,88L89,88L89,86L97,86L97,84L89,84L89,82L97,82L97,80L86,80"/>
  </g>
  <g transform="matrix(1,0,0,1,178.929888,1.48917)" style="fill:#000;stroke:#000;stroke-width:0.42px">
    <path d="M86,80L86,90L97,90L97,88L89,88L89,86L97,86L97,84L89,84L89,82L97,82L97,80L86,80"/>
  </g>
</svg>`

function createWatermarkDataUrl() {
  return new Promise((resolve) => {
    const blob = new Blob([WATERMARK_SVG], { type: 'image/svg+xml' })
    const url = URL.createObjectURL(blob)
    const img = new Image()
    img.onload = () => {
      const cw = 1224, ch = 1584
      const canvas = document.createElement('canvas')
      canvas.width = cw; canvas.height = ch
      const ctx = canvas.getContext('2d')
      const lw = Math.round(cw * 0.70)
      const lh = Math.round(lw / 3)
      ctx.save()
      ctx.translate(cw / 2, ch / 2)
      ctx.rotate(-Math.PI / 4)
      ctx.globalAlpha = 0.05
      ctx.drawImage(img, -lw / 2, -lh / 2, lw, lh)
      ctx.restore()
      URL.revokeObjectURL(url)
      resolve(canvas.toDataURL('image/png'))
    }
    img.onerror = () => { URL.revokeObjectURL(url); resolve(null) }
    img.src = url
  })
}

function cleanText(str) {
  if (!str) return str
  return str
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\*\*\*(.*?)\*\*\*/g, '$1')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/\*(.*?)\*/g, '$1')
    .replace(/__(.*?)__/g, '$1')
    .replace(/_(.*?)_/g, '$1')
    .replace(/~~(.*?)~~/g, '$1')
    .replace(/`{1,3}[^`]*`{1,3}/g, (m) => m.replace(/`/g, ''))
    .replace(/^\s*[-*+]\s+/gm, '- ')
    .replace(/^\s*>\s?/gm, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/^---+$/gm, '')
    .replace(/\|/g, ' ')
}

function cleanMarkdown(text) {
  return text
    .replace(/#{1,3}\s+/g, '')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/\*(.*?)\*/g, '$1')
    .replace(/_(.*?)_/g, '$1')
    .replace(/[*_`]/g, '')
}

function createPdfHelpers(doc, watermarkDataUrl) {
  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const margin = 20
  const contentWidth = pageWidth - margin * 2
  const footerY = pageHeight - 12

  function drawWatermark() {
    if (watermarkDataUrl) doc.addImage(watermarkDataUrl, 'PNG', 0, 0, pageWidth, pageHeight)
  }

  function drawFooter() {
    doc.setFont('courier', 'normal')
    doc.setFontSize(7)
    doc.setTextColor(100, 100, 100)
    doc.setDrawColor(180, 180, 180)
    doc.setLineWidth(0.2)
    doc.line(margin, footerY - 4, pageWidth - margin, footerY - 4)
    doc.text('Generated by JAR Intelligence \u00B7 jarintel.ai \u00B7 Confidential', pageWidth / 2, footerY, { align: 'center' })
  }

  function newPage() {
    doc.addPage(); drawWatermark(); drawFooter()
    return margin + 12
  }

  function checkPage(y) {
    return y > pageHeight - 22 ? newPage() : y
  }

  function writeLines(text, y, { fontSize = 9, color = [20, 20, 20], font = 'normal' } = {}) {
    doc.setFont('courier', font)
    doc.setFontSize(fontSize)
    doc.setTextColor(...color)
    for (const line of text.split('\n')) {
      if (line.trim() === '') { y += 3.5; continue }
      const cleaned = cleanMarkdown(line)
      for (const wl of doc.splitTextToSize(cleaned, contentWidth)) {
        y = checkPage(y)
        doc.text(wl, margin, y); y += fontSize * 0.55
      }
    }
    return y
  }

  return { pageWidth, pageHeight, margin, contentWidth, footerY, drawWatermark, drawFooter, newPage, checkPage, writeLines }
}

async function generateBriefingPDF(briefingText, dateStr) {
  const { jsPDF } = await import('jspdf')
  const watermarkDataUrl = await createWatermarkDataUrl()
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'letter' })
  const h = createPdfHelpers(doc, watermarkDataUrl)

  h.drawWatermark()
  h.drawFooter()

  // Header
  doc.setFont('courier', 'bold'); doc.setFontSize(15); doc.setTextColor(0, 0, 0)
  doc.text('JAR Intelligence', h.margin, h.margin + 7)
  doc.setFont('courier', 'normal'); doc.setFontSize(9); doc.setTextColor(100, 100, 100)
  doc.text('Command Center', h.margin, h.margin + 14)
  doc.setFontSize(8); doc.setTextColor(100, 100, 100)
  doc.text(dateStr, h.margin, h.margin + 20)
  doc.text('Confidential \u2014 Internal Use Only', h.pageWidth - h.margin, h.margin + 20, { align: 'right' })
  doc.setDrawColor(0, 0, 0); doc.setLineWidth(0.4)
  doc.line(h.margin, h.margin + 24, h.pageWidth - h.margin, h.margin + 24)

  // Section title
  let y = h.margin + 33
  doc.setFont('courier', 'bold'); doc.setFontSize(11); doc.setTextColor(0, 0, 0)
  doc.text('DAILY COMMAND BRIEFING', h.margin, y); y += 8

  y = h.writeLines(briefingText, y)

  doc.save(`command-briefing-${new Date().toISOString().split('T')[0]}.pdf`)
}

async function generateReportPDF(report) {
  const { jsPDF } = await import('jspdf')
  const watermarkDataUrl = await createWatermarkDataUrl()
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'letter' })
  const h = createPdfHelpers(doc, watermarkDataUrl)

  h.drawWatermark()
  h.drawFooter()

  // Header
  doc.setFont('courier', 'bold'); doc.setFontSize(15); doc.setTextColor(0, 0, 0)
  doc.text('JAR Intelligence', h.margin, h.margin + 7)
  doc.setFont('courier', 'normal'); doc.setFontSize(9); doc.setTextColor(100, 100, 100)
  doc.text('Command Center', h.margin, h.margin + 14)
  doc.setFontSize(8); doc.setTextColor(100, 100, 100)
  doc.text('Confidential \u2014 Internal Use Only', h.pageWidth - h.margin, h.margin + 20, { align: 'right' })
  doc.setDrawColor(0, 0, 0); doc.setLineWidth(0.4)
  doc.line(h.margin, h.margin + 24, h.pageWidth - h.margin, h.margin + 24)

  let y = h.margin + 33

  // Report type eyebrow
  doc.setFont('courier', 'normal'); doc.setFontSize(8); doc.setTextColor(100, 100, 100)
  doc.text(report.report_type.toUpperCase(), h.margin, y); y += 6

  // Subject name
  doc.setFont('courier', 'bold'); doc.setFontSize(14); doc.setTextColor(0, 0, 0)
  doc.text(report.subject_name, h.margin, y); y += 6

  // Meta line
  doc.setFont('courier', 'normal'); doc.setFontSize(8); doc.setTextColor(100, 100, 100)
  let meta = report.report_date
  if (report.phase) meta += ` \u00B7 ${report.phase}`
  if (report.submitted_by) meta += ` \u00B7 Supervisor: ${report.submitted_by}`
  doc.text(meta, h.margin, y); y += 10

  // Flags
  if (report.flags && report.flags.length > 0) {
    doc.setDrawColor(200, 60, 60); doc.setLineWidth(0.3)
    doc.line(h.margin, y, h.pageWidth - h.margin, y); y += 5
    doc.setFont('courier', 'bold'); doc.setFontSize(9); doc.setTextColor(200, 60, 60)
    doc.text('FLAGS', h.margin, y); y += 5
    doc.setFont('courier', 'normal'); doc.setFontSize(9); doc.setTextColor(180, 60, 60)
    for (const flag of report.flags) {
      y = h.checkPage(y)
      for (const wl of doc.splitTextToSize(`\u2022 ${flag}`, h.contentWidth)) {
        y = h.checkPage(y)
        doc.text(wl, h.margin, y); y += 5
      }
    }
    doc.setDrawColor(200, 60, 60); doc.setLineWidth(0.3)
    doc.line(h.margin, y, h.pageWidth - h.margin, y); y += 8
  }

  // Summary
  if (report.summary) {
    doc.setFont('courier', 'bold'); doc.setFontSize(10); doc.setTextColor(0, 0, 0)
    doc.text('SUMMARY', h.margin, y); y += 6
    y = h.writeLines(report.summary, y)
    y += 6
  }

  // Category Scores
  if (report.content?.scores) {
    y = h.checkPage(y)
    doc.setFont('courier', 'bold'); doc.setFontSize(10); doc.setTextColor(0, 0, 0)
    doc.text('CATEGORY SCORES', h.margin, y); y += 3
    doc.setDrawColor(0, 0, 0); doc.setLineWidth(0.25)
    doc.line(h.margin, y, h.pageWidth - h.margin, y); y += 5

    for (const [cat, score] of Object.entries(report.content.scores)) {
      y = h.checkPage(y)
      doc.setFont('courier', 'normal'); doc.setFontSize(9); doc.setTextColor(20, 20, 20)
      doc.text(cat, h.margin, y)
      const label = SCORE_LABELS[score] || ''
      const scoreText = `${score}/5 \u2014 ${label}`
      const color = score <= 2 ? [200, 60, 60] : score >= 4 ? [40, 140, 80] : [100, 100, 100]
      doc.setFont('courier', 'bold'); doc.setTextColor(...color)
      doc.text(scoreText, h.pageWidth - h.margin, y, { align: 'right' })
      y += 5.5
    }
    y += 4
  }

  // Narrative
  if (report.content?.narrative) {
    y = h.checkPage(y)
    doc.setFont('courier', 'bold'); doc.setFontSize(10); doc.setTextColor(0, 0, 0)
    doc.text('NARRATIVE', h.margin, y); y += 6
    y = h.writeLines(report.content.narrative, y)
  }

  const safeName = report.subject_name.replace(/\s+/g, '-').toLowerCase()
  doc.save(`report-${safeName}-${report.report_date}.pdf`)
}

async function generateChatPDF(messages) {
  const { jsPDF } = await import('jspdf')
  const watermarkDataUrl = await createWatermarkDataUrl()
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'letter' })
  const h = createPdfHelpers(doc, watermarkDataUrl)

  h.drawWatermark()
  h.drawFooter()

  // Header
  doc.setFont('courier', 'bold'); doc.setFontSize(15); doc.setTextColor(0, 0, 0)
  doc.text('JAR Intelligence', h.margin, h.margin + 7)
  doc.setFont('courier', 'normal'); doc.setFontSize(9); doc.setTextColor(100, 100, 100)
  doc.text('Command Center', h.margin, h.margin + 14)
  doc.setFontSize(8); doc.setTextColor(100, 100, 100)
  const dateStr = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })
  doc.text(`Chat Transcript \u2014 ${dateStr}`, h.margin, h.margin + 20)
  doc.text('Confidential \u2014 Internal Use Only', h.pageWidth - h.margin, h.margin + 20, { align: 'right' })
  doc.setDrawColor(0, 0, 0); doc.setLineWidth(0.4)
  doc.line(h.margin, h.margin + 24, h.pageWidth - h.margin, h.margin + 24)

  let y = h.margin + 33

  for (const m of messages) {
    y = h.checkPage(y)
    // Role label
    const label = m.role === 'user' ? 'USER' : 'COMMAND CENTER AI'
    doc.setFont('courier', 'bold'); doc.setFontSize(8); doc.setTextColor(100, 100, 100)
    doc.text(label, h.margin, y); y += 5

    // Message text
    y = h.writeLines(m.text, y, { fontSize: 9, color: [20, 20, 20] })
    y += 4

    // Separator
    y = h.checkPage(y)
    doc.setDrawColor(200, 200, 200); doc.setLineWidth(0.15)
    doc.line(h.margin, y, h.pageWidth - h.margin, y); y += 5
  }

  doc.save(`command-center-chat-${new Date().toISOString().split('T')[0]}.pdf`)
}

export default function CommandCenter() {
  const router = useRouter()
  const [menuOpen, setMenuOpen] = useState(false)
  const [reports, setReports] = useState([])
  const [filter, setFilter] = useState('all')
  const [messages, setMessages] = useState([])
  const [chatInput, setChatInput] = useState('')
  const [chatLoading, setChatLoading] = useState(false)
  const [pendingFile, setPendingFile] = useState(null)
  const chatEndRef = useRef(null)
  const fileInputRef = useRef(null)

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

  function buildWelcomeMessage(rpts) {
    if (!rpts || rpts.length === 0) return 'No reports loaded yet. Upload a document using the paperclip button below, or wait for demo data to populate.'
    const personnel = new Set(rpts.map(r => r.subject_name)).size
    const flagged = rpts.filter(r => r.flags && r.flags.length > 0).length
    return `${rpts.length} reports loaded across ${personnel} personnel. ${flagged} active flag${flagged !== 1 ? 's' : ''}. Click Generate Daily Briefing for a full summary, or ask me anything about your personnel below.`
  }

  useEffect(() => {
    fetchReports().then(async (rpts) => {
      if (rpts.length === 0) {
        try {
          const res = await fetch('/api/command-center/seed', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ force: false }),
          })
          if (res.ok) {
            rpts = await fetchReports()
          }
        } catch (err) {
          console.error('Auto-seed failed:', err)
        }
      }
      setMessages([{ role: 'assistant', text: buildWelcomeMessage(rpts) }])
    })
  }, [])

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  async function generateBriefing() {
    const userMsg = 'Generate Daily Briefing'
    setMessages(prev => [...prev, { role: 'user', text: userMsg }])
    setChatLoading(true)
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
        setMessages(prev => [...prev, { role: 'assistant', text: data.response }])
      } else {
        setMessages(prev => [...prev, { role: 'assistant', text: 'Error: Failed to generate briefing.' }])
      }
    } catch {
      setMessages(prev => [...prev, { role: 'assistant', text: 'Error: Network failure.' }])
    }
    setChatLoading(false)
  }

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
        processAssistantResponse(data.response)
      } else {
        setMessages(prev => [...prev, { role: 'assistant', text: 'Error: Failed to get response.' }])
      }
    } catch {
      setMessages(prev => [...prev, { role: 'assistant', text: 'Error: Network failure.' }])
    }
    setChatLoading(false)
  }

  function handleReportClick(r) {
    const msg = `Show me the full details for ${r.subject_name}'s ${r.report_type} from ${r.report_date}.`
    sendChat(msg)
  }

  function formatFileSize(bytes) {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  }

  async function handleFileUpload(file) {
    if (!file) return
    const MAX_FILE_SIZE = 3 * 1024 * 1024 // 3MB

    if (file.size > MAX_FILE_SIZE) {
      setMessages(prev => [...prev, { role: 'assistant', text: `File too large (${formatFileSize(file.size)}). Please upload files under 3MB or paste the text content directly into the chat.` }])
      setPendingFile(null)
      return
    }

    const ext = file.name.split('.').pop().toLowerCase()
    const isImage = file.type.startsWith('image/')
    const isPdf = ext === 'pdf'
    let content, fileType

    try {
      if (isImage || isPdf) {
        content = await new Promise((resolve, reject) => {
          const reader = new FileReader()
          reader.onload = () => {
            const result = reader.result
            const base64 = result.split(',')[1]
            resolve(base64)
          }
          reader.onerror = () => reject(new Error('FileReader failed'))
          reader.readAsDataURL(file)
        })
        // Double-check base64 size (base64 is ~33% larger than binary)
        if (content.length > 4 * 1024 * 1024) {
          setMessages(prev => [...prev, { role: 'assistant', text: 'File too large after encoding. Please upload files under 3MB or paste the text content directly into the chat.' }])
          setPendingFile(null)
          return
        }
        fileType = isPdf ? 'pdf' : 'image'
      } else {
        content = await file.text()
        fileType = 'text'
      }
    } catch (err) {
      console.error('[handleFileUpload] read error:', err)
      setMessages(prev => [...prev, { role: 'assistant', text: 'Error: Could not read the uploaded file.' }])
      setPendingFile(null)
      return
    }

    setPendingFile(null)
    const userMsg = `I have uploaded a document for processing: ${file.name} (${formatFileSize(file.size)})`
    setMessages(prev => [...prev, { role: 'user', text: userMsg }])
    setChatLoading(true)

    try {
      const res = await fetch('/api/command-center/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: userMsg,
          fileContent: content,
          fileName: file.name,
          fileType,
          fileMimeType: file.type || (isPdf ? 'application/pdf' : 'text/plain'),
        }),
      })
      if (res.ok) {
        const data = await res.json()
        setMessages(prev => [...prev, { role: 'assistant', text: data.response }])
        processAssistantResponse(data.response)
      } else {
        const errData = await res.json().catch(() => ({}))
        console.error('File upload API error:', errData)
        setMessages(prev => [...prev, { role: 'assistant', text: `Error: ${errData.error || 'Failed to process file.'}` }])
      }
    } catch (err) {
      console.error('File upload network error:', err)
      setMessages(prev => [...prev, { role: 'assistant', text: 'Error: Network failure.' }])
    }
    setChatLoading(false)
  }

  async function processAssistantResponse(text) {
    const match = text.match(/SAVE_REPORT:(\{.*\})/)
    if (!match) return

    try {
      const reportData = JSON.parse(match[1])
      const res = await fetch('/api/command-center/add-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(reportData),
      })
      if (res.ok) {
        await fetchReports()
      }
    } catch (err) {
      console.error('Auto-save failed:', err)
    }
  }

  const filtered = reports.filter(r => {
    if (filter === 'evals') return r.report_type === 'Performance Evaluation'
    if (filter === 'dors') return r.report_type === 'FTO Daily Observation Report'
    if (filter === 'flags') return r.flags && r.flags.length > 0
    return true
  })

  const today = new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })
  const evalCount = reports.filter(r => r.report_type === 'Performance Evaluation').length
  const dorCount = reports.filter(r => r.report_type === 'FTO Daily Observation Report').length
  const flaggedCount = reports.filter(r => r.flags && r.flags.length > 0).length

  return (
    <>
      <Head>
        <title>Command Center — JAR Intelligence</title>
      </Head>

      <main style={{ background: '#000', minHeight: '100vh', fontFamily: "'JetBrains Mono', monospace", color: '#fff' }}>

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
                    style={{ fontFamily: "'Space Mono', monospace", fontSize: '12px', letterSpacing: '0.18em', textTransform: 'uppercase', color: label === 'Free Tools' ? '#fff' : '#aaa', cursor: 'pointer' }}
                    onMouseEnter={e => { if (label !== 'Free Tools') e.target.style.color = '#fff' }}
                    onMouseLeave={e => { if (label !== 'Free Tools') e.target.style.color = '#aaa' }}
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
                  style={{ fontFamily: "'Space Mono', monospace", fontSize: '13px', letterSpacing: '0.18em', textTransform: 'uppercase', color: label === 'Free Tools' ? '#fff' : '#aaa', padding: '16px 20px', cursor: 'pointer', borderBottom: '0.5px solid #111', display: 'block' }}
                >
                  {label}
                </span>
              ))}
            </div>
          )}
        </nav>

        {/* DEMO NOTICE */}
        <div style={{ background: '#0a0800', borderBottom: '0.5px solid #332200', padding: '8px 20px', textAlign: 'center', marginTop: '65px' }}>
          <span style={{ fontFamily: "'Space Mono', monospace", fontSize: '10px', letterSpacing: '0.1em', color: '#aa7700' }}>
            // DEMO MODE &mdash; This dashboard is pre-loaded with sample law enforcement data for demonstration purposes. All personnel names and incidents are fictional.
          </span>
        </div>

        {/* TWO-COLUMN LAYOUT */}
        <div className="cc-layout" style={{ display: 'flex', minHeight: 'calc(100vh - 65px - 34px)' }}>

          {/* LEFT SIDEBAR */}
          <div className="cc-sidebar" style={{ width: '280px', minWidth: '280px', borderRight: '0.5px solid #1a1a1a', display: 'flex', flexDirection: 'column', height: 'calc(100vh - 99px)', position: 'sticky', top: '99px' }}>
            <div style={{ padding: '24px 20px 16px' }}>
              <div style={{ fontFamily: "'Space Mono', monospace", fontSize: '12px', fontWeight: 700, color: '#fff', letterSpacing: '0.04em', marginBottom: '4px' }}>{reports.length > 0 && reports[0].agency ? reports[0].agency : '// COMMAND CENTER'}</div>
              {reports.length > 0 && reports[0].agency && <div style={{ fontFamily: "'Space Mono', monospace", fontSize: '9px', letterSpacing: '0.2em', color: '#777', textTransform: 'uppercase' }}>// Command Center</div>}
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
                  onClick={() => setFilter(tab.key)}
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
                <div style={{ padding: '20px', color: '#888', fontSize: '11px', textAlign: 'center' }}>
                  {reports.length === 0 ? 'Loading reports...' : 'No reports match this filter.'}
                </div>
              )}
              {filtered.map(r => {
                const level = flagLevel(r.flags)
                return (
                  <div
                    key={r.id}
                    onClick={() => handleReportClick(r)}
                    style={{
                      padding: '14px 20px',
                      borderBottom: '0.5px solid #111',
                      cursor: 'pointer',
                      background: 'transparent',
                    }}
                    onMouseEnter={e => { e.currentTarget.style.background = '#0a0a0a' }}
                    onMouseLeave={e => { e.currentTarget.style.background = 'transparent' }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
                      <span style={{ width: '7px', height: '7px', borderRadius: '50%', background: DOT_COLORS[level], flexShrink: 0 }} />
                      <span style={{ fontFamily: "'Space Mono', monospace", fontSize: '11px', color: '#fff', fontWeight: 500 }}>{r.subject_name}</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginLeft: '15px' }}>
                      <span style={{ fontSize: '9px', color: '#aaa', letterSpacing: '0.1em' }}>
                        {r.report_type === 'Performance Evaluation' ? 'EVAL' : 'DOR'}
                        {r.phase ? ` \u00B7 ${r.phase}` : ''}
                      </span>
                      <span style={{ fontSize: '9px', color: '#aaa' }}>{r.report_date}</span>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          {/* MAIN AREA — CHAT */}
          <div className="cc-main" style={{ flex: 1, display: 'flex', flexDirection: 'column', height: 'calc(100vh - 99px)' }}>

            {/* Header bar */}
            <div style={{ padding: '20px 28px', borderBottom: '0.5px solid #1a1a1a', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                <div style={{ fontFamily: "'Space Mono', monospace", fontSize: '9px', letterSpacing: '0.2em', color: '#777', textTransform: 'uppercase' }}>// AI Assistant \u2014 {today}</div>
              </div>
              <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                {messages.length > 1 && (
                  <button
                    onClick={() => generateChatPDF(messages)}
                    style={{ fontFamily: "'Space Mono', monospace", fontSize: '8px', letterSpacing: '0.12em', textTransform: 'uppercase', color: '#aaa', background: 'transparent', border: '0.5px solid #333', padding: '7px 14px', cursor: 'pointer' }}
                    onMouseEnter={e => { e.target.style.color = '#fff'; e.target.style.borderColor = '#777' }}
                    onMouseLeave={e => { e.target.style.color = '#aaa'; e.target.style.borderColor = '#333' }}
                  >
                    Download Chat PDF
                  </button>
                )}
                <button
                  onClick={() => generateBriefing()}
                  disabled={chatLoading || reports.length === 0}
                  style={{
                    fontFamily: "'Space Mono', monospace",
                    fontSize: '9px',
                    letterSpacing: '0.1em',
                    textTransform: 'uppercase',
                    color: reports.length === 0 ? '#444' : '#fff',
                    background: reports.length === 0 ? 'transparent' : '#111',
                    border: '0.5px solid #333',
                    padding: '7px 16px',
                    cursor: reports.length === 0 || chatLoading ? 'default' : 'pointer',
                  }}
                  onMouseEnter={e => { if (reports.length > 0 && !chatLoading) { e.target.style.background = '#1a1a1a'; e.target.style.borderColor = '#777' } }}
                  onMouseLeave={e => { if (reports.length > 0) { e.target.style.background = '#111'; e.target.style.borderColor = '#333' } }}
                >
                  Generate Daily Briefing \u2192
                </button>
              </div>
            </div>

            {/* Stats bar */}
            {reports.length > 0 && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1px', background: '#111', borderBottom: '0.5px solid #1a1a1a' }}>
                <div style={{ padding: '14px 20px', background: '#000' }}>
                  <div style={{ fontFamily: "'Space Mono', monospace", fontSize: '20px', fontWeight: 700, color: '#fff' }}>{reports.length}</div>
                  <div style={{ fontSize: '9px', color: '#aaa', letterSpacing: '0.12em', textTransform: 'uppercase', marginTop: '2px' }}>Total Reports</div>
                </div>
                <div style={{ padding: '14px 20px', background: '#000' }}>
                  <div style={{ fontFamily: "'Space Mono', monospace", fontSize: '20px', fontWeight: 700, color: '#fff' }}>{evalCount}</div>
                  <div style={{ fontSize: '9px', color: '#aaa', letterSpacing: '0.12em', textTransform: 'uppercase', marginTop: '2px' }}>Evaluations</div>
                </div>
                <div style={{ padding: '14px 20px', background: '#000' }}>
                  <div style={{ fontFamily: "'Space Mono', monospace", fontSize: '20px', fontWeight: 700, color: '#fff' }}>{dorCount}</div>
                  <div style={{ fontSize: '9px', color: '#aaa', letterSpacing: '0.12em', textTransform: 'uppercase', marginTop: '2px' }}>FTO DORs</div>
                </div>
                <div style={{ padding: '14px 20px', background: '#000' }}>
                  <div style={{ fontFamily: "'Space Mono', monospace", fontSize: '20px', fontWeight: 700, color: flaggedCount > 0 ? '#e44' : '#fff' }}>{flaggedCount}</div>
                  <div style={{ fontSize: '9px', color: '#aaa', letterSpacing: '0.12em', textTransform: 'uppercase', marginTop: '2px' }}>Flagged</div>
                </div>
              </div>
            )}

            {/* Chat messages */}
            <div style={{ flex: 1, overflowY: 'auto', padding: '20px 28px' }}>
              {messages.map((m, i) => (
                <div key={i} style={{ marginBottom: '18px' }}>
                  <div style={{ fontFamily: "'Space Mono', monospace", fontSize: '8px', letterSpacing: '0.15em', color: m.role === 'user' ? '#aaa' : '#88a', textTransform: 'uppercase', marginBottom: '6px' }}>
                    {m.role === 'user' ? 'You' : 'Command Center AI'}
                  </div>
                  <div style={{
                    fontSize: '14px',
                    lineHeight: 1.8,
                    color: m.role === 'user' ? '#eee' : '#eee',
                    whiteSpace: 'pre-wrap',
                    padding: m.role === 'assistant' ? '14px 18px' : '0',
                    background: m.role === 'assistant' ? '#060608' : 'transparent',
                    border: m.role === 'assistant' ? '0.5px solid #111' : 'none',
                  }}>
                    {cleanText(m.text)}
                  </div>
                </div>
              ))}

              {chatLoading && (
                <div style={{ fontSize: '10px', color: '#aaa', letterSpacing: '0.1em' }}>Analyzing...</div>
              )}
              <div ref={chatEndRef} />
            </div>

            {/* Suggested queries */}
            {messages.length <= 1 && (
              <div style={{ padding: '0 28px 12px', display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                {SUGGESTED_QUERIES.map((q, i) => (
                  <button
                    key={i}
                    onClick={() => sendChat(q)}
                    disabled={chatLoading}
                    style={{
                      padding: '8px 14px',
                      background: '#080808',
                      border: '0.5px solid #1a1a1a',
                      color: '#888',
                      fontFamily: "'JetBrains Mono', monospace",
                      fontSize: '11px',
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

            {/* Upload hint + input */}
            <div style={{ padding: '14px 28px', borderTop: '0.5px solid #1a1a1a' }}>
              {pendingFile ? (
                <div style={{ fontFamily: "'Space Mono', monospace", fontSize: '9px', color: '#aa7700', letterSpacing: '0.05em', marginBottom: '8px', lineHeight: 1.5, display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span>{'\u{1F4CE}'} {pendingFile.name} ({formatFileSize(pendingFile.size)})</span>
                  <span style={{ color: '#888' }}>Processing...</span>
                </div>
              ) : (
                <div style={{ fontFamily: "'Space Mono', monospace", fontSize: '8px', color: '#777', letterSpacing: '0.05em', marginBottom: '8px', lineHeight: 1.5 }}>
                  Upload reports directly \u2014 PDF, Word, images, or CSV (max 3MB)
                </div>
              )}
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.docx,.txt,.csv,.png,.jpg,.jpeg"
                  style={{ display: 'none' }}
                  onChange={e => {
                    const file = e.target.files?.[0]
                    if (file) {
                      setPendingFile({ name: file.name, size: file.size })
                      handleFileUpload(file)
                    }
                    e.target.value = ''
                  }}
                />
                <button
                  onClick={() => fileInputRef.current?.click()}
                  disabled={chatLoading}
                  title="Upload a file"
                  style={{
                    padding: '8px 10px',
                    background: 'transparent',
                    border: '0.5px solid #333',
                    color: '#888',
                    fontSize: '16px',
                    cursor: chatLoading ? 'default' : 'pointer',
                    flexShrink: 0,
                    lineHeight: 1,
                  }}
                  onMouseEnter={e => { e.currentTarget.style.borderColor = '#777'; e.currentTarget.style.color = '#fff' }}
                  onMouseLeave={e => { e.currentTarget.style.borderColor = '#333'; e.currentTarget.style.color = '#888' }}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/></svg>
                </button>
                <input
                  value={chatInput}
                  onChange={e => setChatInput(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendChat() } }}
                  placeholder="Ask anything about your personnel..."
                  style={{
                    flex: 1,
                    padding: '10px 12px',
                    background: '#0a0a0a',
                    border: '1px solid #333',
                    color: '#fff',
                    fontFamily: "'JetBrains Mono', monospace",
                    fontSize: '15px',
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
              max-height: 40vh;
            }
            .cc-main {
              height: 60vh !important;
            }
          }
        `}</style>
      </main>
    </>
  )
}
