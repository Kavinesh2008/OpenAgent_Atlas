# OpenAgent Atlas — Technical Requirements & Spec Analysis

> **Spec Target:** Minimum Viable Specification for a Worldwide Agentic Web (**MVP Profile 0.3**)  
> **Source Repository:** `https://github.com/cognizant-ai-labs/agentic-web`  
> **Spec Path:** `docs/worldwide_agentic_web_mvp_spec.md`

---

## 1. Conformance Keywords & Evidence Status

The official MVP Profile 0.3 specification uses **RFC 2119** and **RFC 8174** requirement keywords (`MUST`, `MUST NOT`, `SHOULD`, `SHOULD NOT`, `MAY`).

Because this planning session relied on web-search-indexed excerpts of the GitHub repository rather than a raw full-file download, every requirement below is tagged with its verification status:

- **`[VERIFIED]`** — Confirmed from official `cognizant-ai-labs/agentic-web` or Devpost/WWAW challenge pages.
- **`[VERIFY BEFORE CODING]`** — Concept is verified, but exact JSON property names, exact file paths, or exact runtime API signatures must be read verbatim from the raw GitHub repository before implementing `src/types/wwaw.ts` and `src/services/runtimeAdapter.ts`.

---

## 2. Challenge Requirements Analysis

### A. Required Website Functionality
- **`[VERIFIED]`** Must be a working, publicly accessible open agentic website built using standard open web technologies (HTML, CSS, JS/TS, JSON, HTTPS).
- **`[VERIFIED]`** Must provide an interactive UI allowing visitors to interact with the agent network, inspect/manage configuration, and supply their own LLM router/credentials (BYOK).
- **`[VERIFIED]`** Must help agents/users discover, communicate, trust, or collaborate across independent platforms.

### B. Required Agent Network Description & JSON Format
- **`[VERIFIED]`** **`agent-manifest.json`**: Public, machine-readable index file published by an agent-enabled site. Identifies published agent networks (including `front_man`/primary agent and resolved network definition path), site metadata/sample queries, default inference settings, and peer-policy metadata.
- **`[VERIFIED]`** **Data-Only Network Definition (`*.network.json` / `.hocon`)**: Canonical agent network representation follows the Neuro SAN HOCON/JSON declarative graph format — defining agents, `instructions`, `tools` (other agents, APIs, or peer network URLs), and `llm_config`. (Note: `coded_tools` in Neuro SAN represent programmatic tools outside pure LLM generation.)
- **`[VERIFIED]`** **`links.json`**: Public data-only mapping file linking named peer-network slots to external/partner agent sites. Publisher owns defaults in `links.json`; runtime overrides (e.g., `onLinkRequired`) are caller-scoped.
- **`[VERIFY BEFORE CODING]`** Exact JSON Schema keys, required vs. optional properties, version field name, and exact peer-policy enum values (indexed snippets mention concepts like `closed` / explicit mapping / open).

### C. Browser Runtime Requirements
- **`[VERIFIED]`** Agents execute client-side inside a standard web browser via JavaScript modules — **no mandatory server-side agent runtime** and **no central registry**.
- **`[VERIFIED]`** A conforming runtime **MUST** be able to retrieve and instantiate the declarative network definition identified by a peer-network URL without downloading or executing arbitrary untrusted publisher code.
- **`[VERIFIED]`** Supports visitor-selected LLM providers/routers (e.g., **Otari**, an OpenAI-compatible gateway) and user-supplied API keys (BYOK) so site hosts do not have to fund visitor inference.
- **`[VERIFIED]`** Enforces runtime guardrails including step limitations and cross-origin safety boundaries.
- **`[VERIFY BEFORE CODING]`** Exact ES module URL/package path and constructor/callback signatures (e.g., `onLinkRequired`, consent hook signature, streaming/trace event shapes) in the official `/runtime` directory.

### D. Agent Discovery & Communication Requirements
- **`[VERIFIED]`** Discovery uses ordinary HTTPS URLs pointing to an agentic site/folder serving `agent-manifest.json`.
- **`[VERIFIED]`** Inter-site communication loads peer agent networks cross-origin using standard browser `fetch` and **CORS** headers.
- **`[VERIFIED]`** Uses standard web technologies including JSON Schema and Model Context Protocol (**MCP / WebMCP**) patterns where applicable.
- **`[VERIFY BEFORE CODING]`** Whether `/.well-known/agent.json` or `<link rel="...">` HTML discovery tags are also referenced in MVP Profile 0.3, or only folder-relative `agent-manifest.json`.

### E. User / Agent Interaction Requirements (Privacy & Safety)
- **`[VERIFIED]`** **Consent Before Contact (§3.2):** The runtime enforces explicit visitor approval via a consent card *before* any third-party manifest fetch, peer-network discovery, or cross-origin MCP tool call.
- **`[VERIFIED]`** Approved consent scopes are remembered for the session/page context.
- **`[VERIFIED]`** Visitors retain control over which sites are contacted, which LLM router/credentials are used, and which peer link overrides are applied.

### F. Hosting & Public Accessibility Requirements
- **`[VERIFIED]`** Hosted on ordinary HTTPS static hosting (e.g., Vercel, GitHub Pages, Netlify).
- **`[VERIFIED]`** Cross-origin artifacts (`agent-manifest.json`, `*.network.json`, `links.json`) **MUST** be published with appropriate CORS headers (e.g., `Access-Control-Allow-Origin: *` for public read-only GET artifacts).
- **`[VERIFIED]`** Live, publicly accessible URL required for challenge submission.

