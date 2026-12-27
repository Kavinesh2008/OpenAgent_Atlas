# OpenAgent Atlas — MVP Roadmap

> **Goal:** Deliver a specification-compliant, visually polished, portfolio-quality Open Agentic Web platform built by a solo second-year CS student within the competition deadline.  
> **Strategy:** Vertical slices — make Atlas itself spec-compliant early, build the read-only discovery & validation core next, wire live runtime + consent, and polish the multi-agent demo and submission package.

---

## Priority Order

1. **Specification compliance** (read raw MVP Profile 0.3 & exact schemas first)
2. **Publicly accessible agent publishing** (Atlas publishes its own valid manifest, links & network)
3. **Real agent discovery** (fetch & parse live external URLs over HTTPS + CORS)
4. **Capability & interface validation** (deterministic Pass/Warn/Fail checklist)
5. **Genuine communication with independent agents** (Consent Before Contact + BYOK runtime)
6. **Meaningful multi-agent demonstration** (observable cross-site handoff)
7. **Professional user experience & submission deliverables** (clean UI, README, <2 min video)

---

## Phased Implementation Sequence

### Phase 0 — Spec Verification & Raw Schema Lock
**Prompt Target:** Prompt 2
- Clone/inspect the raw `cognizant-ai-labs/agentic-web` files directly:
  - `docs/worldwide_agentic_web_mvp_spec.md` (full text)
  - `examples/marrow_point_pizza_agentified/` (`agent-manifest.json`, `links.json`, `*.network.json`)
  - `docs/agentic_websites.md` (real public agentic sites to seed)
  - `/runtime` browser runtime exports and `docs/otari.md`
- Lock down exact TypeScript interfaces in `src/types/wwaw.ts` and record exact spec version.
- **Exit Criteria:** Zero `[VERIFY BEFORE CODING]` items remain unverified.

### Phase 1 — App Scaffold, Design System & Self-Publishing
**Prompt Targets:** Prompts 3–5
- Initialize React + TypeScript + Vite + Tailwind CSS + React Router (or hash/clean routes).
- Create clean navigation layout (Home, Directory, Inspector, Lab, Publish/Docs).
- Configure `vercel.json` with SPA rewrites and `Access-Control-Allow-Origin: *` for public JSON artifacts.
- Author and publish OpenAgent Atlas's own:
  - `public/agent-manifest.json`
  - `public/links.json`
  - `public/atlas_network.network.json`
- Deploy first live milestone to Vercel.
- **Exit Criteria:** Visiting `/agent-manifest.json` on the live Vercel HTTPS URL returns valid JSON with proper CORS headers.

### Phase 2 — Discovery Engine & MVP Profile 0.3 Validator
**Prompt Targets:** Prompts 6–8
- Implement `src/services/discovery.ts` (URL normalization, HTTPS enforcement, fetch timing, CORS error detection, manifest → network → links resolution).
- Implement `src/services/validator.ts` (pure, unit-tested conformance rules returning Pass / Warn / Fail + remediation hint).
- Build **Directory** page seeded with `src/data/seedAgents.json` + localStorage "Add Agent URL" flow.
- Build **Inspector** page with summary card, validation checklist, raw JSON viewer, and Atlas Self-Check button.
- Write unit tests for URL normalization and validator rules.
- **Exit Criteria:** OpenAgent Atlas validates itself **and** at least one external official example URL live in the browser.

### Phase 3 — Visual Network Graph Explorer
**Prompt Targets:** Prompts 9–10
- Build a clean, lightweight read-only topology viewer showing:
  - Front agent (`front_man`)
  - Internal child agents & tools
  - External peer-network links (`links.json` / peer URLs)
- Clicking any node displays its role, instructions summary, tools, and link target.
- Keep it simple (SVG/CSS layout or lightweight library — avoid heavy graph engines if unnecessary).
- **Exit Criteria:** Any valid discovered `*.network.json` renders clearly with zero layout clutter.

