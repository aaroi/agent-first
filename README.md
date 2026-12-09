# agent-first

An agent skill that makes your product work for AI agents: website, docs, onboarding, CLI, API, MCP server, console and support.

Paste this into your coding agent:

> Install the skill with `npx skills add aaroi/agent-first` and use it to make our website, docs, onboarding and interfaces work for agents.

Or install it yourself and ask for one area:

```bash
npx skills add aaroi/agent-first
```

> Use the agent-first skill to make our CLI work for agents.

The agent audits your repo and your live site read-only, takes baseline scores, asks you everything it needs in one round with a recommendation for each answer, then builds one area at a time and scores again until the targets hold. It asks before pushing, deploying or sending anything.

## What it covers

| Area | What your agent builds |
| --- | --- |
| Website | A markdown version of every page at its URL plus `.md`, served to requests that prefer `text/markdown` and linked from every HTML page |
| llms.txt | A short index with an agent briefing on its first screen and a size budget the build enforces, plus llms-full.txt |
| Agent-readable files | robots.txt Content-Signal, SKILL.md with `npx skills add`, MCP server card, API catalog, openapi.yaml, sitemap with real dates, an open docs MCP server, auth.md and an A2A agent card |
| Scoring | A loop over afdocs, Mintlify's Agent Score and isitagentready, plus a deterministic check for CI |
| Onboarding | `/prompt.md` and a one-line pointer people paste into their agent |
| Interfaces | A CLI with `--json`, one exit code per kind of failure and errors that say what to do next, an API with one error envelope and safe retries, an MCP server whose tools mirror the API and a console that shows an agent's work live with Copy prompt hand-offs |
| Support | Agent-drafted access requests and problem reports through one endpoint, answered by your agent with a human approving |

## Scripts

The skill ships three scripts your agent runs to measure progress. You can run them yourself too. They need Node 18 or later and nothing else.

`check.mjs` checks your live site the way an agent meets it, in about 40 checks: whether pages answer in markdown when Claude Code asks for it, whether llms.txt fits its budget, whether the skill's digest matches its file and whether your docs MCP server answers without a sign-in. It exits 1 on any failure, so it works as a CI gate.

```bash
node skills/agent-first/scripts/check.mjs https://example.com
```

`score.mjs` runs afdocs and isitagentready, reads your Mintlify Agent Score once you've submitted the site there, and fails below your target. It runs afdocs locally and sends your URL to isitagentready.

```bash
node skills/agent-first/scripts/score.mjs https://example.com --target 98
```

`check-cli.mjs` runs your CLI the way an agent's shell does, with no terminal and an open stdin that never sends anything. It checks that `--json` errors parse, exit codes differ by failure and nothing hangs on a prompt.

```bash
node skills/agent-first/scripts/check-cli.mjs ./bin/your-cli
```

## Results

We ran four tasks on a sample product with a static site, docs, a CLI and an API spec, once with the skill and once without, and graded each run with checks that build the site and run the CLI:

| Task | With the skill | Without |
| --- | --- | --- |
| Make the website, docs and onboarding work for agents | 20/20 | 11/20 |
| Make the CLI work well for agents | 9/9 | 7/9 |
| Let agents request access and report bugs | 9/9 | 4/9 |
| Fix what's wrong on a site that is already mostly agent-ready, without redoing it | 7/7 | 6/7 |

The tasks, the sample product and the grader are in [evals/](evals/).

## Where it comes from

Every rule comes from how we built [Nevia by Aiven](https://nevia.cloud), a new cloud for AI agents. As of December 8, 2026, Nevia's site scores 100 on afdocs, 100 on Mintlify's Agent Score and Level 5 on isitagentready and each file the skill describes is live there to read. A blog post on how we built it comes out on December 14, 2026.

## License

Apache 2.0, copyright Aiven Oy. Built by the team behind [Nevia by Aiven](https://nevia.cloud). See [LICENSE](LICENSE) and [NOTICE](NOTICE).
