import { NUMERIC_RULES, isSurvival, type IntensityLevel } from '@shared/game/ruleset';
import { LevelScale, RuleGroupHeading, RulePanel, StepperField, SwitchRow } from '../RuleControls';
import { bounds } from '../ruleData';
import { SectionArt } from '../sectionMeta';
import type { EditorCtx } from '../editorCtx';

const INTENSITY_STEPS = (kind: 'lesão' | 'cartão'): { value: IntensityLevel; label: string; description: string }[] => {
  const f = kind === 'lesão';
  const what = f ? 'lesão' : 'cartão', plural = f ? 'lesões' : 'cartões', of = f ? 'das' : 'dos';
  return [
  { value: 'off', label: 'Sem', description: `Nenhum${f ? 'a' : ''} ${what} acontece.` },
  { value: 'low', label: 'Raras', description: `Metade ${of} ${plural} do jogo normal.` },
  { value: 'normal', label: 'Normais', description: 'Padrão: a frequência normal do jogo.' },
  { value: 'high', label: 'Altas', description: `O dobro ${of} ${plural} do jogo normal.` },
  { value: 'extreme', label: 'Máximas', description: `Três vezes mais ${plural} do que no jogo normal.` },
  ];
};

export default function MatchPanel({ ctx }: { ctx: EditorCtx }) {
  const { rules, set, changed, reset, issuesBySection, hasKnockout } = ctx;
  return (
    <RulePanel title="Partida" description="Com que frequência lesões e cartões acontecem. O que o Departamento Médico faz não muda." art={<SectionArt id="match" size={32} />} changed={changed.match} onReset={reset.match} issues={issuesBySection.get('match') ?? []}>
      <LevelScale label="Lesões" hint="Só a frequência muda. A duração das lesões e o que o Departamento Médico faz ficam no padrão." steps={INTENSITY_STEPS('lesão')} value={rules.match.injuries} onChange={injuries => set({ match: { ...rules.match, injuries } })} />
      <LevelScale label="Cartões" hint="Amarelos e vermelhos nas faltas." steps={INTENSITY_STEPS('cartão')} value={rules.match.cards} onChange={cards => set({ match: { ...rules.match, cards } })} />
      {hasKnockout || isSurvival(rules) ? <SwitchRow label="Prorrogação no mata-mata" hint="Desligado, o confronto empatado depois dos 90 minutos (ou do agregado) vai direto aos pênaltis." checked={rules.match.extraTime} onChange={extraTime => set({ match: { ...rules.match, extraTime } })} /> : null}
      {rules.match.cards !== 'off' ? <SwitchRow label="Suspensões" hint="Desligado, vermelho e três amarelos não tiram ninguém da partida seguinte." checked={rules.match.suspensions} onChange={suspensions => set({ match: { ...rules.match, suspensions } })} /> : null}
      <RuleGroupHeading>Entrosamento e evolução</RuleGroupHeading>
      <SwitchRow label="Química do time" hint="Desligada, ligações por país e clube não dão bônus de entrosamento." checked={rules.match.chemistry !== false} onChange={chemistry => set({ match: { ...rules.match, chemistry } })} />
      <SwitchRow label="Plano de jogo" hint="Desligado, não há trocas automáticas de tática durante a partida. A tática vale do começo ao fim." checked={rules.match.tacticalPlan !== false} onChange={tacticalPlan => set({ match: { ...rules.match, tacticalPlan } })} />
      <SwitchRow label="Evolução dos jogadores" hint="Desligada, as cartas não ganham pontos de atributo nem especializações durante a competição." checked={rules.match.playerGrowth !== false} onChange={playerGrowth => set({ match: { ...rules.match, playerGrowth } })} />
      <StepperField
        label={NUMERIC_RULES.matchClockSeconds.label}
        hint="Tempo que o relógio leva para percorrer os 90 minutos no campo ao vivo (o relógio pausa nos lances de perigo, então todos os lances acontecem normalmente). Padrão: 20s."
        value={rules.match.clockSeconds ?? 20}
        {...bounds('matchClockSeconds')}
        suffix="s"
        onChange={clockSeconds => set({ match: { ...rules.match, clockSeconds: clockSeconds === 20 ? undefined : clockSeconds } })}
      />
      {rules.match.watchAllMatches ? null : (
        <SwitchRow
          label="Intervalo tático aos 45'"
          hint="Pausa a partida no intervalo para fazer até 5 substituições com o banco e ajustar formação ou tática olhando placar, cartões e lesões. Online, a partida segue quando os dois lados apertam Pronto."
          checked={rules.match.halftimePause === true}
          onChange={halftimePause => set({ match: { ...rules.match, halftimePause: halftimePause || undefined } })}
        />
      )}
      {isSurvival(rules) ? null : (
        <SwitchRow
          label="Acompanhar todas as partidas"
          hint="Você não entra na sua partida: a tela da rodada mostra todos os jogos ao mesmo tempo, com relógio, placar e os lances (gols, cartões, lesões) em cada card. A velocidade segue o relógio acima. Não convive com o intervalo tático."
          checked={rules.match.watchAllMatches === true}
          onChange={watchAllMatches => set({ match: { ...rules.match, watchAllMatches: watchAllMatches || undefined, halftimePause: undefined } })}
        />
      )}
    </RulePanel>
  );
}
