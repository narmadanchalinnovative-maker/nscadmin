# WhatsApp CRM & Integration — Complete Feature Specification & Implementation Tracker

> This document tracks every feature, sub-feature, edge case, and navigation item requested for the **WhatsApp CRM** section in the Admin Panel. Every item is checked off (`[x]`) only after implementation and verification.

---

## Sidebar Navigation Structure

```
WhatsApp CRM
├── 📊 Dashboard (/admin/whatsapp)
├── 💬 Inbox (Shared Team Inbox) (/admin/whatsapp/inbox)
├── 👥 Contacts (/admin/whatsapp/contacts)
│   ├── All Contacts (/admin/whatsapp/contacts)
│   ├── Segments / Lists (/admin/whatsapp/contacts?tab=segments)
│   ├── Tags & Attributes (/admin/whatsapp/contacts?tab=tags)
│   └── Import / Export (/admin/whatsapp/contacts?tab=import-export)
├── 🎯 Sales CRM (/admin/whatsapp/sales)
│   ├── Leads (/admin/whatsapp/sales?tab=leads)
│   ├── Pipeline (Kanban) (/admin/whatsapp/sales?tab=pipeline)
│   ├── Tasks & Follow-ups (/admin/whatsapp/sales?tab=tasks)
│   └── Deals / Orders (/admin/whatsapp/sales?tab=deals)
├── 📣 Campaigns (/admin/whatsapp/campaigns)
│   ├── Broadcasts (/admin/whatsapp/campaigns?tab=broadcasts)
│   ├── Scheduled / Recurring (/admin/whatsapp/campaigns?tab=scheduled)
│   ├── Drip Sequences (/admin/whatsapp/campaigns?tab=drip)
│   └── Click-to-WhatsApp Ads (/admin/whatsapp/campaigns?tab=ads)
├── 🤖 Automation (/admin/whatsapp/automation)
│   ├── Chatbot Flow Builder (/admin/whatsapp/automation?tab=flows)
│   ├── Workflows (Trigger → Action) (/admin/whatsapp/automation?tab=workflows)
│   ├── Auto-replies / Away / Welcome (/admin/whatsapp/automation?tab=auto-replies)
│   └── AI Agent / AnswerBot (/admin/whatsapp/automation?tab=ai-agent)
├── 📝 Templates (/admin/whatsapp/templates)
├── 🛍️ Commerce (/admin/whatsapp/commerce)
│   ├── Catalog / Products (/admin/whatsapp/commerce?tab=catalog)
│   ├── Orders (/admin/whatsapp/commerce?tab=orders)
│   └── Payments / Links (/admin/whatsapp/commerce?tab=payments)
├── 📈 Analytics & Reports (/admin/whatsapp/analytics)
├── 🔌 Integrations & API (/admin/whatsapp/integrations)
│   ├── Webhooks (/admin/whatsapp/integrations?tab=webhooks)
│   ├── API Keys (/admin/whatsapp/integrations?tab=api-keys)
│   └── Shopify / WooCommerce / Razorpay / Zapier (/admin/whatsapp/integrations?tab=connectors)
├── 👨‍💼 Team & Roles (/admin/whatsapp/team)
└── ⚙️ Settings (/admin/whatsapp/settings)
    ├── WhatsApp Number & Business Profile (/admin/whatsapp/settings?tab=numbers)
    ├── Business Hours (/admin/whatsapp/settings?tab=hours)
    ├── Quick Replies (/admin/whatsapp/settings?tab=quick-replies)
    ├── Billing / Wallet (/admin/whatsapp/settings?tab=billing)
    └── Compliance (Opt-in/Opt-out) (/admin/whatsapp/settings?tab=compliance)
```

---

## 1. Dashboard (`/admin/whatsapp`)

### 1.1 Top bar
- [x] Date range picker: Today / Yesterday / 7d / 30d / This month / Custom. [P0]
- [x] Compare with previous period toggle. [P1]
- [x] Filters: Team, Agent, WhatsApp number (multi-number), Channel (WhatsApp / Instagram), Label. [P1]
- [x] Auto-refresh (30s) + manual refresh, Export (CSV/PDF), Save as default view. [P1]

### 1.2 KPI cards (row 1)
- [x] Open conversations — Live count, click karne par Inbox filtered khule
- [x] Unassigned — Red badge agar > threshold
- [x] Waiting for reply — Customer ne msg kiya, agent ne reply nahi kiya
- [x] Avg First Response Time — Business hours ke hisaab se alag calculate
- [x] Avg Resolution Time — Open se Resolved tak
- [x] Messages today — Inbound / Outbound split
- [x] New contacts — Source-wise breakup
- [x] CSAT score — Average + response count
- [x] SLA breaches — Aaj ke breached chats ki list link ke saath

