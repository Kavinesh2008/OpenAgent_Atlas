# OpenAgent Atlas — Project Blueprint

> **Tagline:** Discover. Verify. Connect. Collaborate.  
> **Challenge:** Cognizant Open Agentic Web Challenge  
> **Repository:** `openAgent_Atlas`  
> **Document Status:** Prompt 1/20 — Specification Analysis & Architecture Blueprint

---

## 1. Executive Summary & Vision

**OpenAgent Atlas** is an open discovery, verification, and interoperability platform for independently published AI agents on the **Worldwide Agentic Web (WWAW)**.

Rather than building another isolated AI chatbot, static directory, or CRUD dashboard, OpenAgent Atlas acts as a **live browser-native workbench and open agentic site** that lets both human visitors and peer agents:

1. **Discover** independently published agentic websites by URL or from a curated open index.
2. **Explore** published `agent-manifest.json`, `links.json`, and declarative network definitions (`*.network.json` / `.hocon`).
3. **Validate** structural conformance, reachability, HTTPS/CORS headers, peer policies, and tool/interface declarations against the official **MVP Profile 0.3** specification.
4. **Test** availability and live interactions directly from the browser using visitor-supplied credentials (BYOK) or compatible routers such as Otari.
5. **Communicate** with compatible, independent cross-origin agents under explicit **Consent Before Contact** guardrails.
6. **Coordinate** multiple independent agents (including OpenAgent Atlas's own published agent network and at least one peer agent) to complete a practical, observable task.

---

## 2. Official Resources Studied & Verification Transparency

The analysis in this blueprint is grounded in the official resources retrieved via web search indexing:

| Resource | URL | Status |
| :--- | :--- | :--- |
| Main Repository | `https://github.com/cognizant-ai-labs/agentic-web` | Summarized via public GitHub indexing |
| Official MVP Specification (Profile 0.3) | `https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md` | Key sections & RFC 2119 rules verified via search |
| Official Website | `https://worldwideagenticweb.org/` | Overview & challenge link verified via search |

> [!IMPORTANT]
> **Direct Full-Text Access Limitation:** This planning environment did not have direct raw HTTP access to fetch the complete unindexed line-by-line contents of `worldwide_agentic_web_mvp_spec.md`, `agent-manifest.json` example schemas, `links.json` examples, or the `/runtime` JS bundle source. All requirements marked **Verified** are backed by indexed excerpts from the official repository and challenge pages. Exact nested JSON field names, runtime ES module import paths, and exact numeric limits are explicitly marked **Verify Directly Before Coding** in [TECHNICAL_REQUIREMENTS.md](./TECHNICAL_REQUIREMENTS.md). **No specification fields or endpoints have been fabricated.**

---

## 3. Recommended System Architecture

OpenAgent Atlas should follow a **Browser-First, Static-First, Spec-Native** architecture. This aligns directly with the Worldwide Agentic Web philosophy: standard HTTPS, CORS, data-only JSON artifacts, and client-side execution with no mandatory central registry or heavyweight backend server.

### 3.1 Architecture Diagram

```mermaid
flowchart TB
    User["Human Visitor / Judge"]
    ExtAgent["External Agentic Website\n(Independent Domain + CORS)"]

    subgraph Vercel["OpenAgent Atlas (Static SPA on Vercel + HTTPS + CORS)"]
        UI["React + TypeScript + Tailwind UI\n(Explorer, Validator, Studio, Multi-Agent Lab)"]
        Manifest["Public Spec Artifacts\n/agent-manifest.json\n/links.json\n/*.network.json"]
        Discovery["Discovery & Validator Engine\n(Fetch, Parse, Conformance Checks)"]
        Runtime["WWAW Browser Runtime Adapter\n(MVP Profile 0.3 + Consent Manager)"]
        State["Client State & Local Storage\n(Session Approvals, BYOK Keys, Saved URLs)"]
    end

    LLM["Visitor-Selected LLM Gateway\n(e.g., Otari / OpenAI-compatible Endpoint)"]

    User --> UI
    UI --> Discovery
    UI --> Runtime
    UI --> State
    Discovery -->|"HTTPS + CORS GET\n(agent-manifest.json, network, links)"| ExtAgent
    Discovery -->|"Self-Test GET"| Manifest
    Runtime -->|"Consent Card -> Approved Peer Call"| ExtAgent
    Runtime -->|"Direct Browser Inference\n(Visitor API Key / Router)"| LLM
```

### 3.2 Technology Stack Decisions

| Technology | Decision | Rationale |
| :--- | :--- | :--- |
| **React + TypeScript + Vite** | **Use (Core)** | Fast developer experience, strong typing for spec schemas and validation results, clean SPA deployment. |
| **Tailwind CSS** | **Use (Core)** | Rapid, consistent, responsive UI styling without heavy component-library overhead. |
| **Official WWAW Browser Runtime** | **Use (Core)** | Guarantees genuine MVP Profile 0.3 compliance rather than a custom mock protocol. Wrap behind a thin TypeScript adapter (`src/services/runtimeAdapter.ts`). |
| **Vercel (Static Hosting)** | **Use (Core)** | Zero-cost HTTPS hosting, instant preview deploys for every PR/commit, and easy `vercel.json` CORS response headers for public JSON artifacts. |
| **Browser `localStorage` / `sessionStorage`** | **Use (Core)** | Stores visitor-added agent URLs, BYOK API keys (never sent to any Atlas server), and session-scoped consent approvals. |
| **Node.js + Express** | **Defer / Optional Only** | Not required for MVP if all target agents serve proper CORS headers. Introduce a *minimal* serverless proxy function (e.g., Vercel Function) **only** if we need non-CORS diagnostic probing (e.g., inspecting raw HTTP status/headers for a misconfigured external URL). Never proxy visitor LLM keys through a backend. |
| **MongoDB** | **Do NOT Use in MVP** | Unnecessary complexity, cost, auth surface, and maintenance. A curated `src/data/seedAgents.json` (sourced from the official `agentic_websites.md` list + Atlas itself) plus browser `localStorage` completely covers MVP needs. |

### 3.3 Major Component Responsibilities

1. **Public Agentic Artifacts (`public/`)**: Makes OpenAgent Atlas *itself* a conforming, discoverable open agentic website (publishing `agent-manifest.json`, `links.json`, and its own compiled `*.network.json` plus CORS headers via `vercel.json`).
2. **Discovery Service (`src/services/discovery.ts`)**: Normalizes user-entered URLs, checks HTTPS, fetches `agent-manifest.json`, resolves referenced network definitions and `links.json`, and records response latency and CORS visibility.
3. **Validation Engine (`src/services/validator.ts`)**: Runs a deterministic, explainable checklist of spec conformance checks (reachability, JSON validity, required top-level metadata, front agent presence, network graph integrity, link/peer policy checks, CORS readiness) with clear Pass / Warn / Fail statuses and actionable fix hints.
4. **Consent Manager (`src/services/consent.ts`)**: Enforces **Consent Before Contact** (§3.2). Before any third-party manifest fetch, peer-network discovery, or cross-origin tool call executes during agent runtime, surfaces an explicit consent card showing target origin, purpose, and session scope.
5. **Browser Runtime Adapter (`src/services/runtimeAdapter.ts`)**: Bridges the React UI with the official `cognizant-ai-labs/agentic-web` browser runtime, injecting visitor-selected router/LLM configuration (e.g., Otari or OpenAI-compatible BYOK endpoint) and enforcing step limits and trace logging.
6. **Multi-Agent Lab (`src/features/lab/`)**: Demonstrates genuine cross-origin interoperability by coordinating OpenAgent Atlas's own orchestrator/concierge agent with at least one independently hosted conforming peer agent (and/or local example network), visualizing every consent gate, handoff, and response.

---

## 4. Proposed Folder Structure

```text
OpenAgent_Atlas/
├── docs/
│   ├── PROJECT_BLUEPRINT.md          # This document
│   ├── TECHNICAL_REQUIREMENTS.md     # Verified spec analysis & validation rules
│   ├── MVP_ROADMAP.md                # Sequenced implementation plan (Prompts 2–20)
│   └── DEMO_GUIDE.md                 # (Future) Judge walkthrough & video script
├── public/
│   ├── agent-manifest.json           # Atlas's own public WWAW manifest
│   ├── links.json                    # Atlas's peer-network link bindings
│   ├── atlas_network.network.json    # Compiled data-only agent network definition
│   └── hocon/                        # (Optional) Source HOCON files before compilation
│       └── atlas_network.hocon
├── src/
│   ├── components/                   # Reusable UI components
│   │   ├── layout/                   # Navbar, Footer, PageShell
│   │   ├── common/                   # StatusBadge, JsonViewer, CopyButton, EmptyState
│   │   └── consent/                  # ConsentCard / ApprovalModal (Consent Before Contact)
│   ├── features/
│   │   ├── home/                     # Landing & overview ("Discover. Verify. Connect. Collaborate.")
│   │   ├── directory/                # Curated + user-saved agent explorer
│   │   ├── inspector/                # Live URL validator & manifest/network/links inspector
│   │   ├── graph/                    # Read-only agent network & peer topology viewer
│   │   ├── playground/               # Single-agent BYOK live chat & trace panel
│   │   └── lab/                      # Multi-agent cross-site collaboration demo
│   ├── services/
│   │   ├── discovery.ts              # Fetching & resolving manifest/network/links URLs
│   │   ├── validator.ts              # MVP Profile 0.3 rule-based validator
│   │   ├── consent.ts                # Session-scoped origin/action approval store
│   │   ├── runtimeAdapter.ts         # Thin wrapper around official WWAW browser runtime
│   │   └── storage.ts                # Safe localStorage/sessionStorage helpers
│   ├── data/
│   │   └── seedAgents.json           # Curated conforming public agent sites (official examples)
│   ├── types/
│   │   └── wwaw.ts                   # TypeScript interfaces (updated after full raw spec check)
│   ├── App.tsx
│   ├── main.tsx
│   └── index.css
├── tests/                            # Unit tests for validator, URL normalization, consent
├── vercel.json                       # SPA rewrites + CORS headers for public JSON artifacts
├── package.json
├── tsconfig.json
└── vite.config.ts
```

---

## 5. Key Design Principles for Success

- **Eat Our Own Dog Food:** OpenAgent Atlas must pass its *own* validator and be discoverable by other WWAW runtimes.
- **Honest Validation Over False Confidence:** Clearly distinguish between checks verified directly against the official MVP Profile 0.3 spec, heuristic/best-practice checks, and checks blocked by browser CORS rules.
- **Zero Server-Side Secrets:** Never ask users to paste API keys into a backend. All LLM inference goes directly from the visitor's browser to their chosen gateway (e.g., Otari).
- **Observable Interoperability:** Judges have under 2 minutes to watch the demo video. Make cross-origin discovery, consent approval, peer-agent invocation, and failure states visually unmistakable.
- **Lean Solo-Student Scope:** Prefer clean static TypeScript modules and well-crafted UI over databases, user accounts, or microservices.
