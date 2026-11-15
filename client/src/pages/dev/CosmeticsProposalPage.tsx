// Dev-only (#proposta-cosmeticos): a etapa Cosméticos com uma fileira de tipos no topo (como a de treinador e formação)
// e a seção escolhida embaixo, com estado local, fora de qualquer competição. A real só mostra os tipos em que a conta
// tem o que escolher. O botão do topo simula uma conta com mais reações do que vagas. Abra em largura de celular.
import { useMemo, useState } from 'react';
import { DEFAULT_PITCH_KEY, PITCH_SKINS } from '@shared/game/pitchSkins';
import { DEFAULT_REACTION_SET, ownedReactionIds, reactionLabel, type ReactionId } from '@shared/reactions';
import PitchPicker from '../../components/game/pitch/PitchPicker';
import { PitchPreview } from '../../components/game/pitch/LivePitch';
import { pitchThemeFor } from '../../components/game/pitch/pitchThemes';
import ReactionSlotsPicker, { type ReactionLook } from '../../components/account/ReactionSlotsPicker';
import { AppShell, Button, FixedActionBar, TopBar } from '../../design-system';
import CosmeticTypeTile from '../../components/game/CosmeticTypeTile';

type Section = 'pitch' | 'reactions';

// Reações que ainda não existem, só para ver a lista cheia: usam a arte e o nome das 8 reais.
const heading = 'font-display text-title leading-none tracking-caps text-[var(--ui-brand-strong)]';

const FAKE_EXTRAS = Array.from({ length: 10 }, (_, index) => `extra-${index + 1}` as ReactionId);
const realOf = (id: ReactionId) => (DEFAULT_REACTION_SET.includes(id) ? id : DEFAULT_REACTION_SET[Number(String(id).split('-')[1]) % DEFAULT_REACTION_SET.length]);
const LOOK: ReactionLook = { art: id => `/reactions/${realOf(id)}.webp`, label: id => (DEFAULT_REACTION_SET.includes(id) ? reactionLabel(id) : `Evento ${String(id).split('-')[1]}`) ?? '' };

export default function CosmeticsProposalPage() {
  const pitches = [DEFAULT_PITCH_KEY, ...PITCH_SKINS.map(skin => skin.key).filter(key => key !== DEFAULT_PITCH_KEY)];
  const [section, setSection] = useState<Section>('pitch');
  const [selected, setSelected] = useState(DEFAULT_PITCH_KEY);
  const [slots, setSlots] = useState<ReactionId[]>([...DEFAULT_REACTION_SET]);
  const [many, setMany] = useState(false);
  // Com um tipo só (a conta só tem gramado, por exemplo) não há fileira: título da etapa e direto a seção.
  const [both, setBoth] = useState(true);
  const active: Section = both ? section : 'pitch';
  const owned = useMemo(() => (many ? [...ownedReactionIds(), ...FAKE_EXTRAS] : ownedReactionIds()), [many]);
  return (
    <AppShell className="flex flex-col">
      <TopBar title="" right={<div className="flex gap-2"><Button intent="ghost" size="small" className="border border-[var(--ui-line-subtle)]" onClick={() => setBoth(value => !value)}>{both ? 'Só gramado' : 'Dois tipos'}</Button><Button intent="ghost" size="small" className="border border-[var(--ui-line-subtle)]" onClick={() => setMany(value => !value)}>{many ? 'Só as 8' : 'Mais reações'}</Button></div>} />
      <div className="mx-auto flex w-full max-w-[560px] flex-1 flex-col gap-3 pb-28 pt-3">
        <h1 className="ui-title px-4">Cosméticos</h1>
        {both ? <div role="group" aria-label="Tipos de cosmético" className="flex snap-x gap-2.5 overflow-x-auto px-4 pb-2 pt-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <CosmeticTypeTile active={section === 'pitch'} label="Gramado" onClick={() => setSection('pitch')}>
            <div className="w-full"><PitchPreview theme={pitchThemeFor(selected)} /></div>
          </CosmeticTypeTile>
          <CosmeticTypeTile active={section === 'reactions'} label="Reações" onClick={() => setSection('reactions')}>
            <img src={`/reactions/${slots[0]}.webp`} alt="" className="h-14 w-auto" />
          </CosmeticTypeTile>
        </div> : null}
        {active === 'pitch' ? (
          <section aria-label="Gramado" className="flex flex-col gap-3">
            <header className="px-4"><h2 className={heading}>Gramado</h2></header>
            <p className="ui-subtitle px-4 -mt-1">Seus jogos em casa nesta competição serão neste gramado, para você e para o adversário. Fora de casa, vale o do mandante.</p>
            <PitchPicker pitches={pitches} selected={selected} onSelect={setSelected} />
          </section>
        ) : (
          <section aria-label="Reações" className="flex flex-col gap-3 px-4">
            <h2 className={heading}>Reações</h2>
            <ReactionSlotsPicker value={slots} owned={owned} onChange={setSlots} look={LOOK} />
          </section>
        )}
      </div>
      <FixedActionBar>
        <Button intent="ghost" className="border border-[var(--ui-line-subtle)]">← VOLTAR</Button>
        <Button intent="primary" size="large" className="flex-1">ESCOLHER TREINADOR</Button>
      </FixedActionBar>
    </AppShell>
  );
}
