import { reinforcementWindowLimit, MAX_POINTS_PER_RULE, MIN_REINFORCEMENT_OPTIONS, MAX_REINFORCEMENT_OPTIONS, type CompetitionFormat, type ReinforcementMode } from '@shared/game/competition';
import { SHOP_ITEM_IDS, NUMERIC_RULES, reinforcementModes } from '@shared/game/ruleset';
import { ObjIcon } from '../../../design-system';
import { OptionArt } from '../PresetArt';
import { MiniButton, OptionCards, OptionChips, LockedRow, RuleGroupHeading, RulePanel, StepperField, SwitchRow, ToggleCard } from '../RuleControls';
import { bounds } from '../ruleData';
import { SectionArt } from '../sectionMeta';
import type { EditorCtx } from '../editorCtx';

function recruitmentMode(mode: ReinforcementMode, format: CompetitionFormat): { title: string; description: string } {
  switch (mode) {
    case 'off': return { title: 'Sem recrutamento', description: 'Nenhuma oferta de cartas novas durante a competição.' };
    case 'round': return { title: format.id === 'groups_knockout' ? 'A cada rodada de grupos' : 'A cada rodada da liga', description: 'Depois de cada rodada você recebe uma oferta de cartas para contratar.' };
    case 'stage': return { title: 'A cada fase do mata-mata', description: format.id === 'knockout' ? 'Depois de cada fase que você vence, você recebe uma oferta de cartas.' : 'Depois de cada fase que você vence no mata-mata (playoff, oitavas, quartas e semifinal), você recebe uma oferta.' };
    case 'round_and_stage': return { title: 'Rodadas e fases', description: 'As duas coisas: uma oferta a cada rodada e outra a cada fase que você vence no mata-mata.' };
  }
}

