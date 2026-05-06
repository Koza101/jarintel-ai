# JAR Intelligence — Internal Knowledge Base
Last updated: May 2026 | For use by Justin Stearns and Mason Kozak

## WHO WE ARE
JAR Intelligence (jarintel.ai) is a modular, a-la-carte SaaS platform being built by Justin Stearns and Mason Kozak. We build AI-powered administrative and operational tools for multiple verticals. Justin and Mason are equal partners on all builds — both have full admin rights across all systems, repos, and platforms.
- Justin Stearns — Founder, product vision, business development, primary developer
- Mason Kozak — Full partner, equal contributor to development and operations

## PRODUCT VISION
JAR Intelligence is not a single-vertical product. It is a modular platform where tool sets are built for specific markets:
- Wave 1 — Law Enforcement: AI-powered administrative tools for law enforcement agencies (performance reviews, FTO documentation, crime intelligence briefings, command center dashboard). Currently live at jarintel.ai.
- Wave 2 — Business Enterprise: AI-powered operational and business success tools targeting integrators and manufacturers in the security industry first, then expanding to other verticals.

Each wave is its own tool set built on the same platform infrastructure. Agencies and businesses subscribe to the tools relevant to their vertical.

## COMPANIES
- JAR Intelligence LLC (jarintel.ai) — AI SaaS platform, multiple verticals

## TECH STACK
- Framework: Next.js (Pages Router — NOT App Router)
- Hosting/Deployment: Vercel (auto-deploys on push to main)
- Database: Supabase (Postgres)
- AI: Anthropic Claude API (model: claude-sonnet-4-20250514)
- Email: Resend (noreply@jarintel.com)
- Maps: Mapbox
- PDF generation: jsPDF
- Auth: Supabase email/password auth
- Version control: GitHub (stearnsjustin1-debug org)
- Local dev: Mac, VS Code, Claude Code in terminal

Critical rules:
- Always use Pages Router patterns — next/head, next/router, no "use client"
- Model string: claude-sonnet-4-20250514 (never claude-sonnet-4-6 or other variants)
- Never use Vercel AI SDK — always use Anthropic SDK directly
- Vercel blocks Next.js below 15.3.6 (CVE-2025-66478)
- pip installs always use --break-system-packages flag

## JARINTEL.AI PLATFORM
- Live URL: jarintel.ai / www.jarintel.ai
- Repo: stearnsjustin1-debug/jarintel-ai
- Vercel project: jarintel-ai

### Supabase Project
- Project: jarintel-ai-performancereview
- URL: yrzsuespxgqtydeovdyq.supabase.co

Tables:
- profiles — id, email, full_name, agency, role, approved, created_at, temp_password
- usage_logs — id, user_id, user_email, tool, report_content, report_type, jurisdiction, input_data, agency, tool_version, created_at
- command_center_reports — id, agency, report_type, subject_name, report_date, period_start, period_end, phase, submitted_by, content (jsonb), summary, flags[], created_at
- cookbook_messages — id, user_email, role, content, created_at
- cookbook_projects — id, name, description, status, created_by, created_at
- cookbook_tasks — id, project_id, title, assignee, priority, status, due_date, notes, created_at
- cookbook_notes — id, project_id, title, body, author, file_url, file_name, created_at

Storage bucket: cookbook-files (public read)

### Environment Variables (Vercel)
- ANTHROPIC_API_KEY
- NEXT_PUBLIC_SUPABASE_URL
- NEXT_PUBLIC_SUPABASE_ANON_KEY
- SUPABASE_SERVICE_ROLE_KEY
- RESEND_API_KEY
- ADMIN_PASSWORD
- NEXT_PUBLIC_MAPBOX_TOKEN

### Auth Users
- stearns.justin1@gmail.com — Justin (admin)
- mason@jarintel.ai — Mason (admin)
- All cookbook APIs whitelist both emails

## TOOLS BUILT ON JARINTEL.AI

### 1. Performance Review Engine (/free-tools/performance-review)
- No auth wall — email capture only
- 17-category PMP evaluation template
- 1-5 rating scale
- Employee anonymization before AI processing
- PDF download
- Logs to usage_logs via generate-review.js API

