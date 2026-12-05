import type { ShopKeeperId } from './ShopKeeper';

/** Everything a merchant can say. `chapters` is the story: one chapter is told per visit (the first visit is the introduction), so there is a reason to come back. `chat` is the idle talk that loops. */
interface Voice {
  intro: string[];
  greet: { morning: string; afternoon: string; night: string; rich: string; broke: string };
  chapters: string[][];
  chat: string[];
  spent: string[];
  browsed: string[];
  broke: string;
}

const SCRIPTS: Record<ShopKeeperId, Voice> = {
  // Barney: warm stall-keeper, a retired centre-back who never forgave himself for a penalty. Sentimental, theatrical.
  pacotes: {
    intro: [
      'Opa, chegou gente! Eu sou o Barney, e esta barraca é o meu reino.',
      'Pacote novinho, lacre inteiro, e uma coisa que aprendi em trinta anos: todo mundo sorri antes de abrir.',
      'Fique à vontade. Olhar é de graça. Sonhar também.',
    ],
    greet: {
      morning: 'Bom dia! O lacre ainda está com cheiro de papel novo, venha sentir!',
      afternoon: 'Boa tarde, freguês! A tarde é a hora em que a sorte dá uma volta por aqui.',
      night: 'Boa noite! A cidade fica quieta e o lacre estala mais alto.',
      rich: 'Olha só, bolso pesado! Ouvi as moedas tilintando lá da esquina.',
      broke: 'Bolso vazio? Sem problema. Fica um pouco, a conversa não cobra.',
    },
    chapters: [
      ['Este monóculo era do meu pai. Ele dizia que só se enxerga o que importa com um olho de cada vez.', 'Eu fui zagueiro por quinze anos. Nunca fiz um gol. Mas defendi muita coisa.'],
      ['Pendurei as chuteiras no dia em que perdi um pênalti numa decisão.', 'A bola foi parar na arquibancada. O estádio ficou em silêncio. Foi ali que descobri que o silêncio também tem lacre.'],
      ['Depois disso abri esta barraca. Queria continuar perto do jogo, só que do lado de quem espera.', 'Todo mundo que chega aqui tem o mesmo frio na barriga que eu tive. Eu reconheço de longe.'],
      ['Vou te contar um segredo. Tem um pacote nesta prateleira que eu nunca vendi. Nunca abri.', 'Foi o primeiro que comprei na vida, com a mesada de um mês. Enquanto estiver fechado, ainda pode ter dentro o craque que eu queria ser.'],
      ['Todo mundo acha que o melhor do pacote é a carta. Eu acho que é o segundo antes de abrir.', 'É o único momento em que todas as possibilidades ainda estão vivas. Cuide desse segundo.'],
      ['Sabe quem me ensinou a vender? Um torcedor rival. Comprava um pacote por semana só pra me ver sorrindo.', 'Nunca contei pra ele, mas é o meu melhor cliente. E olha que ele torce pro time errado!'],
    ],
    chat: [
      'Amuleto também tem! Põe até dois no Inventário antes de fechar a competição, que rende mais.',
      'Toque no ‘i’ de cada pacote e veja as chances. Transparência é o meu lema.',
      'Já vi muito craque sair de pacote bronze. Respeite sempre o bronze!',
      'Fala a verdade: você já abriu pacote só pelo barulho do lacre, né? Eu também!',
      'Não existe pacote azarado. Existe quem abre com pressa.',
    ],
    spent: ['Boa escolha! Abre devagar, saboreie o segundo de antes.', 'Esse eu mesmo escolheria. Vai com Deus e com o lacre!', 'Mais um a caminho do Inventário! Dá uma olhada lá depois.'],
    browsed: ['Só olhando? Sem problema, a barraca fica mais bonita com gente em volta.', 'Tá pensando, né? Eu respeito. Pacote bom espera.', 'Quem hesita ainda tem moeda. Isso é sabedoria, freguês.'],
    broke: 'Sem moeda hoje, hein? Tudo bem. Joga uma partida, volta aqui, e a gente conversa de novo.',
  },

  // Larry: charming fox of the stage, once a gambler who lost it all on one night. Sly, philosophical, scrupulously honest about the odds.
  banners: {
    intro: [
      'Psiu... bem-vindo ao palco. Larry, ao seu dispor. Show, sorte e um pouco de mentira... brincadeira, nenhuma mentira.',
      'Aqui a gente trabalha com a coisa mais rara do mundo: a expectativa.',
      'Mas fique tranquilo. Eu mostro as chances de tudo, preto no branco. Quem esconde a regra do jogo não tem graça.',
    ],
    greet: {
      morning: 'Madrugou, hein? Quem chega cedo costuma encontrar o palco ainda quente.',
      afternoon: 'A tarde! Hora perfeita: a plateia relaxada, a sorte distraída.',
      night: 'A noite é a minha hora. Sob o holofote, até o azar fica elegante.',
      rich: 'Esse bolso está cantando! Quase consigo ouvir um coro.',
      broke: 'Sem moedas? Calma. O melhor da sorte é que ela é paciente. Eu tenho dúvidas, mas ela é.',
    },
    chapters: [
      ['Antes de ser Larry, fui outro. Fui o sujeito que apostava tudo na última jogada.', 'Ganhei muito. E perdi tudo no mesmo dia. Foi quando aprendi a diferença entre ter sorte e ser sortudo.'],
      ['A sorte, meu caro, é só o nome que damos ao que não esperávamos.', 'Quando é bom, chamamos de sorte. Quando é ruim, de azar. A coisa em si é a mesma.'],
      ['Já fui enganado por uma mesa viciada. Moedas fáceis e um sorriso falso.', 'Por isso eu nunca escondo as chances. Sei o gosto de perder numa mesa que não era justa.'],
      ['Vou contar uma coisa. Eu lembro de cada pessoa que perdeu aqui.', 'Não do rosto, da expressão. Aquele segundo de silêncio antes do sorriso forçado. E eu sempre torço pro próximo sorteio ser o seu.'],
      ['O trevo no meu bolso é de alguém que me disse que eu seria uma pessoa melhor.', 'Não dá sorte, claro. Mas eu o carrego do lado do coração, e isso funciona por outro motivo.'],
      ['Sabe o que me assusta? Quem nunca perdeu. Quem nunca perdeu não sabe o que está jogando.', 'Você já perdeu, eu sinto. É por isso que ainda está aqui. Respeito.'],
    ],
    chat: [
      'Cada banner tem a sua garantia. Não prometo milagre, prometo emoção!',
      'Olhe bem as cartas que podem sair. Quem conhece o prêmio joga de cabeça fria.',
      'Já vi gente ganhar de primeira e gente chorar na centésima. O sorteio é assim.',
      'Dizem que sou esperto demais. Eu prefiro dizer que sou bem informado.',
      'Respire fundo, aposte com juízo e, se vier um Imortal, me conte primeiro!',
    ],
    spent: ['Rodou o globo! Gostei da coragem. Agora, sem choro, vale a emoção.', 'Ahá, um jogador de palco! Que a próxima carta seja a que você queria.', 'Dados lançados. Agora a parte mais bonita: a espera.'],
    browsed: ['Só olhando as luzes? Sábio. O melhor jogador é o que sabe quando não jogar.', 'Vai deixar a sorte esperando? Tudo bem, ela sabe esperar. Eu é que tenho pressa.', 'Pensando nas chances? Esse é o meu tipo de plateia.'],
    broke: 'Sem moedas? Perfeito, então só podemos conversar. É a parte da sorte que ninguém cobra.',
  },

  // Clotilde: elegant owl, once the national team's seamstress. Observant, a little melancholic, sharp.
  cosmeticos: {
    intro: [
      'Seja bem-vindo, querido. Sou Clotilde, e é um prazer receber alguém com tanto potencial.',
      'Aqui você não compra enfeite. Compra o jeito de ser visto, e isso é bem mais sério do que parece.',
      'Entre sem pressa. O espelho é de graça. O resto, bom, o resto é de moeda.',
    ],
    greet: {
      morning: 'Bom dia, meu bem. A luz da manhã é a única honesta com tecidos.',
      afternoon: 'Boa tarde! A luz da tarde perdoa tudo, menos mau gosto.',
      night: 'A noite, querido, é quando o estilo mais fala. Entre, entre.',
      rich: 'Que bolsa pesada! Ótimo, hoje faremos arte.',
      broke: 'Sem moedas? Olhe à vontade. Estilo começa no olhar.',
    },
    chapters: [
      ['Fui costureira da seleção, sabia? Cuidei de camisas que entraram em campo com os joelhos tremendo.', 'Cada vez que alguém veste uma camisa pela primeira vez, ela vira um pouco gente.'],
      ['Aquela camisa no manequim é a única que eu nunca entreguei.', 'Costurei para um menino que prometeu voltar pra buscar. Faz muito tempo. Eu a mantenho passada, por via das dúvidas.'],
      ['As pessoas pensam que moda é vaidade. Eu acho que é coragem.', 'Vestir algo que diz quem você é, diante de gente que talvez não goste, é uma pequena bravura diária.'],
      ['Eu observo as pessoas antes de falar. O jeito de segurar a moeda diz muito.', 'Você, por exemplo, escolhe com cuidado. Gosta de coisas que durem. Estou certa? Eu sempre estou.'],
      ['Sabe por que uso estes óculos redondos? Não preciso deles.', 'Quando alguém me olha por cima dos óculos, pensa duas vezes antes de falar. Teatro, meu bem. Todo ofício tem o seu.'],
      ['Quando o mundo ficar barulhento, lembre: estilo é um jeito silencioso de dizer ‘eu estou aqui’.', 'E num jogo onde todo mundo grita, o silêncio bem vestido ainda impressiona.'],
    ],
    chat: [
      'Cor é atitude, meu bem. Até o gol fica mais bonito com moldura nova.',
      'Gramado, capa, nome com brilho... Quem entra na Clotilde sai com outra pose.',
      'Cada peça aqui foi escolhida a dedo. Ou melhor, a garra!',
      'Molduras, avatares, fundos, estilos de nome... tudo com a sua cara.',
      'Querido, nunca compre o que está na moda. Compre o que fica bem em você.',
    ],
    spent: ['Que escolha elegante! Combina com o seu jeito, eu já sabia.', 'Perfeito. Uma peça assim muda a postura de quem a veste.', 'Bravo, querido! Agora vá lá fora e use com orgulho.'],
    browsed: ['Olhando, comparando... assim se aprende a ter gosto.', 'Sem pressa. O bom gosto amadurece como vinho.', 'Sem comprar? Tudo bem, o olhar também veste a alma.'],
    broke: 'Sem moedas por ora? Sem drama, meu bem. A elegância sabe esperar.',
  },
};