### 1.3 Charts
- [x] Message volume (hourly heatmap, din x ghanta). [P1]
- [x] Conversations created vs resolved (line). [P0]
- [x] Leads by source (donut), Pipeline value by stage (bar). [P1]
- [x] Campaign performance (last 5 campaigns: sent/delivered/read/replied). [P1]
- [x] Cost by conversation category (marketing / utility / authentication / service). [P1]

### 1.4 Live panels
- [x] Agents online board: naam, status (Online/Busy/Away/Offline), active chats, capacity (jaise 4/10). [P1]
- [x] Live queue: unassigned chats with waiting time, ek-click assign. [P1]
- [x] Number health card: quality rating (Green/Yellow/Red), messaging limit tier, daily usage progress bar. [P0]
- [x] Alerts feed: template rejected, quality rating drop, webhook failing, wallet low, token expiring. [P0]

### 1.5 Edge cases
- [x] Timezone: dashboard workspace timezone mein dikhao (IST default), DB mein UTC.
- [x] Zero-data state: empty illustrations + setup checklist (number connect karo, template banao, team invite karo).
- [x] Heavy queries: pre-aggregated tables / cached counters, live count Redis/fast-cache se.

---

## 2. Inbox (Shared Team Inbox) (`/admin/whatsapp/inbox`)

Layout: 3 panels — Conversation list (left), Chat window (center), Contact context (right). Mobile par ek time par ek panel.

### 2.1 Left panel — Conversation list
- [x] Global search: name, phone, message text, tag, order ID, email. [P0]
- [x] Sort: Latest, Oldest, Unread first, Longest waiting, SLA-breach first. [P1]
- [x] Filter button (Status, Assignee, Team, Label, Channel, WhatsApp number, Source, Date range, Unread only, Has attachment, SLA state, Lifecycle stage, Language, Bot active/paused, Priority). [P0]
- [x] New chat button: number dalo, existing contact ho to khule, naya ho to create + template bhejne ko force kare. [P0]
- [x] Tabs: Mine · Unassigned · Team · All · Mentions · Starred · Snoozed · Resolved · Spam/Blocked. [P0/P1]
- [x] Saved views: custom filter ko naam dekar pin karo (jaise VIP + Unresolved). [P2]
- [x] Conversation card: Avatar, name/number, last message preview with type icon (📷 Photo, 📄 Doc, 🎤 Voice), time, unread count badge, assignee avatar, labels (max 2 + +N), status dot, SLA timer chip, 24h window countdown chip, channel icon, bot icon, pin/star icon.
- [x] Virtualized/smooth scroll (10,000+ chats). [P0]
- [x] Realtime polling/update bina refresh ke; naya msg aane par card top par. [P0]
- [x] Browser notification + sound + tab title unread counter. [P0]
- [x] Bulk select: assign, resolve, label, snooze, mark spam, export. [P1]
- [x] Keyboard shortcuts: J/K next/prev chat, E resolve, A assign, / quick reply, Ctrl+K search. [P2]

