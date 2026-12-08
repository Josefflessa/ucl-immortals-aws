import { GROUP_LAYOUTS, NUMERIC_RULES, isSurvival, setGameKind, switchFormatKind } from '@shared/game/ruleset';
import FormatTiles from '../../game/format/FormatTiles';
import { ObjIcon } from '../../../design-system';
import { OptionCards, OptionChips, RuleGroupHeading, RulePanel, StepperField } from '../RuleControls';
import { bounds } from '../ruleData';
import { SectionArt } from '../sectionMeta';
import type { EditorCtx } from '../editorCtx';

export default function ModePanel({ ctx }: { ctx: EditorCtx }) {
  const { rules, set, f, setFormat, changed, reset, issuesBySection, teamOptions, hasKnockout, playoffTies, playoffMax } = ctx;
  return (
    <RulePanel title="Modo de jogo" description="Escolha o tipo de jogo. As outras mesas se ajustam a essa escolha." art={<SectionArt id="mode" size={32} />} changed={changed.mode} onReset={reset.mode} issues={issuesBySection.get('mode') ?? []}>
      <OptionCards label="Tipo de jogo"
        options={[
          { value: 'competition', title: 'Competição', description: 'Liga, copa ou mata-mata, com tabela, rodadas e um campeão no fim.', art: <ObjIcon name="trofeu" size={28} /> },
          { value: 'survival', title: 'Sobrevivência', description: 'Corrida solo e infinita: ondas de bots cada vez mais fortes, Chefes e uma melhoria a cada vitória.', art: <img src="/objects/preset-sobrevivencia.webp" alt="" aria-hidden="true" draggable={false} className="size-8 object-contain" /> },
        ]}
        value={isSurvival(rules) ? 'survival' : 'competition'} onChange={kind => set(setGameKind(rules, kind))} />
      {rules.survival?.enabled ? (
        <>
          <RuleGroupHeading>Corrida de sobrevivência</RuleGroupHeading>
          <StepperField label={NUMERIC_RULES.survivalLives.label} hint="Quantas derrotas você pode sofrer antes do fim da corrida." value={rules.survival.lives} {...bounds('survivalLives')} onChange={lives => set({ survival: { ...rules.survival!, lives } })} />
          <StepperField label={NUMERIC_RULES.survivalStepPct.label} hint="Quanto a força dos bots sobe a cada onda vencida." value={rules.survival.stepPct} {...bounds('survivalStepPct')} suffix="%" onChange={stepPct => set({ survival: { ...rules.survival!, stepPct } })} />
          <StepperField label={NUMERIC_RULES.survivalBossEvery.label} hint="A cada quantas ondas aparece um Chefe com Cartas Únicas e prêmio dobrado." value={rules.survival.bossEvery} {...bounds('survivalBossEvery')} suffix=" ondas" onChange={bossEvery => set({ survival: { ...rules.survival!, bossEvery } })} />
          <p className="py-3.5 text-[12.5px] leading-snug text-[var(--ui-text-muted)]">Ficam de fora nesta modalidade: formato e tabela, recrutamento, créditos por partida, palpites, missões e o mercado online. Elas voltam se você escolher Competição.</p>
        </>
      ) : (
        <>
      <div className="-mx-4 pb-1 pt-4"><FormatTiles selectedId={f.id} onSelect={id => setFormat(switchFormatKind(f, id))} /></div>
      {f.id === 'groups_knockout' ? (
        <OptionChips label="Grupos" hint="O mata-mata sempre começa com 16 classificados."
          options={GROUP_LAYOUTS.map(l => ({ value: `${l.groupCount}x${l.teamsPerGroup}`, label: `${l.groupCount} grupos de ${l.teamsPerGroup}`, detail: `${l.qualifiedPerGroup} passam por grupo` }))}
          value={`${f.groupCount}x${f.teamsPerGroup}`} columns={2} onChange={key => { const [groupCount, teamsPerGroup] = key.split('x').map(Number); setFormat({ ...f, groupCount, teamsPerGroup }); }} />
      ) : f.id === 'knockout' ? (
        <OptionChips label="Times" options={teamOptions.map(n => ({ value: n, label: String(n) }))} value={f.teamCount} onChange={teamCount => setFormat({ ...f, teamCount })} />
      ) : (
        <StepperField label="Times" hint="Sempre um número par. Você é um deles e os outros são bots." value={f.teamCount} min={teamOptions[0]} max={teamOptions[teamOptions.length - 1]} step={2} onChange={teamCount => setFormat({ ...f, teamCount })} />
      )}
      {f.id !== 'knockout' ? <>
        <RuleGroupHeading>Tabela e pontuação</RuleGroupHeading>
        <StepperField label="Pontos na tabela por vitória" value={rules.tablePoints?.win ?? 3} min={0} max={10} onChange={win => set({ tablePoints: { win, draw: rules.tablePoints?.draw ?? 1, loss: rules.tablePoints?.loss ?? 0 } })} />
        <StepperField label="Pontos na tabela por empate" value={rules.tablePoints?.draw ?? 1} min={0} max={10} onChange={draw => set({ tablePoints: { win: rules.tablePoints?.win ?? 3, draw, loss: rules.tablePoints?.loss ?? 0 } })} />
        <StepperField label="Pontos na tabela por derrota" value={rules.tablePoints?.loss ?? 0} min={0} max={10} onChange={loss => set({ tablePoints: { win: rules.tablePoints?.win ?? 3, draw: rules.tablePoints?.draw ?? 1, loss } })} />
        <OptionChips label="Primeiro critério de desempate" options={[{ value: 'goalDifference', label: 'Saldo de gols' }, { value: 'goalsFor', label: 'Gols marcados' }, { value: 'wins', label: 'Vitórias' }]} value={rules.tableTieBreak ?? 'goalDifference'} onChange={tableTieBreak => set({ tableTieBreak })} />
      </> : null}
      {f.id === 'league' ? (
        <OptionChips label="Turnos" options={[{ value: 1, label: 'Turno único', detail: 'Enfrenta cada time uma vez' }, { value: 2, label: 'Ida e volta', detail: 'Enfrenta cada time duas vezes' }]} value={f.leagueLegs} onChange={legs => setFormat({ ...f, leagueLegs: legs as 1 | 2 })} />
      ) : null}
      {f.id === 'league_knockout' ? (
        <>
          <RuleGroupHeading>Calendário e mata-mata</RuleGroupHeading>
          <StepperField label="Rodadas da liga" hint="Quantos jogos você faz antes do mata-mata." value={f.leagueRounds} min={1} max={f.teamCount - 1} onChange={leagueRounds => setFormat({ ...f, leagueRounds })} />
          {playoffMax > 0 ? (
            <StepperField label="Confrontos de playoff"
              hint={playoffTies === 0 ? 'Zero, sem playoff: os 16 primeiros da liga vão direto às oitavas.' : `${32 - f.qualifiedTeams} times vão direto às oitavas e ${playoffTies * 2} disputam ${playoffTies} ${playoffTies === 1 ? 'confronto' : 'confrontos'} de playoff por ${playoffTies} ${playoffTies === 1 ? 'vaga' : 'vagas'}.`}
              value={playoffTies} min={0} max={playoffMax} onChange={ties => setFormat({ ...f, qualifiedTeams: 16 + ties })} />
          ) : <p className="py-3.5 text-[12.5px] text-[var(--ui-text-muted)]">Com 16 times não há playoff: todos vão direto às oitavas.</p>}
        </>
      ) : null}
      {f.id === 'groups_knockout' ? <StepperField label="Rodadas da fase de grupos" hint="Até dois turnos, com mando invertido no returno." value={f.groupRounds} min={1} max={(f.teamsPerGroup - 1) * 2} onChange={groupRounds => setFormat({ ...f, groupRounds })} /> : null}
      {hasKnockout ? (
        <>
          <OptionChips label="Confrontos do mata-mata" options={[{ value: 1, label: 'Jogo único' }, { value: 2, label: 'Ida e volta' }]} value={f.knockoutLegs} onChange={legs => setFormat({ ...f, knockoutLegs: legs as 1 | 2 })} />
          <OptionChips label="Final" options={[{ value: 1, label: 'Jogo único' }, { value: 0, label: 'Ida e volta' }]} value={f.finalSingleLeg ? 1 : 0} onChange={value => setFormat({ ...f, finalSingleLeg: value === 1 })} />
        </>
      ) : null}
        </>
      )}
    </RulePanel>
  );
}
