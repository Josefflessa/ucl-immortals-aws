// Dev-only preview (#reacoes-animadas): the lion's reactions as short looping animations, next to the
// still versions in the game. Nothing here is wired into the match yet.

const EMOTES = [
  { id: 'rindo', label: 'Rindo', note: 'Mesmo leão da reação atual, balançando a cabeça e soltando lágrimas.', still: '/reactions/rindo.webp' },
  { id: 'comemorando', label: 'Comemorando', note: 'Agacha, pula de braços abertos e pousa, com confete caindo.', still: '/reactions/comemorando.webp' },
  { id: 'chorando', label: 'Chorando', note: 'A pose é nova (abraçado a um pano azul), diferente da reação parada de hoje.', still: '/reactions/chorando.webp' },
];

export default function AnimatedReactionsPreviewPage() {
  return (
    <main className="min-h-screen bg-slate-950 px-4 py-6 text-slate-100">
      <div className="mx-auto max-w-3xl">
        <h1 className="text-xl font-bold">Reações animadas (prévia)</h1>
        <p className="mt-1 text-sm text-slate-400">
          Cada uma é um único WebP animado de 6 quadros (8 por segundo), gerado como uma folha só para o leão sair igual em todos os quadros. Cerca de 55 KB por reação. Fora da partida por enquanto.
        </p>
        <div className="mt-6 grid gap-4">
          {EMOTES.map(e => (
            <section key={e.id} className="rounded-xl border border-slate-800 bg-slate-900 p-4">
              <h2 className="text-base font-semibold">{e.label}</h2>
              <p className="mt-0.5 text-sm text-slate-400">{e.note}</p>
              <div className="mt-4 flex flex-wrap items-end justify-around gap-6">
                <figure className="flex flex-col items-center gap-2">
                  <img src={e.still} alt="" draggable={false} className="h-36 w-auto" />
                  <figcaption className="text-xs text-slate-400">Parada (hoje)</figcaption>
                </figure>
                <figure className="flex flex-col items-center gap-2">
                  <img src={`/dev-preview/reacoes/${e.id}.webp`} alt="" draggable={false} className="h-36 w-auto" />
                  <figcaption className="text-xs text-slate-200">Animada</figcaption>
                </figure>
                <figure className="flex flex-col items-center gap-2">
                  <img src={`/dev-preview/reacoes/${e.id}.webp`} alt="" draggable={false} className="h-14 w-auto" />
                  <figcaption className="text-xs text-slate-400">No seletor da partida</figcaption>
                </figure>
                <figure className="flex flex-col items-center gap-2">
                  <img src={`/dev-preview/reacoes/${e.id}.webp`} alt="" draggable={false} className="h-24 w-auto" />
                  <figcaption className="text-xs text-slate-400">Inventário (PC)</figcaption>
                </figure>
              </div>
            </section>
          ))}
        </div>
      </div>
    </main>
  );
}
