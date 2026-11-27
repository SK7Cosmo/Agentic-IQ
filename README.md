# Agentic IQ

**Learn. Reason. Master Agentic AI.**

> The Socratic Learning Intelligence Studio designed to take engineers from LLM fundamentals to production-grade autonomous multi-agent systems through voice-first reasoning, active misconception diagnosis, and 5-pillar cognitive calibration.

## 🎥 🎥 Watch the demo to see Agentic IQ in action!
[![Walkthrough Video](public/agentic_iq_thumbnail.jpg)](https://youtu.be/ONquY2pq9xw?si=0QhmyStUkEtwBOl_)

---
🌐 **Live Application:** [https://agentic-iq-beta.vercel.app](https://agentic-iq-beta.vercel.app)  
📦 **Repository:** [https://github.com/SK7Cosmo/Agent-IQ](https://github.com/SK7Cosmo/Agent-IQ)

---

## Table of Contents

1. [Overview](#overview)
2. [The Core Problem](#the-core-problem)
3. [The Solution: Socratic Cognitive Calibration](#the-solution-socratic-cognitive-calibration)
4. [Studio Features](#studio-features)
   - [Student Learning Studio](#student-learning-studio)
   - [Instructor Intelligence Center](#instructor-intelligence-center)
5. [6-Stage Learning Atlas](#6-stage-learning-atlas)
6. [Technology Stack](#technology-stack)
7. [System Architecture](#system-architecture)
8. [1-Click Demo Accounts](#1-click-demo-accounts)
9. [5-Minute Demo Walkthrough](#5-minute-demo-walkthrough)
10. [Local Development Setup](#local-development-setup)
11. [Environment Variables](#environment-variables)
12. [Vercel Deployment](#vercel-deployment)
13. [License](#license)

---

## Overview

Traditional learning platforms measure whether engineers can recognize the correct option in a multiple-choice quiz. But designing and debugging **production Agentic AI systems** requires architectural intuition, failure mode anticipation, trade-off reasoning, and execution-loop discipline.

**Agentic IQ** bridges the gap between passive consumption and architectural mastery. Learners explain systems concepts orally or in text, and our **Groq-powered LPU reasoning engine** probes their arguments, extracts flawed mental models, updates a calibrated **5-pillar cognitive fingerprint**, and dynamically adapts their curriculum.

---

## The Core Problem

* **Superficial Knowledge Illusion**: Engineers memorize buzzwords (ReAct, LangGraph, Multi-Agent Swarms, RAG) and pass static quizzes with 80%+ scores while harboring critical misconceptions that fail in production.
* **Passive Consumption**: Reading documentation does not train developers to catch subtle agent execution bugs like non-terminating tool loops, KV-cache context saturation, or prompt injection egress.
* **Faculty Blindspots**: Instructors have no visibility into the class-wide mental models of their cohort until students fail their capstones or production deployments.

---

## The Solution: Socratic Cognitive Calibration

Agentic IQ evaluates **reasoning depth**, not superficial keyword recognition:

1. **Oral / Written Explanation**: Learners articulate system trade-offs using browser-native **Web Speech API** dictation or text.
2. **AI Socratic Evaluation**: Groq LPU inference (`llama-3.3-70b-versatile`) evaluates conceptual coherence, identifies missing edge-cases, and isolates specific misconceptions.
3. **5-Pillar Calibration**: Mastery is updated using a weighted Bayesian formula: 70% oral reasoning weight + 30% diagnostic check weight.
4. **Targeted Adaptation**: The platform surfaces instant spoken audio feedback and schedules spaced repetition drills for flagged misconceptions.

---

## Studio Features

### Student Learning Studio
* **Cognitive Command Center (`/dashboard`)**: Live view of current mastery calibration, active misconception alerts, cognitive archetypes (*e.g., Deliberate Builder, Systems Architect*), and prioritized next-action recommendations.
* **Learning Atlas (`/curriculum/[moduleId]`)**: 6 interactive stages containing 24 comprehensive concepts. Each lesson provides real-world engineering analogies, architecture breakdowns, production code, key takeaways, and **Web Speech API audio narration**.
* **Concept Constellation (`/roadmap`)**: Interactive SVG topological dependency graph modeling prerequisites, mastery status (*Mastered, Proficient, Developing, Beginner*), and interactive concept inspection drawers.
* **Voice Reasoning Studio (`/assessment/diagnostic`)**: Voice-first oral reasoning evaluations where learners debate and justify system architectures to AI evaluators.
* **Socratic AI Tutor (`/tutor`)**: Conversational AI mentor designed to guide learners with Socratic questions rather than revealing direct answers.
* **Spaced Revision Center (`/revisions`)**: Spaced repetition drills that resurface identified misconceptions before they solidify.

### Instructor Intelligence Center
* **Class Analytics & Misconception Radar (`/teacher/dashboard`)**: High-level cohort metrics (average class mastery: 69%), active misconception count, and the **Class-Wide Misconception Radar** tracking flawed mental models across student submissions with 1-click broadcast studio drill capabilities.
* **Student Intelligence Directory (`/teacher/students`)**: Unified 6-learner cohort table with real-time text search, cognitive status filter tabs (*Advanced, On Track, Needs Support*), and non-overlapping horizontal scroll-safe layout.
* **Learner Cognitive Audit (`/teacher/students/[studentId]`)**: Granular audit view for each learner featuring:
  - **5-Pillar Mastery Fingerprint**:
    1. *Conceptual Foundations*
    2. *Implementation Fluency*
    3. *Failure & Self-Correction*
    4. *Trade-off Analysis*
    5. *Tool & Schema Design*
  - Diagnosed misconception cards with severity tags (*High, Medium, Low*).
  - Chronological reasoning trajectory history.

---

## 6-Stage Learning Atlas

The curriculum covers 24 in-depth architectural concepts across 6 progressive stages:

| Stage | Focus Area | Concepts Covered |
| :---: | :--- | :--- |
| **01** | **LLM Foundations** | Tokens & Embeddings, Context Windows & KV-Cache, Attention Mechanism, Hallucinations & Grounding |
| **02** | **Agent Fundamentals** | The ReAct Loop, Structured Tool Calling, Planning & Goal Decomposition, Halting Criteria & Budgeting |
| **03** | **Agent Architecture** | Short & Long-Term Memory, Cyclical State Graphs, Reflection & Metacognition, Self-Correction & Recovery |
| **04** | **Agent Orchestration** | Supervisor & Hierarchical Agents, Multi-Agent Swarms, Broadcast & Consensus Protocols, Task Hand-off & Context Routing |
| **05** | **Production Agents** | Human-in-the-Loop Safeguards, Sandboxing & Tool Security, Observability & Tracing, Reliability & Retry Fallbacks |
| **06** | **Evaluation & Benchmarks** | LLM-as-a-Judge Evaluation, Benchmarks & Agentic Evals, Red-Teaming & Prompt Injections, Continuous Cognitive Profiling |

---

## Technology Stack

| Layer | Technology | Details |
| :--- | :--- | :--- |
| **Framework** | **Next.js 16** (App Router) | Turbopack engine, Partial Prefetching (PPR), Node.js request proxy |
| **Language** | **TypeScript** | Strict type-safety across all routes, models, and components |
| **Styling** | **Tailwind CSS v4** | Custom warm-ivory editorial design system (`bg-warm-ivory`, `electric-indigo`) |
| **AI Inference** | **Groq LPU Cloud** | `openai/gpt-oss-120b` by default for Socratic evaluation |
| **Voice & Audio** | **Web Speech API** | Client-side native SpeechRecognition (dictation) & SpeechSynthesis (narration) |
| **Auth & Database** | **Neon Auth + Neon PostgreSQL** | Email/password sessions, Drizzle, database roles and row-level policies |
| **Icons** | **Lucide React** | Clean studio iconography |
| **Deployment** | **Vercel** | Edge network deployment with automated GitHub CI/CD pipeline |

---

## System Architecture

For in-depth architectural specifications, see [docs/architecture/ARCHITECTURE.md](docs/architecture/ARCHITECTURE.md).

```mermaid
flowchart LR
  Browser["Student and teacher studios"] --> Next["Next.js server components and API routes"]
  Next --> Auth["Neon Auth sessions"]
  Next --> PG["Neon PostgreSQL via Drizzle and the Neon serverless driver"]
  Next --> Groq["Groq evaluation and tutor"]
  Browser --> Speech["Browser Web Speech API"]
```

---

## 1-Click Demo Accounts

The live login page at [https://agentic-iq-beta.vercel.app/login](https://agentic-iq-beta.vercel.app/login) includes **1-Click Demo Access buttons** for immediate evaluation:

| Role | Name | Email | Password | Landing Page |
| :--- | :--- | :--- | :--- | :--- |
| **Student** | Alex Rivera | `student@agenticiq.demo` | `AgenticIQ_Student2026!` | `/dashboard` |
| **Teacher** | Dr. Evelyn Reed | `teacher@agenticiq.demo` | `AgenticIQ_Teacher2026!` | `/teacher/dashboard` |

---

## 5-Minute Demo Walkthrough

1. **Open the Login Portal**  
   Navigate to [https://agentic-iq-beta.vercel.app](https://agentic-iq-beta.vercel.app). Unauthenticated visitors are automatically routed to the Login & Demo selection screen.
2. **Enter the Student Learning Studio**  
   Click **"Student Demo"** (1-click login as Alex Rivera).
3. **Explore the Command Center**  
   Review the active mastery trajectory, diagnosed cognitive archetype, and active misconception alert.
4. **Inspect the Learning Atlas**  
   Click **"Learning Atlas"** in the sidebar. Switch between Stage 01 (*LLM Foundations*) through Stage 06 (*Evaluation & Benchmarks*). Click any concept (*e.g., Tokens & Embeddings*) to review analogy breakdowns and test the Web Speech audio narration.
5. **Explore the Concept Constellation**  
   Click **"Concept Constellation"** in the sidebar to interact with the SVG topological knowledge graph and inspect prerequisite dependencies.
6. **Launch Voice Reasoning Studio**  
   Navigate to **Reasoning Studio** (`/assessment/diagnostic`). Complete the conceptual probe, then click **"Simulate Voice Input"** (or use your microphone) to submit an architectural explanation and watch Groq AI evaluate reasoning depth in real time.
7. **Switch to Instructor Intelligence Center**  
   Click **Sign Out** and click **"Teacher Demo"** (1-click login as Dr. Evelyn Reed).
8. **Audit Cohort Analytics**  
   Review the enrolled 6-learner cohort, class average mastery, and examine the **Misconception Radar**.
9. **Inspect the Student Directory**  
   Click **"Student Directory"** to test real-time search and status filters across all 6 learners.
10. **Run a Learner Cognitive Audit**  
    Click **"Audit"** next to *Alex Rivera* or *Casey Thompson* to inspect their 5-pillar mastery fingerprints and diagnosed misconception history.

---

## Local development

Use Node.js 22 or newer and npm. Create an isolated Neon branch, then follow [Neon operations](docs/NEON_OPERATIONS.md) to configure Neon Auth, apply Drizzle migrations, and grant the runtime role access.

```bash
npm ci
# Copy .env.example to .env.local and fill in the branch values.
npm run db:migrate -- --target-host YOUR_DIRECT_NEON_HOST --apply
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). For the demo buttons, explicitly provision either a new demo branch or the two reserved accounts in an imported dataset. Fresh demo provisioning uses the portable PostgreSQL seed files in `scripts/seeds/`. Historical transfer and rollback procedures are retained in [`archive/supabase/`](archive/supabase/).

For deployment environment setup and required runtime configuration, see [Neon operations](docs/NEON_OPERATIONS.md).

## Environment variables

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Pooled Neon connection using the app runtime role |
| `NEON_AUTH_BASE_URL` | Neon Auth URL for the same branch |
| `NEON_AUTH_COOKIE_SECRET` | Private Auth cookie secret, 32 characters or more |
| `ASSESSMENT_SIGNING_SECRET` | Separate private secret for diagnostic receipts |
| `GROQ_API_KEY` | Enables live Groq evaluation and tutor inference |
| `GROQ_MODEL` | Defaults to `openai/gpt-oss-120b` |
| `GROQ_BASE_URL` | Defaults to `https://api.groq.com/openai/v1` |
| `DATABASE_URL_UNPOOLED` | Direct connection for operator commands |
| `NEON_AUTH_PROVISION_ORIGIN` | Trusted origin for the operator SDK workflow |

See [.env.example](.env.example). Set the runtime variables per environment and keep direct database credentials in the operator shell.

## Verification and deployment

```bash
npm run lint
npx tsc --noEmit
npm test
npm run test:db
npm run build
npx playwright install chromium
npm run test:e2e
```

Playwright opens the local production build by default. Set `E2E_BROWSER_CHANNEL=msedge` to use installed Edge, or install Chromium as shown. Authenticated checks require `E2E_RUN_AUTH=1`, a provisioned isolated Neon branch, and Neon Auth trusted origins. For a local browser run that writes assessment data, also set `E2E_ALLOW_WRITES=1`. Set `E2E_MOCK_GROQ=1` to test with deterministic inference locally. For remote smoke tests, set `E2E_BASE_URL` to the approved preview URL.

See [Neon operations](docs/NEON_OPERATIONS.md) for deployment configuration. Historical transfer results and rollback procedures are retained in [`archive/supabase/`](archive/supabase/).

---

## License

MIT License — Built for the Agentic AI Hackathon 2026.