### Phase 4 — Consent Before Contact & Browser Runtime Integration
**Prompt Targets:** Prompts 11–13
- Implement `src/services/consent.ts` (session-scoped origin/action approval state with revoke control).
- Build the reusable **Consent Card** UI showing requesting agent, target origin, requested action, and Approve (session) / Deny buttons.
- Implement `src/services/runtimeAdapter.ts` wrapping the official WWAW browser runtime.
- Add **BYOK / Router Settings Panel** (Otari or OpenAI-compatible endpoint, model name, API key kept strictly in browser memory/sessionStorage with clear privacy warning).
- Build **Single-Agent Playground** with live message panel and expandable execution/tool trace.
- **Exit Criteria:** Visitor can chat with Atlas's agent (or a discovered peer agent) using their own key/router, with consent gating every cross-origin request.

### Phase 5 — Multi-Agent Cross-Site Collaboration Lab
**Prompt Targets:** Prompts 14–16
- Design one concrete, easy-to-understand demo scenario (e.g., *Atlas Concierge* discovers & delegates a specific request to an independent peer agent site, checks result, and summarizes with attribution).
- Show a live step-by-step timeline:
  1. Prompt received by Atlas agent
  2. Peer discovery / `links.json` lookup
  3. **Consent Before Contact** card approved by user
  4. Cross-origin peer agent execution
  5. Verified result synthesized back to user
- Handle failure states gracefully (CORS error, timeout, user denies consent, missing API key).
- **Exit Criteria:** Works end-to-end live on the deployed Vercel URL and can be demonstrated smoothly in under 60 seconds.

### Phase 6 — Polish, Optional Extras & Submission Readiness
**Prompt Targets:** Prompts 17–20
- Responsive polish (desktop + tablet + mobile), accessibility checks, empty/loading/error states.
- *(Optional, only if core is rock-solid)*: Minimal Manifest/CORS Config Generator helper for new developers.
- Run final self-validation, TypeScript check, production build, and core unit tests.
- Write comprehensive `README.md` (with architecture diagram, screenshots, license, live URL, and local setup).
- Record **<2-minute YouTube demo video** following a tight script (Problem → Live Validation → Consent Gate → Multi-Agent Handoff → Conclusion).
- Submit to the Cognizant Open Agentic Web Challenge on Devpost.

---

## Dependencies & Critical Path

```mermaid
flowchart LR
    P0["Phase 0:\nRaw Spec Lock"] --> P1["Phase 1:\nScaffold & Self-Publish"]
    P1 --> P2["Phase 2:\nDiscovery & Validator"]
    P2 --> P3["Phase 3:\nNetwork Graph"]
    P0 --> P4["Phase 4:\nConsent & Runtime"]
    P2 --> P4
    P4 --> P5["Phase 5:\nMulti-Agent Lab"]
    P3 --> P5
    P5 --> P6["Phase 6:\nPolish & Submission"]
```

---

## Risk Register & Mitigation

| Risk | Likelihood | Impact | Mitigation |
| :--- | :--- | :--- | :--- |
| Official spec or runtime API changes or differs from search excerpts | Medium | High | Do Phase 0 directly on raw repo files before writing any app code; isolate protocol details in `types/wwaw.ts` and `runtimeAdapter.ts`. |
| Third-party demo sites lack CORS headers or go offline | High | Medium | Host Atlas's own agent network AND (if needed) a second clean demo peer site on a separate Vercel subdomain/origin to guarantee a live, reliable cross-origin demo. |
| Judges do not want to enter an API key just to view the site | High | High | Make Discovery, Validation, Network Graph, and Inspector work **100% free with zero API key**. Provide a clearly labeled *Read-Only Recorded Trace Preview* fallback alongside the live BYOK playground. |
| Scope creep (databases, auth, crawlers) consumes deadline | Medium | High | Strictly hold MongoDB, auth, and backend servers out of MVP. Ship the vertical slice early. |
| Browser blocks cross-origin calls due to HTTPS/HTTP mixed content | Medium | Medium | Enforce HTTPS URL normalization and show clear diagnostics for `http://` targets. |
