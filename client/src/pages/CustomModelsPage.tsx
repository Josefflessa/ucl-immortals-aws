// Modo Personalizado: modelos prontos e salvos, editor das regras e início da competição.
// A competição personalizada é só diversão: não grava nada na conta além dos modelos que a pessoa salva aqui.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ArrowLeft, ChevronRight, RotateCcw, Save, Share2 } from 'lucide-react';
import { toast } from 'sonner';
import { useGame } from '../contexts/GameContext';
import { useAccount } from '../contexts/AccountContext';
import { useAlbum } from '../contexts/AlbumContext';
import { GUEST_PLAY_FEATURES, useAccountGate } from '../components/account/AccountGate';
import { newRuleModelId, useRuleModels } from '../contexts/useRuleModels';
import CustomRulesEditor from '../components/custom/CustomRulesEditor';
import { RulesDrawOverlay } from '../components/custom/CustomDrawOverlays';
import RulesSummaryDock from '../components/custom/RulesSummaryDock';
import {
  RULE_MODEL_NAME_MAX, RULE_PRESETS, PRESET_GROUPS, createStandardRules, surpriseRuleSet, decodeRuleSet, encodeRuleSet, MAX_RULE_MODELS, cloneRuleSet, describeRuleSet, validateRuleSet, isSurvival, type RuleSet, type SavedRuleModel,
} from '@shared/game/ruleset';
import PresetArt from '../components/custom/PresetArt';
import { AppShell, Button, ObjIcon, ConfirmDialog, FixedActionBar, GameModal, IconButton, Input, ModalActions, PageContainer, SectionHeader, Skeleton, StatusBanner, Tab, TabList, Tabs } from '../design-system';

/** As cartas do Álbum nunca vão para o modelo salvo. */
const stripAlbum = (rules: RuleSet): RuleSet => ({ ...rules, pool: { ...rules.pool, albumIds: undefined } });

