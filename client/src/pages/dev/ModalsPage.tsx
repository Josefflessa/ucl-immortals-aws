// Dev-only (#modais): the modal system on made-up data. Every type, tone and size, so the look can be
// judged before (and after) it reaches the game. `#modais?m=<id>` opens one example directly.
// Check it at 375x812, 360x640 and ~1280.
import { useState, type ReactNode } from 'react';
import { Ban, Coins, Handshake, Info, Repeat, ShieldAlert, Sparkles, Trophy, UserPlus } from 'lucide-react';
import { AbsencesBanner } from '../../components/game/LineupBanners';
import MissionResolutionModal from '../../components/game/MissionResolutionModal';
import { MISSION_MAP } from '@shared/game/missions';
import BetSlipModal from '../../components/game/BetSlipModal';
import { Badge, Button, ConfirmDialog, GameModal, ModalActions, ModalTitle, type ModalSize, type ModalTone } from '../../design-system';

const TONES: { tone: ModalTone; label: string; use: string; icon: ReactNode }[] = [
  { tone: 'neutral', label: 'Neutro', use: 'Consulta e edição', icon: <Info /> },
  { tone: 'brand', label: 'Marca', use: 'Escolha e prêmio', icon: <UserPlus /> },
  { tone: 'success', label: 'Sucesso', use: 'Ganho e conclusão', icon: <Trophy /> },
  { tone: 'info', label: 'Informação', use: 'Convite e aviso leve', icon: <Repeat /> },
  { tone: 'warning', label: 'Atenção', use: 'Pede uma correção', icon: <ShieldAlert /> },
  { tone: 'danger', label: 'Perigo', use: 'Bloqueio e perda', icon: <Ban /> },
];

const SIZES: { size: ModalSize; label: string }[] = [
  { size: 'sm', label: 'sm · 400' },
  { size: 'md', label: 'md · 560' },
  { size: 'wide', label: 'wide · 760' },
  { size: 'xl', label: 'xl · 1180' },
  { size: 'full', label: 'full' },
];

const ROWS = [['Vitória', '+120'], ['Saldo de gols', '+30'], ['Gols marcados', '+20'], ['Jogo sem sofrer gol', '+25']];
const RECRUITS = ['Federico Fernández de la Vega', 'Trent Alexander-Arnold', 'Pedri', 'Cristiano Ronaldo dos Santos Aveiro'];

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-(--ui-line-subtle) px-4 py-3 last:border-b-0">
      <span className="text-sm text-(--ui-text-soft)">{label}</span>
      <strong className="text-base tabular-nums text-(--ui-brand-strong)">{value}</strong>
    </div>
  );
}

function Filler({ lines = 14 }: { lines?: number }) {
  return (
    <div className="ui-panel ui-panel--inset overflow-hidden">
      {Array.from({ length: lines }, (_, i) => <Row key={i} label={`Linha ${i + 1} do conteúdo`} value={`${(i + 1) * 10}`} />)}
    </div>
  );
}