export default function EconomyPanel({ ctx }: { ctx: EditorCtx }) {
  const { rules, set, f, off, setRewards, changed, reset, issuesBySection, hasKnockout, mode, rewardWindow, showWindow, windowByStage, hasPlayoff, STAGE_NAMES } = ctx;
  return (
    <RulePanel title="Economia" description="Créditos, loja e recrutamento da competição. Nunca são moedas da sua conta." art={<SectionArt id="economy" size={32} />} changed={changed.economy} onReset={reset.economy} issues={issuesBySection.get('economy') ?? []}>
      <RuleGroupHeading>Créditos</RuleGroupHeading>
      <StepperField label={NUMERIC_RULES.startingPoints.label} hint="Com quanto o seu time começa." value={rules.economy.startingPoints} {...bounds('startingPoints')} credits onChange={startingPoints => set({ economy: { ...rules.economy, startingPoints } })} />
      {off.matchCredits ? <LockedRow label="Créditos por partida" reason={off.matchCredits} /> : (
        <>
      <SwitchRow label="Créditos por partida" hint="Vitórias, empates e gols rendem créditos para a loja da competição." art={<ObjIcon name="credito" size={24} />} checked={f.rewards.pointsEnabled} onChange={pointsEnabled => setRewards({ pointsEnabled })} />
      {f.rewards.pointsEnabled ? (
        <>
          <StepperField label="Vitória" value={f.rewards.points.win} min={0} max={MAX_POINTS_PER_RULE} step={5} credits onChange={win => setRewards({ points: { ...f.rewards.points, win } })} />
          <StepperField label="Empate" value={f.rewards.points.draw} min={0} max={MAX_POINTS_PER_RULE} step={5} credits onChange={draw => setRewards({ points: { ...f.rewards.points, draw } })} />
          <StepperField label="Derrota" value={f.rewards.points.loss} min={0} max={MAX_POINTS_PER_RULE} step={5} credits onChange={loss => setRewards({ points: { ...f.rewards.points, loss } })} />
          <StepperField label="Por gol marcado" value={f.rewards.points.goal} min={0} max={MAX_POINTS_PER_RULE} step={1} credits onChange={goal => setRewards({ points: { ...f.rewards.points, goal } })} />
          <StepperField label="Por gol de saldo positivo" value={f.rewards.points.goalDifference} min={0} max={MAX_POINTS_PER_RULE} step={1} credits onChange={goalDifference => setRewards({ points: { ...f.rewards.points, goalDifference } })} />
          <StepperField label="Sem sofrer gol" value={f.rewards.points.cleanSheet} min={0} max={MAX_POINTS_PER_RULE} step={1} credits onChange={cleanSheet => setRewards({ points: { ...f.rewards.points, cleanSheet } })} />
          {hasKnockout ? <SwitchRow label="Créditos no mata-mata" hint="Cada partida do mata-mata rende créditos, exceto a final." checked={f.rewards.knockoutPointsEnabled} onChange={knockoutPointsEnabled => setRewards({ knockoutPointsEnabled })} /> : null}
        </>
      ) : null}
        </>
      )}
      {off.bets ? <LockedRow label="Palpites" reason={off.bets} /> : (
        <>
      <SwitchRow label="Palpites" hint="Apostar créditos da competição nos resultados das partidas." art={<img src="/projects/betting.webp" alt="" aria-hidden="true" draggable={false} className="size-8 object-contain" />} checked={rules.economy.bets} onChange={bets => set({ economy: { ...rules.economy, bets } })} />
      {rules.economy.bets ? <StepperField label={NUMERIC_RULES.betCap.label} hint="O projeto de palpites soma um bônus por cima." value={rules.economy.betCap} {...bounds('betCap')} credits onChange={betCap => set({ economy: { ...rules.economy, betCap } })} /> : null}
        </>
      )}
      <RuleGroupHeading>Loja da competição</RuleGroupHeading>
      <div className="py-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-[15px] font-bold text-[var(--ui-text)]">Itens liberados</div>
            <div className="mt-0.5 text-[12.5px] text-[var(--ui-text-muted)]">{(rules.economy.shopItems ?? SHOP_ITEM_IDS).length} de {SHOP_ITEM_IDS.length}. Toque para liberar ou bloquear.</div>
          </div>
          <div className="flex gap-1.5">
            <MiniButton onClick={() => set({ economy: { ...rules.economy, shopItems: [...SHOP_ITEM_IDS] } })}>Todos</MiniButton>
            <MiniButton onClick={() => set({ economy: { ...rules.economy, shopItems: [] } })}>Nenhum</MiniButton>
          </div>
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-2" role="group" aria-label="Itens liberados na loja">
          {([
            ['playerPacks', 'Pacotes de jogador'], ['uniqueChoice', 'Escolher Única'], ['scout', 'Caça-Talentos'],
            ['coach', 'Trocar treinador'], ['turbinar', 'Turbinar carta'], ['removeVariant', 'Remover característica'],
          ] as const).map(([item, label]) => {
            const on = (rules.economy.shopItems ?? SHOP_ITEM_IDS).includes(item);
            return (
              <ToggleCard key={item} on={on} title={label} compact
                art={<img src={`/shop/${item}.webp`} alt="" aria-hidden="true" draggable={false} className="size-10 object-contain" />}
                onToggle={() => set({ economy: { ...rules.economy, shopItems: SHOP_ITEM_IDS.filter(id => id === item ? !on : (rules.economy.shopItems ?? SHOP_ITEM_IDS).includes(id)) } })} />
            );
          })}
        </div>
      </div>
      <StepperField label={NUMERIC_RULES.shopPricePct.label} hint="Técnico, pacotes, Única, Caça-Talentos, Turbinar e Remover característica. 100% é o preço do jogo." value={rules.economy.shopPricePct} {...bounds('shopPricePct')} suffix="%" onChange={shopPricePct => set({ economy: { ...rules.economy, shopPricePct } })} />
      <SwitchRow label="Venda de jogadores" hint="Vender reservas ao banco por créditos. Desligada, a venda some do jogo." art={<ObjIcon name="loja" size={24} />} checked={rules.economy.sellPlayers !== false} onChange={sellPlayers => set({ economy: { ...rules.economy, sellPlayers } })} />
      {rules.economy.sellPlayers !== false ? <StepperField label={NUMERIC_RULES.sellPricePct.label} hint="Quanto o banco paga ao vender uma reserva. 100% é o valor do jogo." value={rules.economy.sellPricePct} {...bounds('sellPricePct')} suffix="%" onChange={sellPricePct => set({ economy: { ...rules.economy, sellPricePct } })} /> : null}
      <RuleGroupHeading>Recrutamento</RuleGroupHeading>
      {off.recruitment ? <LockedRow label="Recrutamento" reason={off.recruitment} /> : (
        <>
      <OptionCards label="Recrutamento" hint="Ofertas de cartas novas para contratar durante a competição."
        options={reinforcementModes(f).map(value => ({ value, ...recruitmentMode(value, f), art: <OptionArt id={{ off: 'sem-oferta', round: 'rodada', stage: 'fase', round_and_stage: 'ambos' }[value]} /> }))}
        value={mode} onChange={reinforcement => setRewards({ reinforcement })} />
      {mode !== 'off' ? <StepperField label="Cartas por oferta" hint="O Centro de Recrutamento soma opções por cima." value={f.rewards.reinforcementOptions} min={MIN_REINFORCEMENT_OPTIONS} max={MAX_REINFORCEMENT_OPTIONS} onChange={reinforcementOptions => setRewards({ reinforcementOptions })} /> : null}
      {showWindow && windowByStage ? (
        <OptionChips label="Última fase com oferta" hint="Você recebe ofertas depois de cada fase que vence, até a fase escolhida. Depois dela, não há mais."
          options={f.id === 'knockout' ? Array.from({ length: reinforcementWindowLimit(f) }, (_, i) => ({ value: i + 1, label: `Fase ${i + 1}` })) : STAGE_NAMES.filter(stage => stage.value > 1 || hasPlayoff)} value={rewardWindow} onChange={reinforcementUntilRound => setRewards({ reinforcementUntilRound })} />
      ) : null}
      {showWindow && !windowByStage ? (
        <StepperField
          label="Última rodada com oferta"
          hint={mode === 'round_and_stage' ? 'Vale para as ofertas de rodada. As ofertas de fase seguem até o fim.' : 'Depois da rodada escolhida, não há mais ofertas.'}
          value={rewardWindow} min={1} max={reinforcementWindowLimit(f)} onChange={reinforcementUntilRound => setRewards({ reinforcementUntilRound })} />
      ) : null}
        </>
      )}
      <RuleGroupHeading>Sala online</RuleGroupHeading>
      {off.onlineEconomy ? <LockedRow label="Mercado e trocas entre jogadores" reason={off.onlineEconomy} /> : (
        <>
      <SwitchRow label="Mercado entre jogadores" hint="Anunciar e comprar reservas de outros participantes na sala online." art={<ObjIcon name="loja" size={24} />} checked={rules.economy.onlineMarket !== false} onChange={onlineMarket => set({ economy: { ...rules.economy, onlineMarket } })} />
      <SwitchRow label="Trocas entre jogadores" hint="Negociação direta de reservas e créditos entre participantes na sala online." art={<ObjIcon name="cartas" size={24} />} checked={rules.economy.onlineTrades !== false} onChange={onlineTrades => set({ economy: { ...rules.economy, onlineTrades } })} />
        </>
      )}
    </RulePanel>
  );
}