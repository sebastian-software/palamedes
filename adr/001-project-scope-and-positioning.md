# ADR-001: Project Scope and Open Positioning

**Status:** Accepted

**Last updated:** 2027-01-01

Palamedes is a TypeScript i18n foundation with a complete local workflow and an explicit boundary to managed services.

## Decision

Palamedes is open-source i18n tooling for TypeScript applications with one
coherent model from source to runtime.

Its local workflow includes:

- macro-style authoring close to the code
- source transformation and message extraction
- repository-owned source-string-first PO and FCL catalogs
- catalog updates, audits, ICU diagnostics, and completeness gates
- semantic catalog merging and runtime artifact compilation
- one public runtime access model through `getI18n()`
- first-party integrations for supported frontend and server hosts

The product is opinionated about how those concerns fit together:

- `message + context` is the public identity model
- `getI18n()` is the public runtime access model
- `ferrocat` owns catalog and ICU semantics
- the native core owns shared semantic work
- host adapters stay thin and do not invent competing catalog semantics

Host applications and their routers continue to own routing, URL design,
middleware, navigation, redirects, the authoritative locale selection used for
rendering, and hosting. Palamedes provides headless primitives for locale
policies and optional client-side language suggestions (`@palamedes/core/locale`)
plus an opt-in, zero-overhead PO/FCL-driven route segment and MDX slug layer
(`@palamedes/core/routes`, `pmds audit` slug guardrails, and parser-free route
manifests via `palamedes:routes` and `pmds catalog compile --routes-out`). Those
helpers plug into native framework router hooks without framework-specific
router wrappers or owning application routing. Hooks that also run in the
browser bring the manifest into the client bundle; applications that do not opt
in pay zero build or bundle overhead. Applications still own presentation,
persistence timing, redirects, and navigation. Palamedes integrates with
application decisions instead of becoming a route-centric framework.

Palamedes is explicitly not:

- a compatibility-first reimplementation of Lingui
- a route-centric framework for locale negotiation and page-level routing
- a general-purpose replacement for every i18n concern an application may have
- a project that keeps historical migration stages as part of its canonical architecture

Palamedes+ is the planned optional managed layer for translation automation and
collaboration. Palamedes covers the full local open-source workflow without an
account or managed service.

The repository boundary follows that product boundary:

- this repository contains Palamedes OSS, `palamedes.dev`, and technical
  comparison of genuinely open-source client SDKs and frameworks
- the private `palamedes-plus` repository contains the commercial product,
  commercial market research, pricing research, and the future
  `plus.palamedes.dev` site
- hybrid projects are compared here only to the extent that their client SDK
  is open source; hosted services and commercial platform features are out of
  scope
- source-available SDKs with non-open-source restrictions are commercial
  research and do not get an OSS comparison page
- cross-product links remain explicit configuration and are not published
  from `palamedes.dev` until the Plus destination is live

The two sites share open-source layout primitives and design tokens from
`packages/site-ui`; their content, deployment, product claims, and release
timing remain independent.

Product communication follows the same architecture:

- Lead with Palamedes as a durable i18n foundation for TypeScript teams, not
  with setup speed, “small”, “lightweight”, or “narrow”.
- Treat durability as a design goal, not a promise that an adopter will never
  need another migration. "Complete" means the complete local workflow, not
  a hosted TMS, machine translation, or support for every framework.
- Address greenfield adopters and users of any existing i18n stack. Lingui
  migration remains one focused acquisition path, not the primary audience.
- Present first-party framework breadth as direct, tested integration rather
  than generic compatibility; do not imply that one adopter must use several
  frameworks.
- Present cookie, route, subdomain, and TLD locale architectures as a separate
  proof axis. The verified applications show that common policy choices are
  already engineered without making Palamedes own application routing.
- Keep smoke verification, browser verification, Preview qualifications, and
  live hosting status distinct. Example counts support those claims without
  becoming a substitute for integration depth.
- Make architecture a primary evaluation path. Focused framework, locale,
  migration, and comparison pages keep the same product position while
  answering different entry questions.
- Tie performance claims to checked benchmark workflows and exact reports.
  Public summaries use honest rounded values and avoid decimal precision that
  the benchmark does not warrant.
