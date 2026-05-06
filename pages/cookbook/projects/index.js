import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import CookbookLayout, { useCookbook } from '../../../components/cookbook/CookbookLayout';

function ProjectsPage() {
  const { user } = useCookbook();
  const router = useRouter();
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({ name: '', description: '', status: 'Active' });
  const [submitting, setSubmitting] = useState(false);

  const fetchProjects = async () => {
    if (!user?.email) return;
    try {
      const res = await fetch(`/api/cookbook/projects?userEmail=${encodeURIComponent(user.email)}`);
      const data = await res.json();
      setProjects(Array.isArray(data) ? data : data.projects || []);
    } catch (err) {
      console.error('Failed to fetch projects:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProjects();
  }, [user?.email]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!formData.name.trim()) return;
    setSubmitting(true);
    try {
      const res = await fetch('/api/cookbook/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...formData, userEmail: user.email }),
      });
      if (res.ok) {
        setFormData({ name: '', description: '', status: 'Active' });
        setShowForm(false);
        fetchProjects();
      }
    } catch (err) {
      console.error('Failed to create project:', err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (projectId) => {
    if (!confirm('Delete this project and all its tasks and notes?')) return;
    try {
      await fetch(`/api/cookbook/projects/${projectId}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userEmail: user.email }),
      });
      fetchProjects();
    } catch (err) {
      console.error('Failed to delete project:', err);
    }
  };

  const statusColor = (status) => {
    if (status === 'Active') return '#22dd55';
    if (status === 'On Hold') return '#eeaa33';
    if (status === 'Complete') return '#5599ff';
    return '#888';
  };

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 32 }}>
        <h1 style={{ fontFamily: "'Space Mono', monospace", fontSize: 22, fontWeight: 700, margin: 0, color: '#fff' }}>
          Projects
        </h1>
        <button
          onClick={() => setShowForm(!showForm)}
          style={{
            background: showForm ? '#333' : '#fff',
            color: showForm ? '#fff' : '#000',
            border: 'none',
            fontFamily: "'Space Mono', monospace",
            fontSize: 12,
            padding: '8px 16px',
            cursor: 'pointer',
            borderRadius: 3,
            fontWeight: 600,
          }}
        >
          {showForm ? 'Cancel' : 'New Project'}
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleCreate} style={{
          background: '#0a0a0a',
          border: '0.5px solid #1a1a1a',
          borderRadius: 4,
          padding: 20,
          marginBottom: 24,
        }}>
          <div style={{ marginBottom: 12 }}>
            <label style={{ display: 'block', fontFamily: "'Space Mono', monospace", fontSize: 11, color: '#888', marginBottom: 4 }}>
              Project Name
            </label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="Enter project name"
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
          <div style={{ marginBottom: 12 }}>
            <label style={{ display: 'block', fontFamily: "'Space Mono', monospace", fontSize: 11, color: '#888', marginBottom: 4 }}>
              Description
            </label>
            <textarea
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Brief description"
              rows={3}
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
                resize: 'vertical',
                boxSizing: 'border-box',
              }}
            />
          </div>
          <div style={{ marginBottom: 16 }}>
            <label style={{ display: 'block', fontFamily: "'Space Mono', monospace", fontSize: 11, color: '#888', marginBottom: 4 }}>
              Status
            </label>
            <select
              value={formData.status}
              onChange={(e) => setFormData({ ...formData, status: e.target.value })}
              style={{
                background: '#111',
                border: '0.5px solid #1a1a1a',
                color: '#fff',
                fontFamily: "'JetBrains Mono', monospace",
                fontSize: 13,
                padding: '8px 10px',
                borderRadius: 3,
                outline: 'none',
                cursor: 'pointer',
              }}
            >
              <option value="Active">Active</option>
              <option value="On Hold">On Hold</option>
              <option value="Complete">Complete</option>
            </select>
          </div>
          <button
            type="submit"
            disabled={submitting}
            style={{
              background: '#fff',
              color: '#000',
              border: 'none',
              fontFamily: "'Space Mono', monospace",
              fontSize: 12,
              padding: '8px 20px',
              cursor: submitting ? 'not-allowed' : 'pointer',
              borderRadius: 3,
              fontWeight: 600,
              opacity: submitting ? 0.5 : 1,
            }}
          >
            {submitting ? 'Creating...' : 'Create Project'}
          </button>
        </form>
      )}

      {loading ? (
        <div style={{ color: '#555', fontFamily: "'JetBrains Mono', monospace", fontSize: 13 }}>Loading projects...</div>
      ) : projects.length === 0 ? (
        <div style={{ color: '#555', fontFamily: "'JetBrains Mono', monospace", fontSize: 13 }}>No projects yet. Create one to get started.</div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: 16 }}>
          {projects.map((project) => {
            const taskCount = project.total_tasks || 0;
            const completedCount = project.done_tasks || 0;
            const completionPct = taskCount > 0 ? Math.round((completedCount / taskCount) * 100) : 0;

            return (
              <div
                key={project.id}
                style={{
                  background: '#0a0a0a',
                  border: '0.5px solid #1a1a1a',
                  borderRadius: 4,
                  padding: 20,
                  cursor: 'pointer',
                  position: 'relative',
                  transition: 'border-color 0.15s',
                }}
                onClick={() => router.push(`/cookbook/projects/${project.id}`)}
                onMouseEnter={(e) => { e.currentTarget.style.borderColor = '#333'; }}
                onMouseLeave={(e) => { e.currentTarget.style.borderColor = '#1a1a1a'; }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                  <h3 style={{ fontFamily: "'Space Mono', monospace", fontSize: 14, fontWeight: 600, margin: 0, color: '#fff' }}>
                    {project.name}
                  </h3>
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
                  <p style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 12, color: '#888', margin: '0 0 12px 0', lineHeight: 1.5 }}>
                    {project.description}
                  </p>
                )}

                <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 11, color: '#555', marginBottom: 12 }}>
                  Created {new Date(project.created_at).toLocaleDateString()}
                </div>

                <div style={{ marginBottom: 4, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 11, color: '#888' }}>
                    {completedCount}/{taskCount} tasks
                  </span>
                  <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 11, color: '#888' }}>
                    {completionPct}%
                  </span>
                </div>
                <div style={{ background: '#1a1a1a', borderRadius: 2, height: 4, overflow: 'hidden' }}>
                  <div style={{
                    background: completionPct === 100 ? '#5599ff' : '#22dd55',
                    height: '100%',
                    width: `${completionPct}%`,
                    borderRadius: 2,
                    transition: 'width 0.3s',
                  }} />
                </div>

                <button
                  onClick={(e) => { e.stopPropagation(); handleDelete(project.id); }}
                  style={{
                    position: 'absolute',
                    top: 12,
                    right: 12,
                    background: 'none',
                    border: 'none',
                    color: '#444',
                    fontSize: 14,
                    cursor: 'pointer',
                    padding: '2px 6px',
                    borderRadius: 3,
                    lineHeight: 1,
                  }}
                  onMouseEnter={(e) => { e.target.style.color = '#e44'; }}
                  onMouseLeave={(e) => { e.target.style.color = '#444'; }}
                  title="Delete project"
                >
                  X
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function Projects() {
  return (
    <CookbookLayout>
      <ProjectsPage />
    </CookbookLayout>
  );
}
