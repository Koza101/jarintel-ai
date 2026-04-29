import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/router';
import CookbookLayout, { useCookbook } from '../../../components/cookbook/CookbookLayout';

function ProjectDetail() {
  const { user } = useCookbook();
  const router = useRouter();
  const { id } = router.query;

  const [project, setProject] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);

  // Task state
  const [showTaskForm, setShowTaskForm] = useState(false);
  const [taskForm, setTaskForm] = useState({ title: '', assignee: 'justin@jarintel.ai', priority: 'Medium', due_date: '' });
  const [taskSubmitting, setTaskSubmitting] = useState(false);
  const [expandedTask, setExpandedTask] = useState(null);
  const [taskNotes, setTaskNotes] = useState({});
  const [filterAssignee, setFilterAssignee] = useState('All');
  const [filterStatus, setFilterStatus] = useState('All');

  // Note state
  const [showNoteModal, setShowNoteModal] = useState(false);
  const [noteForm, setNoteForm] = useState({ title: '', body: '', file_url: '', file_name: '' });
  const [noteSubmitting, setNoteSubmitting] = useState(false);
  const [viewingNote, setViewingNote] = useState(null);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef(null);

  const fetchProject = async () => {
    if (!id || !user?.email) return;
    try {
      const res = await fetch(`/api/cookbook/projects/${id}?userEmail=${encodeURIComponent(user.email)}`);
      const data = await res.json();
      if (data.project) setProject(data.project);
      if (data.tasks) {
        setTasks(data.tasks);
        const notesMap = {};
        data.tasks.forEach((t) => { notesMap[t.id] = t.notes || ''; });
        setTaskNotes(notesMap);
      }
      if (data.notes) setNotes(data.notes);
    } catch (err) {
      console.error('Failed to fetch project:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProject();
  }, [id, user?.email]);

  // --- Task handlers ---
  const handleCreateTask = async (e) => {
    e.preventDefault();
    if (!taskForm.title.trim()) return;
    setTaskSubmitting(true);
    try {
      await fetch('/api/cookbook/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...taskForm, project_id: id, status: 'To Do', userEmail: user.email }),
      });
      setTaskForm({ title: '', assignee: 'justin@jarintel.ai', priority: 'Medium', due_date: '' });
      setShowTaskForm(false);
      fetchProject();
    } catch (err) {
      console.error('Failed to create task:', err);
    } finally {
      setTaskSubmitting(false);
    }
  };

  const cycleStatus = async (task) => {
    const next = task.status === 'To Do' ? 'In Progress' : task.status === 'In Progress' ? 'Done' : 'To Do';
    try {
      await fetch(`/api/cookbook/tasks/${task.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: next, userEmail: user.email }),
      });
      fetchProject();
    } catch (err) {
      console.error('Failed to update task:', err);
    }
  };

  const saveTaskNotes = async (taskId) => {
    try {
      await fetch(`/api/cookbook/tasks/${taskId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notes: taskNotes[taskId] || '', userEmail: user.email }),
      });
    } catch (err) {
      console.error('Failed to save task notes:', err);
    }
  };

  const deleteTask = async (taskId) => {
    try {
      await fetch(`/api/cookbook/tasks/${taskId}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userEmail: user.email }),
      });
      fetchProject();
    } catch (err) {
      console.error('Failed to delete task:', err);
    }
  };

  // --- Note handlers ---
  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setUploading(true);
    try {
      const reader = new FileReader();
      reader.onload = async () => {
        const base64 = reader.result.split(',')[1];
        const res = await fetch('/api/cookbook/upload', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ fileName: file.name, fileContent: base64, userEmail: user.email }),
        });
        const data = await res.json();
        if (data.url) {
          setNoteForm((prev) => ({ ...prev, file_url: data.url, file_name: file.name }));
        }
        setUploading(false);
      };
      reader.readAsDataURL(file);
    } catch (err) {
      console.error('Failed to upload file:', err);
      setUploading(false);
    }
  };

  const handleCreateNote = async (e) => {
    e.preventDefault();
    if (!noteForm.title.trim()) return;
    setNoteSubmitting(true);
    try {
      await fetch('/api/cookbook/notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          project_id: id,
          title: noteForm.title,
          body: noteForm.body,
          author: user.email,
          file_url: noteForm.file_url || null,
          file_name: noteForm.file_name || null,
          userEmail: user.email,
        }),
      });
      setNoteForm({ title: '', body: '', file_url: '', file_name: '' });
      setShowNoteModal(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
      fetchProject();
    } catch (err) {
      console.error('Failed to create note:', err);
    } finally {
      setNoteSubmitting(false);
    }
  };

  const deleteNote = async (noteId) => {
    try {
      await fetch(`/api/cookbook/notes/${noteId}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userEmail: user.email }),
      });
      fetchProject();
    } catch (err) {
      console.error('Failed to delete note:', err);
    }
  };

  // --- Helpers ---
  const statusColor = (status) => {
    if (status === 'Active') return '#22dd55';
    if (status === 'On Hold') return '#eeaa33';
    if (status === 'Complete') return '#5599ff';
    return '#888';
  };

  const priorityColor = (p) => {
    if (p === 'High') return '#ee4444';
    if (p === 'Medium') return '#eeaa33';
    if (p === 'Low') return '#22dd55';
    return '#888';
  };

  const taskStatusColor = (s) => {
    if (s === 'Done') return '#5599ff';
    if (s === 'In Progress') return '#eeaa33';
    return '#888';
  };

  const firstName = (email) => {
    if (!email) return '';
    const name = email.split('@')[0];
    return name.charAt(0).toUpperCase() + name.slice(1);
  };

  const filteredTasks = tasks.filter((t) => {
    if (filterAssignee !== 'All' && t.assignee !== filterAssignee) return false;
    if (filterStatus !== 'All' && t.status !== filterStatus) return false;
    return true;
  });

  if (loading) {
    return <div style={{ color: '#555', fontFamily: "'JetBrains Mono', monospace", fontSize: 13 }}>Loading...</div>;
  }

  if (!project) {
    return <div style={{ color: '#555', fontFamily: "'JetBrains Mono', monospace", fontSize: 13 }}>Project not found.</div>;
  }

  return (
    <div>
      {/* Back link */}
      <button
        onClick={() => router.push('/cookbook/projects')}
        style={{
          background: 'none',
          border: 'none',
          color: '#555',
          fontFamily: "'JetBrains Mono', monospace",
          fontSize: 12,
          cursor: 'pointer',
          padding: 0,
          marginBottom: 20,
        }}
        onMouseEnter={(e) => { e.target.style.color = '#aaa'; }}
        onMouseLeave={(e) => { e.target.style.color = '#555'; }}
      >
        &larr; Back to Projects
      </button>

      <div style={{ display: 'flex', gap: 0, minHeight: 'calc(100vh - 160px)' }}>
        {/* LEFT COLUMN - Tasks (60%) */}
        <div style={{ flex: '0 0 60%', borderRight: '0.5px solid #1a1a1a', paddingRight: 24 }}>
          {/* Project header */}
          <div style={{ marginBottom: 24 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
              <h1 style={{ fontFamily: "'Space Mono', monospace", fontSize: 20, fontWeight: 700, margin: 0, color: '#fff' }}>
                {project.name}
              </h1>
              <span style={{
                fontFamily: "'Space Mono', monospace",
                fontSize: 10,
                color: statusColor(project.status),
                border: `1px solid ${statusColor(project.status)}33`,
                padding: '2px 8px',
                borderRadius: 3,
                textTransform: 'uppercase',
                letterSpacing: 1,
              }}>
                {project.status}
              </span>
            </div>
            {project.description && (
              <p style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 12, color: '#888', margin: 0, lineHeight: 1.5 }}>
                {project.description}
              </p>
            )}
          </div>

          {/* Add Task button + filter row */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
            <button
              onClick={() => setShowTaskForm(!showTaskForm)}
              style={{
                background: showTaskForm ? '#333' : '#fff',
                color: showTaskForm ? '#fff' : '#000',
                border: 'none',
                fontFamily: "'Space Mono', monospace",
                fontSize: 11,
                padding: '6px 14px',
                cursor: 'pointer',
                borderRadius: 3,
                fontWeight: 600,
              }}
            >
              {showTaskForm ? 'Cancel' : 'Add Task'}
            </button>

            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <select
                value={filterAssignee}
                onChange={(e) => setFilterAssignee(e.target.value)}
                style={{
                  background: '#111',
                  border: '0.5px solid #1a1a1a',
                  color: '#aaa',
                  fontFamily: "'JetBrains Mono', monospace",
                  fontSize: 11,
                  padding: '4px 8px',
                  borderRadius: 3,
                  outline: 'none',
                  cursor: 'pointer',
                }}
              >
                <option value="All">All</option>
                <option value="justin@jarintel.ai">Justin</option>
                <option value="mason@jarintel.ai">Mason</option>
              </select>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                style={{
                  background: '#111',
                  border: '0.5px solid #1a1a1a',
                  color: '#aaa',
                  fontFamily: "'JetBrains Mono', monospace",
                  fontSize: 11,
                  padding: '4px 8px',
                  borderRadius: 3,
                  outline: 'none',
                  cursor: 'pointer',
                }}
              >
                <option value="All">All</option>
                <option value="To Do">To Do</option>
                <option value="In Progress">In Progress</option>
                <option value="Done">Done</option>
              </select>
            </div>
          </div>

          {/* Task form */}
          {showTaskForm && (
            <form onSubmit={handleCreateTask} style={{
              background: '#0a0a0a',
              border: '0.5px solid #1a1a1a',
              borderRadius: 4,
              padding: 16,
              marginBottom: 16,
            }}>
              <div style={{ marginBottom: 10 }}>
                <input
                  type="text"
                  value={taskForm.title}
                  onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })}
                  placeholder="Task title"
                  style={{
                    width: '100%',
                    background: '#111',
                    border: '0.5px solid #1a1a1a',
                    color: '#fff',
                    fontFamily: "'JetBrains Mono', monospace",
                    fontSize: 13,
                    padding: '8px 10px',
                    borderRadius: 3,
                    outline: 'none',
                    boxSizing: 'border-box',
                  }}
                />
              </div>
              <div style={{ display: 'flex', gap: 10, marginBottom: 10, flexWrap: 'wrap' }}>
                <select
                  value={taskForm.assignee}
                  onChange={(e) => setTaskForm({ ...taskForm, assignee: e.target.value })}
                  style={{
                    background: '#111',
                    border: '0.5px solid #1a1a1a',
                    color: '#fff',
                    fontFamily: "'JetBrains Mono', monospace",
                    fontSize: 12,
                    padding: '6px 10px',
                    borderRadius: 3,
                    outline: 'none',
                    cursor: 'pointer',
                  }}
                >
                  <option value="justin@jarintel.ai">Justin</option>
                  <option value="mason@jarintel.ai">Mason</option>
                </select>
                <select
                  value={taskForm.priority}
                  onChange={(e) => setTaskForm({ ...taskForm, priority: e.target.value })}
                  style={{
                    background: '#111',
                    border: '0.5px solid #1a1a1a',
                    color: '#fff',
                    fontFamily: "'JetBrains Mono', monospace",
                    fontSize: 12,
                    padding: '6px 10px',
                    borderRadius: 3,
                    outline: 'none',
                    cursor: 'pointer',
                  }}
                >
                  <option value="High">High</option>
                  <option value="Medium">Medium</option>
                  <option value="Low">Low</option>
                </select>
                <input
                  type="date"
                  value={taskForm.due_date}
                  onChange={(e) => setTaskForm({ ...taskForm, due_date: e.target.value })}
                  style={{
                    background: '#111',
                    border: '0.5px solid #1a1a1a',
                    color: '#fff',
                    fontFamily: "'JetBrains Mono', monospace",
                    fontSize: 12,
                    padding: '6px 10px',
                    borderRadius: 3,
                    outline: 'none',
                  }}
                />
              </div>
              <button
                type="submit"
                disabled={taskSubmitting}
                style={{
                  background: '#fff',
                  color: '#000',
                  border: 'none',
                  fontFamily: "'Space Mono', monospace",
                  fontSize: 11,
                  padding: '6px 16px',
                  cursor: taskSubmitting ? 'not-allowed' : 'pointer',
                  borderRadius: 3,
                  fontWeight: 600,
                  opacity: taskSubmitting ? 0.5 : 1,
                }}
              >
                {taskSubmitting ? 'Adding...' : 'Add Task'}
              </button>
            </form>
          )}

          {/* Task list */}
          {filteredTasks.length === 0 ? (
            <div style={{ color: '#555', fontFamily: "'JetBrains Mono', monospace", fontSize: 12 }}>No tasks yet.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {filteredTasks.map((task) => (
                <div key={task.id} style={{
                  background: '#0a0a0a',
                  border: '0.5px solid #1a1a1a',
                  borderRadius: 4,
                  overflow: 'hidden',
                }}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      padding: '10px 14px',
                      cursor: 'pointer',
                      gap: 10,
                    }}
                    onClick={() => setExpandedTask(expandedTask === task.id ? null : task.id)}
                  >
                    {/* Priority dot */}
                    <span style={{
                      width: 8,
                      height: 8,
                      borderRadius: '50%',
                      background: priorityColor(task.priority),
                      flexShrink: 0,
                    }} />

                    {/* Title */}
                    <span style={{
                      fontFamily: "'JetBrains Mono', monospace",
                      fontSize: 13,
                      color: task.status === 'Done' ? '#555' : '#fff',
                      textDecoration: task.status === 'Done' ? 'line-through' : 'none',
                      flex: 1,
                    }}>
                      {task.title}
                    </span>

                    {/* Assignee */}
                    <span style={{
                      fontFamily: "'JetBrains Mono', monospace",
                      fontSize: 11,
                      color: '#666',
                      flexShrink: 0,
                    }}>
                      {firstName(task.assignee)}
                    </span>

                    {/* Status button */}
                    <button
                      onClick={(e) => { e.stopPropagation(); cycleStatus(task); }}
                      style={{
                        background: 'none',
                        border: `1px solid ${taskStatusColor(task.status)}44`,
                        color: taskStatusColor(task.status),
                        fontFamily: "'Space Mono', monospace",
                        fontSize: 10,
                        padding: '2px 8px',
                        borderRadius: 3,
                        cursor: 'pointer',
                        flexShrink: 0,
                        textTransform: 'uppercase',
                        letterSpacing: 0.5,
                      }}
                    >
                      {task.status}
                    </button>

                    {/* Due date */}
                    {task.due_date && (
                      <span style={{
                        fontFamily: "'JetBrains Mono', monospace",
                        fontSize: 10,
                        color: '#555',
                        flexShrink: 0,
                      }}>
                        {new Date(task.due_date).toLocaleDateString()}
                      </span>
                    )}

                    {/* Delete */}
                    <button
                      onClick={(e) => { e.stopPropagation(); deleteTask(task.id); }}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: '#333',
                        fontSize: 13,
                        cursor: 'pointer',
                        padding: '0 4px',
                        lineHeight: 1,
                        flexShrink: 0,
                      }}
                      onMouseEnter={(e) => { e.target.style.color = '#e44'; }}
                      onMouseLeave={(e) => { e.target.style.color = '#333'; }}
                    >
                      X
                    </button>
                  </div>

                  {/* Expanded notes */}
                  {expandedTask === task.id && (
                    <div style={{ padding: '0 14px 14px 14px' }}>
                      <textarea
                        value={taskNotes[task.id] || ''}
                        onChange={(e) => setTaskNotes({ ...taskNotes, [task.id]: e.target.value })}
                        onBlur={() => saveTaskNotes(task.id)}
                        onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); saveTaskNotes(task.id); } }}
                        placeholder="Add notes..."
                        rows={3}
                        style={{
                          width: '100%',
                          background: '#111',
                          border: '0.5px solid #1a1a1a',
                          color: '#ccc',
                          fontFamily: "'JetBrains Mono', monospace",
                          fontSize: 12,
                          padding: '8px 10px',
                          borderRadius: 3,
                          outline: 'none',
                          resize: 'vertical',
                          boxSizing: 'border-box',
                        }}
                      />
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* RIGHT COLUMN - Notes Board (40%) */}
        <div style={{ flex: '0 0 40%', paddingLeft: 24 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
            <h2 style={{ fontFamily: "'Space Mono', monospace", fontSize: 15, fontWeight: 700, margin: 0, color: '#fff' }}>
              Notes
            </h2>
            <button
              onClick={() => setShowNoteModal(true)}
              style={{
                background: '#fff',
                color: '#000',
                border: 'none',
                fontFamily: "'Space Mono', monospace",
                fontSize: 11,
                padding: '6px 14px',
                cursor: 'pointer',
                borderRadius: 3,
                fontWeight: 600,
              }}
            >
              Add Note
            </button>
          </div>

          {notes.length === 0 ? (
            <div style={{ color: '#555', fontFamily: "'JetBrains Mono', monospace", fontSize: 12 }}>No notes yet.</div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {[...notes].reverse().map((note) => (
                <div
                  key={note.id}
                  style={{
                    background: '#0a0a0a',
                    border: '0.5px solid #1a1a1a',
                    borderRadius: 4,
                    padding: 14,
                    cursor: 'pointer',
                    position: 'relative',
                  }}
                  onClick={() => setViewingNote(note)}
                  onMouseEnter={(e) => { e.currentTarget.style.borderColor = '#333'; }}
                  onMouseLeave={(e) => { e.currentTarget.style.borderColor = '#1a1a1a'; }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                    <span style={{ fontFamily: "'Space Mono', monospace", fontSize: 13, fontWeight: 600, color: '#fff' }}>
                      {note.title}
                    </span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      {note.file_url && (
                        <span style={{ fontSize: 14, color: '#888' }} title="File attached">&#128206;</span>
                      )}
                      <button
                        onClick={(e) => { e.stopPropagation(); deleteNote(note.id); }}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: '#333',
                          fontSize: 13,
                          cursor: 'pointer',
                          padding: '0 4px',
                          lineHeight: 1,
                        }}
                        onMouseEnter={(e) => { e.target.style.color = '#e44'; }}
                        onMouseLeave={(e) => { e.target.style.color = '#333'; }}
                      >
                        X
                      </button>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8, marginBottom: 6 }}>
                    <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 11, color: '#666' }}>
                      {firstName(note.author)}
                    </span>
                    <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 11, color: '#444' }}>
                      {new Date(note.created_at).toLocaleDateString()}
                    </span>
                  </div>
                  {note.body && (
                    <p style={{
                      fontFamily: "'JetBrains Mono', monospace",
                      fontSize: 12,
                      color: '#888',
                      margin: 0,
                      lineHeight: 1.5,
                    }}>
                      {note.body.length > 150 ? note.body.slice(0, 150) + '...' : note.body}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Add Note Modal */}
      {showNoteModal && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'rgba(0,0,0,0.7)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 200,
          }}
          onClick={() => setShowNoteModal(false)}
        >
          <div
            style={{
              background: '#111',
              borderRadius: 6,
              padding: 24,
              maxWidth: 600,
              width: '90%',
              border: '0.5px solid #1a1a1a',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 style={{ fontFamily: "'Space Mono', monospace", fontSize: 15, fontWeight: 700, margin: '0 0 16px 0', color: '#fff' }}>
              New Note
            </h3>
            <form onSubmit={handleCreateNote}>
              <div style={{ marginBottom: 12 }}>
                <input
                  type="text"
                  value={noteForm.title}
                  onChange={(e) => setNoteForm({ ...noteForm, title: e.target.value })}
                  placeholder="Note title"
                  style={{
                    width: '100%',
                    background: '#0a0a0a',
                    border: '0.5px solid #1a1a1a',
                    color: '#fff',
                    fontFamily: "'JetBrains Mono', monospace",
                    fontSize: 13,
                    padding: '8px 10px',
                    borderRadius: 3,
                    outline: 'none',
                    boxSizing: 'border-box',
                  }}
                />
              </div>
              <div style={{ marginBottom: 12 }}>
                <textarea
                  value={noteForm.body}
                  onChange={(e) => setNoteForm({ ...noteForm, body: e.target.value })}
                  placeholder="Note body"
                  rows={6}
                  style={{
                    width: '100%',
                    background: '#0a0a0a',
                    border: '0.5px solid #1a1a1a',
                    color: '#fff',
                    fontFamily: "'JetBrains Mono', monospace",
                    fontSize: 13,
                    padding: '8px 10px',
                    borderRadius: 3,
                    outline: 'none',
                    resize: 'vertical',
                    boxSizing: 'border-box',
                  }}
                />
              </div>
              <div style={{ marginBottom: 16 }}>
                <label style={{ display: 'block', fontFamily: "'Space Mono', monospace", fontSize: 11, color: '#888', marginBottom: 4 }}>
                  Attach File
                </label>
                <input
                  type="file"
                  ref={fileInputRef}
                  accept=".pdf,.doc,.docx,.png,.jpg,.jpeg,.gif,.csv,.txt"
                  onChange={handleFileUpload}
                  style={{
                    fontFamily: "'JetBrains Mono', monospace",
                    fontSize: 12,
                    color: '#aaa',
                  }}
                />
                {uploading && (
                  <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 11, color: '#eeaa33', marginLeft: 8 }}>
                    Uploading...
                  </span>
                )}
                {noteForm.file_name && !uploading && (
                  <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 11, color: '#22dd55', marginLeft: 8 }}>
                    {noteForm.file_name}
                  </span>
                )}
              </div>
              <div style={{ display: 'flex', gap: 10 }}>
                <button
                  type="submit"
                  disabled={noteSubmitting || uploading}
                  style={{
                    background: '#fff',
                    color: '#000',
                    border: 'none',
                    fontFamily: "'Space Mono', monospace",
                    fontSize: 11,
                    padding: '8px 20px',
                    cursor: (noteSubmitting || uploading) ? 'not-allowed' : 'pointer',
                    borderRadius: 3,
                    fontWeight: 600,
                    opacity: (noteSubmitting || uploading) ? 0.5 : 1,
                  }}
                >
                  {noteSubmitting ? 'Saving...' : 'Save Note'}
                </button>
                <button
                  type="button"
                  onClick={() => { setShowNoteModal(false); setNoteForm({ title: '', body: '', file_url: '', file_name: '' }); }}
                  style={{
                    background: 'none',
                    border: '1px solid #333',
                    color: '#aaa',
                    fontFamily: "'Space Mono', monospace",
                    fontSize: 11,
                    padding: '8px 16px',
                    cursor: 'pointer',
                    borderRadius: 3,
                  }}
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View Note Modal */}
      {viewingNote && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'rgba(0,0,0,0.7)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 200,
          }}
          onClick={() => setViewingNote(null)}
        >
          <div
            style={{
              background: '#111',
              borderRadius: 6,
              padding: 24,
              maxWidth: 600,
              width: '90%',
              border: '0.5px solid #1a1a1a',
              maxHeight: '80vh',
              overflowY: 'auto',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <h3 style={{ fontFamily: "'Space Mono', monospace", fontSize: 15, fontWeight: 700, margin: 0, color: '#fff' }}>
                {viewingNote.title}
              </h3>
              <button
                onClick={() => setViewingNote(null)}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#555',
                  fontSize: 16,
                  cursor: 'pointer',
                  padding: '0 4px',
                }}
              >
                X
              </button>
            </div>
            <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
              <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 11, color: '#666' }}>
                {firstName(viewingNote.author)}
              </span>
              <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 11, color: '#444' }}>
                {new Date(viewingNote.created_at).toLocaleDateString()}
              </span>
            </div>
            {viewingNote.body && (
              <p style={{
                fontFamily: "'JetBrains Mono', monospace",
                fontSize: 13,
                color: '#ccc',
                margin: '0 0 16px 0',
                lineHeight: 1.6,
                whiteSpace: 'pre-wrap',
              }}>
                {viewingNote.body}
              </p>
            )}
            {viewingNote.file_url && (
              <a
                href={viewingNote.file_url}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  fontFamily: "'JetBrains Mono', monospace",
                  fontSize: 12,
                  color: '#5599ff',
                  textDecoration: 'none',
                  border: '1px solid #5599ff33',
                  padding: '6px 12px',
                  borderRadius: 3,
                }}
                onMouseEnter={(e) => { e.target.style.background = '#5599ff11'; }}
                onMouseLeave={(e) => { e.target.style.background = 'none'; }}
              >
                &#128206; {viewingNote.file_name || 'Download file'}
              </a>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function ProjectDetailPage() {
  return (
    <CookbookLayout>
      <ProjectDetail />
    </CookbookLayout>
  );
}
