import React, { useState, useEffect, useRef } from 'react';
import Head from 'next/head';
import CookbookLayout, { useCookbook } from '../../components/cookbook/CookbookLayout';

function ChatContent() {
  const { user } = useCookbook();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const messagesEndRef = useRef(null);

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
        const res = await fetch(`/api/cookbook/messages?userEmail=${encodeURIComponent(user.email)}`);
        if (res.ok) {
          const data = await res.json();
          setMessages(data.messages || []);
        }
      } catch (err) {
        console.error('Failed to fetch messages:', err);
      }
    };
    fetchMessages();
  }, [user?.email]);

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

  const handleSend = async () => {
    if (!input.trim() || sending) return;
    const content = input.trim();
    setInput('');
    setSending(true);

    const userMessage = {
      role: 'user',
      user_email: user.email,
      content,
      created_at: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMessage]);

    try {
      await fetch('/api/cookbook/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role: 'user',
          user_email: user.email,
          content,
        }),
      });

      const allMessages = [...messages, userMessage];
      const contextMessages = allMessages.slice(-50).map((m) => ({
        role: m.role,
        content: m.content,
      }));

      const chatRes = await fetch('/api/cookbook/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: contextMessages,
          userEmail: user.email,
        }),
      });

      if (chatRes.ok) {
        const chatData = await chatRes.json();
        const assistantContent = chatData.content || chatData.message || 'No response.';

        const assistantMessage = {
          role: 'assistant',
          user_email: 'assistant',
          content: assistantContent,
          created_at: new Date().toISOString(),
        };

        await fetch('/api/cookbook/messages', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            role: 'assistant',
            user_email: 'assistant',
            content: assistantContent,
          }),
        });

        setMessages((prev) => [...prev, assistantMessage]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            user_email: 'assistant',
            content: 'Error: Failed to get a response.',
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
      await fetch('/api/cookbook/messages', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userEmail: user.email }),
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
            onMouseEnter={(e) => { if (messages.length > 0) { e.target.style.color = '#fff'; e.target.style.borderColor = '#555'; } }}
            onMouseLeave={(e) => { e.target.style.color = messages.length === 0 ? '#555' : '#aaa'; e.target.style.borderColor = '#333'; }}
          >
            Download MD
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
            onMouseEnter={(e) => { if (messages.length > 0) { e.target.style.color = '#ff4444'; e.target.style.borderColor = '#ff4444'; } }}
            onMouseLeave={(e) => { e.target.style.color = messages.length === 0 ? '#555' : '#aaa'; e.target.style.borderColor = '#333'; }}
          >
            Clear Conversation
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
                {m.content}
              </div>
            </div>
          );
        })}
        <div ref={messagesEndRef} />
      </div>

      {/* Input bar */}
      <div style={{
        display: 'flex',
        gap: 8,
        flexShrink: 0,
      }}>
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
          disabled={!input.trim() || sending}
          style={{
            background: sending ? '#111' : '#1a1a1a',
            border: '1px solid #333',
            color: !input.trim() || sending ? '#555' : '#fff',
            fontFamily: "'Space Mono', monospace",
            fontSize: 12,
            padding: '10px 20px',
            cursor: !input.trim() || sending ? 'default' : 'pointer',
            borderRadius: 4,
            fontWeight: 700,
          }}
          onMouseEnter={(e) => { if (input.trim() && !sending) { e.target.style.background = '#222'; e.target.style.borderColor = '#555'; } }}
          onMouseLeave={(e) => { e.target.style.background = sending ? '#111' : '#1a1a1a'; e.target.style.borderColor = '#333'; }}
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
      </Head>
      <ChatContent />
    </CookbookLayout>
  );
}
