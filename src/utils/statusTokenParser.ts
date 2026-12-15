export interface StatusToken {
  type: 'text' | 'emoji';
  value: string;
}

/**
 * Splits a status message into text tokens and emoji tokens so that
 * emojis can preserve their native system colors while typed text
 * receives the realistic metallic holographic gradient shine.
 */
export function parseStatusTokens(raw: string): StatusToken[] {
  if (!raw) return [];

  // Match emoji graphemes, pictographs, variation selectors, and flag sequences
  const emojiRegex =
    /(\p{Extended_Pictographic}|\p{Emoji_Presentation}|\uD83C[\uDDE6-\uDDFF]{2}|\uFE0F|\u200D)+/gu;

  const tokens: StatusToken[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = emojiRegex.exec(raw)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({
        type: 'text',
        value: raw.substring(lastIndex, match.index),
      });
    }
    tokens.push({
      type: 'emoji',
      value: match[0],
    });
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < raw.length) {
    tokens.push({
      type: 'text',
      value: raw.substring(lastIndex),
    });
  }

  return tokens;
}

export function getActiveMemberNote(
  member?: {
    availabilityStatus?: string;
    customStatus?: string;
    customStatusUpdatedAtMs?: number;
  } | null
): string | undefined {
  if (!member || member.availabilityStatus !== 'custom') return undefined;
  const trimmed = typeof member.customStatus === 'string' ? member.customStatus.trim() : '';
  if (!trimmed) return undefined;
  return trimmed;
}

/**
 * Loops short custom status messages with ' · ' separators so they
 * form a continuous, well-proportioned ring around circular profile pictures.
 */
export function formatOrbitText(text: string, maxTargetLength: number = 28): string {
  const clean = text.trim();
  if (!clean) return '';

  if (clean.length < 10) {
    return `${clean} · ${clean} · ${clean} · `;
  }
  if (clean.length < maxTargetLength) {
    return `${clean} · ${clean} · `;
  }
  return `${clean} · `;
}