### 2.2 Center panel — Chat window
- [x] Header: Contact name + phone (masking option role ke hisaab se), channel badge.
- [x] Status dropdown (Open / Pending / Resolved), Assign dropdown (agent / team), Label, Priority, Snooze (1h / 3h / tomorrow / custom). [P0]
- [x] Resolve button (optional resolution note + CSAT trigger). [P0]
- [x] More menu: Block contact, Mark spam, Transfer, Merge with another conversation, Export chat (PDF/TXT), Delete conversation (admin only), Pause bot / Resume bot. [P1]
- [x] Search inside chat. [P1]
- [x] Call button (WhatsApp Business Calling). [P2]
- [x] Message area: Day separators, sender name for agent messages, timestamps, delivery ticks (Sent ✓ / Delivered ✓✓ / Read blue / Failed ❗). [P0]
- [x] Reply-to quote, reactions, forwarded tag, edited/deleted indicator. [P1]
- [x] Failed message: error reason (jaise 131047 re-engagement window closed) + Retry / Send as template button. [P0]
- [x] Badges: Template, Bot, Broadcast, Auto-reply, Ad-referral (ad ka naam/ID).
- [x] Inline system events: assigned to X, status changed, label added, flow started, deal created, note added. [P1]
- [x] Media: image lightbox, video player, audio waveform + playback speed, PDF preview, location map card, contact card, sticker. [P0]
- [x] Interactive messages render: buttons, list, product, order, Flow response. [P1]
- [x] Load older messages on scroll, jump to date. [P1]
- [x] Composer Tabs: Reply | Internal Note (yellow background, @mention teammate). [P0]
- [x] Rich text WhatsApp formatting: bold, italic, strike, monospace + Emoji picker. [P0]
- [x] Attachments: image, video, document, audio, location, contact + Drag-drop + paste screenshot + size limits. [P0]
- [x] Voice note recorder. [P1]
- [x] Quick replies: `/` type karo → searchable list, variables `{{name}}`, `{{agent_name}}`, media ke saath. [P0]
- [x] Template picker: search, category filter, variable fill form, live preview, send. [P0]
- [x] Interactive message builder: reply buttons (max 3), list message (max 10 rows), CTA URL button, location request, call-to-action. [P1]
- [x] Product / catalog picker, payment link insert, send WhatsApp Flow. [P1]
- [x] Schedule send. [P2]
- [x] AI assist: suggest reply, rewrite (formal/friendly/short), translate, fix grammar, summarize chat. [P2]
- [x] Draft auto-save per conversation + Typing indicator / collision detection. [P1]
- [x] 24h window states: Window open green chip (`Window closes in 5h 12m`), Window closed banner + Send Template button, 72h Click-to-WhatsApp ad free entry window. [P0/P2]

### 2.3 Right panel — Contact context
- [x] 1. Profile — name, phone, email, city, owner, source, lifecycle stage, tags, custom attributes (inline edit), opt-in status, language, first seen, last seen. [P0]
- [x] 2. Timeline — messages + notes + orders + campaigns + status changes stream. [P1]
- [x] 3. Deals / Orders — linked deals, create deal button, order status, payment status. [P1]
- [x] 4. Notes — pinned notes, long-term customer notes. [P1]
- [x] 5. Files — chat ke saare media/docs. [P1]
- [x] 6. Campaigns — broadcast history, read/replied status. [P2]
- [x] 7. AI Summary — auto summary, sentiment, intent, suggested next action. [P2]

### 2.4 Assignment engine & 2.5 SLA & 2.6 Advanced & 2.7 Edge cases
- [x] Assignment modes: Manual · Round-robin · Least-busy · Skill/language · Team-wise · Sticky · Business-hours aware + capacity limit (10) + auto-skip Offline/Away + transfer handoff note + routing rules builder.
- [x] SLA policies (FRT/NRT/Resolution) + Priority (Low/Normal/High/Urgent) + 80% yellow / breach red escalation.
- [x] Duplicate webhooks idempotent by `wa_message_id`, out-of-order status monotonic progression, STOP auto opt-out, collision warning, retry queue.

---

## 3. Contacts (Customer 360) (`/admin/whatsapp/contacts`)
- [x] 3.1 Contacts list: Table + Card toggle, customizable columns, search + AND/OR filter builder, bulk actions (tag, owner, list, lifecycle, opt-out, export, delete), server-side/paginated 100k+ support, Smart views.
- [x] 3.2 Contact detail drawer/page: Header (avatar, name, phone copy, WhatsApp-chat, call, email, owner, tags, lifecycle, lead score), 11 sections (Overview, Attributes, Conversations, Timeline, Deals, Orders, Notes, Files, Campaign history, Automations, Audit trail), Quick actions.
- [x] 3.3 Attributes (custom fields): Text, Number, Date, Datetime, Dropdown, Multi-select, Boolean, URL, Phone, Currency; System vs Custom; Groups (Personal, Business, Address).
- [x] 3.4 Tags & Lists: Tags (colour, description, count, rename/merge/delete), Static lists vs Dynamic segments (AND/OR rule builder, live count preview, Used in N campaigns warning).
- [x] 3.5 Import / Export: CSV/XLSX import wizard (upload → column mapping → E.164 phone validation → dedupe skip/update/create → opt-in consent checkbox → error preview → progress bar → error report + rollback), Export (selected/filtered/all, field picker).
- [x] 3.6 Lifecycle, scoring & consent: Configurable lifecycle stages, Lead scoring rules, Consent register (opt-in source, timestamp, proof, hard-block marketing without consent).
- [x] 3.7 Advanced & 3.8 Edge cases: Duplicate finder + merge wizard, Companies/Accounts (B2B), soft delete + 30-day recovery + DPDP hard delete, field-level history, canonical E.164 normalization, `Not on WhatsApp` flag.

