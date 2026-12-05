export interface MentionRange {
  start: number;
  end: number;
  matchedName: string;
}

const WORD_CHAR_REGEX = /[\p{L}\p{M}\p{N}_]/u;

function isWordChar(ch: string | undefined): boolean {
  if (!ch) return false;
  return WORD_CHAR_REGEX.test(ch);
}

/**
 * Finds exact (case-insensitive, word-boundary-safe) occurrences of existing
 * community member names inside a text string. Supports plain names (e.g.
 * "Rahul Sharma") as well as optional "@" prefix (e.g. "@Rahul Sharma").
 * Longest member names are matched first so multi-word full names aren't split.
 */
export function findMemberMentionRanges(
  text: string,
  memberNames: string[]
): MentionRange[] {
  if (!text || memberNames.length === 0) return [];

  const dedupedMap = new Map<string, string>();
  for (const rawName of memberNames) {
    const cleaned = rawName.trim();
    if (cleaned.length < 2) continue;
    const key = cleaned.toLowerCase();
    if (!dedupedMap.has(key)) {
      dedupedMap.set(key, cleaned);
    }
  }

  const sortedNames = Array.from(dedupedMap.values()).sort(
    (a, b) => b.length - a.length
  );
  if (sortedNames.length === 0) return [];

  const lowerNames = sortedNames.map((n) => n.toLowerCase());
  const lowerText = text.toLowerCase();
  const ranges: MentionRange[] = [];

  let i = 0;
  while (i < text.length) {
    const hasAtPrefix =
      text[i] === '@' && (i === 0 || !isWordChar(text[i - 1]));
    const nameStart = hasAtPrefix ? i + 1 : i;
    const beforeNameOk =
      nameStart === 0 ||
      hasAtPrefix ||
      !isWordChar(text[nameStart - 1]);

    if (beforeNameOk && nameStart < text.length) {
      let matchedIndex = -1;
      for (let k = 0; k < lowerNames.length; k++) {
        const candidate = lowerNames[k];
        if (lowerText.startsWith(candidate, nameStart)) {
          const endIdx = nameStart + candidate.length;
          if (endIdx === text.length || !isWordChar(text[endIdx])) {
            matchedIndex = k;
            break;
          }
        }
      }

      if (matchedIndex !== -1) {
        const endIdx = nameStart + lowerNames[matchedIndex].length;
        ranges.push({
          start: hasAtPrefix ? i : nameStart,
          end: endIdx,
          matchedName: sortedNames[matchedIndex],
        });
        i = endIdx;
        continue;
      }
    }

    i += 1;
  }

  return ranges;
}

/**
 * Returns true if the message text mentions the target community member's name
 * (either plainly or with a leading "@").
 */
export function doesTextMentionMember(
  text: string,
  memberFullName: string
): boolean {
  const cleaned = memberFullName.trim();
  if (!text || cleaned.length < 2) return false;
  return findMemberMentionRanges(text, [cleaned]).length > 0;
}
