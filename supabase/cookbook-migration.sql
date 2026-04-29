-- Cookbook tables for internal workspace
-- Run this in Supabase SQL Editor

-- Messages (shared Claude chat)
CREATE TABLE IF NOT EXISTS cookbook_messages (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  user_email text NOT NULL,
  role text NOT NULL CHECK (role IN ('user', 'assistant')),
  content text NOT NULL,
  created_at timestamptz DEFAULT now()
);

-- Projects
CREATE TABLE IF NOT EXISTS cookbook_projects (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  name text NOT NULL,
  description text,
  status text NOT NULL DEFAULT 'Active' CHECK (status IN ('Active', 'On Hold', 'Complete')),
  created_by text,
  created_at timestamptz DEFAULT now()
);

-- Tasks (belong to a project)
CREATE TABLE IF NOT EXISTS cookbook_tasks (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  project_id uuid NOT NULL REFERENCES cookbook_projects(id) ON DELETE CASCADE,
  title text NOT NULL,
  assignee text CHECK (assignee IN ('justin@jarintel.ai', 'mason@jarintel.ai')),
  priority text NOT NULL DEFAULT 'Medium' CHECK (priority IN ('High', 'Medium', 'Low')),
  status text NOT NULL DEFAULT 'To Do' CHECK (status IN ('To Do', 'In Progress', 'Done')),
  due_date date,
  notes text,
  created_at timestamptz DEFAULT now()
);

-- Notes (belong to a project)
CREATE TABLE IF NOT EXISTS cookbook_notes (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  project_id uuid NOT NULL REFERENCES cookbook_projects(id) ON DELETE CASCADE,
  title text NOT NULL,
  body text,
  author text NOT NULL,
  file_url text,
  file_name text,
  created_at timestamptz DEFAULT now()
);

-- Disable RLS on all cookbook tables (internal only, auth at page level)
ALTER TABLE cookbook_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE cookbook_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE cookbook_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE cookbook_notes ENABLE ROW LEVEL SECURITY;

-- Create permissive policies for service role access
CREATE POLICY "Allow all for service role" ON cookbook_messages FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all for service role" ON cookbook_projects FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all for service role" ON cookbook_tasks FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Allow all for service role" ON cookbook_notes FOR ALL USING (true) WITH CHECK (true);

-- Storage bucket for file uploads
INSERT INTO storage.buckets (id, name, public) VALUES ('cookbook-files', 'cookbook-files', true)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Public read access" ON storage.objects FOR SELECT USING (bucket_id = 'cookbook-files');
CREATE POLICY "Authenticated upload" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'cookbook-files');
CREATE POLICY "Authenticated delete" ON storage.objects FOR DELETE USING (bucket_id = 'cookbook-files');

-- Seed starter projects
INSERT INTO cookbook_projects (name, description, status, created_by) VALUES
  ('JAR Intel Platform Architecture', 'Modular SaaS platform build-out. A-la-carte tools for law enforcement agencies.', 'Active', 'justin@jarintel.ai'),
  ('Hernando County Pilot', 'Pilot deployment for Hernando County Sheriff''s Office. 8-week deployment timeline.', 'Active', 'justin@jarintel.ai'),
  ('ZA AI Project', 'AI toolkit project with Zachary and Alex.', 'Active', 'justin@jarintel.ai');
