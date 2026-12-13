<div align="center">

# Arzi.

**बोलिए, अर्ज़ी हम लिखेंगे — Speak it. We'll write it.**

**[▶ Try Arzi live](https://arzi-voice-petition-writer-beta2.ai.studio)** · [Demo video](https://www.youtube.com/watch?v=bq0oWM2jVps)

A voice-first civic petition writer for India that turns spoken problems in **13 Indian languages** into formal, state-routed government applications with embedded Noto-script PDFs, reads them back aloud, and tracks 30-day follow-ups and RTI First Appeals.

![Voice-first](https://img.shields.io/badge/voice--first-b3261e?style=flat-square)
![13 Indian Languages](https://img.shields.io/badge/languages-13%20Indian%20scripts-1d2a4d?style=flat-square)
![Built with Wispr Flow](https://img.shields.io/badge/built%20with-Wispr%20Flow-1d2a4d?style=flat-square)
![AI: Gemini](https://img.shields.io/badge/AI-Gemini-1d2a4d?style=flat-square)
![WCAG 2.1 AA](https://img.shields.io/badge/accessibility-WCAG%202.1%20AA-2f6b3a?style=flat-square)
![Docker Compose Up](https://img.shields.io/badge/docker-compose%20up-2f6b3a?style=flat-square)
![Node 20](https://img.shields.io/badge/node-20-2f6b3a?style=flat-square)
![License: MIT](https://img.shields.io/badge/license-MIT-555555?style=flat-square)

**India Runs on Voice · Scaler × Wispr Flow hackathon · Track: Civic services**

[The problem](#-the-problem) · [Features](#-features) · [How it works](#-how-it-works) · [Accessibility & Saral mode](#-accessibility--saral-mode) · [Quick start](#-quick-start) · [Testing](#-testing) · [Security](#-security--privacy)

<br />

![Arzi demo](docs/screenshots/demo.gif)

</div>

---

## 🧭 The problem

In India, citizens claim basic public rights in writing: stopped old-age pensions, missing ration cards, land record corrections, unpaid MGNREGA wages, caste/income certificates, and Right to Information (RTI) requests. Millions of elderly pensioners, daily-wage workers, farmers, and widows can explain their problem clearly out loud, yet cannot draft a formal letter in official Indian format or identify the right state officer.

As a result, people pay outside petition writers, rely on middlemen, or give up before their complaint reaches the right office.

| Indicator | Scale | Source |
| --- | --- | --- |
| Non-literate adults in India | ~18 crore | Government of India estimate |
| Central + state social pension beneficiaries | ~9 crore | Economic Survey |
| Grievances handled on CPGRAMS (2024) | ~27 lakh | Press Information Bureau (PIB) |
| RTI applications to central authorities (2022–23) | 16.4 lakh | Lok Sabha reply |

These numbers only count citizens who managed to file. They leave out everyone stopped at the blank sheet of paper.

---

## 💡 The solution

Arzi removes the blank page in three voice-first steps:

1. **Speak**: Tap the large red mic once (auto-stops after 1.5 s of silence) or turn on **Hands-free Conversation Mode** for a natural back-and-forth voice dialogue in any of **13 Indian languages** (Hindi, English, Tamil, Bengali, Telugu, Marathi, Kannada, Malayalam, Gujarati, Punjabi, Odia, Assamese, Urdu — or mixed Hinglish/Tanglish).
2. **Answer**: Arzi classifies the issue across **12 Indian civic petition types**, routes it to the **exact state officer and office level** (village / taluk / block / district / state), disambiguates when writing for a family member (*"Is this letter from you or from your father?"*), and asks at most 1–2 short spoken questions for missing essentials (including taluk/block when required).
3. **Verify & Submit**: Arzi drafts the formal letter in the **state's official language** (or English for central portals like CPGRAMS / central RTI), validates every fact against what the user actually said (zero hallucination), reads a plain-language summary aloud in the user's spoken language, exports an **embedded Google Noto font A4 PDF**, provides a **"Where to submit" voice checklist**, and tracks **30-day follow-ups & RTI Section 19(1) First Appeals** on-device.

**Why voice comes first:** The target users cannot read or type formal petitions. Putting a keyboard form in front of them recreates the exact barrier Arzi exists to eliminate.

---

## ✨ Features

| | Feature | Why it matters |
| --- | --- | --- |
| 🗣️ | **13 Indian languages + auto-detection** | Supports Hindi, English, Tamil, Bengali, Telugu, Marathi, Kannada, Malayalam, Gujarati, Punjabi, Odia, Assamese, and Urdu — switching automatically when the speaker changes language mid-session. |
| 🎙️ | **Tap mode & Hands-free Conversation mode** | Tap-once recording auto-stops after ~1.5 s of silence (adaptive Web Audio RMS VAD + browser SpeechRecognition). Hands-free mode runs a full back-and-forth voice loop with *"Arzi"* wake-word resume, 300 ms echo-safe pause after playback, 30 s per-turn cap, and multilingual stop/action voice commands. |
| 🏛️ | **State-specific office routing (12 petition types)** | Deterministic `petition type × state` routing table (`src/data/officeRouting.ts`) with verified state officer designations, departments, `Through:` proper-channel lines, and portal URLs for **Karnataka, Tamil Nadu, Bihar, and Uttar Pradesh** — plus transparent CSC verification notes for other states. |
| 📝 | **State-language letters + instant toggle** | Drafts the entire formal petition in the state's official language and script by default (English for central petitions), with a one-tap toggle between English, State language, and all 13 scripts without adding new facts. |
| 🛡️ | **Strict zero-hallucination grounding** | Prompt rules + server-side validator (`src/utils/letterGrounding.js`) verify every numbered claim against collected fields and user utterances, replacing unsupported visits, dates, amounts, or actions with visible `[bracketed placeholders]`. |
| 📄 | **Embedded Google Noto font A4 PDFs** | Server-side PDF generator (`POST /api/pdf`, `src/utils/pdfGenerator.js`) embeds script-matched Google Noto fonts (Devanagari, Tamil, Kannada, Telugu, Bengali, Malayalam, Gujarati, Gurmukhi, Oriya, Arabic/Urdu, Latin fallback) with in-memory font buffer caching and zero missing-glyph boxes. |
| 🔊 | **Gemini TTS + Browser voice playback** | Speaks replies, progress cues (*"One moment"*), letter summaries, full letters in the letter's language, and submission checklists using `gemini-3.8-flash-lite-tts` with automatic browser `speechSynthesis` fallback. |
| 👵 | **Saral Mode (Elderly & low-literacy)** | One-tap simplified voice-only flow with 125% typography, slower gentle voice, one short question at a time, spoken confirmation before committing each detail, and voice-guided WhatsApp sharing. |
| 📍 | **Where to submit + voice checklist** | State-specific submission card showing exact office, online portal link, required documents, and an interactive voice-controllable checklist (*"ID card ready"*, *"photocopy done"*). |
| 📅 | **My Applications & 30-day escalation** | Saves submitted applications privately on-device (`localStorage`) and automatically offers an **RTI Section 19(1) First Appeal** or higher-officer escalation letter after 30 days with no reply. |
| ✏️ | **Fix any line by voice + Wispr Flow ready** | Tap any `[placeholder]` or highlight text to fix it by voice, or edit directly / dictate with Wispr Flow (`1.5 s` debounced sync). |
| 📲 | **Offline Demo, Template Fallback & Installable PWA** | Works with zero API keys via **▶ Demo** and offline templates, and installs as a standalone PWA (`manifest.webmanifest` + `sw.js`). |

---

## 🔁 How it works

### User flow

```mermaid
flowchart TD
    A(["Citizen has a problem<br/>pension stopped · ration card · land · RTI"]) --> B["Tap mic once (1.5s auto-silence) or<br/>Hands-free mode / Wispr Flow"]
    B --> C["Gemini transcription (or browser speech)<br/>13 Indian languages + local spelling hints"]
    C --> D["State × Petition Type Routing + Gemini Think<br/>selects exact state officer, level & Through: channel"]
    D --> E{"All essentials &<br/>taluk/block known?"}
    E -- No --> F["Arzi asks 1–2 short spoken questions<br/>in citizen's language"]
    F --> B
    E -- Yes --> G["Formal letter drafted in state language<br/>validated by zero-hallucination grounding check"]
    G --> H["Plain summary read aloud<br/>in citizen's spoken language"]
    H --> I{"Fix or switch<br/>letter language?"}
    I -- Yes --> J["Fix any line by voice or toggle<br/>English / State language / 13 scripts"]
    J --> H
    I -- No --> K(["Download Noto-font PDF · WhatsApp share<br/>Where to submit checklist · 30-day tracker"])
    classDef voice fill:#b3261e,color:#fff,stroke:#7d1a15
    classDef ai fill:#1d2a4d,color:#fff,stroke:#1d2a4d
    classDef out fill:#2f6b3a,color:#fff,stroke:#2f6b3a
    class B,F,J voice
    class C,D,G ai
    class K out
```

### System architecture

<p align="center"><img src="docs/diagrams/architecture.svg" width="900" alt="Arzi architecture: React app with Flow-ready fields, Node server holding GEMINI_API_KEY, and Gemini transcription plus letter drafting" /></p>

See [docs/architecture.md](docs/architecture.md) for sequence diagrams, component breakdown, and design decisions.

---

## ♿ Accessibility & Saral mode

Arzi is built to **WCAG 2.1 AA** standards and specifically tailored for low-literacy and elderly users on affordable Android smartphones:

- **Saral Mode**: Scales typography to 125%, hides secondary controls, asks one short question at a time, confirms every detail aloud, and slows speech synthesis.
- **Full keyboard ergonomics**: Skip-to-main-content link (`#main-content`), high-contrast `:focus-visible` outlines, and reusable focus-trapping / Escape-closing / focus-restoring dialogs (`src/hooks/useAccessibleDialog.ts`) across `SettingsModal`, `ApplicationsDrawer`, and `PetitionTypesModal`.
- **Screen-reader & language semantics**: Dynamic `<html lang>` synchronized with the active Indian language, ARIA live status announcements, labeled switches and icon buttons, clean heading hierarchy (`h1 → h2 → h3`), and `>= 44–48px` touch targets.
- **Motion safety**: Global `@media (prefers-reduced-motion: reduce)` CSS and React motion preference hooks pause animations and background video loops automatically.

---

## 🎙️ Built by voice with Wispr Flow

Wispr Flow is a system-wide voice dictation tool rather than a backend API — and it shaped Arzi in two direct ways:

- **How we built it:** Product prompts, Gemini system instructions, code changes, and documentation were crafted by speaking to our tools with Wispr Flow (mixing Hindi, English, and Tamil).
- **Flow-ready for helpers:** CSC operators, volunteers, and family members with Wispr Flow on Mac, Windows, iPhone, or Android can dictate straight into Arzi's auto-focusing `"Speak with Wispr Flow, or type"` box and edit ready letters directly.

<p align="center">
  <img src="docs/screenshots/home.png" width="440" alt="Arzi case file filling in from a spoken Hindi pension complaint" />
  <img src="docs/screenshots/letter.png" width="440" alt="Formal application letter drafted by Arzi, ready to sign" />
</p>

See [docs/wispr-integration.md](docs/wispr-integration.md) for our voice-built workflow and helper dictation guide.

---

## 🚀 Quick start

### Run with Docker (recommended)

```bash
git clone https://github.com/Dhayananth13/Arzi.git
cd Arzi
docker compose up --build
```

Open **http://localhost:3000**. Arzi starts cleanly with **no `.env` file and no API keys** — tap **▶ Demo** to run the full pension case offline.

### Turn on live voice

```bash
cp .env.example .env
# Add your GEMINI_API_KEY in .env
docker compose up --build
```

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `GEMINI_API_KEY` | For live transcription, drafting & TTS | — | Google Gemini API key (server-side only, never exposed to browser). |
| `GEMINI_MODEL` | No | `gemini-3.5-flash-lite` | Primary Gemini model (automatic fallback to `gemini-4-hydrogen`; transcription uses `gemini-3.5-transcribe`; TTS uses `gemini-3.8-flash-lite-tts`). |
| `PORT` | No | `3000` | Port `server.js` listens on (`0.0.0.0`). |

### Run without Docker

Requires Node.js 20+:

```bash
npm install
npm run build
npm start
```

For hot development with Vite middleware on port 3000, run `npm run dev`.

---

## 🗂️ Project structure

```text
.
├── server.js                        # Hardened Express server (/api/health, /api/gemini, /api/tts, /api/pdf, rate limiting, security headers)
├── index.html                       # Entry HTML with Space Grotesk + Google Noto Indic/Urdu fonts + PWA manifest
├── package.json                     # Dependencies (express, @google/genai, pdfkit, dotenv) and npm scripts
├── tsconfig.json                    # Strict TypeScript configuration (strict, noUnusedLocals, noUnusedParameters)
├── vite.config.ts                   # Vite build config with vendor chunk splitting
├── Dockerfile                       # Multi-stage Node 20 Alpine build with Noto fonts, non-root user, and HEALTHCHECK
├── docker-compose.yml               # Maps 3000:3000 with clean env defaults
├── SECURITY.md                      # Privacy-by-design and application security policy
├── .github/workflows/ci.yml         # Runs npm run lint, npm test, and docker compose up smoke test
├── public/                          # PWA manifest, service worker (sw.js), icons, and media assets
├── test/                            # 12 automated node:test suites (server, security & a11y, grounding, routing, PDF, Saral, voice, follow-ups)
├── docs/                            # Architecture diagrams, testing guide, Wispr Flow guide, screenshots
└── src/
    ├── main.tsx                     # ErrorBoundary root + lazy SelfTestRunner + service worker registration
    ├── App.tsx                      # Voice state machine (Tap & Hands-free), Saral mode, Gemini orchestration, skip link, lang sync
    ├── types.ts                     # Shared TypeScript interfaces for cases, 13 languages, 12 petition types, settings
    ├── index.css                    # Warm-paper dot-grid theme, Saral 125% mode, :focus-visible, reduced-motion, print CSS
    ├── hooks/
    │   ├── useAccessibleDialog.ts   # WCAG 2.1 AA focus trap, Escape handling, and focus restoration
    │   └── usePWAInstall.ts         # Installable PWA prompt hook
    ├── data/
    │   ├── officeRouting.ts         # Single-file petition type × state routing table (KA, TN, BR, UP + generic CSC fallback)
    │   └── demoScript.ts            # Offline scripted Hindi pension petition walkthrough
    ├── utils/
    │   ├── letterGrounding.js       # Server & client zero-hallucination factuality verifier
    │   ├── pdfGenerator.js          # Embedded Google Noto font A4 PDF engine with in-memory font buffer caching
    │   ├── letterLanguage.ts        # State-to-official-language resolver and central-petition English rules
    │   ├── caseEngine.ts            # Field extraction, applicant disambiguation, localized summaries
    │   ├── audio.ts                 # Adaptive RMS VAD silence detector + 16 kHz mono WAV capture
    │   ├── speech.ts                # Gemini TTS, browser SpeechRecognition, wake-word listener, vocabulary hints
    │   ├── voiceCommands.ts         # Multilingual ready-letter & stop commands + mic state labels
    │   ├── saralMode.ts             # Elderly/low-literacy single-question & confirmation workflow
    │   ├── submissionGuide.ts       # State-specific submission guidance & voice checklist
    │   ├── applications.ts          # On-device saved applications & 30-day RTI Section 19(1) follow-ups
    │   ├── templates.ts             # Offline template fallback across 12 petition types
    │   ├── effortTracker.ts         # Time, tap, and voice-turn efficiency summary
    │   ├── feedbackLog.ts           # Privacy-safe spoken feedback log & CSV export
    │   └── wav.js                   # 16-bit PCM RIFF/WAVE encoder
    └── components/
        ├── ErrorBoundary.tsx        # Accessible crash-recovery boundary
        ├── Header.tsx               # Navigation, Demo, My applications, Install PWA, Settings
        ├── ConversationPanel.tsx    # 13-language selector, Tap/Hands-free mic indicator, Saral toggle, Flow-ready input
        ├── CaseCard.tsx             # Case file, routing transparency ("Under the hood"), fields, rubber stamp
        ├── LetterCard.tsx           # State/English/13-script toggle, editable letter, [blanks], voice-edit, Noto PDF, WhatsApp
        ├── WhereToSubmitCard.tsx    # State-specific office, portal link, required documents, voice checklist
        ├── ApplicationsDrawer.tsx   # Saved applications & 30-day RTI / escalation follow-up triggers
        ├── SettingsModal.tsx        # Speech engine, default letter language, TTS toggle, model config
        ├── PetitionTypesModal.tsx   # Reference table of all 12 supported petition types
        ├── ShowcaseSections.tsx     # Hero, How it works, Why voice & CSC impact, Wispr Flow section
        ├── FeedbackLogView.tsx      # Lazy-loaded privacy-safe feedback CSV table
        └── SelfTestRunner.tsx       # Lazy-loaded in-browser diagnostic suite at /?selftest=1
```

---

## 🧪 Testing

Run strict TypeScript checks, production build, and all 12 automated test suites:

```bash
npm run lint
npm test
```

The `node:test` suite (`test/*.test.js`) verifies:
- **Server & API smoke tests** (`test/server.test.js`): Clean boot with zero keys, placeholder-key handling, `/api/health`, `/api/assets-manifest`, `/api/system-prompt`, PWA assets, WAV PCM header, and config invariants.
- **Security & accessibility tests** (`test/securityAndA11y.test.js`): Hardened HTTP headers, `X-Powered-By` removal, sliding-window `429` rate limiting with `Retry-After`, strict mode/audio/language input validation, zero unsafe DOM injection, strict `tsconfig`, `ErrorBoundary`, skip link, reduced motion, and modal focus traps.
- **Factuality grounding** (`test/letterGrounding.test.js`): Unverified visits, dates, amounts, and claims are stripped and replaced with `[bracketed placeholders]`.
- **State-specific routing** (`test/officeRouting.test.js`): All 12 petition types × Karnataka, Tamil Nadu, Bihar, Uttar Pradesh + generic CSC fallback + taluk/block follow-up logic.
- **Embedded Noto PDFs** (`test/pdfGenerator.test.js`): OpenType glyph shaping and zero `.notdef` boxes across Tamil, Kannada, Devanagari, Telugu, Bengali, Malayalam, Gujarati, Punjabi, Odia, Urdu, and mixed Latin IDs.
- **Voice, Saral, Language, Submission, Effort & Follow-ups** (`test/voiceConversation.test.js`, `test/letterLanguage.test.js`, `test/saralMode.test.js`, `test/submissionGuide.test.js`, `test/followUp.test.js`, `test/effortTracker.test.js`, `test/feedbackLog.test.js`).

GitHub Actions (`.github/workflows/ci.yml`) runs `npm run lint`, `npm test`, and a full `docker compose up -d --build` check on every push and pull request. You can also open `http://localhost:3000/?selftest=1` in a browser to run the in-browser diagnostic suite. See [docs/testing.md](docs/testing.md).

---

## 🛡️ Security & privacy

- **Zero server database**: All conversation state, saved applications, and settings remain strictly on the user's device.
- **Server-side API key isolation**: `GEMINI_API_KEY` stays strictly in `server.js` and is never shipped to the browser; client-supplied key headers are ignored.
- **API rate limiting & strict validation**: `/api/gemini`, `/api/tts`, and `/api/pdf` enforce per-IP sliding-window limits, allowlisted modes and language codes, bounded payload sizes, and sanitized 5xx error responses.
- **Hardened HTTP headers**: `X-Powered-By` disabled; `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and `Permissions-Policy` enabled globally.
- **No sensitive numbers & 112 safety**: Prompts forbid requesting full Aadhaar, bank account, card numbers, or OTPs, and direct emergency callers to dial **112**.

See [SECURITY.md](SECURITY.md) for full details.

---

## 🛣️ Roadmap

- [x] Pre-bundled Indian-language TTS voices (`gemini-3.8-flash-lite-tts` with browser fallback)
- [x] 30-day follow-up reminder and First Appeal letter drafting under RTI Act Section 19(1)
- [x] Offline-first PWA caching (`manifest.webmanifest`, `sw.js`, and offline templates)
- [x] Embedded Google Noto font A4 PDF export across all 13 Indian languages & scripts
- [x] State-specific office routing table (Karnataka, Tamil Nadu, Bihar, Uttar Pradesh + CSC verification fallback)
- [ ] Expand state-specific routing data to all 28 states and 8 union territories (single data file contribution)
- [ ] Live streaming captions via Gemini Live audio transcription
- [ ] Direct pre-fill bridges for CPGRAMS and RTI Online portals
- [ ] Common Service Centre (CSC) operator batch mode

---

## 🙌 Built by Team Protocol Pioneers

Built for **India Runs on Voice** (Scaler × Wispr Flow · Track: Civic services).

| Name | Role | GitHub |
| --- | --- | --- |
| Nagarajan R | Team management and build | [@Nagaraj1399](https://github.com/Nagaraj1399) |
| Dhayananth G B | Site designing and build | [@Dhayananth13](https://github.com/Dhayananth13) |
| Basil Ahamed | Build and testing | — |

## 📄 License

[MIT](LICENSE)
