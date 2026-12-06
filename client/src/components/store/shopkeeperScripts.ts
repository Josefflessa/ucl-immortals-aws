import type { ShopKeeperId } from './ShopKeeper';

/** Everything a merchant can say. `chapters` is the story: one chapter is told per visit (the first visit is the introduction), so there is a reason to come back. Each merchant's story is his own and stands alone (no cross-talk between them), and leans only on what the scene shows on a phone, where the sides of the picture are cropped. `chat` is the idle talk that loops. */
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
      ['Este monóculo era do meu pai. Ele dizia que só se enxerga o que importa com um olho de cada vez.', 'Eu fui zagueiro por quinze anos. Nunca fiz um gol. Mas defendi muita coisa.'],
      ['Pendurei as chuteiras numa final. Faltava um pênalti e o técnico olhou pra mim, porque os batedores já tinham saído de campo.', 'Eu nunca tinha batido um pênalti na vida. Ele sabia. Mesmo assim, apontou pra mim.'],
      ['Caminhei até a marca com as pernas de outra pessoa. Lembro do apito, da corrida, do som do chute.', 'A bola foi parar na arquibancada. O estádio inteiro ficou em silêncio. Foi ali que descobri que o silêncio também tem lacre.'],
      ['Saí pelo túnel e nunca mais entrei num estádio, só passei por fora, ouvindo.', 'Depois de um tempo abri esta barraca. Queria continuar perto do jogo, só que do lado de quem espera.'],
      ['Vou te contar um segredo. Tem um pacote nesta prateleira que eu nunca vendi e nunca abri.', 'Foi o primeiro que comprei na vida, com a mesada de um mês. Enquanto estiver fechado, ainda pode ter dentro o craque que eu queria ser.'],
      ['Está vendo o caderno aberto aqui no balcão? Anoto a primeira carta que cada freguês tirou. É minha forma de guardar quem passou.', 'Já enchi quatro cadernos de nomes de craques. Nenhum deles é o meu, e tudo bem. Gosto de ser o sujeito que escreve.'],
      ['Esta balança parece enfeite, mas eu uso. Peso o pacote na mão antes de entregar e finjo que sei de quem é o craque lá dentro.', 'Pesa igual cheio de sonho ou cheio de nada. A única diferença é quem está segurando.'],
      ['Esta lanterna veio do túnel do estádio. Era do roupeiro, um velho que me abria a porta antes de cada jogo e dizia: vai com calma.', 'Acendo a lanterna toda noite uma hora antes de abrir. Não é pra iluminar a barraca. É pra lembrar que alguém sempre abriu a porta pra mim.'],
      ['Estes quadros do estádio fui eu que pintei, com vergonha e muita coragem. Pintei o gramado vazio e verde, como ele é de manhã.', 'Eu precisava perdoar o gramado antes de perdoar a mim. Levou uns doze quadros.'],
      ['Semana passada eu entrei num estádio. Sentei na arquibancada onde a bola caiu. Esperei o silêncio chegar, e ele não veio. Só passarinho.', 'Acho que o craque que eu queria ser era só uma carta. Eu virei outra coisa, o cara que está aqui falando com você. Não é pouco.'],
    ],
    after: [
      'Hoje um menino tirou o primeiro craque dele aqui. Anotei no caderno com a letra mais bonita que eu tenho.',
      'Se um dia você errar um pênalti, lembre de mim. Dá pra seguir. Dá até pra abrir uma barraca.',
      'A lanterna ficou acesa até tarde ontem. Quando a gente não sabe pra quem acende, acende pra todo mundo.',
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
      ['Houve uma noite em que apostei tudo que tinha, a casa, o relógio e o nome, numa jogada que não tinha como errar.', 'Tinha. Todo mundo tem. A jogada que não tem como errar é a que mais erra.'],
      ['Fiquei num bar, olhando a tevê, com o bilhete na mão. Olhei tanto tempo que o papel amoleceu.', 'Foi a primeira vez que perdi tudo sem ninguém me enganar. Dói de um jeito mais limpo.'],
      ['Depois disso me enganaram numa mesa viciada. Moedas fáceis, um sorriso falso e regras que mudavam sem aviso.', 'Foi quando entendi por que regra escondida é crueldade. Quem esconde a regra do jogo não tem graça nenhuma.'],
      ['Está vendo o globo de vidro aqui no balcão? Mandei fazer assim, transparente, pra todo mundo ver as cartas lá dentro.', 'Sorte escondida é golpe. Sorte à vista é espetáculo. É a única diferença entre mim e aquela mesa.'],
      ['O trevo no meu bolso é de um desconhecido no ponto de ônibus, no dia em que eu não tinha nem a passagem.', 'Ele disse que eu ia ser uma pessoa melhor. O trevo não dá sorte, claro. Mas esse tipo de coisa funciona por outro motivo.'],
      ['Cada banner tem uma silhueta. É a única mentira que eu me permito: o suspense.', 'O resto está tudo na parede. As chances, as cartas, a garantia. Quem gosta de mistério, que fique com a sombra.'],
      ['O holofote não é pra mim. Coloco ele em quem joga. Eu sou só o sujeito que gira a manivela.', 'Já fui o centro do palco, e foi quando mais perdi. Aprendi que a luz é mais bonita quando a gente a empresta.'],
      ['Já recuperei quase tudo que perdi. Sabe o que fiz? Aprendi a perder devagar e a ganhar em silêncio.', 'Se um dia você perder tudo num sorteio, volte. Não vou dizer que vai melhorar. Vou mostrar as chances e ficar do seu lado.'],
    ],
    after: [
      'Teve gente chorando de alegria no palco hoje. Disfarcei, mas quase me denunciei. Tem coisa que a gente nunca supera.',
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
      ['Vê aquele cavalete com o escudo? É de um clube pequeno que não existe mais. Eu pintei de memória, torcendo pra errar menos que a memória.', 'Quando alguém esquece um clube, pinto de novo. Escudo é um tipo de bandeira que a gente carrega por dentro.'],
      ['Este lenço rosa foi o primeiro tecido que eu tingi sozinha. Saiu torto, a cor pegou mais de um lado que do outro.', 'Uso todo dia. Lembra que o jeito errado de fazer uma coisa, com o tempo, vira a assinatura.'],
      ['Saí da seleção por um motivo bobo e enorme. Eu vestia gente que seria vista por milhões, e ninguém olhava quem fazia.', 'Aqui eu faço o contrário. Eu olho. Eu olho muito, e te garanto que isso muda quem está do outro lado.'],
      ['Aqueles frascos nas prateleiras têm nomes. Cada um é de alguém que passou por aqui. Não é o perfume que importa, é a lembrança.', 'Quando alguém entra com pressa, cheiro o frasco dele. Costuma ajudar a desacelerar.'],
      ['Moldura só vale pelo que cabe dentro, meu bem. Por isso escolho moldura pro dia ruim, não pro dia bom.', 'No dia bom qualquer coisa fica bonita. É no dia ruim que a gente precisa de um bom acabamento.'],
      ['Descobri tarde que eu nunca vesti ninguém. Eu ajudei pessoas a se reconhecerem no espelho.', 'Quando o mundo ficar barulhento, lembre: estilo é um jeito silencioso de dizer eu estou aqui. E num jogo onde todo mundo grita, o silêncio bem vestido ainda impressiona.'],
    ],
    after: [
      'Hoje vi alguém se olhando no espelho com o sorriso de quem se reconheceu. É o meu pagamento favorito.',
      'Querido, nunca compre o que está na moda. Compre o que fica bem em você.',
      'Cor é atitude, meu bem. Até o gol fica mais bonito com moldura nova.',
      'Passei o dia em silêncio, só olhando. É quando mais aprendo sobre as pessoas.',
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