### 2. FTO Debrief Assistant (/free-tools/fto-debrief)
- 27 DOR categories from San Jose model (national FTO standard)
- 1-5 rating scale (NOT 7-point — agency-specific)
- Editable scores and narratives
- PDF download
- FTO knowledge base baked into system prompt:
  - Rating errors to avoid (central tendency, halo, horns, leniency, severity, room-to-grow, personality)
  - DOR narrative standards (set the stage, be specific, front=back rule, NRT flagging)
  - Phase context (Phase 1-3 + Final Evaluation)
- Logs to usage_logs via generate-dor.js API

### 3. Crime Intelligence Briefing (/free-tools/crime-briefing)
- CSV upload from CAD/RMS systems
- Mapbox dark map with incident pins
- AI briefing generation
- PDF download
- Logs to usage_logs

### 4. Command Center Dashboard (/free-tools/command-center)
- Supervisor/command staff dashboard
- Left sidebar: report list with status dots (red/yellow/green)
- Main area: stats bar, AI chat, Generate Daily Briefing button
- Demo mode banner
- Auto-seeds with demo reports if database empty
- AI chat: agency-agnostic, plain text responses, FTO knowledge baked in
- File upload via chat (paperclip, PDF/Word/image/CSV)
- PDF downloads (briefing, report, chat transcript)
- Supabase table: command_center_reports

### 5. Video Intelligence (/free-tools/video-intelligence)
- Gateway to demo requests

### 6. Solutions (/solutions)
- Intake form, file upload, emails to justin@jarintel.ai

## COOKBOOK — INTERNAL WORKSPACE
- URL: jarintel.ai/cookbook (hidden, not in nav)
- Access: stearns.justin1@gmail.com and mason@jarintel.ai only — both have full admin rights

### Pages
- /cookbook — Dashboard (stats, recent activity)
- /cookbook/login — Auth page with password reset support
- /cookbook/chat — Shared Claude chat for building JAR Intelligence products together
- /cookbook/projects — Project list
- /cookbook/projects/[id] — Project detail with tasks and notes board

### API Routes
- /api/cookbook/chat — Claude chat with full conversation history as context
- /api/cookbook/messages — Save/retrieve shared chat messages
- /api/cookbook/projects — CRUD for projects
- /api/cookbook/projects/[id] — Single project operations
- /api/cookbook/tasks — CRUD for tasks
- /api/cookbook/notes — CRUD for notes with file attachments
- /api/cookbook/activity — Recent activity feed
- /api/cookbook/upload — File upload to Supabase storage

### Auth Pattern for all cookbook APIs
Bearer token from Supabase session -> supabaseAdmin.auth.getUser(token) -> check email against allowed list

### Starter Projects (pre-seeded)
- JAR Intel Platform Architecture — Active
- Hernando County Pilot — Active
- ZA AI Project — Active

## JAR COMMAND CENTER APP (separate product)
- URL: jar-command-center-app.vercel.app
- Repo: stearnsjustin1-debug/jar-command-center-app
- Stack: Next.js, NextAuth (Google OAuth), Supabase (wibnyavdfmxsqowggnlq.supabase.co), Anthropic Claude API, Granola MCP

Features Built:
- Multi-account Gmail (full actions: archive, delete, send, draft)
- Calendar read/write
- Supabase task DB (projects, tasks, task_comments, completions, delegate_permissions)
- Wins tracker
- Granola meetings tab
- Budget tab (Google Sheets)
- Finance tab (Plaid sandbox)
- Claude tool suite
- Mason delegate login with permission controls
- Mobile optimization
- Inbox Triage tab
- Playwright QA test suite
- Priority Build Queue
- Plaid bank feeds (Capital One + UFirst Federal)
- Google Home voice integration
- Pipeline tab (leads table in Supabase, kanban view)
- Budget tab completion
- Persistent additional account tokens in Supabase
- Meta AI glasses integration
- ParentSquare integration

