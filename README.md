# BriefReady

**Discover disagreements before development begins.**

BriefReady turns a vague client message into a project brief that is backed by the client's own words. It shows what is confirmed, what is unclear and what is missing, and helps both sides agree before work starts.

Live site: https://brief-ready-web-ecru.vercel.app

## What it does

- Knows 28 kinds of project, from a logo to urban planning, hospitals, factories, marketing campaigns and company software. Each kind has its own questions, in `packages/nlp-engine/src/domains.ts` and `rubrics.ts`.
- The site is three separate HTML pages. **Home** (`index.html`) explains BriefReady. **Start** (`start.html`) is where you paste the client's message. The **workspace** (`workspace.html`) holds all the tools below. Enter goes forward, and Close goes back one page. Removing the message resets the workspace, with an Undo.
- **Analysis** reads the request in your browser. Every confirmed point has an exact quote. Anything else says "To be confirmed". Words that led to no point are listed, so nothing is dropped in silence.
- **Deep Check** (optional) asks an AI model on Groq for a deeper reading. The site offers it by itself when something is unclear, and sends nothing before you agree. You can choose to always allow it, and turn that off again. Points that only the AI found stay Unclear until you check them.
- **Literal Build** shows what you would get from only the words that were said, and **Choose the look** agrees the design.
- **Expectations** lets the freelancer and the client answer separately, then compares. **Check-in** sends questions by link or QR code.
- **Disputes** shows made-up examples of what could go wrong, with a question that prevents each one.
- **Brief** and **Scope** export the brief, draft messages, keep versions and compare new requests with what was agreed.
- **Chrome extension** checks a selected message in Gmail or WhatsApp Web. See `apps/extension/INSTALL.md`.

The project is saved in your browser only. One project is saved at a time.

## Run it

You need Node 24 and pnpm.

```
pnpm install
pnpm dev          # http://localhost:5173
pnpm run check    # types, tests and builds, the same as GitHub runs
```

## Folders

| Folder | What is in it |
| --- | --- |
| `apps/web` | The website |
| `apps/extension` | The Chrome extension |
| `apps/server` and `api` | Deep Check, running as a Vercel function |
| `packages/nlp-engine` | Our own engine: rules, vague words, checklists, quote check, merge, classifier |
| `packages/types`, `packages/shared` | Shared types and samples |
| `ml` | Training data, training and the accuracy check |
| `supabase` | Tables for Expectations on two devices |

## Settings

Everything works without these, except the feature named. Add them in Vercel under Settings, Environment Variables, then redeploy. For your own computer, copy `.env.example` to `.env`. Never commit `.env`.

| Name | Needed for |
| --- | --- |
| `GROQ_API_KEY` | Deep Check. Mark it Sensitive. Never start its name with `VITE_`. |
| `GROQ_MODEL` | Optional. Another Groq model for Deep Check. It must support strict structured outputs. |
| `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` | Expectations on two devices |

For Supabase, run `supabase/migrations/001_sessions.sql` and then `002_access.sql` in the SQL Editor.

## Privacy

- Quick Check never uses the network.
- Deep Check sends the client messages to Groq. Groq says it does not normally keep the text, but it may store it for up to 30 days to fix errors or check for abuse. You can turn that off in Groq under Data Controls.
- Check-in links are not encrypted. Anyone with the link can read the questions in it.
- Online Expectations sessions stop working after 7 days.

## Accuracy

The numbers on `/accuracy` come only from `pnpm --filter ml evaluate`, on made-up test messages. See `ml/README.md`.
