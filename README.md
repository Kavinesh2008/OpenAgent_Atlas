# OpenAgent Atlas

> **Discover. Verify. Connect. Collaborate.**  
> An open discovery, verification, and interoperability platform for independently published AI agents on the **Worldwide Agentic Web (MVP Profile 0.3)**.

Built for the **Cognizant Open Agentic Web Challenge**.

## Architecture

OpenAgent Atlas follows a **Browser-First, Static-First, Spec-Native** architecture aligned with `cognizant-ai-labs/agentic-web`:

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, React Router, Lucide Icons.
- **Hosting & CORS:** Static SPA deployed on Vercel with `vercel.json` CORS headers for public JSON artifacts (`agent-manifest.json`, `links.json`, `*.network.json`).
- **Storage:** Client-side `localStorage` / `sessionStorage` only (no backend database / MongoDB needed for MVP).
- **Backend:** None required for MVP. Visitor LLM credentials (BYOK) stay strictly in the browser and never touch an Atlas server.

See the planning docs for details:
- [docs/PROJECT_BLUEPRINT.md](./docs/PROJECT_BLUEPRINT.md)
- [docs/TECHNICAL_REQUIREMENTS.md](./docs/TECHNICAL_REQUIREMENTS.md)
- [docs/MVP_ROADMAP.md](./docs/MVP_ROADMAP.md)

## Getting Started

### Prerequisites
- Node.js 20+ (tested on v24.16.0)
- npm 10+

### Installation
```bash
npm install
```

### Environment Configuration
Copy `.env.example` to `.env.local` if you want to override defaults:
```bash
cp .env.example .env.local
```

### Development Commands
```bash
npm run dev        # Start Vite dev server at http://localhost:5173
npm test           # Run automated publishing & tool validation tests
npm run typecheck  # Run TypeScript type checking
npm run build      # Typecheck + production build into dist/
npm run preview    # Preview production build at http://localhost:4173
```

## Published Agent Foundation (MVP Profile 0.3)

OpenAgent Atlas itself publishes a conforming static agentic site under `public/`:

| Artifact | Path | Purpose |
| :--- | :--- | :--- |
| Site Manifest | `/agent-manifest.json` | Declares `event_planner`, `front_man`, router hints, peer policy (`closed`), linking exports, and local site actions. |
| Network Definition | `/event_planner.network.json` | Resolved data-only Neuro SAN JSON graph with `event_planner_assistant`, `budget_estimator`, `timeline_builder`, and tool refs. |
| Peer Link Map | `/links.json` | Version 1 publisher-owned peer-network link map for `event_planner`. |
| Local Site Actions | `/site-actions.js` | ES module implementing `calculate_event_budget`, `generate_event_schedule`, and `generate_event_checklist`. |

### Event Planning Agent Capabilities
- **Network ID:** `event_planner` (front agent: `event_planner_assistant`)
- **Event types:** `hackathon`, `workshop`, `conference`, `meetup`, `celebration`
- **Validated tools:**
  1. `calculate_event_budget` — itemized USD estimate (venue, catering, AV/logistics, decor, contingency buffer, cost per guest).
  2. `generate_event_schedule` — time-blocked run-of-show schedule from a 24-hour `HH:MM` start time and duration.
  3. `generate_event_checklist` — countdown preparation checklist scaled to days until the event.
- **Honest boundaries:** Estimates are deterministic planning baselines, not vendor quotes; this agent does not book venues, send emails, or claim external agent calls.

### Testing the Agent
- **In the UI:** Open `/docs` (**Agent & Docs**) in the running app. Run sample queries directly in **Local Tools Mode** (no API key required) or toggle **BYOK Live LLM Mode** with any OpenAI-compatible router (such as `https://api.otari.ai/api/v1`). Visitor API keys stay strictly in browser memory.
- **Automated validation:** Run `npm test` to verify manifest structure, resolved network integrity, `links.json`, and action tool validation/error handling.

### Public Deployment
Deploying to **Vercel** serves `public/*` at the HTTPS origin root while `vercel.json` attaches `Access-Control-Allow-Origin: *` headers to `/agent-manifest.json`, `/links.json`, `/*.network.json`, and `/site-actions.js` and excludes them from SPA fallback rewrites. A peer runtime resolves `<origin>/event_planner` by fetching `<origin>/agent-manifest.json`.

## Agent Discovery & Registry (MVP Profile 0.3 §3.2)

OpenAgent Atlas discovers independently published agentic sites directly in the browser on `/directory` (`src/services/discovery.ts` + `src/services/registry.ts`):