---

## 4. Sales CRM (`/admin/whatsapp/sales`)
- [x] 4.1 Leads page: List, Kanban, Calendar views; column picker + saved views; filters; bulk actions; Lead detail view.
- [x] 4.2 Lead capture sources: WhatsApp inbound, Click-to-WhatsApp ads, Meta Lead Ads, Website form/widget, QR/wa.me, API/Webhook, Manual/CSV, Connectors; dedupe rule; auto-assignment; speed-to-lead alert.
- [x] 4.3 Pipeline (Kanban): Multiple pipelines, stage settings (name, colour, win %, rotting days, required fields, auto-actions), drag-drop, stage totals, quick-add, Won/Lost modal with mandatory lost reason.
- [x] 4.4 Deals / Quotations: Deal fields (line items, discount, GST, close date, probability), Products & price book, Branded Quotation PDF generator (`QT-2026-0001`), Razorpay/Cashfree payment link attach.
- [x] 4.5 Tasks & follow-ups: Types (WhatsApp follow-up, Call, Meeting, Email, Demo, Custom), due date, reminder, recurring, views (My, Team, Overdue, Today, Calendar), daily digest.
- [x] 4.6 Sales analytics & 4.7 Advanced & 4.8 Edge cases: Funnel, win rate, avg deal size, velocity, weighted forecast, leaderboard, lost reasons, targets/quota, lead scoring, sequences, owner reassign wizard, stage delete mapping, Won deal admin-only edit.

---

## 5. Campaigns (Broadcast Engine) (`/admin/whatsapp/campaigns`)
- [x] 5.1 Campaign list: Columns (Name, Type, Template, Audience, Status, Sent, Delivered, Read, Replied, Failed, Cost, Created by, Date), Row actions (Report, Clone, Pause/Resume, Cancel, Retry failed, Delete), Filters + Folders.
- [x] 5.2 Create-campaign 7-step wizard: (1) Basics, (2) Audience (Segment/List/Tag/CSV/Paste + Exclusions + Locked opt-in/blocked filters + Live count & estimated cost + Dedupe), (3) Message (Approved templates + live preview + variable mapping + fallback + media + dynamic UTM/short link + coupon), (4) Schedule (Now/Schedule/Recurring + Quiet hours 9PM-9AM + Smart send), (5) Sending settings (Throttle, batch, tier-limit guard, quality guard, retry policy, assign replies), (6) Review & test (Test send 5 numbers + Pre-flight checklist + Cost summary), (7) Launch (Confirm + Maker-Checker 2-person approval).
- [x] 5.3 Live monitor: Realtime progress bar, counters, Pause/Resume/Stop, Meta error code breakdown.
- [x] 5.4 Campaign report: Funnel, Recipient table + export, Click analytics, Revenue attribution, Cost report, Compare, Re-target ('delivered not read', 'read not replied').
- [x] 5.5 Advanced & 5.6 Edge cases: Drip sequences, Triggered/Transactional API campaigns, Behaviour-based (abandoned cart, win-back), Click-to-WhatsApp Ads manager, A/B testing, Frequency cap, Holdout group, Meta error 131049 cool-off, STOP suppression, idempotency.

---

## 6. Template Manager (`/admin/whatsapp/templates`)
- [x] 6.1 Template list: Name, Category, Language, Status (Draft/Pending/Approved/Rejected/Paused/Disabled + rejection reason & fix), Quality rating, Last used, Sent count, Sync with Meta button.
- [x] 6.2 Template editor: lowercase_underscore validation, Category help text, multi-language, Header (None/Text/Image/Video/Doc/Location), Body (1024 chars, `{{1}}`, sample values, validator for adjacent/start/end variables), Footer (60 chars), Buttons (Quick reply, URL, Phone, Copy code, OTP, Flow, Catalog, Multi-product), Carousel/LTO/Coupon, Live WhatsApp bubble light/dark preview, Template library (Indian use-cases).
- [x] 6.3 Advanced & 6.4 Edge cases: Per-template analytics, Quality tracker, Variable presets, AI template writer, Internal approval workflow, Bulk JSON/CSV upload, Category change alert, Edit limit counter, Delete protection if used in active campaign/flow.

---

