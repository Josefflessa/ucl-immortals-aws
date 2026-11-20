// Cartão de quem não tem partida na rodada ou na fase (folga na liga, eliminado ou classificado direto no mata-mata).
// Um só cartão nas duas fases, no PC e no celular: o motivo vai no título e o texto diz o que acontece agora.
import { Eye } from 'lucide-react';

const GAME = { fontFamily: 'var(--font-game), sans-serif' };

export default function NoMatchCard({ title, text }: { title: string; text: string }) {
  return (
    <section aria-label={title} className="rounded-2xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)] p-4 text-center" style={GAME}>
      <Eye size={28} aria-hidden="true" className="mx-auto text-[var(--ui-text-muted)]" />
      <p className="mt-2 text-base font-black text-[var(--ui-text)]">{title}</p>
      <p className="mt-1 text-sm text-[var(--ui-text-muted)]">{text}</p>
    </section>
  );
}
