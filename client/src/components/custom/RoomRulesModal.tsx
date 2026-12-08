// O anfitrião de uma sala personalizada ajusta as regras no lobby. O servidor valida de novo e avisa todo mundo.
import { useEffect, useMemo, useState } from 'react';
import { Button, GameModal, ModalActions } from '../../design-system';
import { cloneRuleSet, validateRuleSet, type RuleSet } from '@shared/game/ruleset';
import CustomRulesEditor from './CustomRulesEditor';
import RulesSummaryDock from './RulesSummaryDock';

export default function RoomRulesModal({ open, onOpenChange, rules, onSave }: { open: boolean; onOpenChange: (open: boolean) => void; rules: RuleSet; onSave: (rules: RuleSet) => void }) {
  const [draft, setDraft] = useState<RuleSet>(() => cloneRuleSet(rules));
  // Só ao abrir parte das regras que a sala tem agora: uma atualização da sala com o modal aberto não apaga o que o anfitrião já mexeu.
  useEffect(() => { if (open) setDraft(cloneRuleSet(rules)); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  const valid = useMemo(() => validateRuleSet(draft).errors.length === 0, [draft]);
  return (
    <GameModal open={open} onOpenChange={onOpenChange} title="Regras da sala" size="full" bodyClassName="pt-20"
      footer={<div className="flex w-full flex-col gap-2.5">
        <RulesSummaryDock rules={draft} />
        <ModalActions>
          <Button intent="secondary" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button intent="primary" disabled={!valid} onClick={() => { onSave(validateRuleSet(draft).rules); onOpenChange(false); }}>{valid ? 'Salvar regras' : 'Ajuste as regras em vermelho'}</Button>
        </ModalActions>
      </div>}>
      <CustomRulesEditor rules={draft} onChange={setDraft} />
    </GameModal>
  );
}
