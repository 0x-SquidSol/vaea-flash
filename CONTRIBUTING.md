# Contributing to VAEA Flash

Thanks for considering contributing to VAEA Flash. This document outlines the process for contributing to this repository.

## What can I contribute to?

- **SDKs** (`sdk/typescript`, `sdk/rust`, `sdk/python`) — Bug fixes, new features, better error handling
- **Frontend** (`frontend/web`) — UI improvements, new pages, accessibility
- **Examples** (`examples/`) — New use case examples, better documentation
- **Documentation** (`frontend/web/src/app/flash/docs/pages/`) — Typo fixes, better explanations, new guides

> **Note:** The on-chain program and backend are maintained in a private repository. Core protocol changes are handled by the VAEA team.

## Getting Started

### Prerequisites

- Node.js 18+
- Rust 1.75+ (for Rust SDK)
- Python 3.10+ (for Python SDK)

### Setup

```bash
git clone https://github.com/vaea-protocol/vaea-flash.git
cd vaea-flash

# Frontend
cd frontend/web && npm install && npm run dev

# TypeScript SDK
cd sdk/typescript && npm install && npm run build

# Rust SDK
cd sdk/rust && cargo build

# Python SDK
cd sdk/python && pip install -e .
```

### Environment Variables

The frontend requires a Jupiter API key for token metadata:

```bash
# frontend/web/.env.local
JUPITER_API_KEY=your_key_here
```

## Architecture Overview

VAEA Flash aggregates flash loan liquidity from **3 lending protocols** (Marginfi, Kamino, Jupiter Lend) via a Smart Router. The system has:

- **On-chain program** (`programs/vaea-flash/`) — Anchor program with Zero-CPI FlashState PDA
- **Backend** (`backend/`) — Rust API server (Axum) + liquidity scanner + Smart Router
- **SDKs** (`sdk/`) — TypeScript, Rust, Python clients with full feature parity
- **Frontend** (`frontend/web/`) — Next.js dashboard with 3D visuals and documentation

### Documentation Pages

Documentation lives in `frontend/web/src/app/flash/docs/pages/` as TSX components. Each page is registered in `nav.ts` which controls:

- **Sidebar navigation** — page order, section grouping, icons
- **"On this page" TOC** — heading IDs and labels

> **Important:** When adding or modifying `<h2 id="...">` headings in doc pages, you **must** also update the `headings` array in `nav.ts` for the corresponding page. Otherwise the "On this page" sidebar will be out of sync.

### API Endpoints (9 total)

The REST API serves 9 endpoints documented in [rest-api.tsx](frontend/web/src/app/flash/docs/pages/rest-api.tsx):

| Endpoint | Purpose |
|---|---|
| `GET /v1/capacity` | Real-time borrowing capacity |
| `GET /v1/capacity/aggregated` | Per-source capacity breakdown |
| `GET /v1/quote` | Fee quote with breakdown |
| `POST /v1/build` | Build flash loan instructions |
| `GET /v1/route` | Smart Router — optimal path |
| `GET /v1/matrix` | Liquidity matrix (all tokens × all protocols) |
| `GET /v1/sources` | Protocol list + fee tiers |
| `GET /v1/discovery` | Token discovery summary |
| `GET /v1/health` | System health check |

## Pull Request Process

1. **Fork** the repository and create your branch from `main`
2. **Name your branch** with a prefix: `feat/`, `fix/`, `docs/`, `refactor/`
3. **Write clear commit messages** following [Conventional Commits](https://www.conventionalcommits.org/):
   - `feat: add mSOL support to Python SDK`
   - `fix: handle timeout in capacity endpoint`
   - `docs: update fee model explanation`
4. **Test your changes:**
   - Frontend: `cd frontend/web && npx next build` (must pass 37/37 pages)
   - Rust SDK: `cd sdk/rust && cargo build && cargo clippy`
   - TypeScript SDK: `cd sdk/typescript && npm run build`
5. **Open a PR** against `main` with a clear description of what changed and why

## Code Style

- **TypeScript:** Follow the existing ESLint config. Use strict types, avoid `any`.
- **Rust:** Run `cargo fmt` and `cargo clippy` before committing.
- **Python:** Follow PEP 8. Use type hints. Run `ruff` for linting.
- **Frontend:** Follow the existing design system in `globals.css`. Use the existing component patterns.
- **Documentation:** Keep examples accurate — verify code samples match the actual SDK API.

## Common Pitfalls

1. **"Save" / "Solend"** — These are deprecated protocol names. VAEA Flash uses **3 protocols**: Marginfi, Kamino, Jupiter Lend. Never reference Save or Solend.
2. **Token counts** — Don't hardcode token counts. The scanner dynamically discovers 120+ tokens at boot time.
3. **BONK/mSOL routing** — BONK and mSOL are now **direct** (available on Marginfi). Don't list them as synthetic.
4. **nav.ts sync** — Always update heading arrays in `nav.ts` when modifying doc page headings.
5. **Rate limits** — The API enforces 30 req/sec per-IP and 500 req/sec global. Don't reference fictional Free/Pro/Enterprise plans.

## Reporting Issues

Open an issue on GitHub with:
- A clear description of the problem
- Steps to reproduce
- Expected vs actual behavior
- SDK version and environment details

## Security

If you discover a security vulnerability, **do not** open a public issue. Email security@vaea.fi with details.

## License

By contributing, you agree that your contributions will be licensed under the [BSL-1.1](LICENSE).