- **Supported inputs:** Site base URL (`https://site.example/`), manifest URL (`https://site.example/agent-manifest.json`), peer-network URL (`https://site.example/network_name`), or direct `*.network.json` URL.
- **Extracted fields:** Agent name/brand, network ID, `front_man`, description, advertised capabilities (internal agents, local site actions, MCP tool URLs, external peer references, tags, `sample_queries`), interface info (manifest/network/links URLs, `peer_policy`, `allowed_peers`, deployment mode, router hint, latency), and discovery timestamp.
- **Separation of discovery vs. verification:** Discovered entries are stored in `localStorage` (`openagent_atlas_registry_v1`) with `verificationStatus: "unverified"`. Discovery never implies trust or full spec conformance.
- **Error handling:** Enforces HTTPS (allowing loopback HTTP for local development), applies an `AbortController` timeout (`8000ms`), and reports typed error codes (`INVALID_URL`, `INSECURE_PROTOCOL`, `TIMEOUT`, `NETWORK_OR_CORS_ERROR`, `HTTP_ERROR`, `INVALID_JSON`, `MALFORMED_MANIFEST`, `NETWORK_NOT_FOUND`, `MALFORMED_NETWORK`). Untrusted descriptions are parsed strictly as data.
- **Tested public peers:** Verified HTTP 200 + `Access-Control-Allow-Origin: *` against `https://montbaga.github.io/agent-customs/agent-manifest.json`, `https://shutdown-clerk.pages.dev/agent-manifest.json`, and `https://fintruth-peer.vercel.app/agent-manifest.json`.

## Agent Verification System (MVP Profile 0.3)

OpenAgent Atlas includes a complete browser-native technical verification dashboard at `/inspector` (`src/services/verification.ts`, `src/services/verificationStore.ts`, `src/pages/InspectorPage.tsx`).

- **Four separate verification dimensions:**
  1. **Description Validity** — validates `agent-manifest.json` (`networks`, `name`, `front_man`, `hocon`, `brand`, `llm_router`, `peer_policy`, `allowed_peers`) and resolved data-only network JSON (no `${...}` substitutions or `include` directives, unique tool names, `front_man` existence, valid tool/MCP/peer refs, `max_steps` bounds).
  2. **Endpoint Availability** — probes `agent-manifest.json`, network JSON, optional `links.json`, and declared `site-actions.js` with `AbortController` timeouts (`8000ms`), capturing HTTP status, latency, `content-type`, CORS header exposure, and JSON/JS format validity.
  3. **Interface Compatibility** — checks `actions.agentTools` ↔ network toolbox alignment, `peer_policy` ↔ `allowed_peers` consistency, `linking.exports` alignment, and `Access-Control-Allow-Origin` visibility.
  4. **Safe Capability Tests** — executes non-destructive read-only tests against same-origin `site-actions.js` handlers only. Cross-origin remote actions, MCP servers, and peer networks are honestly marked `untested` (never auto-executed without visitor consent).
- **Status labels:** `Validated`, `Partially validated`, `Unavailable`, `Invalid`, `Not tested`.
- **Scoring formula:** `Dimension score = round((passed / (passed + warnings + failed)) * 100)` (excluding `untested`). `Overall score = average of scored dimensions`.
- **Security protections:** `validateSafeVerificationUrl()` enforces SSRF protections blocking cloud metadata hosts (`169.254.169.254`, `metadata.google.internal`), private IPv4 ranges (`10.x`, `172.16–31.x`, `192.168.x`), non-HTTP(S) schemes, non-loopback HTTP, and loopback hosts outside local dev.
- **Identity disclaimer:** Technical validation is strictly distinct from cryptographic identity verification or publisher trust.
- **Persistence:** Verification reports are saved separately in `localStorage` under `openagent_atlas_verifications_v1` so discovery never implies verification.

## Project Structure

```text
OpenAgent_Atlas/
├── docs/                  # Blueprint, technical requirements, MVP roadmap
├── src/
│   ├── components/
│   │   ├── common/        # ErrorBoundary and shared UI helpers
│   │   └── layout/        # Navbar, Footer, PageShell
│   ├── config/            # Typed environment configuration
│   ├── pages/             # Route-level pages (Home, placeholders)
│   ├── services/          # Storage helpers (discovery/validator/runtime coming next)
│   ├── types/             # Starter TypeScript interfaces for WWAW MVP Profile 0.3
│   ├── App.tsx            # Router + ErrorBoundary
│   ├── main.tsx           # React entry point
│   └── index.css          # Tailwind v4 entry
├── index.html
├── vercel.json            # SPA rewrites + CORS headers for public agent JSON
├── vite.config.ts
├── tsconfig.json
└── package.json
```

## Roadmap Status
- [x] **Prompt 1:** Specification analysis, architecture blueprint, MVP roadmap
- [x] **Prompt 2:** Project setup, TypeScript/Vite/Tailwind foundation, routing, layout, README
- [ ] **Next:** Verify raw `agentic-web` spec schemas & self-publish OpenAgent Atlas artifacts (`public/agent-manifest.json`, `links.json`, `*.network.json`)