## ZA AI PROJECT
- URL: za-ai on Vercel
- Repo: za-ai (private)
- Stack: Next.js App Router, TypeScript, Tailwind, Anthropic Claude API
- Purpose: AI toolkit for Zachary and Alex (Justin's nephews, Air Force, AI beginners)
- Features: AI Text Toolkit (summarize, rewrite, explain, bullet-point)

## ARCHITECTURE PHILOSOPHY
Monorepo approach: All jarintel.ai tools live in one repo. Each tool is a modular page with its own API routes, sharing infrastructure (Supabase, auth, styling, components). One deployment, shared infrastructure, add tools as new pages.

When to split into separate repos: Only when a tool becomes a standalone product with its own customer base, database, and pricing — for example an agency-specific private deployment.

Future vision: A-la-carte SaaS — customers subscribe to individual tools. The law enforcement platform alone covers 60+ tools across 10 administrative buckets:
- Personnel & HR
- Training & Certification
- Internal Affairs & Compliance
- Policy & Accreditation
- Budget & Finance
- Scheduling & Time
- Fleet & Equipment
- Command & Intelligence
- Records & Clerical
- Community Programs

Wave 2 will map similar buckets for the business enterprise market.

## DEVELOPMENT WORKFLOW
1. Justin or Mason identifies a build task
2. Task discussed in cookbook chat or Claude.ai chat
3. Claude Code prompt written and pasted into Terminal
4. Claude Code writes and commits the code
5. Vercel auto-deploys on push to main
6. Test on live site, report issues back

- Claude Code session start: Open Terminal -> cd ~/Desktop/jarintel-ai -> type claude
- GitHub: PAT in macOS keychain (stearnsjustin1-debug / stearns.justin1@gmail.com)
- Rule: Never ask Justin or Mason to do anything manually in a browser or terminal that can be automated via Claude Code or existing integrations — always write the command to paste instead.

## DESIGN SYSTEM
- Background: #000000 pure black
- Primary text: #ffffff minimum
- Secondary text: #aaaaaa minimum (nothing below #888888)
- Accent/flags: #cc3333 red for critical, #cc8833 yellow for monitor, #339933 green for clear
- Fonts: Space Mono (headers, labels, UI), JetBrains Mono (code, data)
- Borders: 0.5px solid #1a1a1a (subtle), 0.5px solid #333 (visible)
- PDF text: RGB(0,0,0) headers, RGB(20,20,20) body, RGB(40,40,40) narrative, RGB(100,100,100) metadata minimum

## CURRENT STATUS AND PRIORITIES

### Completed
- jarintel.ai live with 4 free tools + Command Center
- Cookbook internal workspace (login, chat, projects in progress)
- FTO knowledge base baked into system prompts
- Agency-agnostic system prompts throughout
- Branded pilot proposal for law enforcement pilot partner

### Active Issues
- Cookbook tasks not saving to Supabase
- Cookbook projects/[id] showing "project not found"
- Cookbook chat responses showing raw JSON/markdown
- Cookbook file upload not yet implemented
- Cookbook not mobile optimized / no PWA yet
- Usage logs not consistently saving across all tools
- All cookbook APIs returning 403 due to auth token not being sent from frontend

### Next Build Priorities
- Fix all cookbook bugs (tasks, projects, chat formatting, file upload, auth)
- PWA manifest + mobile optimization for cookbook
- Connect Performance Review and FTO tools to command_center_reports table
- MFA implementation for CJIS compliance
- Audit logging table
- Plaid bank feeds in JAR Command Center

## COOKBOOK SCOPE
The Cookbook is strictly a build management workspace for Justin and Mason. It contains:
- Shared Claude chat for engineering decisions and code generation
- Project and task management for JAR Intelligence builds
- Notes board with file attachments per project

The Cookbook is NOT a productivity tool, communication tool, or email client. Do not add Gmail, email triage, calendar integration, or any personal productivity features to the Cookbook. Those belong in the JAR Command Center app. If asked to add these features to the Cookbook, decline and redirect to the Command Center.

### WHAT NOT TO BUILD IN THE COOKBOOK
- Gmail or email integration of any kind
- Calendar views or iCal feeds
- Email triage or inbox management
- Any of Justin's four personal email accounts
- Scheduling or time management tools
- Anything that duplicates JAR Command Center functionality
