# PhysioGuide

Click a major muscle on a 3D body, describe your pain, answer a few muscle-specific questions, and get a safe exercise plan drawn from a curated muscle repository.

## Setup

1. `npm install`
2. `cp .env.example .env` and set `GEMINI_API_KEY` (and optionally `GEMINI_MODEL`).
3. `npm run dev` (API on port 3001, Vite dev server proxies `/api`).

## Scripts

- `npm run dev` - server + client
- `npm run build` - typecheck and build
- `npm test` - unit tests (Vitest)
- `npm run e2e` - Playwright tests
- `npm run eval:live` - live Gemini evaluation

## Privacy

Production must use a paid-tier Gemini API key. Free-tier prompts may be used by Google to improve its products, and these prompts contain health information.

## Content review

Exercise content needs physio review before real-world use. PhysioGuide offers general exercise suggestions, not a diagnosis or medical advice.
