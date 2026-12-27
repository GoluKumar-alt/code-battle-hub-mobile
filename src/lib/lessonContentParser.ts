export type LessonBlock =
  | { type: 'heading'; level: 1 | 2 | 3; text: string }
  | { type: 'paragraph'; text: string }
  | { type: 'list'; ordered: boolean; items: string[] }
  | { type: 'code'; language: string; code: string }
  | { type: 'callout'; text: string };

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  ndash: '–',
  mdash: '—',
  hellip: '…',
  copy: '©',
  rarr: '→',
  larr: '←',
  times: '×',
};

export function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex: string) => {
      const codePoint = Number.parseInt(hex, 16);
      return Number.isFinite(codePoint) ? String.fromCodePoint(codePoint) : '';
    })
    .replace(/&#(\d+);/g, (_, dec: string) => {
      const codePoint = Number.parseInt(dec, 10);
      return Number.isFinite(codePoint) ? String.fromCodePoint(codePoint) : '';
    })
    .replace(/&([a-zA-Z]+);/g, (full, name: string) => NAMED_ENTITIES[name.toLowerCase()] ?? full);
}

function stripTagsAndDecode(html: string): string {
  return decodeHtmlEntities(
    html
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<[^>]+>/g, '')
  )
    .replace(/\u00a0/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function extractLanguage(preOrCodeAttrs: string): string {
  const match = preOrCodeAttrs.match(/language-([a-zA-Z0-9_+#-]+)/i);
  return match?.[1]?.toLowerCase() ?? 'code';
}

/**
 * Safely parses backend `markdownHtml` (rendered by marked/highlight.js) into structured native
 * React Native blocks. Zero WebView overhead and zero script/HTML execution risk.
 */
export function parseLessonHtmlToBlocks(html: string): LessonBlock[] {
  if (!html || !html.trim()) {
    return [];
  }

  const sanitized = html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '');

  const blocks: LessonBlock[] = [];
  const tokenRegex =
    /<pre\b[^>]*>([\s\S]*?)<\/pre>|<h([1-6])\b[^>]*>([\s\S]*?)<\/h\2>|<blockquote\b[^>]*>([\s\S]*?)<\/blockquote>|<(ul|ol)\b[^>]*>([\s\S]*?)<\/\5>|<p\b[^>]*>([\s\S]*?)<\/p>/gi;

  let match: RegExpExecArray | null = tokenRegex.exec(sanitized);
  while (match !== null) {
    if (match[1] !== undefined) {
      const codeInner = match[1];
      const codeTagMatch = codeInner.match(/<code\b([^>]*)>([\s\S]*?)<\/code>/i);
      const language = codeTagMatch ? extractLanguage(codeTagMatch[1] ?? '') : 'code';
      const rawCode = codeTagMatch ? (codeTagMatch[2] ?? '') : codeInner;
      const decodedCode = stripTagsAndDecode(rawCode).replace(/\n+$/, '');
      if (decodedCode.length > 0) {
        blocks.push({ type: 'code', language, code: decodedCode });
      }
    } else if (match[2] !== undefined && match[3] !== undefined) {
      const rawLevel = Number.parseInt(match[2], 10);
      const level: 1 | 2 | 3 = rawLevel <= 1 ? 1 : rawLevel === 2 ? 2 : 3;
      const text = stripTagsAndDecode(match[3]);
      if (text.length > 0) {
        blocks.push({ type: 'heading', level, text });
      }
    } else if (match[4] !== undefined) {
      const text = stripTagsAndDecode(match[4]);
      if (text.length > 0) {
        blocks.push({ type: 'callout', text });
      }
    } else if (match[5] !== undefined && match[6] !== undefined) {
      const ordered = match[5].toLowerCase() === 'ol';
      const items: string[] = [];
      const itemRegex = /<li\b[^>]*>([\s\S]*?)<\/li>/gi;
      let liMatch: RegExpExecArray | null = itemRegex.exec(match[6]);
      while (liMatch !== null) {
        const itemText = stripTagsAndDecode(liMatch[1] ?? '');
        if (itemText.length > 0) {
          items.push(itemText);
        }
        liMatch = itemRegex.exec(match[6]);
      }
      if (items.length > 0) {
        blocks.push({ type: 'list', ordered, items });
      }
    } else if (match[7] !== undefined) {
      const text = stripTagsAndDecode(match[7]);
      if (text.length > 0) {
        blocks.push({ type: 'paragraph', text });
      }
    }

    match = tokenRegex.exec(sanitized);
  }

  return blocks;
}
