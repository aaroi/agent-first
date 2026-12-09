// Pinned suites for the negotiation logic: the preference test, the mirror
// path rule and the canonical path guard. These run under `npm test`.
import { test } from "node:test";
import assert from "node:assert/strict";
import { prefersMarkdown, mirrorPathFor, isCanonicalPathname, linkHeaderValue } from "../site/lib/negotiate.mjs";

// The preference test: markdown must be named with q > 0 and beat the q that
// applies to HTML. On a tie with a named text/html the first-listed type wins;
// on a tie with a wildcard the named type wins.
const TRUE_CASES = [
  "text/markdown",
  "TEXT/MARKDOWN", // types are case-insensitive
  "text/x-markdown", // accepted for ecosystem drift
  "text/markdown;q=0.9",
  "text/markdown, */*", // tie with a wildcard: the named type wins
  "text/*, text/markdown", // markdown's q beats text/*'s, then the tie goes to the named type
  "text/markdown, text/html;q=0.8",
];
const FALSE_CASES = [
  null, // no header at all
  undefined,
  "text/html,application/xhtml+xml,*/*;q=0.8", // a browser's usual header
  "text/markdown;q=0.5, text/*;q=0.8", // markdown's q loses to text/*
  "text/html, text/markdown", // tie, html listed first
  "text/markdown;q=0", // q=0 means no preference
  "application/json",
  "",
  "text/html;q=0.9, text/markdown;q=0.9", // tie, html listed first
  "*/*",
];

test("prefersMarkdown: true cases", () => {
  for (const accept of TRUE_CASES) assert.equal(prefersMarkdown(accept), true, `expected true for ${JSON.stringify(accept)}`);
});

test("prefersMarkdown: false cases", () => {
  for (const accept of FALSE_CASES) assert.equal(prefersMarkdown(accept), false, `expected false for ${JSON.stringify(accept)}`);
});

test("mirrorPathFor: the mirror path rule", () => {
  assert.equal(mirrorPathFor("/"), "/index.md");
  assert.equal(mirrorPathFor("/docs"), "/docs.md");
  assert.equal(mirrorPathFor("/pricing"), "/pricing.md");
  assert.equal(mirrorPathFor("/docs/quickstart"), "/docs/quickstart.md");
  assert.equal(mirrorPathFor("/pricing/"), "/pricing.md"); // trailing slash
  assert.equal(mirrorPathFor("/docs/logo.webp"), null); // a file, not a page
  assert.equal(mirrorPathFor("/openapi.yaml"), null);
});

test("isCanonicalPathname: non-canonical paths get a 400", () => {
  assert.equal(isCanonicalPathname("/pricing"), true);
  assert.equal(isCanonicalPathname("/docs/quickstart"), true);
  assert.equal(isCanonicalPathname("/"), true);
  assert.equal(isCanonicalPathname("/%2e%2e/etc"), false); // encoded dot-dot
  assert.equal(isCanonicalPathname("/..%5Cetc"), false); // encoded backslash traversal
  assert.equal(isCanonicalPathname("//pricing"), false); // double slash
  assert.equal(isCanonicalPathname("/pricing%2fjobs"), false); // encoded separator
  assert.equal(isCanonicalPathname("/%zz"), false); // bad encoding
  assert.equal(isCanonicalPathname("/foo%41"), false); // decoded form differs
  assert.equal(isCanonicalPathname("pricing"), false); // not absolute
});

test("linkHeaderValue: the three-link header, mirror first when there is one", () => {
  assert.equal(
    linkHeaderValue("/pricing.md"),
    '</pricing.md>; rel="alternate"; type="text/markdown", </llms.txt>; rel="describedby"; type="text/plain", </.well-known/api-catalog>; rel="api-catalog"',
  );
  assert.equal(
    linkHeaderValue(null),
    '</llms.txt>; rel="describedby"; type="text/plain", </.well-known/api-catalog>; rel="api-catalog"',
  );
});