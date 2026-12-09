# Evals

Four tasks run against `fixtures/acme-queue` and `fixtures/acme-queue-mature`, a small product with a static site, docs, a CLI and an OpenAPI spec. Each runs once with the skill and once without.

| Eval | Task |
| --- | --- |
| full-pass-website | Make the website, docs and onboarding work for agents |
| cli-for-agents | Make the CLI work well for agents |
| support-contact-loop | Let agents request access and report bugs |
| mature-product | Fix only what is wrong on an already agent-ready site |

Copy the fixture into `<iteration>/<eval>/<config>/repo`, run the prompt from `evals.json` there, then grade:

```bash
node evals/grade.mjs <iteration-dir>
```

The grader runs the built site, the CLI and the spec and writes `grading.json` beside each run.
