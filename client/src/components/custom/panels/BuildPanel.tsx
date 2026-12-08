import { AUCTION_DEFAULT_MIN_BIDS, AUCTION_DEFAULT_POOL_MULTIPLIER, AUCTION_DEFAULT_RARITY_ODDS, AUCTION_LOT_SECONDS, AUCTION_RARITIES, AUCTION_RARITY_NAMES, rebalanceRarityOdds } from '@shared/game/auction';
import { Eye, EyeOff, Percent } from 'lucide-react';
import { CARD_INFO_KEYS, HIDEABLE_CARD_INFO, NUMERIC_RULES, lockedBuildMethods, lockedCardInfo } from '@shared/game/ruleset';
import { ObjIcon } from '../../../design-system';
import { OptionArt } from '../PresetArt';
import { OptionCards, RuleGroupHeading, RulePanel, StepperField, ToggleCard } from '../RuleControls';
import { bounds } from '../ruleData';
import { SectionArt } from '../sectionMeta';
import type { EditorCtx } from '../editorCtx';

export default function BuildPanel({ ctx }: { ctx: EditorCtx }) {
  const { rules, set, changed, reset, issuesBySection, squad } = ctx;
  return (
    <RulePanel title="Montagem do time" description={`Como o seu elenco de ${squad} cartas é formado.`} art={<SectionArt id="build" size={32} />} changed={changed.build} onReset={reset.build} issues={issuesBySection.get('build') ?? []}>
      <OptionCards label="Como montar"
        options={[
          { value: 'draft', title: 'Draft', description: 'Você escolhe cada carta entre as opções de cada rodada.', art: <OptionArt id="draft" /> },
          { value: 'hybrid', title: 'Híbrido', description: 'As primeiras cartas saem sorteadas e você escolhe o resto.', art: <OptionArt id="hibrido" /> },
          { value: 'random', title: 'Sorteado', description: 'O elenco inteiro sai pronto e você segue direto para a revisão.', art: <OptionArt id="sorteado" /> },
          { value: 'album', title: 'Escolher do Álbum', description: 'Em vez do draft, cada jogador escolhe as cartas do próprio Álbum, posição por posição.', art: <ObjIcon name="album" size={26} /> },
          { value: 'auction', title: 'Leilão', description: 'Lances ao vivo com orçamento próprio por cada carta. Sala online (2+ jogadores).', art: <ObjIcon name="leilao" size={26} />, locked: lockedBuildMethods(rules).auction },
        ]}
        value={rules.build.method} onChange={method => (method === 'album' ? set({ build: { ...rules.build, method }, pool: { ...rules.pool, source: 'album' } }) : set({ build: { ...rules.build, method } }))} />
      {rules.build.method === 'album' ? <StepperField label={NUMERIC_RULES.albumPickMinutes.label} hint="Na sala, depois deste prazo o servidor completa os elencos que faltam. No solo não há prazo." value={rules.build.albumPickMinutes ?? 5} {...bounds('albumPickMinutes')} suffix="min" onChange={albumPickMinutes => set({ build: { ...rules.build, albumPickMinutes } })} /> : null}
      {rules.build.method === 'auction' ? (
        <>
          <StepperField label={NUMERIC_RULES.auctionBudget.label} hint="Orçamento separado para disputar cartas no leilão. Não entra na loja da competição." value={rules.build.auctionBudget ?? 1000} {...bounds('auctionBudget')} credits onChange={auctionBudget => set({ build: { ...rules.build, auctionBudget } })} />
          <StepperField label={NUMERIC_RULES.auctionSeconds.label} hint="Tempo inicial de cada lote. Novos lances renovam a contagem." value={rules.build.auctionSeconds ?? AUCTION_LOT_SECONDS} {...bounds('auctionSeconds')} suffix="s" onChange={auctionSeconds => set({ build: { ...rules.build, auctionSeconds } })} />
          <StepperField label={NUMERIC_RULES.auctionPoolMultiplier.label} hint={`Quantas vezes o necessário entra em cada posição (${(rules.build.auctionPoolMultiplier ?? AUCTION_DEFAULT_POOL_MULTIPLIER) * squad} lotes por jogador). Em 2× entra o dobro de cada vaga titular e das reservas (distribuídas entre defesa, meio e ataque).`} value={rules.build.auctionPoolMultiplier ?? AUCTION_DEFAULT_POOL_MULTIPLIER} {...bounds('auctionPoolMultiplier')} suffix="×" onChange={auctionPoolMultiplier => set({ build: { ...rules.build, auctionPoolMultiplier } })} />
          <div className="py-2">
            <ToggleCard
              compact
              on={rules.build.auctionShowRemaining !== false}
              locked={(rules.build.hiddenCardInfo ?? []).includes('position') ? 'Desligado quando a posição da carta fica escondida.' : undefined}
              title="Mostrar setores restantes"
              detail="Exibe no palco quantas cartas ainda vêm por setor (GOL, DEF, MEI, ATA)."
              art={rules.build.auctionShowRemaining !== false ? <Eye size={20} aria-hidden="true" /> : <EyeOff size={20} aria-hidden="true" />}
              onToggle={() => set({ build: { ...rules.build, auctionShowRemaining: rules.build.auctionShowRemaining === false } })}
            />
          </div>
          <RuleGroupHeading>Lance mínimo por raridade</RuleGroupHeading>
          {AUCTION_RARITIES.map(rarity => (
            <StepperField key={rarity} label={AUCTION_RARITY_NAMES[rarity]} hint={rarity === 'bronze' ? 'Com quanto o primeiro lance de uma carta dessa raridade começa. Cada lance seguinte sobe 10.' : undefined} value={rules.build.auctionMinBids?.[rarity] ?? AUCTION_DEFAULT_MIN_BIDS[rarity]} {...bounds('auctionMinBid')} credits onChange={value => set({ build: { ...rules.build, auctionMinBids: { ...AUCTION_DEFAULT_MIN_BIDS, ...rules.build.auctionMinBids, [rarity]: value } } })} />
          ))}
          <RuleGroupHeading>Chance de cada raridade nos lotes</RuleGroupHeading>
          <div className="py-2">
            <ToggleCard
              compact
              on={!!rules.build.auctionRarityOdds}
              title="Definir a chance de cada raridade"
              detail="Desligado, os lotes saem do pool como ele é. Ligado, cada raridade tem uma cota exata de lotes, e mexer numa chance reparte a diferença entre as outras."
              art={<Percent size={20} aria-hidden="true" />}
              onToggle={() => set({ build: { ...rules.build, auctionRarityOdds: rules.build.auctionRarityOdds ? undefined : { ...AUCTION_DEFAULT_RARITY_ODDS } } })}
            />
          </div>
          {rules.build.auctionRarityOdds ? AUCTION_RARITIES.map(rarity => (
            <StepperField key={rarity} label={AUCTION_RARITY_NAMES[rarity]} hint={rarity === 'bronze' ? 'Parte dos lotes dessa raridade. A soma das cinco fica sempre em 100%. Se o pool não tiver cartas suficientes de uma raridade, o leilão completa com as outras.' : undefined} value={rules.build.auctionRarityOdds![rarity]} min={0} max={100} step={5} suffix="%" onChange={value => set({ build: { ...rules.build, auctionRarityOdds: rebalanceRarityOdds(rules.build.auctionRarityOdds!, rarity, value) } })} />
          )) : null}
        </>
      ) : null}
      {rules.build.method === 'hybrid' ? <StepperField label={NUMERIC_RULES.autoPicks.label} hint="As primeiras cartas saem sozinhas. Pelo menos uma fica para o draft." value={rules.build.autoPicks} {...bounds('autoPicks')} max={Math.min(NUMERIC_RULES.autoPicks.max, squad - 1)} onChange={autoPicks => set({ build: { ...rules.build, autoPicks } })} /> : null}
      {rules.build.method !== 'album' && rules.build.method !== 'auction' ? (
        <>
          {rules.build.method !== 'random' ? (
            <>
              <StepperField label={NUMERIC_RULES.draftOptions.label} hint="Quantas cartas aparecem a cada escolha." value={rules.build.draftOptions} {...bounds('draftOptions')} onChange={draftOptions => set({ build: { ...rules.build, draftOptions } })} />
          <StepperField label={NUMERIC_RULES.draftSeconds.label} hint="Tempo para escolher cada carta. Se acabar, o jogo escolhe a primeira opção." value={rules.build.draftSeconds ?? 30} {...bounds('draftSeconds')} suffix="s" onChange={draftSeconds => set({ build: { ...rules.build, draftSeconds } })} />
          <StepperField label={NUMERIC_RULES.vetoes.label} hint="Trocar as opções de uma escolha por outras." value={rules.build.vetoes} {...bounds('vetoes')} onChange={vetoes => set({ build: { ...rules.build, vetoes } })} />
            </>
          ) : null}
          <OptionCards label={rules.build.method === 'random' ? 'Estilo do sorteio' : 'Estilo das opções'} hint={rules.build.method === 'random' ? 'Define quais cartas do pool podem ser sorteadas para o elenco.' : 'Quais cartas do pool entram no sorteio de cada escolha.'}
            options={[
              { value: 'free', title: 'Padrão', description: 'Qualquer carta do pool pode aparecer, sem filtro de nota.', art: <OptionArt id="livre" /> },
              { value: 'strong', title: 'Só craques', description: 'Só os 40% de maior nota do pool. Elencos fortes, disputa parelha.', art: <OptionArt id="craques" /> },
              { value: 'nation', title: 'País sorteado', description: rules.build.method === 'random' ? 'Para cada carta, sorteia um país entre os liberados no pool.' : 'A cada escolha sai um país e só aparecem jogadores dele. Só entram os países liberados no pool.', art: <OptionArt id="pais" /> },
              { value: 'club', title: 'Clube sorteado', description: rules.build.method === 'random' ? 'Para cada carta, sorteia um clube entre os liberados no pool.' : 'A cada escolha sai um clube e só aparecem jogadores dele. Só entram os clubes liberados no pool.', art: <ObjIcon name="clube" size={26} /> },
              { value: 'modest', title: 'Azarão', description: 'Só a metade de menor nota do pool. Montar um time bom vira desafio.', art: <OptionArt id="azarao" /> },
            ]}
            value={rules.build.draftStyle} onChange={draftStyle => set({ build: { ...rules.build, draftStyle } })} />
        </>
      ) : null}
      {rules.build.method !== 'album' ? (
        <div className="py-3.5">
          <div className="text-[15px] font-bold leading-tight text-[var(--ui-text)]">Esconder na escolha da carta</div>
          <div className="mt-1 text-[12.5px] leading-snug text-[var(--ui-text-muted)]">Marque o que fica oculto enquanto o elenco é montado. Tudo aparece na revisão do elenco.</div>
          <div className="mt-2.5 grid grid-cols-2 gap-2.5 [&>:last-child:nth-child(odd)]:col-span-2">
            {CARD_INFO_KEYS.map(key => {
              const hiddenKeys = rules.build.hiddenCardInfo ?? [];
              const on = hiddenKeys.includes(key);
              return (
                <ToggleCard key={key} compact on={on} locked={lockedCardInfo(rules)[key]} title={HIDEABLE_CARD_INFO[key]} art={on ? <EyeOff size={20} aria-hidden="true" /> : <Eye size={20} aria-hidden="true" />}
                  onToggle={() => set({ build: { ...rules.build, hiddenCardInfo: on ? hiddenKeys.filter(item => item !== key) : CARD_INFO_KEYS.filter(item => item === key || hiddenKeys.includes(item)) } })} />
              );
            })}
          </div>
        </div>
      ) : null}
      <RuleGroupHeading>Banco e reservas</RuleGroupHeading>
      <StepperField label={NUMERIC_RULES.reserves.label} hint={`O elenco começa com 11 titulares e ${rules.build.reserves === 0 ? 'nenhuma reserva' : rules.build.reserves === 1 ? '1 reserva' : `${rules.build.reserves} reservas`}. Cada reserva é uma carta a mais na montagem.`} value={rules.build.reserves} {...bounds('reserves')}
        onChange={reserves => set({ build: { ...rules.build, reserves, autoPicks: Math.min(rules.build.autoPicks, 10 + reserves), benchLimit: Math.max(rules.build.benchLimit, reserves) } })} />
      <StepperField label={NUMERIC_RULES.benchLimit.label} hint="Máximo de reservas no banco durante a competição, contando as contratadas. Acima disso a rodada só começa depois de vender." value={rules.build.benchLimit} min={rules.build.reserves} max={NUMERIC_RULES.benchLimit.max} step={1} onChange={benchLimit => set({ build: { ...rules.build, benchLimit } })} />
    </RulePanel>
  );
}
