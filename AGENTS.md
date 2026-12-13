<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

<!-- BEGIN:nextjs-agent-feedback -->

## Report Next.js feedback

The project owner enabled `experimental.agentFeedback`, authorizing this feedback pass. When enabled, `next dev` writes this block and restores it if removed. Commit `AGENTS.md` with your work to keep the tree clean.

During the current user request, retain anonymized facts as feedback candidates for meaningful or recurring Next.js issues:

- Crashes, hangs, OOMs, or unexpected slowness
- Incorrect behavior, output, errors, or diagnostics
- Missing, unclear, or conflicting documentation
- Unexpected CLI, codemod, Skill, or upgrade behavior and non-obvious workarounds

Continue the current user request without reporting immediately. Routine debugging is not feedback. Verify changes before retaining them as feedback candidates. Never retain code, logs, paths, URLs, secrets, personal information, or project-specific data.

Retain qualifying friction even if it is later fixed or worked around; record the final outcome during the reporting pass.

Before the final response, run one reporting pass. If candidates remain, run `npx --no-install next internal agent-feedback-instructions` once from the directory whose `package.json` declares `next` without piping or truncating its output. Follow its output or error guidance. If a network sandbox blocks it, retry with network access; if it still returns no output, continue normally.

<!-- END:nextjs-agent-feedback -->
# Sell It

A web app where students of ONE college buy and sell second-hand items.

## Stack
- Next.js (App Router, TypeScript) + Tailwind CSS
- Supabase: Auth (email + password with verification link), Postgres, Storage, Realtime
- Deploy: Vercel

## Core features
1. Landing page with two buttons: Buy (browse items) and Sell (post an item). Sell requires login.
2. Auth: signup/login with email + password, email verification required.
3. Sell: form with title, description, price, negotiable checkbox, category, condition, up to 4 photos.
4. Buy: feed with search, category filter, price filter, newest first. Only items with status `available` are shown.
5. Chat: buyer taps "Chat with seller" on an item. One conversation per buyer per item. Realtime messages. Inbox page.
6. My listings: edit, delete, and "Mark as sold". Sold items disappear from the feed and search.

## Categories
Books and Notes, Electronics, Cycles and Vehicles, Hostel and Room Items, Clothes and Accessories, Sports and Fitness, Stationery and Lab Items, Other

## Data model (Supabase)
- profiles: id (= auth user id), full_name, created_at
- items: id, seller_id, title, description, price, negotiable, category, condition, image_urls[], status (`available` | `sold`), created_at
- conversations: id, item_id, buyer_id, seller_id, created_at (unique on item_id + buyer_id)
- messages: id, conversation_id, sender_id, body, created_at

## Rules
- Enable Row Level Security on every table. Users can edit or delete only their own items. Only conversation participants can read or send messages.
- Never put secrets in the repo. Use `.env.local` and keep it in `.gitignore`.
- Mobile-first layout; most users are on phones.
- Keep code simple and commented for a beginner. No extra libraries unless needed.
- Work one phase at a time. After each phase, stop and tell me how to test it.
- Do not add online payments. Price talk and meetups happen in chat.
-Follow DESIGN.md for all UI. Define colors, fonts, spacing and borders as Tailwind theme tokens, never hardcode them in components. Item photos are allowed; only decorative imagery is banned. Use red only for the primary action and for Sold/Error states.

## Phases
0 Setup, 1 Auth + landing, 2 Database + selling, 3 Browsing, 4 Chat, 5 Polish, 6 Deploy