/** `baseline`: as regras como foram abertas ou salvas pela última vez. Vazio quer dizer que ainda não existem em lugar nenhum. */
const SHARE_PARAM = 'regras';
const shareLink = (code: string) => `${window.location.origin}/?${SHARE_PARAM}=${code}`;
/** Aceita o link inteiro, só o parâmetro ou o código puro. */
const sharedCode = (text: string): string => { const value = text.trim(); const at = value.indexOf(`${SHARE_PARAM}=`); return at >= 0 ? decodeURIComponent(value.slice(at + SHARE_PARAM.length + 1).split(/[&#\s]/)[0]) : value; };

interface Editing { rules: RuleSet; modelId: string | null; name: string; notice: string[]; baseline: string }
const signature = (rules: RuleSet) => JSON.stringify(stripAlbum(rules));

const FORMAT_TAG = { league: 'Liga', league_knockout: 'Liga + Mata-mata', groups_knockout: 'Grupos', knockout: 'Mata-mata' } as const;
const METHOD_TAG = { draft: null, hybrid: 'Híbrido', random: 'Sorteado', album: 'Álbum', auction: 'Leilão' } as const;

function modelTags(rules: RuleSet): string[] {
  if (isSurvival(rules)) return ['Sobrevivência', 'Solo'];
  const tags: string[] = [`${rules.format.teamCount} times`, FORMAT_TAG[rules.format.id]];
  const method = METHOD_TAG[rules.build.method];
  if (method) tags.push(method);
  if (rules.build.method === 'auction') tags.push('Online 2+');
  return tags;
}

function ModelCard({ title, description, art, tags, onOpen, onDelete, onDuplicate }: { title: string; description: string; art: ReactNode; tags?: string[]; onOpen: () => void; onDelete?: () => void; onDuplicate?: () => void }) {
  return (
    <div className="flex items-stretch gap-2">
      <button type="button" onClick={onOpen} className="group flex min-w-0 flex-1 items-center gap-3.5 rounded-xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)] p-3.5 text-left transition-colors hover:border-[var(--ui-line-strong)] active:bg-[var(--ui-surface-2)]">
        <span className="grid size-14 shrink-0 place-items-center rounded-xl bg-[var(--ui-panel-inset)]">{art}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-display text-[22px] uppercase leading-[1.15] tracking-caps text-[var(--ui-text)]">{title}</span>
          {tags?.length ? (
            <span className="mt-1 flex flex-wrap gap-1">
              {tags.map(tag => (
                <span key={tag} className={tag === 'Online 2+' ? 'rounded-md bg-[var(--ui-brand-soft)] px-1.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-[var(--ui-brand-strong)]' : 'rounded-md bg-[var(--ui-surface-2)] px-1.5 py-0.5 text-[10.5px] font-bold text-[var(--ui-text-muted)]'}>
                  {tag}
                </span>
              ))}
            </span>
          ) : null}
          <span className="mt-1 line-clamp-2 text-[12.5px] leading-snug text-[var(--ui-text-muted)]">{description}</span>
        </span>
        <ChevronRight size={18} className="shrink-0 text-[var(--ui-text-faint)] transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
      </button>
      {onDuplicate || onDelete ? (
        <div className="flex w-[4.5rem] shrink-0 flex-col gap-2">
          {onDuplicate ? <button type="button" onClick={onDuplicate} aria-label={`Duplicar o modelo ${title}`} className="min-h-11 flex-1 rounded-xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)] text-[12px] font-bold text-[var(--ui-text-soft)] active:bg-[var(--ui-surface-2)]">Duplicar</button> : null}
          {onDelete ? <button type="button" onClick={onDelete} aria-label={`Apagar o modelo ${title}`} className="min-h-11 flex-1 rounded-xl border border-[var(--ui-line-subtle)] bg-[var(--ui-surface-1)] text-[12px] font-bold text-[var(--ui-text-muted)] active:bg-[var(--ui-danger-soft)]">Apagar</button> : null}
        </div>
      ) : null}
    </div>
  );
}

function ListHeading({ title, hint }: { title: string; hint?: string }) {
  return (
    <div>
      <h2 className="font-display text-[24px] uppercase leading-[1.15] tracking-caps text-[var(--ui-text)]">{title}</h2>
      {hint ? <p className="mt-0.5 text-[12.5px] text-[var(--ui-text-muted)]">{hint}</p> : null}
    </div>
  );
}

export default function CustomModelsPage() {
  const { state, dispatch, createRoom } = useGame();
  const [creating, setCreating] = useState(false);
  useEffect(() => {
    if (!creating) return undefined;
    const timer = setTimeout(() => { setCreating(false); toast.error('A sala demorou para abrir. Tente de novo.'); }, 12000);
    return () => clearTimeout(timer);
  }, [creating]);
  const { account } = useAccount();
  const { requireAccount } = useAccountGate();
  const { models, error, save, remove } = useRuleModels(account?.id ?? null);
  const [editing, setEditing] = useState<Editing | null>(null);
  /** Regras recém-sorteadas: a cena toca por cima do editor, que já abriu por baixo com elas. */
  const [drawnRules, setDrawnRules] = useState<RuleSet | null>(null);
  const [saveOpen, setSaveOpen] = useState(false);
  const [saveName, setSaveName] = useState('');
  const [saveAsNew, setSaveAsNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [toDelete, setToDelete] = useState<SavedRuleModel | null>(null);
  const [savedNotice, setSavedNotice] = useState('');
  const [codeInput, setCodeInput] = useState('');
  const [codeError, setCodeError] = useState('');
  const [leaveOpen, setLeaveOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [groupFilter, setGroupFilter] = useState<'all' | (typeof PRESET_GROUPS)[number]['id']>('all');

  const validation = useMemo(() => (editing ? validateRuleSet(editing.rules) : null), [editing]);
  const canPlay = !!validation && validation.errors.length === 0;
  const onlineOnly = editing?.rules.build.method === 'auction';
  const soloOnly = !!editing && isSurvival(editing.rules);

  const { album } = useAlbum();
  // Cartas que a conta tem agora, para o pool "Meu Álbum".
  const ownedIds = useMemo(() => Array.from(album?.stickers ?? []).filter(([, sticker]) => sticker.copies > 0).map(([id]) => id), [album]);
  /** As cartas do Álbum entram nas regras só enquanto se edita ou joga (nunca no modelo salvo nem na sala: o servidor lê o Álbum de cada jogador). */
  const shape = (rules: RuleSet): RuleSet => {
    const next = cloneRuleSet(rules);
    if (next.pool.source === 'album') next.pool.albumIds = ownedIds; else delete next.pool.albumIds;
    return next;
  };
  const forMode = shape;
  const openModel = (model: SavedRuleModel) => { const rules = forMode(model.rules); setEditing({ rules, modelId: model.id, name: model.name, notice: model.adjusted, baseline: signature(rules) }); };
  const duplicateModel = (model: SavedRuleModel) => setEditing({ rules: forMode(model.rules), modelId: null, name: `${model.name} (cópia)`.slice(0, RULE_MODEL_NAME_MAX), notice: model.adjusted, baseline: '' });
  const openShared = (text: string): boolean => {
    const decoded = decodeRuleSet(sharedCode(text));
    if (!decoded) return false;
    setEditing({ rules: forMode(decoded.rules), modelId: null, name: '', notice: decoded.adjusted, baseline: '' });
    return true;
  };
  const openCode = () => {
    if (!openShared(codeInput)) { setCodeError('Não consegui abrir esse link ou código.'); return; }
    setCodeError('');
    setCodeInput('');
  };
  // Link de um amigo (?regras=...): abre direto nas regras dele.
  useEffect(() => {
    const url = new URL(window.location.href);
    const code = url.searchParams.get(SHARE_PARAM);
    if (!code) return;
    url.searchParams.delete(SHARE_PARAM);
    window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);
    if (!openShared(code)) toast.error('Esse link de regras não abriu. Peça para mandarem de novo.');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const share = async () => {
    if (!editing) return;
    const link = shareLink(encodeRuleSet(stripAlbum(editing.rules)));
    try {
      if (typeof navigator.share === 'function') { await navigator.share({ title: editing.name || 'Regras do Modo Personalizado', text: 'Joga comigo com essas regras no UCL Immortals:', url: link }); return; }
      await navigator.clipboard.writeText(link);
      toast.success('Link copiado. Quem abrir já cai nas suas regras.');
    } catch (reason) {
      if (reason instanceof DOMException && reason.name === 'AbortError') return;
      toast.error('Não foi possível compartilhar neste aparelho.');
    }
  };
  const openPreset = (rules: RuleSet) => { const shaped = forMode(rules); setEditing({ rules: shaped, modelId: null, name: '', notice: [], baseline: signature(shaped) }); };
  const openSurprise = () => {
    const rules = forMode(surpriseRuleSet());
    setEditing({ rules, modelId: null, name: '', notice: [], baseline: '' });
    setDrawnRules(rules);
  };
  const dirty = !!editing && signature(editing.rules) !== editing.baseline;

  const leave = () => { setEditing(null); setSavedNotice(''); setLeaveOpen(false); };
  const back = () => {
    if (editing) { if (dirty) setLeaveOpen(true); else leave(); return; }
    dispatch({ type: 'SET_PHASE', phase: 'menu' });
  };

  /** Solo ou sala: todas as regras valem nos dois. */
  const play = (target: 'solo' | 'room') => {
    if (!editing || !canPlay || (target === 'room' && soloOnly)) return;
    const rules = validateRuleSet(editing.rules, { forPlay: true }).rules;
    if (target === 'room') {
      if (!account) { requireAccount(GUEST_PLAY_FEATURES.room); return; }
      // A sala guarda as regras (o servidor valida de novo) e o lobby abre quando ela é criada.
      if (creating) return;
      setCreating(true);
      dispatch({ type: 'SET_ONLINE_SETUP_INTENT', intent: 'create' });
      // As cartas do Álbum nunca vão para a sala: o servidor lê o Álbum de cada jogador na conta dele.
      createRoom(state.playerName.trim(), rules.format, rules.bots.difficulty, stripAlbum(rules));
      return;
    }
    // O reducer valida de novo: regra inválida nunca chega ao motor.
    dispatch({ type: 'SET_RULESET', rules });
    dispatch({ type: 'SET_PHASE', phase: 'crest' });
  };

  const openSave = () => {
    if (!editing) return;
    if (!account) { requireAccount(GUEST_PLAY_FEATURES.saveModel); return; }
    setSaveName(editing.name);
    setSaveAsNew(!editing.modelId);
    setSaveError('');
    setSaveOpen(true);
  };

  const confirmSave = async () => {
    if (!editing || saving) return;
    const name = saveName.replace(/\s+/g, ' ').trim();
    if (name.length < 1) { setSaveError('Dê um nome ao modelo.'); return; }
    setSaving(true);
    setSaveError('');
    try {
      const id = !saveAsNew && editing.modelId ? editing.modelId : newRuleModelId();
      const model = await save(id, name, stripAlbum(editing.rules));
      setEditing({ ...editing, modelId: model.id, name: model.name, baseline: signature(editing.rules) });
      setSavedNotice(`Modelo "${model.name}" salvo.`);
      setSaveOpen(false);
    } catch (reason) {
      setSaveError(reason instanceof Error ? reason.message : 'Não foi possível salvar agora.');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    try { await remove(toDelete.id); } catch { toast.error('Não foi possível apagar agora. Tente de novo.'); }
    setToDelete(null);
  };

  const full = models !== null && models.length >= MAX_RULE_MODELS;

  return (
    <AppShell>
      <PageContainer wide className="flex flex-col gap-5 pb-44 pt-[max(1rem,env(safe-area-inset-top))] xl:pb-32">
        {editing ? (
          <>
            <SectionHeader title={editing.name || 'Novo modelo'}
              actions={<div className="flex gap-2">
                <IconButton label="Salvar" onClick={openSave} disabled={!canPlay} title="Salvar este modelo na sua conta"><Save size={18} aria-hidden="true" /></IconButton>
                <IconButton label="Compartilhar" onClick={share} disabled={!canPlay} title="Compartilhar: copia um link com estas regras para mandar a um amigo"><Share2 size={18} aria-hidden="true" /></IconButton>
                <IconButton label="Regras oficiais" onClick={() => setResetOpen(true)} disabled={signature(editing.rules) === signature(createStandardRules())} title="Regras oficiais: volta todas as regras às do jogo oficial"><RotateCcw size={18} aria-hidden="true" /></IconButton>
              </div>} />
            {editing.notice.length > 0 ? <StatusBanner tone="warning" title="Modelo ajustado">{editing.notice.join(' ')}</StatusBanner> : null}
            {onlineOnly ? <StatusBanner tone="default">O leilão ao vivo é exclusivo para salas online com 2 ou mais jogadores.</StatusBanner> : null}
            {soloOnly ? <StatusBanner tone="default">A Sobrevivência é só para jogar solo, sem sala online.</StatusBanner> : null}
            {savedNotice ? <StatusBanner tone="success">{savedNotice}</StatusBanner> : null}
            <CustomRulesEditor rules={editing.rules} onChange={rules => { setEditing({ ...editing, rules: shape(rules) }); setSavedNotice(''); }} />
          </>
        ) : (
          <>
            <SectionHeader title="Modo Personalizado" description="Sem ranking, conquistas ou recompensas. Crie suas regras ou comece por um modelo." />
            {error ? <StatusBanner tone="warning">{error}</StatusBanner> : null}
            <form aria-label="Abrir código de regras" className="flex flex-col gap-1.5" onSubmit={event => { event.preventDefault(); if (codeInput.trim()) openCode(); }}>
              <div className="flex gap-2">
                <Input value={codeInput} onChange={event => { setCodeInput(event.target.value); setCodeError(''); }} placeholder="Cole o link ou código de regras de um amigo" aria-label="Link ou código de regras" className="min-w-0 flex-1" />
                <Button type="submit" intent="secondary" disabled={!codeInput.trim()}>Abrir</Button>
              </div>
              {codeError ? <p role="alert" className="text-[12px] text-[var(--ui-danger)]">{codeError}</p> : null}
            </form>
            {account ? <section aria-label="Seus modelos" className="flex flex-col gap-3">
              <ListHeading title="Seus modelos" hint="Regras que você salvou para jogar de novo." />
              {models === null ? <Skeleton className="h-[4.25rem] w-full rounded-xl" aria-label="Carregando seus modelos" />
                : models.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[var(--ui-line-strong)] px-3.5 py-3">
                    <p className="text-[14px] font-bold text-[var(--ui-text)]">Nenhum modelo salvo</p>
                    <p className="mt-0.5 text-[12.5px] leading-snug text-[var(--ui-text-muted)]">Monte as regras, salve e use de novo quando quiser.</p>
                  </div>
                )
                  : <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">{models.map(model => (
                    <ModelCard key={model.id} art={<ObjIcon name="paleta" size={36} />} title={model.name} tags={modelTags(model.rules)} description={describeRuleSet(model.rules).lines.slice(0, 2).join('. ')} onOpen={() => openModel(model)} onDuplicate={() => duplicateModel(model)} onDelete={() => setToDelete(model)} />
                  ))}</div>}
            </section> : null}
            <Tabs value={groupFilter} onValueChange={v => setGroupFilter(v as typeof groupFilter)}>
              <TabList aria-label="Filtrar modelos prontos" className="ui-tabs--equal sm:w-fit">
                <Tab value="all">Todos</Tab>
                {PRESET_GROUPS.map(group => <Tab key={group.id} value={group.id}>{group.label}</Tab>)}
              </TabList>
            </Tabs>
            {PRESET_GROUPS.filter(group => groupFilter === 'all' || group.id === groupFilter).map(group => (
              <section key={group.id} aria-label={`Modelos prontos: ${group.label}`} className="flex flex-col gap-3">
                <ListHeading title={group.label} hint={group.hint} />
                <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                  {RULE_PRESETS.filter(preset => preset.group === group.id).map(preset => <ModelCard key={preset.id} art={<PresetArt id={preset.id} size={36} />} title={preset.name} tags={modelTags(preset.rules)} description={preset.description} onOpen={() => openPreset(preset.rules)} />)}
                </div>
              </section>
            ))}
          </>
        )}
      </PageContainer>

      <FixedActionBar contentClassName="flex-col !gap-2">
        {editing ? <RulesSummaryDock rules={editing.rules} /> : null}
        <div className="flex gap-2 sm:gap-3">
        <IconButton size="large" label={editing ? 'Voltar para a lista de modelos' : 'Voltar para o início'} onClick={back} className="shrink-0"><ArrowLeft size={20} aria-hidden="true" /></IconButton>
        {editing ? (
          <>
            {!soloOnly ? <Button intent={onlineOnly ? 'primary' : 'secondary'} size="large" onClick={() => play('room')} disabled={!canPlay} loading={creating} className="min-w-0 flex-[1.2] whitespace-nowrap max-sm:!px-2 max-sm:!text-base"><span className={creating ? 'sr-only' : undefined}>Criar sala</span></Button> : null}
            {!onlineOnly ? <Button intent="primary" size="large" onClick={() => play('solo')} disabled={!canPlay} className="min-w-0 flex-[1.4] whitespace-nowrap max-sm:!px-2">Jogar solo</Button> : null}
          </>
        ) : (
          <>
            <Button intent="secondary" size="large" onClick={openSurprise} aria-label="Sortear regras" title="Sortear regras" className="min-w-0 flex-1">Sortear</Button>
            <Button intent="primary" size="large" onClick={() => openPreset(RULE_PRESETS[0].rules)} className="min-w-0 flex-[1.2]">Criar do zero</Button>
          </>
        )}
        </div>
      </FixedActionBar>

      <GameModal open={saveOpen} onOpenChange={setSaveOpen} title="Salvar modelo" size="sm"
        footer={<ModalActions>
          <Button intent="secondary" onClick={() => setSaveOpen(false)}>Cancelar</Button>
          <Button intent="primary" loading={saving} onClick={confirmSave} disabled={full && saveAsNew}>Salvar</Button>
        </ModalActions>}>
        <div className="flex flex-col gap-3">
          <label className="flex flex-col gap-1.5 text-[13px] font-bold text-[var(--ui-text-soft)]">
            Nome do modelo
            <Input value={saveName} maxLength={RULE_MODEL_NAME_MAX} onChange={event => setSaveName(event.target.value)} placeholder="Ex.: Copa dos amigos" autoFocus />
          </label>
          {editing?.modelId ? (
            <div role="radiogroup" aria-label="Como salvar" className="grid grid-cols-2 gap-2">
              {[{ value: false, label: 'Atualizar este' }, { value: true, label: 'Salvar como novo' }].map(option => (
                <button key={String(option.value)} type="button" role="radio" aria-checked={saveAsNew === option.value} onClick={() => setSaveAsNew(option.value)}
                  className={`min-h-11 rounded-xl border px-2 text-[13px] font-bold ${saveAsNew === option.value ? 'border-[var(--ui-brand)] bg-[var(--ui-brand-soft)] text-[var(--ui-brand-strong)]' : 'border-[var(--ui-line-subtle)] text-[var(--ui-text-muted)]'}`}>{option.label}</button>
              ))}
            </div>
          ) : null}
          {full && saveAsNew ? <p className="text-[12px] text-[var(--ui-warning)]">Você já tem {MAX_RULE_MODELS} modelos. Apague um para salvar outro.</p> : null}
          {saveError ? <p role="alert" className="text-[12px] text-[var(--ui-danger)]">{saveError}</p> : null}
        </div>
      </GameModal>

      <ConfirmDialog open={leaveOpen} onOpenChange={setLeaveOpen} title="Sair sem salvar?" description="Você mexeu nas regras e ainda não salvou nem jogou. Se sair agora, essas mudanças se perdem." confirmLabel="Sair" onConfirm={leave} />
      <ConfirmDialog open={resetOpen} onOpenChange={setResetOpen} title="Voltar tudo ao padrão?" description="Todas as mesas voltam às regras do jogo oficial. O nome do modelo continua o mesmo." confirmLabel="Voltar ao padrão" onConfirm={() => { if (editing) setEditing({ ...editing, rules: shape(createStandardRules()) }); setSavedNotice(''); setResetOpen(false); }} />
      {drawnRules ? <RulesDrawOverlay rules={drawnRules} onDone={() => setDrawnRules(null)} /> : null}
      <ConfirmDialog open={!!toDelete} onOpenChange={open => { if (!open) setToDelete(null); }} title="Apagar modelo?"
        description={`O modelo "${toDelete?.name ?? ''}" será apagado da sua conta. Isso não pode ser desfeito.`} confirmLabel="Apagar" onConfirm={confirmDelete} />
    </AppShell>
  );
}
