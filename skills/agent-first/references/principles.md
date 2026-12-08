# Principles every area shares

Read this once before building any area. Each rule held across Nevia's site, docs, CLI, MCP server, console and support and each one exists because an agent run went wrong without it.

## 1. One source for every word

Every agent-facing file is generated from the same modules the human surface renders: page copy, install lines, URLs, the product name, access steps, contact text. Nothing is typed twice. When the onboarding prompt, the skill, llms.txt and the console all say how to request access, they interpolate one constant.

Why: copies drift. Nevia's first onboarding prompt was about 1,500 words that people pasted and it fell out of step with the docs within weeks. The fix was a one-line pointer to a served file and a rule that commands live only in the docs.

Apply it: before writing an agent file, find the module that owns each fact. If none exists, create it and make the human page read from it too.

## 2. The top of each file is what counts

Agent fetch tools cut a body off and often hand it to a small model to summarize. Claude Code's WebFetch reads the first 100,000 characters. Put whatever an agent must act on in the first screen: what the product is, which interface to use, how to start and what needs a human.

Apply it: keep llms.txt under a budget the build enforces, start its agent briefing within the first 2,000 characters and keep every markdown page under 100,000 characters.

## 3. Describe in pages, instruct in files an agent opens on purpose

A research agent reading a vendor's docs page treats imperatives aimed at it as embedded instructions and ignores them. Nevia's docs mirrors first opened with "You are an agent, do X" and persona runs discarded the header every time. Now they open with a sentence that describes the product.

Apply it: docs pages and markdown mirrors describe. Imperatives go in files an agent fetched because a person told it to: prompt.md, SKILL.md and the briefing at the top of llms.txt.

## 4. Say what the agent does alone and what needs the human

Every file states the split. The agent installs, runs commands, reads docs and drafts messages. The human signs in, approves anything sent on their behalf and decides deletions. Agents stall or overreach when the line is unstated.

Apply it: write the split as rules in the human's voice ("Run the commands yourself. Hand me only browser sign-in and approvals.") and repeat the same words wherever the rules appear.

## 5. Detect the caller and answer it in its own terms

An agent has no terminal, no browser it controls and often a stdin that never closes. A CLI that says "Run `login`" to an agent hands it a step it can't take. Nevia's CLI checks whether a terminal is attached and gives an agent the environment variables to set instead. Its exec command skips a silent socket stdin because telling agents about the `-n` flag didn't work.

Apply it: branch on the caller's real situation (terminal, `--json`, socket stdin), never on what you hope it read in the docs.

## 6. Machine output and human output come from one table

The `remedy` in a JSON error is the same text the human sees as a hint, from the same table. Error codes, exit codes and outcome values are closed lists that the help text, the docs and the tests all read. Nothing is parsed back out of a rendered sentence.

## 7. Unknown is its own outcome

A request that got no answer may have run. Report it as unknown and tell the agent how to find out (read the resource, poll the operation). Never report unknown as accepted and never replay it blindly. Proven failures are the only ones you roll back or retry.

## 8. Make drift fail the build

Every guarantee that can be checked without a browser is checked at build time or in CI: size budgets, mirror parity with the page's sections, every served path present, the skill digest matching the served bytes, MCP tools matching API routes, the exit-code table in `--help`. A budget's error message says where to trim, so nobody raises the number instead.

## 9. Ship a discovery file only when a spec or a real client reads it

Draft proposals wait. Nevia dropped a draft AI catalog file and kept the agent skills index because the `skills` CLI reads it and kept the MCP server card because scanners and registries look for it. An A2A card ships only with a real agent answering behind it.

## 10. Be honest about what the product doesn't do

The briefing names what the product is bad at and when to pick something else. An agent that recommends your product for the wrong job costs more trust than one that rules it out. Every claim an agent reads must also be on the human site and the product must keep it today.

## 11. Measure before you trim tokens

Prompt surface is worth budgeting, but only cut what you measured in the clients people use. Nevia removed MCP output schemas to save about 83,000 characters of `tools/list` and put them back days later: Claude Code defers MCP tools, so its first turn was the same size either way.

## 12. No personal data in measurement

Count agent traffic by declared user agent, path and surface (markdown or HTML). Never store IPs, emails or message text. Logs carry ids and codes, never what a person typed.