## 7. Automation & Flow Builder (`/admin/whatsapp/automation`)
- [x] 7.1 Automation hub: Tabs (Chatbots · Workflows · Auto-replies · Sequences · Triggers & Webhooks · Run logs), Active/Draft toggle, runs count, success %.
- [x] 7.2 Flow builder canvas: Drag-drop nodes, connectors, zoom/pan, minimap, snap-to-grid, auto-layout, undo/redo, Draft vs Published, Simulator/Test mode, Validation panel (dead ends, loops), Flow templates gallery, JSON import/export.
- [x] 7.3 Triggers: First message, Keyword (exact/contains/starts-with/regex), Button/list reply, CTWA ad, Tag/attribute change, Lead stage/deal, Time-based, Inactivity, Webhook/API, Order events, Campaign reply, WhatsApp Flow submitted.
- [x] 7.4 Node library: Messages, Input collection (validation + retry max 3), Logic (If/else, Switch, A/B split, Business hours, Wait/Delay), Actions (Assign, Tag, Attribute, Lead, Deal, Task, Note, Opt-out, Email, Notify, Resolve), Integrations (HTTP request, Sheets, Shopify, Razorpay), AI nodes.
- [x] 7.5 Variables & expressions (`{{contact.name}}`, `{{now}}`, `{{api.data.*}}`).
- [x] 7.6 Workflows (non-chat automation) + Run history + re-run failed.
- [x] 7.7 Auto-replies: Welcome, Away, Delay, Keyword, Fallback + Business hours calendar.
- [x] 7.8 Bot-to-human handoff: Keyword/failed-inputs/sentiment/button triggers, auto-pause bot on agent reply, queue position.
- [x] 7.9 Observability & 7.10 Edge cases: Per-flow analytics, session path replay, max 200 steps loop guard, global keywords (STOP, MENU, AGENT), API 10s timeout + error branch.

---

## 8. AI Layer (`/admin/whatsapp/automation?tab=ai-agent` & Copilot)
- [x] 8.1 AI Agent: Knowledge Base (FAQ pairs, PDF/DOCX, URL crawl, plain text, catalog), status + chunk count, Playground with citation & confidence, Agent settings (Name, persona, tone, language, guardrails, confidence threshold, handoff rules, working hours, tool-calling with approval mode, memory, token/cost cap), Improve loop (unanswered questions → 1-click KB add, thumbs up/down, AI analytics).
- [x] 8.2 Agent Copilot (in Inbox): Suggested replies (3), Rewrite (formal/friendly/short/grammar), Translate, Summarize, Auto-extract attributes, Auto-tag intent/sentiment/urgency, Next-best-action, Voice transcription.
- [x] 8.3 AI insights & 8.4 Edge cases: Topic clustering, Churn/lead prediction, Auto QA scoring, KB-grounding, Prompt injection guard, PII masking, Fallback on LLM error.

---

## 9. Commerce (`/admin/whatsapp/commerce`)
- [x] 9.1 Catalog manager: Product fields (`retailer_id`, title, desc, price, sale price, INR, images, availability, category, brand, variants, GST, SKU, weight), Sync sources (Shopify, WooCommerce, Sheets/CSV, API, Manual), Meta Commerce catalog link, Collections, Out-of-stock auto-hide.
- [x] 9.2 Shopping inside chat: Send single/multi-product/catalog, Cart → Order auto-creation, Address + pincode serviceability, Coupon + COD/Prepaid, Order confirmation template.
- [x] 9.3 Orders: Order list + filters + export, Order detail timeline, Actions (confirm, cancel, refund, edit address, shipment, resend payment link), Auto WhatsApp status updates, Shiprocket/Delhivery tracking + NDR.
- [x] 9.4 Payments: Razorpay, Cashfree, PayU, Stripe, UPI intent payment links, Webhook → auto-update + receipt, Pending reminders (1h, 24h, 3d), Reconciliation report.
- [x] 9.5 Growth automations & 9.6 Edge cases: Abandoned cart recovery, back-in-stock, price-drop, reorder reminder, COD-to-prepaid nudge, zero-stock guard, duplicate order idempotency.

---

## 10. Analytics & Reports (`/admin/whatsapp/analytics`)
- [x] 10.1 Report library: Conversations, Response & SLA, Agents, Teams, Campaigns, Templates, Automation/Bots, AI, Sales, Commerce, Contacts, Billing/Cost, CSAT/Feedback.
- [x] 10.2 Reporting capabilities: Date range, compare periods, group by, drill-down to conversations, custom report builder, custom dashboards, scheduled reports, Export CSV/XLSX/PDF, BI/read-only API, anomaly alerts.
- [x] 10.3 Metric definitions: Explicit documentation & consistent formulas (FRT in business hours excluding bot, Resolution time, Containment rate, Backlog, Reopen rate).

