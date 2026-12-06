// Código de compartilhamento: as regras viram um texto curto para colar no chat de um amigo. Quem recebe abre no modo
// gentil e o editor mostra o que foi ajustado. O código não carrega nada além das regras.
import { MAX_RULESET_JSON_BYTES, normalizeRuleSet } from './validate';
import { RULESET_VERSION, type RuleSet } from './types';

const PREFIX = `UCLR${RULESET_VERSION}.`;

// UTF-8, para nomes de clubes e países com acento. Códigos antigos (latin1) ainda abrem.
const toBase64Url = (text: string) => btoa(Array.from(new TextEncoder().encode(text), byte => String.fromCharCode(byte)).join('')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromBase64Url = (code: string) => {
  const binary = atob(code.replace(/-/g, '+').replace(/_/g, '/'));
  try { return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(binary, char => char.charCodeAt(0))); } catch { return binary; }
};

export function encodeRuleSet(rules: RuleSet): string {
  return PREFIX + toBase64Url(JSON.stringify(rules));
}

/** Lê um código colado. Devolve null se não for um código de regras. */
export function decodeRuleSet(code: string): { rules: RuleSet; adjusted: string[] } | null {
  const text = code.trim();
  if (!text.startsWith('UCLR') || text.length > MAX_RULESET_JSON_BYTES * 2) return null;
  if (!text.startsWith(PREFIX)) return null;
  try {
    const raw = JSON.parse(fromBase64Url(text.slice(PREFIX.length))) as unknown;
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    return normalizeRuleSet(raw);
  } catch {
    return null;
  }
}
