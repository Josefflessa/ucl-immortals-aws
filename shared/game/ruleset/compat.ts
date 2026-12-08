// Modo Personalizado: que regras valem junto com quais. É a fonte única do editor, do resumo, da validação e do servidor,
// para uma regra nunca ficar visível (ou valer) quando outra a torna sem sentido.
import { DEFAULT_SURVIVAL_CONFIG } from '../survival';
import { CARD_INFO_KEYS, type BuildMethod, type CardInfoKey, type RuleSet } from './types';

export const isSurvival = (rules: Pick<RuleSet, 'survival'> | null | undefined): boolean => rules?.survival?.enabled === true;

export type GameKind = 'competition' | 'survival';

/** Assuntos que o editor pode esconder, cada um com o motivo mostrado no lugar do controle. */
export type InactiveTopic = 'format' | 'recruitment' | 'matchCredits' | 'bets' | 'missions' | 'onlineEconomy';

const SURVIVAL_REASONS: Record<InactiveTopic, string> = {
  format: 'A Sobrevivência tem ondas e Chefes no lugar de tabela e mata-mata.',
  recruitment: 'Na Sobrevivência você se reforça com a melhoria escolhida após cada vitória.',
  matchCredits: 'A Sobrevivência paga os próprios créditos por onda.',
  bets: 'Não há palpites na Sobrevivência.',
  missions: 'Não há mural de missões na Sobrevivência.',
  onlineEconomy: 'A Sobrevivência é só solo, sem sala online.',
};

/** O que não vale com as regras atuais, com o motivo. Vazio quando tudo vale. */
export function inactiveTopics(rules: RuleSet): Partial<Record<InactiveTopic, string>> {
  return isSurvival(rules) ? { ...SURVIVAL_REASONS } : {};
}

/** Projetos do clube que não fariam nada com as regras atuais (o editor marca, o jogador ainda pode mexer). */
export function idleProjects(rules: RuleSet): Record<string, string> {
  const off = inactiveTopics(rules);
  const idle: Record<string, string> = {};
  if (off.recruitment || rules.format.rewards.reinforcement === 'off') idle.recruitment = 'Sem recrutamento, não há ofertas para ampliar.';
  if (off.bets || !rules.economy.bets) idle.betting = 'Sem palpites, não há o que administrar.';
  if (rules.match.injuries === 'off') idle.medical = 'Sem lesões, ninguém precisa de tratamento.';
  if (off.matchCredits || !rules.format.rewards.pointsEnabled) idle.supporters = 'Sem créditos por partida, a torcida não rende nada.';
  if (off.missions || rules.missionsEnabled === false) idle.missions = 'Sem missões, não há mural para aprimorar.';
  return idle;
}

/** Jeitos de montar o time que não funcionam com as regras atuais, com o motivo. */
export function lockedBuildMethods(rules: RuleSet): Partial<Record<BuildMethod, string>> {
  return isSurvival(rules) ? { auction: 'O leilão só acontece em sala online, e a Sobrevivência é só solo.' } : {};
}

/** Troca o tipo de jogo e já ajusta o que deixaria de combinar (o leilão, por exemplo, volta para o draft). */
export function setGameKind(rules: RuleSet, kind: GameKind): RuleSet {
  if (kind === 'competition') return { ...rules, survival: undefined };
  const method = rules.build.method === 'auction' ? 'draft' : rules.build.method;
  return { ...rules, build: { ...rules.build, method }, survival: { ...DEFAULT_SURVIVAL_CONFIG, ...rules.survival, enabled: true } };
}

/** Problema que impede estas regras de virarem uma sala online. Null quando servem. */
export function roomRuleIssue(rules: RuleSet): string | null {
  return isSurvival(rules) ? 'A Sobrevivência é só para jogar solo.' : null;
}

/** Informações da carta que não adianta esconder com as regras atuais, com o motivo (o editor trava a chave). */
export function lockedCardInfo(rules: RuleSet): Partial<Record<CardInfoKey, string>> {
  const { build, pool } = rules;
  if (build.method === 'album') return Object.fromEntries(CARD_INFO_KEYS.map(key => [key, 'No Meu Álbum as cartas já são suas.']));
  const locked: Partial<Record<CardInfoKey, string>> = {};
  const drawsByStyle = build.method !== 'auction';
  if (drawsByStyle && build.draftStyle === 'nation') locked.nation = 'O sorteio por país já anuncia o país de cada escolha.';
  if (drawsByStyle && build.draftStyle === 'club') locked.club = 'O sorteio por clube já anuncia o clube de cada escolha.';
  if (pool.nations.length === 1) locked.nation ??= 'O pool tem um país só.';
  if (pool.clubs.length === 1) locked.club ??= 'O pool tem um clube só.';
  if (pool.rarities.length === 1) locked.rarity = 'O pool tem uma raridade só.';
  return locked;
}