### G. Open-Source & Submission Requirements
- **`[VERIFIED]`** All code and reusable components must be **open-source**.
- **`[VERIFIED]`** Devpost submission deliverables include:
  1. Live, publicly accessible URL.
  2. Clear project description and documentation.
  3. Screenshots.
  4. Public YouTube **demonstration video under 2 minutes** showcasing the agentic workflow.
- **`[VERIFY BEFORE CODING]`** Exact competition deadline, license preference, and judging criteria weights on Devpost.

---

## 3. Technical Interpretation (How Everything Fits Together)

| Question | Answer |
| :--- | :--- |
| **How is an agent published?** | A developer creates a data-only network definition (`*.hocon` compiled to `*.network.json`), declares it in `agent-manifest.json` (plus optional `links.json`), serves those static files over HTTPS with CORS headers, and embeds or links a WWAW-compatible browser runtime UI. |
| **How does another site or agent discover it?** | Given a site URL (from a user, link, or `links.json`), the caller requests `agent-manifest.json` over HTTPS, reads the advertised network entries and peer policies, and fetches the referenced `*.network.json` file. |
| **How are capabilities understood?** | From declarative metadata inside `agent-manifest.json` (names, descriptions, sample queries, `front_man` entry point) and agent definitions inside `*.network.json` (`instructions`, `tools`, peer links, and tool schemas). |
| **How do agents communicate?** | Inside the visitor's browser session. The calling agent invokes a peer-network URL as a tool; after **Consent Before Contact** approval, the browser runtime fetches the peer's manifest/network and executes its sub-graph using the visitor's approved LLM router. |
| **How is interoperability demonstrated?** | OpenAgent Atlas discovers an *independent* conforming agentic site (such as an official example like `marrow_point_pizza_agentified` or a community site from `docs/agentic_websites.md`), validates its artifacts, prompts the user for consent, and delegates a subtask to that peer agent while displaying the live execution trace. |

---

## 4. Security, Validation & Compatibility Challenges

1. **CORS Blocking:** External sites that omit `Access-Control-Allow-Origin` headers cannot be fetched directly by browser JavaScript.
   - *Mitigation:* Detect network/CORS failure distinctly in the validator and explain the exact header fix (`Access-Control-Allow-Origin: *`).
2. **Untrusted Third-Party Instructions (Prompt Injection):** A malicious remote `*.network.json` could embed prompt-injection instructions telling an agent to exfiltrate data or call unintended peers.
   - *Mitigation:* Display remote `instructions` and referenced peer URLs clearly during inspection; always enforce Consent Before Contact before any new origin is contacted; never auto-trust remote origins.
3. **API Key Exposure (BYOK Safety):** Visitors enter sensitive API keys in the browser.
   - *Mitigation:* Keep keys strictly in memory or opt-in `sessionStorage`/`localStorage`; never send them to any Atlas backend or log them in traces. Warn users to use low-spend/scoped keys.
4. **Infinite Delegation / Step Loops:** Peer A calling Peer B calling Peer A could exhaust LLM tokens.
   - *Mitigation:* Enforce maximum delegation depth and step limits inside the runtime adapter and allow instant cancellation.
5. **Spec Drift (Profile 0.3 Evolution):** The WWAW spec is actively evolving.
   - *Mitigation:* Centralize all schema parsing and runtime wiring in `src/types/wwaw.ts`, `src/services/validator.ts`, and `src/services/runtimeAdapter.ts` so updates touch only one layer.
6. **Non-Standard Agent Sites:** Some community sites may publish HOCON only (uncompiled) or use slightly different manifest paths.
   - *Mitigation:* Clearly report what was found vs. missing, rather than crashing or silently faking compliance.

---

## 5. Feasibility Matrix

### Mandatory for MVP
- Publicly hosted HTTPS site on Vercel with CORS-enabled `agent-manifest.json`, `links.json`, and `*.network.json` for OpenAgent Atlas itself.
- Curated directory of known public agentic sites (seeded from official `agentic-web` examples/docs) + ability to add custom URLs in `localStorage`.
- Live Manifest & Network Inspector + rule-based MVP Profile 0.3 Validator with actionable Pass/Warn/Fail diagnostics.
- Read-only visual graph of an agent network (agents, tools, and peer links).
- Consent Before Contact UI gate with session-scoped approvals.
- Browser-native single-agent playground (BYOK / Otari-compatible gateway).
- Multi-agent cross-site collaboration demo coordinating Atlas's agent with at least one independent conforming peer agent.
- Clean documentation, open-source README, and <2-minute demo video guide.

### Optional Enhancements (If Time Permits)
- Manifest & `links.json` **Builder/Generator** wizard (exports copy-pasteable JSON + `vercel.json` CORS snippet).
- Shareable validation report URLs (via query params like `/inspect?url=...`).
- Optional tiny Vercel serverless function for **header diagnostics** when browser CORS blocks inspection.
- Side-by-side comparison of two agent networks.

### Postponed (Out of Scope for MVP)
- MongoDB / persistent backend database.
- User accounts, login, OAuth, or API key vaulting.
- Public write-open submission registry / moderation workflow.
- Automated background crawlers or scheduled uptime monitoring.
- Reputation/trust scoring algorithms or enterprise RBAC.
- Hosting server-side LLM inference funded by the platform owner.
