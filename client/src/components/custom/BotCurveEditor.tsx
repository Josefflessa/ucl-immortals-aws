// Visual preview + numeric fine-tuning for the bots' strength curve in Modo Personalizado.
// Uses the exact engine formulas (shapeCampaignProgress, botDefaultCurvePercents, BOT_SQUAD_PROFILE)
// so the chart, estimated overall and match engine never disagree.
import { BOT_DIFFICULTIES, NUMERIC_RULES, type BotDifficulty, type BotGrowth, type RuleSet } from '@shared/game/ruleset';
import { BOT_SQUAD_PROFILE, botDefaultCurvePercents, shapeCampaignProgress } from '@shared/game/engine/difficultyCurve';
import { botDefaultBaseProfile } from '@shared/game/engine/bots';
import { MiniButton, RuleGroupHeading, StepperField } from './RuleControls';

interface BotCurveEditorProps {
  bots: RuleSet['bots'];
  difficultyLabel: string;
  onChange: (next: RuleSet['bots']) => void;
}

const CHART = { w: 320, h: 112, left: 36, right: 14, top: 14, bottom: 22 } as const;
const SAMPLES = 24;

function pctAt(startPct: number, endPct: number, growth: BotGrowth, progress: number): number {
  const shaped = shapeCampaignProgress(progress, growth);
  return Math.round(startPct + (endPct - startPct) * shaped);
}

function buildPolyline(startPct: number, endPct: number, growth: BotGrowth, yOf: (pct: number) => number): string {
  const spanX = CHART.w - CHART.left - CHART.right;
  const pts: string[] = [];
  for (let i = 0; i <= SAMPLES; i++) {
    const t = i / SAMPLES;
    const x = CHART.left + t * spanX;
    const y = yOf(startPct + (endPct - startPct) * shapeCampaignProgress(t, growth));
    pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  }
  return pts.join(' ');
}