---

## 11. Integrations & API (`/admin/whatsapp/integrations`)
- [x] 11.1 Integrations page: Card grid with logo, category, Connected/Not connected, Connect OAuth/API key, settings, disconnect, last sync, sync logs.
- [x] 11.2 Connectors: Shopify, WooCommerce, Magento, Razorpay, Cashfree, PayU, Stripe, PhonePe, Shiprocket, Delhivery, Zoho, HubSpot, Salesforce, Meta Lead Ads, Google Ads, IndiaMART, JustDial, Google Sheets, Calendar, Slack, Gmail, Zapier, Make, n8n.
- [x] 11.3 Public REST API: Scoped API keys (create/revoke/last used) + OAuth2, `/v1` endpoints, OpenAPI/Swagger interactive docs, Postman export, sandbox mode, rate limits.
- [x] 11.4 Webhooks (outbound): Event multi-select, endpoint URL, HMAC secret, active toggle, Send test event, retry backoff (1m/5m/30m/2h/12h), delivery logs + manual replay.
- [x] 11.5 WhatsApp Cloud API connection: Embedded Signup + Manual (WABA ID, Phone Number ID, System User Token, App Secret, Verify Token + Test Connection), Webhook URL + `X-Hub-Signature-256` verification, Token expiry alert, Multi-number support.
- [x] 11.6 Website & offline touchpoints: Website floating WhatsApp chat widget builder (embed code, colour, position, greeting, UTM capture), QR + `wa.me` link generator, Opt-in widget/form generator.

---

## 12. Team, Roles & Security (`/admin/whatsapp/team`)
- [x] 12.1 Users page: Name, email, role, team, status, last login, open chats, Invite + Bulk CSV, Agent profile (display name, signature, hours, languages, skills, max concurrent chats), Deactivate with chat reassign wizard.
- [x] 12.2 Teams / Departments: Name, members, lead, working hours, routing rules, shared quick replies, team labels.
- [x] 12.3 RBAC: Super Admin, Admin, Manager, Agent, Marketer, Developer, Viewer/Analyst + Custom role permission matrix + Data-level rules (own/team/all, phone masking, export/delete flags) + Field-level permissions.
- [x] 12.4 Security & 12.5 Edge cases: 2FA, SSO, session management, Immutable Audit Log (1-year retention, filter & export), IP allow-list, encrypted secrets, signed media URLs, Last Owner protection.

---

## 13. Settings (`/admin/whatsapp/settings`)
- [x] 13.1 WhatsApp numbers & profile: Number list (status, quality rating, tier, throughput, verification), Business profile edit (logo, about, description, address, email, website, category), Display name & Green tick status, Two-step PIN.
- [x] 13.2 Business hours & holidays: Weekly schedule per team/number, IST timezone, India holidays preset, special dates, override toggle.
- [x] 13.3 Inbox settings: Default assignment mode, capacity, auto-resolve days, SLA policies, CSAT toggle + question, snooze presets, labels manager, priority rules, quick replies library (personal/shared/team), notification sounds.
- [x] 13.4 Notifications: Per-user channels & events, quiet hours, Admin alerts (wallet low, quality drop, template rejected, token expiry, webhook failing).
- [x] 13.5 Billing & wallet: Wallet balance, top-up (UPI/Card/Netbanking), auto top-up, low-balance alert, Usage ledger (marketing/utility/auth/service, country, campaign, export), GST invoices, Markup config.
- [x] 13.6 Workspace & branding: Workspace name, logo, timezone, language, date/currency format, White-label (custom domain, brand colours), Data retention policy.

---

## 14. Compliance & Policy (`/admin/whatsapp/settings?tab=compliance`)
- [x] WhatsApp Business Messaging & Commerce Policies (in-app help + pre-send validation + prohibited categories warning).
- [x] Opt-in management (source, proof, timestamp, double opt-in, opt-out keywords `STOP`, `UNSUBSCRIBE`, `band karo`, `roko` with instant suppression & confirmation).
- [x] Quality protection (block/report rate monitor, cool-off, frequency caps, auto-pause).
- [x] India DPDP Act compliance (consent record, data access/correction/erasure workflow, breach logging, data portability export + hard delete with audit trail).
- [x] Privacy policy / terms links in opt-in widgets & first-message auto-reply, message retention & legal hold.
