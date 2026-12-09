# agent-first

By the team behind [Nevia by Aiven](https://nevia.cloud).

An agent skill that makes your product work for AI agents: website, docs, onboarding, CLI, API, MCP server, console and support.

Install it and give your coding agent one line:

```bash
npx skills add aaroi/agent-first
```

> Use the agent-first skill to make our website, docs, onboarding and interfaces work for agents.

The agent audits your repo and your live site read-only, takes baseline scores, asks you everything it needs in one round with a recommendation for each answer, then builds one area at a time and scores again until the targets hold. It asks before pushing, deploying or sending anything.

## What it covers

| Area | What your agent builds |
| --- | --- |
| Website | A markdown version of every page at its URL plus `.md`, served to requests that prefer `text/markdown` and linked from every HTML page |
| llms.txt | A short index with an agent briefing on its first screen and a size budget the build enforces, plus llms-full.txt |
| Agent-readable files | robots.txt Content-Signal, SKILL.md with `npx skills add`, MCP server card, API catalog, openapi.yaml, sitemap with real dates, an open docs MCP server, auth.md and an A2A agent card |
| Scoring | A loop over afdocs, Mintlify's Agent Score and isitagentready, plus a deterministic check for CI |
| Onboarding | `/prompt.md` and a one-line pointer people paste into their agent |
| CLI | `--json` everywhere, one exit code per kind of failure, no prompts without a terminal, errors that say what to do next |
| API and MCP | One error envelope, idempotent retries, an MCP server whose tools mirror the API |
| Console | Live updates while an agent works, Copy prompt hand-offs on every page |
| Support | Agent-drafted access requests and problem reports through one endpoint, answered by your agent with a human approving |

## Scripts

The skill ships three Node scripts (Node 18 or later, no dependencies) that you can also run by hand:

```bash
node skills/agent-first/scripts/check.mjs https://example.com
```

```bash
node skills/agent-first/scripts/score.mjs https://example.com --target 98
```

```bash
node skills/agent-first/scripts/check-cli.mjs ./bin/your-cli
```

`check.mjs` reads your site, the URLs its discovery files point to and its `/mcp` paths. `score.mjs` runs afdocs locally with npx and sends your URL to isitagentready's public API.

## Does it work?

We ran four tasks on a sample product with a static site, docs, a CLI and an API spec, once with the skill and once without, and graded each run with checks that build the site and run the CLI:

| Task | With the skill | Without |
| --- | --- | --- |
| Make the website, docs and onboarding work for agents | 20/20 | 11/20 |
| Make the CLI work well for agents | 9/9 | 7/9 |
| Let agents request access and report bugs | 9/9 | 4/9 |
| Fix what's wrong on a site that is already mostly agent-ready, without redoing it | 7/7 | 6/7 |

The tasks, the sample product and the grader are in [evals/](evals/).

## Where it comes from

Every rule comes from how we built [Nevia by Aiven](https://nevia.cloud), Linux computers and Postgres databases for AI agents. Nevia's site scores 100 on afdocs, 100 on Mintlify's Agent Score and Level 5 on isitagentready and each file the skill describes is live there to read. The full story is in the blog post How to build a product AI agents love (BLOG_URL).

## License

Apache 2.0, copyright Aiven Oy. See [LICENSE](LICENSE) and [NOTICE](NOTICE).