export default function BotCurveEditor({ bots, difficultyLabel, onChange }: BotCurveEditorProps) {
  const levelIndex = Math.max(0, BOT_DIFFICULTIES.indexOf(bots.difficulty as BotDifficulty));
  const defaults = botDefaultCurvePercents(levelIndex);
  const defaultBase = botDefaultBaseProfile(levelIndex);
  const baseOverall = bots.baseOverall ?? defaultBase.baseOverall;
  const chemPct = bots.chemPct ?? defaultBase.chemPct;
  const rawBaseOverall = bots.baseOverall ?? BOT_SQUAD_PROFILE[levelIndex].overall;
  const uniqueCount = Math.max(0, Math.min(11, bots.uniques ?? 0));
  const displayBaseOverall = Math.round(((11 - uniqueCount) * rawBaseOverall + uniqueCount * 99) / 11);
  const isFlat = bots.growth === 'flat';

  const startPct = bots.startPct ?? defaults.startPct;
  const endPct = isFlat ? startPct : (bots.endPct ?? defaults.endPct);
  const isBaseCustom = (bots.baseOverall !== undefined && bots.baseOverall !== defaultBase.baseOverall)
    || (bots.chemPct !== undefined && bots.chemPct !== defaultBase.chemPct);
  const isCurveCustom = (bots.startPct !== undefined && bots.startPct !== defaults.startPct)
    || (!isFlat && bots.endPct !== undefined && bots.endPct !== defaults.endPct);
  const isCustom = isBaseCustom || isCurveCustom;

  const midPct = pctAt(startPct, endPct, bots.growth, 0.5);

  // Dynamic Y axis that always frames the active curve, the default reference and the 100% baseline cleanly.
  const allValues = [100, startPct, endPct, defaults.startPct, defaults.endPct];
  const minY = Math.floor((Math.min(...allValues) - 10) / 10) * 10;
  const maxY = Math.ceil((Math.max(...allValues) + 10) / 10) * 10;
  const plotH = CHART.h - CHART.top - CHART.bottom;
  const yOf = (pct: number) => CHART.top + ((maxY - pct) / Math.max(10, maxY - minY)) * plotH;

  const activeLine = buildPolyline(startPct, endPct, bots.growth, yOf);
  const baselineY = CHART.h - CHART.bottom;
  const areaPoints = `${CHART.left},${baselineY} ${activeLine} ${CHART.w - CHART.right},${baselineY}`;
  const defaultLine = isCurveCustom || bots.growth !== 'standard'
    ? buildPolyline(defaults.startPct, defaults.endPct, 'standard', yOf)
    : null;

  const spanX = CHART.w - CHART.left - CHART.right;
  const stops = [
    { label: 'Início', pct: startPct, x: CHART.left, y: yOf(startPct) },
    { label: 'Meio', pct: midPct, x: CHART.left + spanX * 0.5, y: yOf(midPct) },
    { label: 'Final', pct: endPct, x: CHART.w - CHART.right, y: yOf(endPct) },
  ];

  const updateBaseOverall = (value: number) => onChange({
    ...bots,
    baseOverall: value === defaultBase.baseOverall ? undefined : value,
  });
  const updateChemPct = (value: number) => onChange({
    ...bots,
    chemPct: value === defaultBase.chemPct ? undefined : value,
  });
  const updateStart = (value: number) => onChange({
    ...bots,
    startPct: value === defaults.startPct ? undefined : value,
  });
  const updateEnd = (value: number) => onChange({
    ...bots,
    endPct: value === defaults.endPct ? undefined : value,
  });
  const resetAll = () => onChange({
    ...bots,
    baseOverall: undefined,
    chemPct: undefined,
    startPct: undefined,
    endPct: undefined,
  });

  const yTicks = Array.from(new Set([minY, 100, maxY])).filter(v => v >= minY && v <= maxY);

  return (
    <div className="space-y-1">
      <div className="my-2 rounded-xl border border-[var(--ui-line-subtle)] bg-[var(--ui-panel-inset)] p-3.5 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[13px] font-bold text-[var(--ui-text)]">Curva de força dos bots</div>
            <div className="text-[11.5px] text-[var(--ui-text-muted)]">
              {isCustom ? `Ajuste manual sobre ${difficultyLabel}` : `Padrão ${difficultyLabel} (base OVR ~${displayBaseOverall}, ${defaults.startPct}% → ${defaults.endPct}%)`}
            </div>
          </div>
          {isCustom ? <MiniButton onClick={resetAll}>Usar padrão</MiniButton> : null}
        </div>

        <svg
          viewBox={`0 0 ${CHART.w} ${CHART.h}`}
          className="mt-3 block h-auto w-full select-none"
          role="img"
          aria-label={`Curva de força dos bots: início ${startPct}%, meio ${midPct}%, final ${endPct}%`}
        >
          <defs>
            <linearGradient id="bot-curve-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--ui-brand)" stopOpacity="0.28" />
              <stop offset="100%" stopColor="var(--ui-brand)" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {yTicks.map(tick => {
            const y = yOf(tick);
            const isBase = tick === 100;
            return (
              <g key={tick}>
                <line
                  x1={CHART.left}
                  y1={y}
                  x2={CHART.w - CHART.right}
                  y2={y}
                  stroke={isBase ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.08)'}
                  strokeDasharray={isBase ? '3 3' : undefined}
                />
                <text
                  x={CHART.left - 6}
                  y={y + 3.5}
                  textAnchor="end"
                  fontSize="9.5"
                  fill={isBase ? 'var(--ui-text-soft)' : 'var(--ui-text-faint)'}
                  style={{ fontVariantNumeric: 'tabular-nums' }}
                >
                  {tick}%
                </text>
              </g>
            );
          })}

          {defaultLine ? (
            <polyline
              points={defaultLine}
              fill="none"
              stroke="rgba(255,255,255,0.28)"
              strokeWidth="1.5"
              strokeDasharray="4 4"
            />
          ) : null}

          <polygon points={areaPoints} fill="url(#bot-curve-fill)" />
          <polyline
            points={activeLine}
            fill="none"
            stroke="var(--ui-brand)"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          {stops.map(stop => (
            <g key={stop.label}>
              <circle cx={stop.x} cy={stop.y} r="3.8" fill="var(--ui-brand-strong)" stroke="var(--ui-surface-1)" strokeWidth="1.5" />
              <text
                x={stop.x}
                y={CHART.h - 5}
                textAnchor={stop.label === 'Início' ? 'start' : stop.label === 'Final' ? 'end' : 'middle'}
                fontSize="10"
                fontWeight="700"
                fill="var(--ui-text-faint)"
              >
                {stop.label}
              </text>
            </g>
          ))}
        </svg>

        <div className="mt-2.5 grid grid-cols-3 gap-2 border-t border-[var(--ui-line-subtle)] pt-2.5">
          {stops.map(stop => (
            <div key={stop.label} className="rounded-lg bg-[var(--ui-surface-2)]/70 px-2.5 py-2 text-center">
              <div className="text-[10.5px] font-bold uppercase tracking-wide text-[var(--ui-text-faint)]">{stop.label}</div>
              <div className="mt-0.5 font-display text-[20px] leading-none tabular-nums text-[var(--ui-brand-strong)]">{stop.pct}%</div>
              <div className="mt-0.5 text-[11px] tabular-nums text-[var(--ui-text-muted)]">OVR ~{Math.round(displayBaseOverall * stop.pct / 100)}</div>
            </div>
          ))}
        </div>
      </div>

      <RuleGroupHeading>Elenco base</RuleGroupHeading>
      <StepperField
        label={NUMERIC_RULES.botBaseOverall.label}
        hint="Overall médio alvo das cartas sorteadas para os bots antes da evolução da campanha."
        value={baseOverall}
        min={NUMERIC_RULES.botBaseOverall.min}
        max={NUMERIC_RULES.botBaseOverall.max}
        step={NUMERIC_RULES.botBaseOverall.step}
        onChange={updateBaseOverall}
      />
      <StepperField
        label={NUMERIC_RULES.botChemPct.label}
        hint="Quanto os bots priorizam química entre clube e país e um técnico compatível com a formação."
        value={chemPct}
        min={NUMERIC_RULES.botChemPct.min}
        max={NUMERIC_RULES.botChemPct.max}
        step={NUMERIC_RULES.botChemPct.step}
        suffix="%"
        onChange={updateChemPct}
      />

      <RuleGroupHeading>Evolução percentual</RuleGroupHeading>
      <StepperField
        label={NUMERIC_RULES.botStartPct.label}
        hint="Multiplicador aplicado aos atributos dos bots logo na 1ª rodada."
        value={startPct}
        min={NUMERIC_RULES.botStartPct.min}
        max={NUMERIC_RULES.botStartPct.max}
        step={NUMERIC_RULES.botStartPct.step}
        suffix="%"
        onChange={updateStart}
      />
      <StepperField
        label={NUMERIC_RULES.botEndPct.label}
        hint={isFlat ? 'Na evolução constante, os bots mantêm a força inicial até o fim.' : 'Multiplicador alcançado na final. Pode ser maior, igual ou menor que o início.'}
        value={endPct}
        min={NUMERIC_RULES.botEndPct.min}
        max={NUMERIC_RULES.botEndPct.max}
        step={NUMERIC_RULES.botEndPct.step}
        suffix="%"
        disabled={isFlat}
        onChange={updateEnd}
      />
    </div>
  );
}
