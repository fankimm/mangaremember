/**
 * Reading progress detection from Korean manga club messages.
 *
 * Two-pass detection:
 * 1. Find anchors: number + unit marker (권/화/장/편/부)
 * 2. Extract title by looking backward from anchor position
 */

export interface ProgressEntry {
  title: string;
  number: number;
  numberEnd: number | null;
  unit: string; // 권, 화, 장, 편, 부
  date: string | null; // e.g., "2/25"
}

const UNIT_PATTERN = /(\d{1,4})(?:-(\d{1,4}))?\s*(권|화|장|편|부)/g;
const TITLE_CHAR = /[\uAC00-\uD7AF\u3130-\u318Fa-zA-Z0-9!?\-×x·&'"~]/;

function normalizeTitle(title: string): string {
  return title.normalize("NFC").trim().replace(/\s+/g, " ");
}

function extractTitleAndDate(
  text: string,
  anchorStart: number
): { title: string; date: string | null } | null {
  let pos = anchorStart;

  // Skip whitespace before the number
  while (pos > 0 && (text[pos - 1] === " " || text[pos - 1] === "\t")) {
    pos--;
  }
  const titleEnd = pos;

  // Collect title characters going backward
  while (pos > 0 && (TITLE_CHAR.test(text[pos - 1]) || text[pos - 1] === " ")) {
    if (text[pos - 1] === " ") {
      if (pos > 1 && TITLE_CHAR.test(text[pos - 2])) {
        pos--;
      } else {
        break;
      }
    } else {
      pos--;
    }
  }

  let rawSegment = text.slice(pos, titleEnd).trim();
  if (!rawSegment) return null;

  // Check if raw segment starts with digits that are part of a date (e.g., "25" from "2/25")
  const leadingDigits = rawSegment.match(/^(\d{1,2})\s+/);
  if (leadingDigits) {
    const prefixStripped = text.slice(0, pos).trimEnd();
    const sepMatch = prefixStripped.match(/(\d{1,2})([/.\-])$/);
    if (sepMatch) {
      const month = sepMatch[1];
      const day = leadingDigits[1];
      const title = normalizeTitle(rawSegment.slice(leadingDigits[0].length));
      return title ? { title, date: `${month}/${day}` } : null;
    }
  }

  // Check if raw segment itself starts with a full date like "2/25 아인"
  const fullDateMatch = rawSegment.match(/^(\d{1,2})[/.\-](\d{1,2})\s+/);
  if (fullDateMatch) {
    const title = normalizeTitle(rawSegment.slice(fullDateMatch[0].length));
    return title
      ? { title, date: `${fullDateMatch[1]}/${fullDateMatch[2]}` }
      : null;
  }

  const title = normalizeTitle(rawSegment);
  return title ? { title, date: null } : null;
}

export function detectProgress(text: string): ProgressEntry[] {
  if (!text) return [];

  const results: ProgressEntry[] = [];

  // Reset lastIndex for global regex
  UNIT_PATTERN.lastIndex = 0;

  let match: RegExpExecArray | null;
  while ((match = UNIT_PATTERN.exec(text)) !== null) {
    const numStart = parseInt(match[1], 10);
    const numEnd = match[2] ? parseInt(match[2], 10) : null;
    const unit = match[3];

    const extracted = extractTitleAndDate(text, match.index);
    if (!extracted) continue;

    results.push({
      title: extracted.title,
      number: numStart,
      numberEnd: numEnd,
      unit,
      date: extracted.date,
    });
  }

  return results;
}
