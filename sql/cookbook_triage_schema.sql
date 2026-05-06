-- Gmail tokens for each user account
CREATE TABLE IF NOT EXISTS cookbook_gmail_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_email TEXT NOT NULL,
  account_email TEXT NOT NULL,
  access_token TEXT,
  refresh_token TEXT,
  expires_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT now()
);

-- Calendar subscriptions (Gmail + iCal feeds)
CREATE TABLE IF NOT EXISTS cookbook_calendar_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_email TEXT NOT NULL,
  calendar_name TEXT NOT NULL,
  calendar_url TEXT,
  calendar_type TEXT NOT NULL, -- 'gmail' or 'ical'
  created_at TIMESTAMP DEFAULT now()
);

-- Add email fields to existing tasks table
ALTER TABLE cookbook_tasks
ADD COLUMN IF NOT EXISTS email_id TEXT,
ADD COLUMN IF NOT EXISTS email_content JSONB;