- State boundaries and cases where another tool is stronger without promoting
  every question from one conversation into a product requirement.
- Keep product and marketing reasoning open in the repository. “Internal”
  remains valid only for genuine implementation details or unsupported API
  surfaces.

Artifact ownership is explicit:

- [`PRODUCT.md`](../PRODUCT.md) is the concise, current product and marketing
  context: audience, purpose, messaging spine, brand personality, and design
  principles.
- This ADR records the durable decision, its rationale, its tradeoffs, and the
  conditions that should reopen it.
- ADR-011 owns visual and benchmark-presentation rules. Completed plans and
  discarded design explorations remain recoverable in Git history; they do
  not remain parallel sources of current product requirements.

## Context

A long-lived application needs authoring, catalogs, runtime behavior, and host
integration to remain coherent. Broad compatibility paths or framework-specific
semantics would multiply the models contributors and users must understand.

The public repository also needs one clear product position and an explicit
boundary to managed services. Duplicate marketing narratives and commercial
research would weaken that boundary and drift from the implementation.

## Alternatives Considered

### 1. Broad compatibility-first scope

This would preserve more old API shapes and migration paths.

Rejected because it would make historical compatibility more important than a
coherent end state.

### 2. Framework-first product scope

This would make Vite or Next.js integration the defining center of the architecture.

Rejected because framework APIs are host-specific and should not define the
core i18n model.

### 3. “Small and narrow” positioning

This would continue presenting Palamedes primarily as a minimal alternative to
larger libraries.

Rejected because it confuses a clear decision model with a small capability
surface and understates the native workflow, adapter coverage, CI verification,
and catalog functionality that already exist.

### 4. Separate or private marketing storyline

This would keep a second general narrative beside `PRODUCT.md`, or treat
marketing rationale as material meant only for maintainers.

Rejected because the documents would drift and because no committed repository
document is private. Open reasoning is a trust signal and lets contributors
review whether public claims match the implementation.

## Consequences

- New features are evaluated against the opinionated product scope, not against
  compatibility pressure alone.
- Framework adapters and tooling packages stay aligned with the core model
  instead of growing separate semantics.
- Public copy targets TypeScript teams and describes the full local workflow.
- The main site can route visitors into framework, locale-architecture,
  performance, migration, and comparison landing pages without changing the
  canonical audience or product identity.
- “Small” and “narrow” remain available for exact technical comparisons, such
  as benchmark corpora or runtime bundle tradeoffs, but not as the general
  product identity.
- Product claims need nearby evidence: verified examples, checked reports,
  executable proofs, or decision records.
- Product and marketing rationale remains inspectable in the repository.
- `PRODUCT.md` is the single general-purpose working context. Removing the
  parallel storyline reduces discovery cost and prevents message drift.
- Palamedes+ can extend the workflow without making the local open-source
  toolchain less useful on its own.
- Public comparison pages stay focused on inspectable open-source client code.
- Commercial claims and volatile market facts are maintained with the
  commercial product rather than mirrored into this repository.
- Shared visual chrome does not imply a shared deployment or make either site
  depend on the other at runtime.

## Validation And Review Triggers

Review this decision when:

- Palamedes supports a materially different authoring or runtime model
- framework adapters begin owning shared catalog semantics
- the primary audience moves beyond TypeScript teams
- Palamedes+ becomes available and changes the boundary between local and
  managed workflows
- a compared client SDK changes license or a comparison expands into hosted,
  pricing, company, or market claims
- either site needs a cross-product link before the destination is live
- public copy again describes the product primarily as small or narrow
- a new general positioning document duplicates `PRODUCT.md`
- visitor feedback shows that the audience cannot explain the product or the
  value of its first-party integrations, or adoption evidence changes the
  principal reason teams evaluate Palamedes

Current alignment is visible in:

- [`PRODUCT.md`](../PRODUCT.md)
- the [homepage](../site/app/routes/home.tsx)
- the [framework matrix](../site/app/components/frameworks/FrameworkMatrix.tsx)
- the [proof page](../site/app/routes/proof.tsx)
- checked benchmark reports under `benchmarks/`
