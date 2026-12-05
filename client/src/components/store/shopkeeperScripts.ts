import type { ShopKeeperId } from './ShopKeeper';

/** Everything a merchant can say. `chapters` is the story: one chapter is told per visit (the first visit is the introduction), so there is a reason to come back. The three tell the same night from three sides (Barney's missed penalty, Larry's lost bet, Clotilde's shirt number 4), and the market where they ended up is the store itself. `chat` is the idle talk that loops. */
interface Voice {
  intro: string[];
  greet: { morning: string; afternoon: string; night: string; rich: string; broke: string };
  chapters: string[][];
  /** One line per visit once the story is over, in turn. */
  after: string[];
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
      ['Este monóculo era do meu pai. Ele dizia que só se enxerga o que importa com um olho de cada vez.', 'Eu fui zagueiro por quinze anos, camisa 4. Nunca fiz um gol. Mas defendi muita coisa.'],
      ['Pendurei as chuteiras numa final. Faltava um pênalti e o técnico olhou pra mim, porque os batedores já tinham saído de campo.', 'Eu nunca tinha batido um pênalti na vida. Ele sabia. Mesmo assim, apontou pra mim.'],
      ['Caminhei até a marca com as pernas de outra pessoa. Lembro do apito, da corrida, do som do chute.', 'A bola foi parar na arquibancada. O estádio inteiro ficou em silêncio. Foi ali que descobri que o silêncio também tem lacre.'],
      ['Saí pelo túnel sem pegar a camisa de volta. Nunca mais entrei num estádio, só passei por fora, ouvindo.', 'Depois de um tempo abri esta barraca. Queria continuar perto do jogo, só que do lado de quem espera.'],
      ['Vou te contar um segredo. Tem um pacote nesta prateleira que eu nunca vendi e nunca abri.', 'Foi o primeiro que comprei na vida, com a mesada de um mês. Enquanto estiver fechado, ainda pode ter dentro o craque que eu queria ser.'],
      ['Tem um sujeito de cartola que passa aqui toda semana e compra um pacote. Não abre. Põe no bolso e vai embora.', 'Nunca me disse o nome. Mas me olha como quem me deve uma conversa, ou como quem espera que eu a deva.'],
      ['Tem uma senhora aqui no mercado que me olha por cima dos óculos toda manhã, como quem calcula bainha.', 'Acho que ela me conhece de antes. Eu finjo que não percebo, e ela finge que não percebe que eu finjo.'],
      ['Descobri. A senhora dos óculos costurou a camisa 4 da minha última final. Reconheceu meu jeito de andar.', 'Ela guardou a camisa todos esses anos, passada. Quase não consegui respirar quando ela me mostrou.'],
      ['E o de cartola perdeu tudo naquela noite. Apostou na gente nos pênaltis. Eu errei, e ele pagou por mim.', 'Um dia deixou uma moeda no balcão e disse: a aposta foi minha, o chute foi seu. Eu chorei, e ele fingiu que não viu.'],
      ['Hoje somos três de uma mesma noite, cada um no seu canto do mercado. É a coisa mais estranha e mais bonita que me aconteceu.', 'O pacote da prateleira continua fechado. Mas eu o virei de frente pra você. Quando abrir o seu, não abra com pressa.'],
    ],
    after: [
      'Ontem a Clotilde me deixou tocar na camisa 4. Continua do tamanho do menino que eu fui.',
      'O Larry abriu um pacote aqui, na minha frente, pela primeira vez. Saiu um bronze. Rimos até doer.',
      'Se um dia você errar um pênalti, lembre de mim. Dá pra seguir. Dá até pra abrir uma barraca.',
      'A cada pacote que alguém abre aqui eu penso: tomara que saia o segundo de antes e o sorriso de depois.',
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
      ['Antes de ser Larry, fui outro. Me chamavam de Raposa, e eu apostava em qualquer coisa que tivesse placar.', 'Eu era bom. Esse é o perigo: ser bom o bastante pra achar que não precisa de sorte.'],
      ['A sorte, meu caro, é só o nome que damos ao que não esperávamos.', 'Quando é bom, chamamos de sorte. Quando é ruim, de azar. A coisa em si é a mesma. Levei uma noite inteira pra entender.'],
      ['Houve uma final. Apostei tudo que tinha, a casa, o relógio e o nome, num time que ia ganhar nos pênaltis.', 'Estava tudo certo. Só faltava um chute, e quem ia bater nem era batedor.'],
      ['O chute foi parar na arquibancada. Eu estava num bar, olhando a tevê, com o bilhete na mão.', 'Fiquei tanto tempo olhando pro bilhete que o papel amoleceu. Foi a primeira vez que perdi tudo sem ninguém me enganar.'],
      ['Passei anos odiando um número. Camisa 4. Eu sabia de cor, como se o ódio fosse uma oração.', 'Depois cansei. Ódio é uma mesa viciada: você só joga contra si mesmo.'],
      ['Resolvi recomeçar com a única coisa que eu sabia: sorte. Mas desta vez com as regras na parede, à vista de todos.', 'Por isso eu nunca escondo as chances. Sei o gosto de perder numa mesa que não era justa.'],
      ['Tem uma costureira neste mercado que me vestiu quando eu não tinha nada. Terno a prazo e um trevo na lapela, sem eu pedir.', 'O trevo não dá sorte, claro. Mas ela disse que eu seria uma pessoa melhor, e esse tipo de coisa funciona por outro motivo.'],
      ['Toda manhã passo na barraca do Barney e compro um pacote. Não abro. Guardo no bolso.', 'É a minha forma de pagar uma dívida que ele nunca cobrou. Ninguém neste mercado diz o que sabe, é quase uma regra.'],
      ['Um dia deixei uma moeda no balcão do Barney e disse a verdade: a aposta foi minha, o chute foi dele.', 'Ele chorou e eu fingi que não vi. Dois homens crescidos fingindo, é isso que sustenta um mercado.'],
      ['Três pessoas de uma mesma noite, todas vendendo esperança. Se isso não é humor do destino, não sei o que é.', 'Se um dia você perder tudo num sorteio, venha aqui. Não vou dizer que vai melhorar. Vou mostrar as chances e sentar do seu lado.'],
    ],
    after: [
      'Abri um dos pacotes do bolso ontem. Saiu um bronze. Joguei o bronze pro alto de tanto rir.',
      'Sabe o que me assusta? Quem nunca perdeu. Quem nunca perdeu não sabe o que está jogando.',
      'Você já perdeu, eu sinto. É por isso que ainda está aqui. Respeito.',
      'A sorte é paciente. Quem me ensinou foi a espera, não os dados.',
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
      ['As pessoas pensam que moda é vaidade. Eu acho que é coragem.', 'Vestir algo que diz quem você é, diante de gente que talvez não goste, é uma pequena bravura diária.'],
      ['Eu observo as pessoas antes de falar. O jeito de segurar a moeda diz muito.', 'Você, por exemplo, escolhe com cuidado. Gosta de coisas que durem. Estou certa? Eu sempre estou.'],
      ['Sabe por que uso estes óculos redondos? Não preciso deles.', 'Quando alguém me olha por cima dos óculos, pensa duas vezes antes de falar. Teatro, meu bem. Todo ofício tem o seu.'],
      ['Aquela camisa no manequim é a única que eu nunca entreguei. O número é 4.', 'Costurei pra um zagueiro de joelhos tímidos. Ele saiu do túnel sem ela e nunca voltou pra buscar. Eu a mantenho passada, por via das dúvidas.'],
      ['Eu errei uma bainha. Só uma, na manga esquerda, um centímetro. Ninguém notaria, e ele jamais notou.', 'Mas por anos achei que foi o centímetro. Que a manga apertada estragou o chute. É absurdo, eu sei. A culpa procura qualquer gaveta.'],
      ['Vesti um homem sem dinheiro, uma vez. Terno a prazo, trevo na lapela. Uma raposa de olhar cansado.', 'Ele perguntou por que eu fazia aquilo. Eu disse que ninguém recomeça sem um bom caimento.'],
      ['Um dia reconheci o andar de um vizinho de barraca. O jeito de pisar com o calcanhar, de zagueiro.', 'Fui ao fundo da loja, trouxe a camisa 4 e deixei em cima do balcão. Ele ficou parado muito tempo. Nenhum dos dois falou.'],
      ['Contei a ele da manga, o centímetro a menos. Sabe o que respondeu? Que era o único erro daquela noite que ele conseguia perdoar.', 'Eu ri e chorei ao mesmo tempo, o que arruína a maquiagem, mas melhora o resto.'],
      ['Hoje somos três remendos de uma mesma noite, cada um com a sua barraca.', 'Quando o mundo ficar barulhento, lembre: estilo é um jeito silencioso de dizer eu estou aqui. E num jogo onde todo mundo grita, o silêncio bem vestido ainda impressiona.'],
    ],
    after: [
      'Ontem o Barney provou a camisa 4 por cima da roupa. Não coube. Rimos. Ficou perfeita em outro sentido.',
      'O Larry me trouxe um trevo novo. Disse que o antigo já cumpriu a função. Aceitei, claro.',
      'Querido, nunca compre o que está na moda. Compre o que fica bem em você.',
      'Cor é atitude, meu bem. Até o gol fica mais bonito com moldura nova.',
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
  const opening = visits === 0 ? s.intro : [greet, ...(s.chapters[visits - 1] ?? [s.after[(visits - 1 - s.chapters.length) % s.after.length]!])];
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
