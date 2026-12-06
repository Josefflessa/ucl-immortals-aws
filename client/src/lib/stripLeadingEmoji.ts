/** Narration lines start with an emoji (⚽ GOL!, 🧤 DEFENDEU!). The screen draws its own icon or accent, so the emoji (which looks different on every device) is dropped. */
export const stripLeadingEmoji = (s: string) => s.replace(/^[\s☀-➿⬀-⯿️‍\uD800-\uDFFF]+/, '');
