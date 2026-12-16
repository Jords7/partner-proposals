/**
 * Words that must never reach a client page.
 * Partner branding: no studio name at all. Co-branded: the studio name is allowed, internal tool names never are.
 */
const STUDIO_TERMS = [/jords\s*\+\s*co/i, /jords\s*&\s*co/i, /jords\.co\.uk/i, /\bjordsco\b/i];
const INTERNAL_TERMS = [/\botto\b/i, /\bcwm\b/i, /\bclaude\b/i, /\banthropic\b/i];

export type Branding = "partner" | "co_branded";

export function whiteLabelProblems(texts: string[], branding: Branding): string[] {
  const terms = branding === "partner" ? [...STUDIO_TERMS, ...INTERNAL_TERMS] : INTERNAL_TERMS;
  const found = new Set<string>();
  for (const t of texts) {
    for (const re of terms) {
      const m = t.match(re);
      if (m) found.add(m[0]);
    }
  }
  return [...found];
}