export default function ModalsPage() {
  const initial = new URLSearchParams(window.location.hash.split('?')[1] ?? '').get('m');
  const [open, setOpen] = useState<string | null>(initial);
  const close = () => setOpen(null);
  const on = (id: string) => open === id;
  const change = (next: boolean) => { if (!next) close(); };
  const sizeOpen = SIZES.find(s => on(`size-${s.size}`));
  const toneOpen = TONES.find(t => on(`tone-${t.tone}`));

  const launch = (id: string, label: string, note: string) => (
    <button key={id} type="button" className="ui-panel ui-panel--inset flex min-h-16 flex-col items-start gap-1 px-4 py-3 text-left hover:border-(--ui-brand-line)" onClick={() => setOpen(id)}>
      <span className="text-sm font-bold text-(--ui-text)">{label}</span>
      <span className="text-xs text-(--ui-text-muted)">{note}</span>
    </button>
  );

  return (
    <div className="min-h-dvh bg-(--ui-bg) px-4 py-6 text-(--ui-text)" style={{ fontFamily: 'var(--font-ui), sans-serif' }}>
      <div className="mx-auto flex max-w-6xl flex-col gap-8">
        <header>
          <h1 className="text-title-lg uppercase tracking-caps text-(--ui-brand-strong)" style={{ fontFamily: 'var(--font-display), sans-serif' }}>Modais</h1>
          <p className="text-sm text-(--ui-text-muted)">Tipos, tons e tamanhos do sistema. Dados falsos.</p>
        </header>

        <section className="flex flex-col gap-3">
          <h2 className="text-label font-bold uppercase tracking-caps text-(--ui-text-muted)">Tipos</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {launch('resultado', 'Resultado', 'sm: cartão central · fecha por X, Esc, fora · Continuar')}
            {launch('decisao', 'Decisão obrigatória', 'Folha no celular · sem X · só as ações fecham')}
            {launch('fluxo', 'Formulário e fluxo', 'Folha no celular · Voltar e a ação com o custo')}
            {launch('desfalques', 'Escalação com desfalques', 'Cartão de suspensos e lesionados, bloqueando a rodada')}
            {launch('missao', 'Missão concluída', 'Resultado das missões com a animação do carimbo')}
            {launch('confirmacao', 'Confirmação curta', 'sm: cartão central · sem X · Cancelar e o verbo')}
            {launch('confirmacao-rica', 'Confirmação com descrição rica', 'Antes, depois e custo')}
            {launch('aviso', 'Aviso', 'sm: cartão central · tom perigo · Entendi')}
            {launch('foco', 'Foco total', 'Tela cheia sem moldura · Esc fecha')}
            {launch('empilhado', 'Modal sobre modal', 'Camada stacked')}
          </div>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="text-label font-bold uppercase tracking-caps text-(--ui-text-muted)">Tons</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {TONES.map(({ tone, label, use, icon }) => (
              <div key={tone} className="ui-modal" data-tone={tone} style={{ width: '100%', boxShadow: 'none' }}>
                <div className="ui-modal__header">
                  <ModalTitle title={label} icon={icon} subtitle={use} />
                </div>
                <div className="ui-modal__footer">
                  <ModalActions>
                    <Button intent="ghost" onClick={() => setOpen(`tone-${tone}`)}>Abrir</Button>
                    <Button intent="primary">Confirmar</Button>
                  </ModalActions>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="flex flex-col gap-3">
          <h2 className="text-label font-bold uppercase tracking-caps text-(--ui-text-muted)">Tamanhos</h2>
          <div className="flex flex-wrap gap-2">
            {SIZES.map(({ size, label }) => <Button key={size} intent="secondary" onClick={() => setOpen(`size-${size}`)}>{label}</Button>)}
            <Button intent="secondary" onClick={() => setOpen('longo')}>Corpo longo</Button>
          </div>
        </section>
      </div>

      {/* Resultado */}
      <GameModal open={on('resultado')} onOpenChange={change} size="sm" tone="success" title="Créditos da partida" icon={<Coins />} subtitle={<>Vitória · <b>3 – 1</b></>}
        footer={<ModalActions><Button intent="primary" onClick={close}>Continuar</Button></ModalActions>}>
        <div className="text-center text-7xl leading-none text-(--ui-success)" style={{ fontFamily: 'var(--font-display), sans-serif' }}>+195</div>
        <div className="ui-panel ui-panel--inset mt-5 overflow-hidden">{ROWS.map(([label, value]) => <Row key={label} label={label} value={value} />)}</div>
      </GameModal>

      {/* Decisão obrigatória */}
      <GameModal open={on('decisao')} onOpenChange={change} dismissible={false} size="wide" tone="brand" title="Recrutamento da rodada 4" icon={<UserPlus />}
        subtitle={<>Centro nível 2 · <b>1 escolha</b></>}
        footer={<ModalActions stack><Button intent="ghost" onClick={close}>Pular</Button><Button intent="secondary" onClick={close}>Sortear de novo</Button></ModalActions>}>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {RECRUITS.map((name, i) => (
            <button key={name} type="button" onClick={close} className="ui-panel ui-panel--inset flex min-h-36 flex-col items-center justify-end gap-1 px-2 py-3 text-center hover:border-(--ui-brand-line)">
              <span className="text-heading text-(--ui-brand-strong)" style={{ fontFamily: 'var(--font-display), sans-serif' }}>{84 - i}</span>
              <span className="text-xs font-bold text-(--ui-text)">{name}</span>
            </button>
          ))}
        </div>
      </GameModal>

      {/* Formulário e fluxo */}
      <GameModal open={on('desfalques')} onOpenChange={change} size="md" tone="danger" title="Escalação inválida" icon={<Ban />} footer={<ModalActions><Button intent="primary" onClick={close}>Entendi</Button></ModalActions>}>
        <AbsencesBanner
          teamId="t" players={[{ id: 'h', shortName: 'Haaland' }, { id: 'v', shortName: 'Vinícius Júnior' }, { id: 'b', shortName: 'Bellingham' }] as never}
          discipline={{ 't:h': { banned: 1, injured: 0 }, 't:v': { banned: 0, injured: 3 }, 't:b': { banned: 2, injured: 0 } }}
          unavailableInXI={[{ id: 'h' }, { id: 'v' }]}
          blockingText="Sem reserva para a posição: ao continuar, você escolhe uma carta prata ou bronze grátis para a vaga."
          defaultOpen
        />
      </GameModal>
      {on('missao') ? <MissionResolutionModal resolution={{ completed: [Object.keys(MISSION_MAP)[0]], expired: [Object.keys(MISSION_MAP)[1]] } as never} onClose={close} /> : null}
      {on('fluxo') ? <BetSlipModal homeName="Sporting Clube de Portugal" awayName="Internazionale" remainingCap={200} points={1240} onConfirm={close} onClose={close} /> : null}

      {/* Confirmações */}
      <ConfirmDialog open={on('confirmacao')} onOpenChange={change} title="Remover missão?" description="A missão sai do mural e não volta nesta rodada." confirmLabel="Remover · 40" onConfirm={close} />
      <ConfirmDialog open={on('confirmacao-rica')} onOpenChange={change} intent="primary" icon={<Sparkles />} title="Evoluir a base?" confirmLabel="Evoluir · 600" onConfirm={close}
        description={(
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-center gap-3 text-(--ui-text)"><Badge>Nível 2</Badge><span aria-hidden="true">→</span><Badge tone="brand">Nível 3</Badge></div>
            <div className="ui-panel ui-panel--inset overflow-hidden"><Row label="Custo" value="600" /><Row label="Saldo depois" value="640" /></div>
          </div>
        )} />

      {/* Aviso */}
      <GameModal open={on('aviso')} onOpenChange={change} size="sm" tone="danger" title="Escalação inválida" icon={<Ban />}
        footer={<ModalActions><Button intent="primary" onClick={close}>Entendi</Button></ModalActions>}>
        <p className="text-sm leading-relaxed text-(--ui-text-soft)"><b className="text-(--ui-text)">Pedri</b> está suspenso e está no time titular. Troque no Clube antes de jogar.</p>
      </GameModal>

      {/* Foco total */}
      <GameModal open={on('foco')} onOpenChange={change} size="full" bare title="Abertura de pacote">
        <button type="button" onClick={close} className="absolute inset-0 flex flex-col items-center justify-center gap-4" style={{ background: 'radial-gradient(circle at 50% 30%, #1b1830 0%, #06070d 70%)' }}>
          <span className="flex h-64 w-44 items-center justify-center rounded-2xl border border-(--ui-brand-line) bg-(--ui-surface-2) text-(--ui-brand-strong)"><Sparkles size={48} /></span>
          <span className="text-sm text-(--ui-text-muted)">Toque para fechar</span>
        </button>
      </GameModal>

      {/* Modal sobre modal */}
      <GameModal open={on('empilhado') || on('empilhado-2')} onOpenChange={change} size="wide" title="Negociação" icon={<Handshake />} subtitle="Com Bruno"
        footer={<ModalActions><Button intent="ghost" onClick={close}>Sair</Button><Button intent="primary" onClick={() => setOpen('empilhado-2')}>Propor troca</Button></ModalActions>}>
        <Filler lines={5} />
      </GameModal>
      <ConfirmDialog open={on('empilhado-2')} onOpenChange={next => { if (!next) setOpen('empilhado'); }} intent="primary" title="Propor esta troca?" description="Bruno precisa aceitar para a troca acontecer." confirmLabel="Propor" onConfirm={() => setOpen('empilhado')} />

      {/* Tons e tamanhos abertos */}
      <GameModal open={Boolean(toneOpen)} onOpenChange={change} tone={toneOpen?.tone} title={toneOpen?.label ?? ''} icon={toneOpen?.icon} subtitle={toneOpen?.use}
        footer={<ModalActions><Button intent="ghost" onClick={close}>Cancelar</Button><Button intent="primary" onClick={close}>Confirmar</Button></ModalActions>}>
        <Filler lines={3} />
      </GameModal>
      <GameModal open={Boolean(sizeOpen)} onOpenChange={change} size={sizeOpen?.size} title={`Tamanho ${sizeOpen?.label ?? ''}`}
        footer={sizeOpen?.size === 'full' ? undefined : <ModalActions><Button intent="primary" onClick={close}>Fechar</Button></ModalActions>}>
        <div className={sizeOpen?.size === 'full' ? 'px-4 pt-20' : undefined}><Filler lines={4} /></div>
      </GameModal>
      <GameModal open={on('longo')} onOpenChange={change} title="Federico Fernández de la Vega contra Cristiano Ronaldo dos Santos Aveiro" subtitle="Rodada 7"
        footer={<ModalActions><Button intent="ghost" onClick={close}>Cancelar</Button><Button intent="primary" onClick={close}>Confirmar</Button></ModalActions>}>
        <Filler lines={24} />
      </GameModal>
    </div>
  );
}