/** Balance above which a merchant teases a full pocket. */
const RICH = 500;

export interface Script { lines: string[]; /** Where the loop starts after the last line (the idle `chat`). */ loopFrom: number }

/** What a merchant says when you walk up: the introduction on the first visit, then a greeting for the hour or your balance followed by the next chapter of their story. `visits` is how many times you had come before. */
export function entryScript(id: ShopKeeperId, { visits, hour, coins }: { visits: number; hour: number; coins: number }): Script {
  const s = SCRIPTS[id];
  const greet = coins === 0 ? s.greet.broke : coins >= RICH ? s.greet.rich : hour < 12 ? s.greet.morning : hour < 18 ? s.greet.afternoon : s.greet.night;
  const opening = visits === 0 ? s.intro : [greet, ...(s.chapters[visits - 1] ?? [])];
  return { lines: [...opening, ...s.chat], loopFrom: opening.length };
}

/** What a merchant says when you close their shop: a reaction to having bought or only looked (or to being broke), then back to idle talk. */
export function reactionScript(id: ShopKeeperId, { spent, coins }: { spent: boolean; coins: number }, random: () => number = Math.random): Script {
  const s = SCRIPTS[id];
  const pool = spent ? s.spent : coins === 0 ? [s.broke] : s.browsed;
  return { lines: [pool[Math.floor(random() * pool.length)]!, ...s.chat], loopFrom: 1 };
}

const visitKey = (accountId: string, id: ShopKeeperId) => `ucl:shopkeeper:${accountId}:${id}`;

/** Counts this visit and returns how many came before it (0 on the first). Storage that is blocked just means every visit feels like the first. */
export function takeVisit(accountId: string, id: ShopKeeperId): number {
  try {
    const before = Number(localStorage.getItem(visitKey(accountId, id))) || 0;
    localStorage.setItem(visitKey(accountId, id), String(before + 1));
    return before;
  } catch {
    return 0;
  }
}
