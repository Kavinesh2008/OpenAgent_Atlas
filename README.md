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
npm run typecheck  # Run TypeScript type checking
npm run build      # Typecheck + production build into dist/
npm run preview    # Preview production build at http://localhost:4173
```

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
