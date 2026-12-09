// Pure assemblers for the agent corpus: llms.txt (the index an agent loads
// whole to route) and llms-full.txt (every page in full for one-fetch tools).
// No filesystem, no loader, no network: every consumer shares this one code
// path, so the corpus cannot drift.

// Demote every heading one level, fence-aware and capped at h6, so the
// assembler's own "## title" stays the only page boundary inside a body.
export function demoteHeadings(md) {
  let inFence = false;
  return md
    .split("\n")
    .map(line => {
      if (/^\s(```|~~~)/.test(line)) {
        inFence = !inFence;
        return line;
      }
      if (inFence) return line;
      const m = line.match(/^(#{1,6})(\s)/);
      if (!m) return line;
      const level = Math.min(6, m[1].length + 1);
      return "#".repeat(level) + line.slice(m[1].length);
    })
    .join("\n");
}

/**
 * llms.txt: H1 product name, one-line blockquote, the directive line, the
 * "## For agents" briefing, then the page sections in order. One line per
 * page with a description; families collapse into their index page. The
 * budget throws past the ceiling, and the message says where to trim.
 */
export function assembleLlmsTxt({ product, oneLiner, directive, briefing, sections }) {
  const parts = [
    `# ${product}`,
    "",
    `> ${oneLiner}`,
    "",
    directive,
    "",
    "## For agents",
    "",
    briefing,
    "",
  ];
  for (const s of sections) {
    parts.push(`## ${s.heading}`, "");
    for (const item of s.items) parts.push(`- [${item.title}](${item.url}): ${item.summary}`);
    parts.push("");
  }
  const text = parts.join("\n");
  return text.endsWith("\n") ? text : `${text}\n`;
}

/**
 * llms-full.txt: every page in full, exempt from the per-page budget. Each
 * page carries its HTML link and its markdown link, then its body with
 * headings demoted one level.
 */
export function assembleLlmsFull({ product, oneLiner, header, pages }) {
  const parts = [
    `# ${product} — complete documentation`,
    "",
    `> ${oneLiner}`,
    "",
    header,
    "",
  ];
  for (const p of pages) {
    parts.push(
      `## ${p.title}`,
      "",
      `> ${p.description}`,
      "",
      `- HTML: [${p.url}](${p.url})`,
      `- Markdown: [${p.mirrorUrl}](${p.mirrorUrl})`,
      "",
      demoteHeadings(p.markdown).trim(),
      "",
    );
  }
  return parts.join("\n");
}