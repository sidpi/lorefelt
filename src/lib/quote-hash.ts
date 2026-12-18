const QUOTE_MARKS = /[\u00AB\u00BB\u2018\u2019\u201A\u201B\u201C\u201D\u201E\u201F\u2032\u2033"']/g;
const WHITESPACE = /\s+/g;
const TRAILING_PUNCTUATION = /[.,!?;:…。、！？]+$/;

export function normalizeQuote(text: string): string {
  return text
    .normalize("NFC")
    .toLowerCase()
    .replace(QUOTE_MARKS, "")
    .replace(WHITESPACE, " ")
    .trim()
    .replace(TRAILING_PUNCTUATION, "")
    .trim();
}

export async function quoteHash(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(normalizeQuote(text));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}
