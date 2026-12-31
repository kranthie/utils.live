<div align="center">

# utils.live

**Free, open-source developer utilities that run entirely in your browser.**

[Live Site](https://utils.live) &bull; [Report Bug](https://github.com/kranthie/utils.live/issues) &bull; [Request Feature](https://github.com/kranthie/utils.live/issues)

[![MIT License](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Next.js](https://img.shields.io/badge/Next.js-16-black)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-blue)](https://www.typescriptlang.org/)
[![Turborepo](https://img.shields.io/badge/Turborepo-2-blueviolet)](https://turbo.build/)

</div>

---

Format JSON, test regular expressions and convert files in your browser. Search by task or browse 34 categories. You can start with a published example and switch to your own input when ready.

## Features

- **700+ tools** across 34 categories (JSON, text, encoding, crypto, regex, color, datetime, and more)
- **Local processing** keeps tool inputs and results in the browser. Usage counters report public tool identifiers, event types and whether quick search found a match.
- **Live results** update as you edit. Large text previews stay readable while the syntax editor loads, and Copy and Download use the full result.
- **Open source** -- MIT licensed, fully transparent, community-driven
- **Static site** -- deployed on Cloudflare Pages for fast global delivery
- **Dark mode** -- full light/dark theme support
- **Keyboard shortcuts** -- Cmd/Ctrl+K search, Cmd/Ctrl+Enter to execute

See the [design system](docs/design-system.md) for interface conventions and review guidance. The [developer roadmap](docs/developer-value-plan.md) covers current behavior and upcoming work.

## Quick Start

### Prerequisites

- [Node.js](https://nodejs.org/) >= 20.0.0
- [pnpm](https://pnpm.io/) >= 10.0.0

### Setup

```bash
git clone https://github.com/kranthie/utils.live.git
cd utils.live
pnpm install
pnpm dev
```

The app will be available at [http://localhost:4000](http://localhost:4000).

### Build

```bash
pnpm turbo build           # Static export to apps/web/out/
npx serve apps/web/out     # Preview locally
```

The web build creates the sharing images in `apps/web/public/og/` using the installed Geist font. Run `pnpm --filter @utils-live/web build:previews` to refresh them independently after building the tools package. Keep the generator and page metadata in Git. The PNG files are build output.

## Architecture

Monorepo managed by [Turborepo](https://turbo.build/) + [pnpm](https://pnpm.io/) workspaces:

```
utils.live/
├── apps/
│   └── web/                  # Next.js 16 static site
│       ├── app/              # App Router pages
│       ├── components/       # React components
│       └── public/           # Static assets + Cloudflare config
├── packages/
│   ├── tools/                # Core tool engine (pure functions)
│   │   ├── src/tools/        # Tool implementations by category
│   │   ├── src/core/         # Executor, registry, validation
│   │   └── tests/            # Unit tests (100% coverage enforced)
│   └── config/               # Shared ESLint/Prettier config
```

### How Tools Work

Every tool is a **stateless pure function** defined via `defineTool()`:

- **Schemas** -- Zod-based input, output, and options validation
- **Execute** -- a pure function that transforms input to output
- **Meta** -- id, name, description, category, keywords, icon

All tools are client-tier only -- no server, no database, no API calls.

## Tech Stack

| Layer     | Technology                                                                         |
| --------- | ---------------------------------------------------------------------------------- |
| Framework | [Next.js 16](https://nextjs.org/) (App Router, static export)                      |
| Language  | [TypeScript 5](https://www.typescriptlang.org/)                                    |
| Monorepo  | [Turborepo](https://turbo.build/) + [pnpm](https://pnpm.io/)                       |
| Styling   | [Tailwind CSS 4](https://tailwindcss.com/) + [Radix UI](https://www.radix-ui.com/) |
| Editor    | [Monaco Editor](https://microsoft.github.io/monaco-editor/)                        |
| Testing   | [Vitest](https://vitest.dev/) + [Playwright](https://playwright.dev/)              |
| Hosting   | [Cloudflare Pages](https://pages.cloudflare.com/)                                  |

## Contributing

Contributions are welcome! See [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines.

The fastest way to contribute is to add a new tool:

```bash
pnpm generate:tool -- --name my-tool --category json
```

This scaffolds the tool implementation and test file. See the contributing guide for details.

## Scripts

```bash
pnpm dev                    # Start development server
pnpm turbo build            # Build all packages
pnpm turbo test             # Run all tests
pnpm turbo lint             # Lint all packages
pnpm turbo typecheck        # Type check all packages
pnpm format                 # Format with Prettier
pnpm generate:tool          # Scaffold a new tool
```

## Release checks

Every pull request builds the static export. Run `python3 apps/web/scripts/check-export.py` after the build to check sitemap coverage, canonical URLs, indexing directives, internal links, duplicate titles and reachability from the homepage. The audit reports the 95th percentile and maximum bytes for tool HTML, navigation data and compressed initial scripts. These budgets measure page weight. Browser load times depend on network and device conditions.

The tools test suite executes each published example with its own options and validates the output schema. The [published results test](apps/web/__tests__/lib/published-results.test.ts) compares deterministic text with the workspace output, including whitespace, and verifies that excerpts are real prefixes. Browser tests cover images, charts, clipboard actions and downloads. Use synthetic examples that work offline and follow the [example guidelines](docs/design-system.md#examples-documentation-and-guides).

On pushes to `main`, CI waits for Cloudflare Pages to report success for that commit. It checks the build identifier at `/release.json` and runs the homepage, mobile CSV download, JSON comparison, Quick help and page link tests on production. The Cloudflare verification job runs independently of the static build. Both must pass. No rollback is performed automatically.

Include `[check-preview]` in a same-repository PR description before pushing to run the same browser checks against that commit's Cloudflare preview. The homepage must open the expected tool even if the public search catalog returns HTTP 403. In that case, CI warns and verifies the fallback using the bundled English tool names and descriptions.

### Separating release checks from traffic

After Cloudflare reports a successful deployment, the same labeled Chromium suite reads the release marker, homepage and CSV to JSON workspace twice, ten seconds apart. The readiness test reads uncached documents with JavaScript off. Only a different, valid build ID allows another sample while the release propagates. A missing ID, redirect, HTTP failure or challenge fails this check immediately. The application tests then exercise the deployed site in fresh browser contexts.

With `PLAYWRIGHT_BASE_URL` and `EXPECTED_RELEASE` set to the deployed origin and full Git commit, run `pnpm --filter @utils-live/web exec playwright test pages-readiness.spec.ts --grep @pages-ready --retries=0 --reporter=line` to reproduce the gate. For a separate HTTP diagnostic, run `node --experimental-strip-types scripts/wait-for-pages.mjs` on Node 22. Both use the same release validation.

Deployed browser checks run one at a time, with a three-second pause before each test to limit request bursts. Local exports run at full speed. If Cloudflare challenges a browser request, CI reports the time in UTC, HTTP status, attempt and type of resource. It omits the request URL and headers. Test assertions still run. Check the matching time in Security Events and repeat the deployed tests on the exact release. After confirming the cause, rerun the failed job in GitHub Actions. A successful static export alone does not verify production.

Run deployed browser checks with the shared [Playwright fixtures](apps/web/e2e/browser-test.ts). They suppress Cloudflare browser reports on both beacon endpoints and keep tool and palette events local. For separate HTTP probes, include `UtilsLiveCheck/1.0` in the User-Agent. This label contains no run ID. The counter handlers also ignore tagged requests and recognizable headless test agents. Only a 204 response counts as a completed search.

Cloudflare records the underlying page and asset requests even when browser reporting is off. To see production HTTP counts without marked tests, set `CLOUDFLARE_API_TOKEN` in the environment with Zone Read and Analytics Read access to utils.live. Run `pnpm exec tsx scripts/traffic-report.ts` for yesterday in UTC or pass a date in `YYYY-MM-DD` format. The report shows excluded requests separately and breaks out verified bots from successful HTML responses. These are sampled request counts. A person may generate many requests, and unmarked automation can still appear. The label cannot identify earlier unmarked release checks.

## i18n — Translation Pipeline

UI strings live in `apps/web/messages/en.json`. To generate a translated locale file, run the AI translation script:

```bash
export ANTHROPIC_API_KEY=sk-ant-...   # Required: your Anthropic API key

pnpm translate -- --locale es         # Spanish
pnpm translate -- --locale fr         # French
pnpm translate -- --locale de         # German
pnpm translate -- --locale pt-BR      # Brazilian Portuguese
```

This reads `messages/en.json`, calls the Claude API, and writes `messages/{locale}.json`.

**Notes:**

- ICU plural patterns (`{count, plural, one {# result} other {# results}}`) are preserved exactly — only surrounding text is translated.
- Brand names and untranslatable terms are flagged with a `[REVIEW]` prefix in the output — search for `[REVIEW]` in the output file and verify those strings manually.
- The script splits strings into batches of 80 to stay within model context limits.
- Key names are never translated, only values.

## License

This project is licensed under the [MIT License](LICENSE).
