import React, { useState, useEffect, useRef } from 'react';
import Head from 'next/head';
import CookbookLayout, { useCookbook } from '../../components/cookbook/CookbookLayout';

function cleanResponse(text) {
  if (!text) return '';
  return text
    .replace(/^```[\w]*\n?/gm, '')
    .replace(/\n?```$/gm, '')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/^---+$/gm, '')
    .replace(/`([^`]+)`/g, '$1')
    .trim();
}

function ChatContent() {
  const { user, getAuthHeaders } = useCookbook();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [pendingFile, setPendingFile] = useState(null);
  const messagesEndRef = useRef(null);
  const fileInputRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    if (!user?.email) return;
    const fetchMessages = async () => {
      try {
        const headers = await getAuthHeaders();
        const res = await fetch('/api/cookbook/messages', { headers });
        if (res.ok) {
          const data = await res.json();
          setMessages(Array.isArray(data) ? data : []);
        }
      } catch (err) {
        console.error('Failed to fetch messages:', err);
      }
    };
    fetchMessages();
  }, [user?.email, getAuthHeaders]);

  const getSenderName = (email) => {
    if (!email || email === 'assistant') return 'JAR AI';
    const name = email.split('@')[0];
    return name.charAt(0).toUpperCase() + name.slice(1);
  };

  const formatTimestamp = (ts) => {
    if (!ts) return '';
    const d = new Date(ts);
    return d.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
  };

  const handleFileSelect = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) {
      alert('File too large. Max 3MB.');
      return;
    }
    setPendingFile(file);
  };

  const readFileForUpload = (file) => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => {
        const base64 = reader.result.split(',')[1];
        const ext = file.name.split('.').pop().toLowerCase();
        let fileType = 'text';
        let fileMimeType = file.type;
        if (ext === 'pdf') fileType = 'pdf';
        else if (['png', 'jpg', 'jpeg', 'gif', 'webp'].includes(ext)) fileType = 'image';
        resolve({ fileContent: base64, fileName: file.name, fileType, fileMimeType });
      };
      reader.readAsDataURL(file);
    });
  };

  const handleSend = async () => {
    if ((!input.trim() && !pendingFile) || sending) return;
    const content = input.trim() || (pendingFile ? `Uploaded file: ${pendingFile.name}` : '');
    setInput('');
    setSending(true);

    const userMessage = {
      role: 'user',
      user_email: user.email,
      content: pendingFile ? `${content} [File: ${pendingFile.name}]` : content,
      created_at: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMessage]);

    try {
      const headers = await getAuthHeaders();

      await fetch('/api/cookbook/messages', {
        method: 'POST',
        headers,
        body: JSON.stringify({ role: 'user', content: userMessage.content }),
      });

      const allMessages = [...messages, userMessage];
      const contextMessages = allMessages.slice(-50).map((m) => ({
        role: m.role,
        content: m.content,
      }));

      const chatBody = { messages: contextMessages };

      if (pendingFile) {
        const fileData = await readFileForUpload(pendingFile);
        Object.assign(chatBody, fileData);
        setPendingFile(null);
        if (fileInputRef.current) fileInputRef.current.value = '';
      }

      const chatRes = await fetch('/api/cookbook/chat', {
        method: 'POST',
        headers,
        body: JSON.stringify(chatBody),
      });

      if (chatRes.ok) {
        const chatData = await chatRes.json();
        const assistantContent = cleanResponse(chatData.response || chatData.content || chatData.message || 'No response.');

        const assistantMessage = {
          role: 'assistant',
          user_email: 'assistant',
          content: assistantContent,
          created_at: new Date().toISOString(),
        };

        await fetch('/api/cookbook/messages', {
          method: 'POST',
          headers,
          body: JSON.stringify({ role: 'assistant', content: assistantContent }),
        });

        setMessages((prev) => [...prev, assistantMessage]);
      } else {
        const errData = await chatRes.json().catch(() => ({}));
        console.error('Chat API error:', chatRes.status, errData);
        setMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            user_email: 'assistant',
            content: `Error: ${errData.error || 'Failed to get a response.'}`,
            created_at: new Date().toISOString(),
          },
        ]);
      }
    } catch (err) {
      console.error('Send error:', err);
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          user_email: 'assistant',
          content: 'Error: Something went wrong.',
          created_at: new Date().toISOString(),
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleClear = async () => {
    if (!confirm('Clear entire conversation history?')) return;
    try {
      const headers = await getAuthHeaders();
      await fetch('/api/cookbook/messages', {
        method: 'DELETE',
        headers,
      });
      setMessages([]);
    } catch (err) {
      console.error('Clear error:', err);
    }
  };

  const handleDownload = () => {
    const lines = messages.map((m) => {
      const sender = m.role === 'assistant' ? 'JAR AI' : getSenderName(m.user_email);
      const time = formatTimestamp(m.created_at);
      return `### ${sender} — ${time}\n\n${m.content}\n`;
    });
    const md = `# Cookbook Chat Log\n\nExported: ${new Date().toLocaleString()}\n\n---\n\n${lines.join('\n---\n\n')}`;
    const blob = new Blob([md], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cookbook-chat-${new Date().toISOString().slice(0, 10)}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 56px - 64px)' }}>
      {/* Header bar */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 16,
        flexShrink: 0,
        flexWrap: 'wrap',
        gap: 8,
      }}>
        <h1 style={{
          fontFamily: "'Space Mono', monospace",
          fontSize: 18,
          fontWeight: 700,
          color: '#fff',
          margin: 0,
        }}>
          Chat
        </h1>
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            onClick={handleDownload}
            disabled={messages.length === 0}
            style={{
              background: 'none',
              border: '1px solid #333',
              color: messages.length === 0 ? '#555' : '#aaa',
              fontFamily: "'Space Mono', monospace",
              fontSize: 11,
              padding: '6px 12px',
              cursor: messages.length === 0 ? 'default' : 'pointer',
              borderRadius: 3,
            }}
          >
            Download
          </button>
          <button
            onClick={handleClear}
            disabled={messages.length === 0}
            style={{
              background: 'none',
              border: '1px solid #333',
              color: messages.length === 0 ? '#555' : '#aaa',
              fontFamily: "'Space Mono', monospace",
              fontSize: 11,
              padding: '6px 12px',
              cursor: messages.length === 0 ? 'default' : 'pointer',
              borderRadius: 3,
            }}
          >
            Clear
          </button>
        </div>
      </div>

      {/* Messages area */}
      <div style={{
        flex: 1,
        overflowY: 'auto',
        paddingRight: 8,
        marginBottom: 16,
      }}>
        {messages.length === 0 && (
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            height: '100%',
            color: '#555',
            fontFamily: "'Space Mono', monospace",
            fontSize: 13,
          }}>
            No messages yet. Start a conversation.
          </div>
        )}
        {messages.map((m, i) => {
          const isAssistant = m.role === 'assistant';
          return (
            <div
              key={i}
              style={{
                background: isAssistant ? '#060608' : '#0a0a0a',
                borderLeft: isAssistant ? '3px solid #1a3a1a' : '3px solid #333',
                padding: '12px 16px',
                marginBottom: 8,
                borderRadius: 4,
              }}
            >
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                marginBottom: 6,
              }}>
                <span style={{
                  fontFamily: "'Space Mono', monospace",
                  fontSize: 11,
                  fontWeight: 700,
                  color: isAssistant ? '#4a9a4a' : '#888',
                  textTransform: 'uppercase',
                  letterSpacing: 1,
                }}>
                  {isAssistant ? 'JAR AI' : getSenderName(m.user_email)}
                </span>
                <span style={{
                  fontFamily: "'Space Mono', monospace",
                  fontSize: 10,
                  color: '#444',
                }}>
                  {formatTimestamp(m.created_at)}
                </span>
              </div>
              <div style={{
                fontFamily: "'JetBrains Mono', monospace",
                fontSize: 13,
                color: '#ccc',
                lineHeight: 1.6,
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-word',
              }}>
                {isAssistant ? cleanResponse(m.content) : m.content}
              </div>
            </div>
          );
        })}
        <div ref={messagesEndRef} />
      </div>

      {/* Pending file indicator */}
      {pendingFile && (
        <div style={{
          fontFamily: "'Space Mono', monospace",
          fontSize: 11,
          color: '#aa7700',
          marginBottom: 8,
          display: 'flex',
          alignItems: 'center',
          gap: 8,
        }}>
          <span>{pendingFile.name} ({(pendingFile.size / 1024).toFixed(0)}KB)</span>
          <button
            onClick={() => { setPendingFile(null); if (fileInputRef.current) fileInputRef.current.value = ''; }}
            style={{ background: 'none', border: 'none', color: '#888', cursor: 'pointer', fontFamily: "'Space Mono', monospace", fontSize: 11 }}
          >
            X
          </button>
        </div>
      )}

      {/* Input bar */}
      <div style={{
        display: 'flex',
        gap: 8,
        flexShrink: 0,
        alignItems: 'center',
      }}>
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileSelect}
          accept=".pdf,.docx,.doc,.txt,.csv,.png,.jpg,.jpeg,.gif"
          style={{ display: 'none' }}
        />
        <button
          onClick={() => fileInputRef.current?.click()}
          disabled={sending}
          style={{
            background: 'none',
            border: '1px solid #333',
            color: '#888',
            fontSize: 18,
            cursor: sending ? 'default' : 'pointer',
            padding: '6px 10px',
            borderRadius: 4,
            lineHeight: 1,
            flexShrink: 0,
          }}
          title="Attach file"
        >
          +
        </button>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={sending ? 'Waiting for response...' : 'Type a message...'}
          disabled={sending}
          style={{
            flex: 1,
            background: '#0a0a0a',
            border: '1px solid #333',
            color: '#fff',
            fontFamily: "'JetBrains Mono', monospace",
            fontSize: 13,
            padding: '10px 14px',
            borderRadius: 4,
            outline: 'none',
          }}
        />
        <button
          onClick={handleSend}
          disabled={(!input.trim() && !pendingFile) || sending}
          style={{
            background: sending ? '#111' : '#1a1a1a',
            border: '1px solid #333',
            color: (!input.trim() && !pendingFile) || sending ? '#555' : '#fff',
            fontFamily: "'Space Mono', monospace",
            fontSize: 12,
            padding: '10px 20px',
            cursor: (!input.trim() && !pendingFile) || sending ? 'default' : 'pointer',
            borderRadius: 4,
            fontWeight: 700,
            flexShrink: 0,
          }}
        >
          {sending ? '...' : 'Send'}
        </button>
      </div>
    </div>
  );
}

export default function CookbookChat() {
  return (
    <CookbookLayout>
      <Head>
        <title>Chat — Cookbook</title>
        <link rel="manifest" href="/manifest.json" />
        <meta name="theme-color" content="#000000" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black" />
        <meta name="apple-mobile-web-app-title" content="JAR Cookbook" />
        <link rel="apple-touch-icon" href="/icon-192.png" />
      </Head>
      <ChatContent />
    </CookbookLayout>
  );
}
