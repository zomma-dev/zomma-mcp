# Contribute to Zomma's clients and docs

Changes should help someone complete a task. Start with the result a developer needs and show a runnable request, the expected result and one way it can fail. Use fictional data. Never commit credentials, actual job responses, screenshots with source records or a workspace export.

## Develop locally

1. Install Node.js 24 or later for the TypeScript tests, Python 3.10 or later and Git. Run `npm ci --ignore-scripts`.
2. Run `node cli.mjs demo`. For a longer integration session, `node cli.mjs serve` binds the local fixture to loopback.
3. Run `npm run check`. This builds the static pages and checks the clients, OpenAPI, Markdown, internal links, CLI and example syntax.
4. Run `npx playwright install chromium` once, then `npm run test:browser`. The test intercepts the docs origin with the built files. Use `DOCS_LIVE=1` only to verify a public docs deployment. The test sends no credentials.
5. After building the published revision, run `node scripts/check-host.mjs` to verify public page formats and all downloadable files against your local checksums. Set `DOCS_HOST` to test an alternate deployment of the public docs.

## Change a guide

The source is Markdown under [docs](docs). The first heading is the title and the first paragraph is the page description. Add new pages to [the navigation](site/pages.mjs). Contiguous fenced examples with labels like `python [Python]` and `js [Node.js]` become a tab group. Each page has a Markdown URL, and the build generates the search index, sitemap, agent indexes and HTML. Do not edit generated files.

Test copy buttons, mobile layout, keyboard navigation and both themes. Use the [shared wordmark](site/static/wordmark.svg) and [theme](site/static/brand.css) from the public site. Both fonts are served locally with their [licenses](site/licenses). After changing the branding, run `node scripts/cover.mjs` with Chromium installed to refresh the [README and link preview](site/static/social.png).

## Update a contract

The public workspace schema is [openapi.json](openapi.json). It describes requests and common portal receipts. Keep operation paths, input shapes, required headers, action versions and MCP arguments consistent with the supported public API. Use [tools.json](tools.json) for the platform catalog. Only include generic public definitions. Never publish a customer's connection schema.

The [sandbox](sandbox/index.mjs) deliberately supports a small read-only subset. It must never retrieve a secret, make a request to a workspace, or execute a real workflow. A permission-sensitive feature needs an explicit test of the denied path. Run both clients against the same practice record and use the official MCP SDK interoperability test.

## Cut a release

Keep the Node and Python package versions in sync. Run `npm run check` and `python3 -m pip wheel --no-deps --wheel-dir dist .`. Test the packages from an empty project and publish the wheel, tarball and checksums together on the matching GitHub tag. Keep older package URLs working by redirecting them to the original release artifact. Never replace a published package with different bytes.

The docs project builds from this repository with the settings in [vercel.json](vercel.json). After a deploy, run the public response and browser checks. Verify that the tarball matches the tagged release before sharing a new install command.

## Security

Use [private reporting](SECURITY.md) for a suspected vulnerability. Use synthetic minimal reproductions in public issues and pull requests.
