import { CLUB_PROJECT_DEFINITIONS } from '@shared/game/clubProjects';
import { ALL_PROJECT_IDS, idleProjects } from '@shared/game/ruleset';
import { ObjIcon } from '../../../design-system';
import { LevelPicker, LockedRow, MiniButton, RulePanel, SwitchRow } from '../RuleControls';
import { SectionArt } from '../sectionMeta';
import { cn } from '../../../lib/utils';
import type { EditorCtx } from '../editorCtx';

const allProjects = (level: number) => Object.fromEntries(ALL_PROJECT_IDS.map(id => [id, level]));
const projectName = (title: string) => title.replace(/^(CENTRO|DEPARTAMENTO|NÚCLEO) DE /, '').toLowerCase().replace(/^./, c => c.toUpperCase());

export default function ClubPanel({ ctx }: { ctx: EditorCtx }) {
  const { rules, set, std, off, changed, reset, issuesBySection } = ctx;
  const idle = idleProjects(rules);
  return (
    <RulePanel title="Projetos e missões" description="Os oito projetos do clube: onde cada um começa e até onde evolui. O que cada nível dá não muda." art={<SectionArt id="club" size={32} />} changed={changed.club} onReset={reset.club} issues={issuesBySection.get('club') ?? []}>
      {off.missions ? <LockedRow label="Missões da competição" reason={off.missions} /> : (
        <SwitchRow label="Missões da competição" hint="Desligado, o mural de missões e suas recompensas não aparecem na competição." art={<ObjIcon name="missoes" size={24} />} checked={rules.missionsEnabled !== false} onChange={missionsEnabled => set({ missionsEnabled })} />
      )}
      <SwitchRow label="Projetos do clube" hint="Desligado, o clube fica no nível 1 de todos os projetos." art={<ObjIcon name="clube" size={24} />} checked={rules.club.projects} onChange={projects => set({ club: { ...rules.club, projects } })} />
      {rules.club.projects ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 py-3">
            <span className="text-[12.5px] text-[var(--ui-text-muted)]">Atalhos para todos os projetos</span>
            <div className="flex gap-1.5">
              <MiniButton onClick={() => set({ club: { ...rules.club, start: { ...std.club.start }, max: { ...std.club.max } } })}>Padrão</MiniButton>
              <MiniButton onClick={() => set({ club: { ...rules.club, start: allProjects(5), max: allProjects(5) } })}>Tudo no 5</MiniButton>
              <MiniButton onClick={() => set({ club: { ...rules.club, start: allProjects(1), max: allProjects(1) } })}>Travar todos</MiniButton>
            </div>
          </div>
          {CLUB_PROJECT_DEFINITIONS.map(project => {
            const start = rules.club.start[project.id];
            const max = rules.club.max[project.id];
            const setLevels = (nextStart: number, nextMax: number) => set({ club: { ...rules.club, start: { ...rules.club.start, [project.id]: Math.min(nextStart, nextMax) }, max: { ...rules.club.max, [project.id]: nextMax } } });
            return (
              <div key={project.id} className={cn('flex flex-col gap-3 py-3.5', idle[project.id] && 'opacity-70')}>
                <div className="flex items-center gap-3">
                  <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-[var(--ui-panel-inset)]"><img src={`/projects/${project.id}.webp`} alt="" aria-hidden="true" draggable={false} className="size-10 object-contain" /></span>
                  <div className="min-w-0">
                    <div className="text-[14px] font-bold leading-tight text-[var(--ui-text)]">{projectName(project.title)}</div>
                    <div className="mt-0.5 text-[12px] leading-snug text-[var(--ui-text-muted)]">{max <= start ? (max === 1 ? 'Travado no nível 1' : `Fixo no nível ${max}`) : `Do nível ${start} ao ${max}`}</div>
                    {idle[project.id] ? <div className="mt-0.5 text-[12px] font-semibold leading-snug text-[var(--ui-warning)]">Sem efeito agora. {idle[project.id]}</div> : null}
                  </div>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <LevelPicker label="Começa no" value={start} min={1} max={max} onChange={value => setLevels(value, max)} />
                  <LevelPicker label="Vai até" value={max} min={1} max={5} onChange={value => setLevels(start, value)} />
                </div>
              </div>
            );
          })}
        </>
      ) : null}
    </RulePanel>
  );
}
