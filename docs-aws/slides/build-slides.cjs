// Gera docs-aws/slides/UCL-Immortals-AWS.pptx (apresentação da Parte 3, DAD2026).
// Uso: SLIDE_TOOLS=<pasta com pptxgenjs, react-icons e sharp> node docs-aws/slides/build-slides.cjs
// APPLY_THEME=<caminho de apply_theme.js> aplica as cores do tema ao arquivo (estrutura do deck).
const path = require('path');
const { createRequire } = require('module');
const req = process.env.SLIDE_TOOLS ? createRequire(path.join(process.env.SLIDE_TOOLS, 'x.js')) : require;
const pptxgen = req('pptxgenjs');
const React = req('react');
const ReactDOMServer = req('react-dom/server');
const sharp = req('sharp');
const fa = req('react-icons/fa');

const OUT = path.join(__dirname, 'UCL-Immortals-AWS.pptx');
const THEME = {
  name: 'UCL Immortals',
  headFontFace: 'Cambria',
  bodyFontFace: 'Calibri',
  colors: {
    dk1: '0B1B3A', lt1: 'FFFFFF', dk2: '16264D', lt2: 'F3F5FA',
    accent1: 'C9A227', accent2: '2F6FED', accent3: '1FA37A', accent4: 'E4572E', accent5: '5A6788', accent6: '8E5CF7',
    hlink: '2F6FED', folHlink: '5A6788',
  },
};

const pres = new pptxgen();
pres.layout = 'LAYOUT_16x9'; // 10 x 5.625 polegadas
pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
pres.title = 'UCL Immortals na AWS';
pres.author = 'José Ferreira Lessa';
pres.subject = 'DAD2026 - Projeto final, opção 01';
const C = pres.SchemeColor;

// ── Ícones (react-icons renderizados em PNG) ──
async function icon(name, color = 'FFFFFF') {
  const svg = ReactDOMServer.renderToStaticMarkup(React.createElement(fa[name], { color: `#${color}`, size: 256 }));
  const png = await sharp(Buffer.from(svg)).png().toBuffer();
  return `image/png;base64,${png.toString('base64')}`;
}

// ── Layouts (molduras): título, conteúdo claro e fechamento escuro ──
const FOOTER = { fontSize: 10, color: C.accent5, margin: 0 };
pres.defineSlideMaster({
  title: 'ABERTURA',
  background: { color: C.text1 },
  objects: [
    { placeholder: { options: { name: 'title', type: 'title', x: 0.7, y: 1.55, w: 8.6, h: 1.3, fontSize: 44, bold: true, color: C.background1, margin: 0, valign: 'top' }, text: '' } },
    { placeholder: { options: { name: 'body', type: 'body', x: 0.7, y: 3.05, w: 8.6, h: 0.9, fontSize: 20, color: C.accent1, margin: 0, valign: 'top' }, text: '' } },
  ],
});
pres.defineSlideMaster({
  title: 'CONTEUDO',
  background: { color: C.background2 },
  margin: [0.5, 0.5, 0.5, 0.5],
  objects: [
    { placeholder: { options: { name: 'title', type: 'title', x: 0.6, y: 0.35, w: 8.8, h: 0.8, fontSize: 32, bold: true, color: C.text1, margin: 0, valign: 'middle' }, text: '' } },
    { text: { text: 'UCL Immortals na AWS · DAD2026', options: { x: 0.6, y: 5.2, w: 5, h: 0.25, ...FOOTER } } },
  ],
  slideNumber: { x: 8.9, y: 5.2, w: 0.5, h: 0.25, fontSize: 10, color: C.accent5, align: 'right', margin: 0 },
});
pres.defineSlideMaster({
  title: 'FECHAMENTO',
  background: { color: C.text1 },
  objects: [
    { placeholder: { options: { name: 'title', type: 'title', x: 0.7, y: 0.9, w: 8.6, h: 1.0, fontSize: 44, bold: true, color: C.background1, margin: 0, valign: 'top' }, text: '' } },
  ],
});

// ── Utilidades ──
const shadow = () => ({ type: 'outer', color: '0B1B3A', blur: 8, offset: 2, angle: 90, opacity: 0.14 });
function card(slide, name, x, y, w, h, fill = C.background1) {
  slide.addShape(pres.ShapeType.roundRect, { x, y, w, h, rectRadius: 0.1, fill: { color: fill }, shadow: shadow(), objectName: name });
}
async function badge(slide, name, iconName, x, y, d, bg = C.text1) {
  slide.addShape(pres.ShapeType.ellipse, { x, y, w: d, h: d, fill: { color: bg }, objectName: `${name} fundo` });
  const pad = d * 0.25;
  slide.addImage({ data: await icon(iconName), x: x + pad, y: y + pad, w: d - 2 * pad, h: d - 2 * pad, objectName: name, altText: name });
}
const text = (slide, name, t, x, y, w, h, o = {}) =>
  slide.addText(t, { x, y, w, h, isTextBox: true, margin: 0, valign: 'top', objectName: name, ...o });
const bullets = (items, o = {}) => items.map((t, i) => ({ text: t, options: { bullet: { indent: 16 }, breakLine: i < items.length - 1, paraSpaceAfter: 8, ...o } }));

(async () => {
  // ═════ 1. Abertura ═════
  pres.addSection({ title: 'Abertura' });
  let s = pres.addSlide({ masterName: 'ABERTURA', sectionTitle: 'Abertura' });
  s.addText('UCL Immortals na AWS', { placeholder: 'title' });
  s.addText('Segunda implantação de um jogo de futebol online com EC2, RDS, S3 e Lambda', { placeholder: 'body' });
  text(s, 'Autoria', 'José Ferreira Lessa · 553886\nProjeto final DAD2026, opção 01 · Prof. Flávio Sousa', 0.7, 4.35, 8.6, 0.8, { fontSize: 16, color: C.background2 });
  await badge(s, 'Ícone de bola de futebol', 'FaFutbol', 8.35, 0.55, 0.9, C.accent1);
  s.addNotes('Abertura. O projeto leva um jogo que já funciona na Cloudflare para uma segunda implantação independente na AWS. Estrutura da apresentação: o jogo, a arquitetura e o uso da nuvem, os resultados, a demonstração e as lições aprendidas.');

  // ═════ 2. O jogo ═════
  pres.addSection({ title: 'Aplicação' });
  s = pres.addSlide({ masterName: 'CONTEUDO', sectionTitle: 'Aplicação' });
  s.addText('O jogo', { placeholder: 'title' });
  text(s, 'Descrição do jogo', bullets([
    'Jogo de futebol para navegador e celular',
    'Draft de 13 rodadas entre mais de 1.700 cartas de jogadores',
    'Competição no formato da Liga dos Campeões',
    'Solo contra bots ou online com até 8 pessoas',
    'Conta com histórico, ranking, conquistas, eventos e amigos',
  ], { fontSize: 18, color: C.text1 }), 0.6, 1.45, 5.3, 3.4);
  const stats = [['1.700+', 'cartas de jogadores', 'FaUsers'], ['8', 'pessoas por sala online', 'FaNetworkWired'], ['3.900', 'imagens do jogo', 'FaImages']];
  for (let i = 0; i < stats.length; i++) {
    const y = 1.45 + i * 1.12;
    card(s, `Cartão ${stats[i][1]}`, 6.3, y, 3.1, 0.95);
    await badge(s, `Ícone ${stats[i][1]}`, stats[i][2], 6.45, y + 0.22, 0.52, C.text1);
    text(s, `Número ${stats[i][1]}`, stats[i][0], 7.1, y + 0.1, 2.2, 0.5, { fontSize: 28, bold: true, color: C.text1, fontFace: 'Cambria' });
    text(s, `Legenda ${stats[i][1]}`, stats[i][1], 7.1, y + 0.58, 2.2, 0.3, { fontSize: 14, color: C.accent5 });
  }
  s.addNotes('O jogo existe há um tempo e já roda na Cloudflare. No online, quem decide é o servidor: o navegador só envia ações. No modo solo, a competição roda no navegador e o servidor recebe apenas o resultado para gravar na conta.');

  // ═════ 3. Objetivo ═════
  s = pres.addSlide({ masterName: 'CONTEUDO', sectionTitle: 'Aplicação' });
  s.addText('Objetivo: segunda implantação na AWS', { placeholder: 'title' });
  card(s, 'Cartão Cloudflare', 0.6, 1.45, 3.9, 3.2);
  card(s, 'Cartão AWS', 5.5, 1.45, 3.9, 3.2, C.text1);
  text(s, 'Título Cloudflare', 'Hoje: Cloudflare', 0.85, 1.65, 3.4, 0.4, { fontSize: 20, bold: true, color: C.text1, fontFace: 'Cambria' });
  text(s, 'Itens Cloudflare', bullets(['Worker entrega site e API', 'Uma sala online por Durable Object', 'Dados no D1 (SQLite)', 'Imagens servidas pelo Worker'], { fontSize: 16, color: C.text1 }), 0.85, 2.2, 3.4, 2.3);
  text(s, 'Título AWS', 'Agora: AWS', 5.75, 1.65, 3.4, 0.4, { fontSize: 20, bold: true, color: C.accent1, fontFace: 'Cambria' });
  text(s, 'Itens AWS', bullets(['EC2 com Nginx e Node.js', 'Salas em memória, checkpoint no banco', 'RDS PostgreSQL', 'S3 e duas Lambdas'], { fontSize: 16, color: C.background1 }), 5.75, 2.2, 3.4, 2.3);
  await badge(s, 'Seta de migração', 'FaRocket', 4.62, 2.65, 0.75, C.accent1);
  text(s, 'Mensagem', 'Mesmo código de jogo, infraestrutura própria. A versão da Cloudflare segue no ar sem alteração.', 0.6, 4.72, 8.8, 0.4, { fontSize: 14, color: C.accent5, italic: true });
  s.addNotes('As duas versões usam o mesmo código de regras do jogo. A versão da Cloudflare continua funcionando. A AWS tem servidor, banco e armazenamento próprios.');

  // ═════ 4. Requisitos ═════
  s = pres.addSlide({ masterName: 'CONTEUDO', sectionTitle: 'Aplicação' });
  s.addText('O que o enunciado pede e o que foi feito', { placeholder: 'title' });
  const reqs = [
    ['FaServer', 'Duas máquinas virtuais', 'Aplicação e banco de dados', 'EC2 com Nginx e Node.js, e RDS PostgreSQL (alternativa aceita no lugar da segunda VM)'],
    ['FaBoxOpen', 'Blob com SDK', 'Dados estáticos no S3', 'Imagens do jogo e arquivo de competições antigas, lidos e gravados pelo SDK'],
    ['FaBolt', 'Serviço serverless', 'Um aspecto da aplicação', 'Duas Lambdas: conquistas e eventos, e arquivamento de competições antigas'],
  ];
  for (let i = 0; i < reqs.length; i++) {
    const x = 0.6 + i * 3.0;
    card(s, `Cartão requisito ${i + 1}`, x, 1.45, 2.8, 3.4);
    await badge(s, `Ícone ${reqs[i][1]}`, reqs[i][0], x + 0.25, 1.65, 0.65, C.text1);
    text(s, `Título requisito ${i + 1}`, reqs[i][1], x + 0.25, 2.45, 2.35, 0.6, { fontSize: 18, bold: true, color: C.text1, fontFace: 'Cambria' });
    text(s, `Pedido ${i + 1}`, reqs[i][2], x + 0.25, 3.2, 2.35, 0.3, { fontSize: 12, color: C.accent5, italic: true });
    text(s, `Entrega ${i + 1}`, reqs[i][3], x + 0.25, 3.55, 2.35, 1.2, { fontSize: 14, color: C.text1 });
  }
  s.addNotes('Os requisitos mínimos da Parte 2: duas VMs, blob com SDK e um serviço serverless. O RDS no lugar da segunda VM é a alternativa que o próprio enunciado aceita. O projeto não é avaliado pela complexidade da aplicação, e sim pelo uso da infraestrutura.');

  // ═════ 5. Arquitetura ═════
  pres.addSection({ title: 'Arquitetura' });
  s = pres.addSlide({ masterName: 'CONTEUDO', sectionTitle: 'Arquitetura' });
  s.addText('Arquitetura na AWS', { placeholder: 'title' });
  // Navegador
  card(s, 'Caixa navegador', 0.25, 2.45, 1.7, 1.0);
  await badge(s, 'Ícone navegador', 'FaGlobe', 0.4, 2.6, 0.4, C.accent2);
  text(s, 'Texto navegador', 'Navegador', 0.9, 2.67, 1.0, 0.3, { fontSize: 14, bold: true, color: C.text1 });
  text(s, 'Detalhe navegador', 'site, API e salas', 0.4, 3.08, 1.5, 0.3, { fontSize: 12, color: C.accent5 });
  // CloudFront (HTTPS)
  card(s, 'Caixa CloudFront', 2.2, 2.45, 1.1, 1.0);
  text(s, 'Texto CloudFront', 'CloudFront', 2.3, 2.62, 0.95, 0.3, { fontSize: 13, bold: true, color: C.text1 });
  text(s, 'Detalhe CloudFront', 'HTTPS', 2.3, 3.0, 0.95, 0.3, { fontSize: 12, color: C.accent3, bold: true });
  // EC2
  s.addShape(pres.ShapeType.roundRect, { x: 3.6, y: 1.45, w: 2.4, h: 2.95, rectRadius: 0.1, fill: { color: C.text1 }, shadow: shadow(), objectName: 'Caixa EC2' });
  await badge(s, 'Ícone EC2', 'FaServer', 3.78, 1.6, 0.45, C.accent1);
  text(s, 'Título EC2', 'EC2 t3.small', 4.36, 1.64, 1.6, 0.35, { fontSize: 16, bold: true, color: C.background1 });
  s.addShape(pres.ShapeType.roundRect, { x: 3.78, y: 2.25, w: 2.05, h: 0.85, rectRadius: 0.08, fill: { color: C.text2 }, objectName: 'Caixa Nginx' });
  text(s, 'Texto Nginx', 'Nginx', 3.92, 2.32, 1.8, 0.3, { fontSize: 14, bold: true, color: C.accent1 });
  text(s, 'Detalhe Nginx', 'site, proxy, WebSocket', 3.92, 2.65, 1.8, 0.3, { fontSize: 12, color: C.background1 });
  s.addShape(pres.ShapeType.roundRect, { x: 3.78, y: 3.25, w: 2.05, h: 0.95, rectRadius: 0.08, fill: { color: C.text2 }, objectName: 'Caixa Node' });
  text(s, 'Texto Node', 'Node.js', 3.92, 3.32, 1.8, 0.3, { fontSize: 14, bold: true, color: C.accent1 });
  text(s, 'Detalhe Node', 'jogo, API, salas online', 3.92, 3.65, 1.8, 0.45, { fontSize: 12, color: C.background1 });
  // Serviços à direita
  const right = [
    ['RDS PostgreSQL', 'contas, histórico, salas', 1.45, 'FaDatabase', C.accent2],
    ['Lambda conquistas', 'lê e grava no RDS', 2.3, 'FaBolt', C.accent4],
    ['Lambda arquivo', 'RDS para S3', 3.15, 'FaBolt', C.accent4],
    ['S3', 'assets/ e archive/', 4.0, 'FaBoxOpen', C.accent3],
  ];
  for (const [name, detail, y, ic, color] of right) {
    card(s, `Caixa ${name}`, 7.0, y, 2.55, 0.72);
    await badge(s, `Ícone ${name}`, ic, 7.1, y + 0.14, 0.44, color);
    text(s, `Texto ${name}`, name, 7.62, y + 0.1, 1.9, 0.3, { fontSize: 14, bold: true, color: C.text1 });
    text(s, `Detalhe ${name}`, detail, 7.62, y + 0.4, 1.9, 0.26, { fontSize: 12, color: C.accent5 });
  }
  const arrow = (name, x, y, w, h, color = C.accent5) =>
    s.addShape(pres.ShapeType.line, { x, y, w, h, line: { color, width: 2, endArrowType: 'triangle' }, objectName: name });
  arrow('Seta navegador para CloudFront', 1.95, 2.95, 0.25, 0);
  arrow('Seta CloudFront para EC2', 3.3, 2.95, 0.3, 0);
  arrow('Seta EC2 para RDS', 6.0, 1.81, 1.0, 0);
  arrow('Seta EC2 para Lambda conquistas', 6.0, 2.66, 1.0, 0);
  arrow('Seta EC2 para Lambda arquivo', 6.0, 3.51, 1.0, 0);
  arrow('Seta EC2 para S3', 6.0, 4.2, 1.0, 0.16);
  s.addShape(pres.ShapeType.line, { x: 1.1, y: 3.45, w: 0, h: 1.2, line: { color: C.accent3, width: 2 }, objectName: 'Linha imagens descendo' });
  s.addShape(pres.ShapeType.line, { x: 1.1, y: 4.65, w: 5.9, h: 0, line: { color: C.accent3, width: 2, endArrowType: 'triangle' }, objectName: 'Seta navegador para S3' });
  text(s, 'Legenda imagens', 'Imagens: o navegador baixa direto do S3 (o Nginx só redireciona)', 1.2, 4.72, 5.6, 0.3, { fontSize: 12, color: C.accent3, bold: true });
  text(s, 'Legenda SDK', 'EC2 chama as Lambdas e lê o S3 pelo SDK', 5.8, 1.15, 3.7, 0.25, { fontSize: 12, color: C.accent5, italic: true, align: 'right' });
  s.addNotes('Fluxo geral. O navegador fala por HTTPS com o CloudFront, que repassa para o Nginx na EC2: site, API e WebSocket das salas. O Node mantém as salas em memória e usa o RDS. As imagens saem direto do S3. Ao fim de cada competição a EC2 chama as duas Lambdas pelo SDK, e quando o jogador abre uma competição antiga a EC2 busca o registro no S3.');

  // ═════ 6. Fim de competição ═════
  s = pres.addSlide({ masterName: 'CONTEUDO', sectionTitle: 'Arquitetura' });
  s.addText('O que acontece no fim de uma competição', { placeholder: 'title' });
  const steps = [
    ['Servidor decide', 'Fase alcançada e pontos calculados no servidor'],
    ['Grava no RDS', 'Resultado e histórico do jogador'],
    ['Lambda de conquistas', 'Lê o histórico, avalia e devolve o que desbloqueou'],
    ['Lambda de arquivo', 'Só as 20 mais recentes ficam no banco, o resto vai ao S3'],
    ['Histórico', 'A EC2 busca a competição antiga no S3 pelo SDK'],
  ];
  steps.forEach(([title, detail], i) => {
    const x = 0.6 + i * 1.78;
    card(s, `Cartão passo ${i + 1}`, x, 1.5, 1.66, 2.75);
    s.addShape(pres.ShapeType.ellipse, { x: x + 0.15, y: 1.65, w: 0.5, h: 0.5, fill: { color: i === 2 || i === 3 ? C.accent4 : C.text1 }, objectName: `Número ${i + 1} fundo` });
    text(s, `Número ${i + 1}`, String(i + 1), x + 0.15, 1.65, 0.5, 0.5, { fontSize: 16, bold: true, color: C.background1, align: 'center', valign: 'middle' });
    text(s, `Título passo ${i + 1}`, title, x + 0.15, 2.3, 1.38, 0.55, { fontSize: 14, bold: true, color: C.text1 });
    text(s, `Descrição passo ${i + 1}`, detail, x + 0.15, 2.9, 1.38, 1.3, { fontSize: 12, color: C.accent5 });
  });
  card(s, 'Faixa plano B', 0.6, 4.4, 8.8, 0.6, C.text1);
  text(s, 'Texto plano B', 'Se uma Lambda falhar, a EC2 roda o mesmo código localmente: o jogador nunca perde a campanha', 0.85, 4.4, 8.3, 0.6, { fontSize: 14, bold: true, color: C.background1, valign: 'middle' });
  s.addNotes('O servidor calcula pontos e fase, então ninguém altera a própria pontuação. A resposta do fim de competição já traz as conquistas que a Lambda desbloqueou. Se a Lambda não responder, a mesma função roda localmente na EC2.');

  // ═════ 7. Tecnologias ═════
  s = pres.addSlide({ masterName: 'CONTEUDO', sectionTitle: 'Arquitetura' });
  s.addText('Tecnologias e bibliotecas', { placeholder: 'title' });
  const techs = [
    ['FaNodeJs', 'Node.js e TypeScript', 'servidor e Lambdas'],
    ['FaReact', 'React e Vite', 'cliente do jogo'],
    ['FaNetworkWired', 'ws', 'WebSocket das salas'],
    ['FaDatabase', 'PostgreSQL 17 e pg', 'banco no RDS'],
    ['FaAws', 'AWS SDK v3', 'S3 e Lambda'],
    ['FaServer', 'Nginx e systemd', 'proxy e serviço'],
    ['FaVial', 'Vitest e PGlite', 'testes sem Docker'],
    ['FaCode', 'esbuild', 'pacotes de deploy'],
  ];
  for (let i = 0; i < techs.length; i++) {
    const x = 0.6 + (i % 4) * 2.2;
    const y = 1.45 + Math.floor(i / 4) * 1.75;
    card(s, `Cartão ${techs[i][1]}`, x, y, 2.05, 1.55);
    await badge(s, `Ícone ${techs[i][1]}`, techs[i][0], x + 0.18, y + 0.18, 0.5, C.text1);
    text(s, `Nome ${techs[i][1]}`, techs[i][1], x + 0.18, y + 0.8, 1.75, 0.35, { fontSize: 14, bold: true, color: C.text1 });
    text(s, `Uso ${techs[i][1]}`, techs[i][2], x + 0.18, y + 1.15, 1.75, 0.3, { fontSize: 12, color: C.accent5 });
  }
  s.addNotes('O servidor e as Lambdas são TypeScript no Node 22. O PGlite é um PostgreSQL real em WebAssembly e permitiu testar o banco sem Docker. O esbuild gera um arquivo único para a EC2 e os pacotes das Lambdas.');

  // ═════ 8. Da Cloudflare para a AWS ═════
  s = pres.addSlide({ masterName: 'CONTEUDO', sectionTitle: 'Arquitetura' });
  s.addText('Como o código saiu da Cloudflare', { placeholder: 'title' });
  const rows = [
    ['D1 para PostgreSQL', 'Camada que imita a interface do D1 e traduz o SQL: 340 consultas e 60 migrações viraram um esquema de 56 tabelas'],
    ['Durable Objects para Node', 'As salas rodam o mesmo código sobre pequenos substitutos das APIs da Cloudflare, e o checkpoint de cada sala vai para o RDS'],
    ['Imagens para o S3', 'O Nginx redireciona as rotas de imagem e o navegador baixa direto do bucket, com CORS liberado'],
  ];
  rows.forEach(([head, detail], i) => {
    const y = 1.45 + i * 1.2;
    s.addShape(pres.ShapeType.roundRect, { x: 0.6, y, w: 2.9, h: 1.05, rectRadius: 0.1, fill: { color: C.text1 }, shadow: shadow(), objectName: `Cabeça ${i + 1}` });
    text(s, `Texto cabeça ${i + 1}`, head, 0.8, y, 2.5, 1.05, { fontSize: 16, bold: true, color: C.background1, valign: 'middle', fontFace: 'Cambria' });
    card(s, `Detalhe ${i + 1}`, 3.7, y, 5.7, 1.05);
    text(s, `Texto detalhe ${i + 1}`, detail, 3.95, y, 5.2, 1.05, { fontSize: 14, color: C.text1, valign: 'middle' });
  });
  s.addNotes('A lógica das salas já estava separada da plataforma. Em vez de reescrever, criei substitutos das poucas APIs da Cloudflare usadas, então a regra do jogo continua exatamente a mesma. O banco ganhou uma camada que traduz o SQL do SQLite para o PostgreSQL.');

  // ═════ 9. Segurança e rede ═════
  s = pres.addSlide({ masterName: 'CONTEUDO', sectionTitle: 'Arquitetura' });
  s.addText('Segurança e rede', { placeholder: 'title' });
  const sec = [
    ['FaShieldAlt', 'Banco fechado', 'O RDS só aceita a EC2 e as Lambdas'],
    ['FaLock', 'Sem SSH', 'Acesso à EC2 pelo SSM, porta 22 fechada'],
    ['FaLock', 'Segredos no SSM', 'Senha lida pela role, nunca em arquivo'],
    ['FaCheckCircle', 'Permissão mínima', 'Cada role só acessa o que usa'],
    ['FaCloud', 'HTTPS e S3 sem NAT', 'CloudFront na frente e endpoint do S3 gratuito'],
    ['FaArchive', 'Arquivo privado', 'archive/ nega acesso público'],
  ];
  for (let i = 0; i < sec.length; i++) {
    const x = 0.6 + (i % 3) * 3.0;
    const y = 1.45 + Math.floor(i / 3) * 1.75;
    card(s, `Cartão ${sec[i][1]}`, x, y, 2.8, 1.55);
    await badge(s, `Ícone ${sec[i][1]}`, sec[i][0], x + 0.2, y + 0.18, 0.5, C.accent3);
    text(s, `Título ${sec[i][1]}`, sec[i][1], x + 0.85, y + 0.2, 1.85, 0.45, { fontSize: 14, bold: true, color: C.text1, valign: 'middle' });
    text(s, `Detalhe ${sec[i][1]}`, sec[i][2], x + 0.2, y + 0.85, 2.45, 0.65, { fontSize: 12, color: C.accent5 });
  }
  s.addNotes('Grupos de segurança: o banco só aceita tráfego dos grupos da EC2 e das Lambdas. A EC2 não tem porta 22, o acesso é por SSM. O endpoint de gateway do S3 evita o NAT, que cobra por hora.');

  // ═════ 10. Custos ═════
  pres.addSection({ title: 'Resultados' });
  s = pres.addSlide({ masterName: 'CONTEUDO', sectionTitle: 'Resultados' });
  s.addText('Custo estimado por mês', { placeholder: 'title' });
  s.addChart(pres.charts.BAR, [{ name: 'US$ por mês', labels: ['EC2 t3.small e disco', 'RDS PostgreSQL', 'IPv4 público', 'Lambda, S3, CloudFront'], values: [17, 14, 3.65, 1] }], {
    x: 0.5, y: 1.35, w: 5.4, h: 3.5, barDir: 'bar', chartColors: [THEME.colors.accent2],
    showTitle: false, showLegend: false, showValue: true, dataLabelPosition: 'outEnd', dataLabelColor: '0B1B3A', dataLabelFontSize: 12, dataLabelFontFace: '+mn-lt',
    dataLabelFormatCode: '"US$ "0.##',
    catAxisLabelColor: '0B1B3A', catAxisLabelFontSize: 12, catAxisLabelFontFace: '+mn-lt', catAxisOrientation: 'maxMin',
    valAxisHidden: true, valGridLine: { style: 'none' }, catGridLine: { style: 'none' }, valAxisMaxVal: 22,
  });
  const costStats = [['≈ US$ 35', 'por mês, ligado o tempo todo'], ['≈ US$ 28', 'até a apresentação em 09/12'], ['US$ 140', 'de créditos do plano gratuito']];
  costStats.forEach(([big, small], i) => {
    const y = 1.45 + i * 1.12;
    card(s, `Cartão custo ${i + 1}`, 6.2, y, 3.2, 0.95);
    text(s, `Valor custo ${i + 1}`, big, 6.4, y + 0.08, 2.9, 0.5, { fontSize: 26, bold: true, color: C.text1, fontFace: 'Cambria' });
    text(s, `Legenda custo ${i + 1}`, small, 6.4, y + 0.58, 2.9, 0.3, { fontSize: 12, color: C.accent5 });
  });
  text(s, 'Nota custos', 'Estimativas sob demanda em us-east-1. Evitados: NAT Gateway (≈ US$ 32 por mês), load balancer e Multi-AZ.', 0.6, 4.9, 8.8, 0.25, { fontSize: 11, color: C.accent5, italic: true });
  s.addNotes('Valores estimados com preços sob demanda. O que mais pesaria e foi evitado de propósito: NAT Gateway, load balancer e Multi-AZ. Os créditos do plano gratuito cobrem com folga o período até a apresentação.');

  // ═════ 11. Testes ═════
  s = pres.addSlide({ masterName: 'CONTEUDO', sectionTitle: 'Resultados' });
  s.addText('Testes ao vivo na AWS', { placeholder: 'title' });
  card(s, 'Cartão 49 de 49', 0.6, 1.45, 3.4, 3.4, C.text1);
  text(s, 'Número 49 de 49', '49/49', 0.8, 1.9, 3.0, 1.0, { fontSize: 54, bold: true, color: C.accent1, fontFace: 'Cambria', align: 'center' });
  text(s, 'Legenda 49 de 49', 'verificações na AWS, na segunda rodada', 0.8, 3.0, 3.0, 0.8, { fontSize: 16, color: C.background1, align: 'center' });
  text(s, 'Itens testes', bullets([
    'Partida online completa pelo Nginx, com duas contas e bots, do lobby ao relatório',
    '23 campanhas solo: 3 arquivadas no S3 e 20 no banco',
    'Lambdas chamadas pela EC2, sem plano B nos logs',
    'Contas, social, rotas de leitura e 81 imagens do S3',
  ], { fontSize: 15, color: C.text1 }), 4.3, 1.45, 5.1, 2.6);
  card(s, 'Cartão problema achado', 4.3, 4.0, 5.1, 0.85, C.background1);
  text(s, 'Texto problema achado', 'O teste achou um estouro de memória na EC2 de 1 GB. Subi para t3.small com swap e o problema sumiu.', 4.5, 4.0, 4.7, 0.85, { fontSize: 13, color: C.accent4, bold: true, valign: 'middle' });
  s.addNotes('A bateria roda um script que cria usuários, joga solo e online e confere RDS, S3 e Lambdas. Na primeira rodada ela achou um problema real de memória que não aparecia no meu computador. Corrigido e repetido, passou em tudo.');

  // ═════ 12. Demonstração ═════
  s = pres.addSlide({ masterName: 'CONTEUDO', sectionTitle: 'Resultados' });
  s.addText('Demonstração', { placeholder: 'title' });
  const demo = [
    'Abrir o site pelo endereço HTTPS e ver as imagens vindas do S3',
    'Criar uma conta e entrar',
    'Jogar uma competição solo e ver as conquistas devolvidas pela Lambda',
    'Abrir uma competição antiga do histórico, buscada no S3 pela EC2',
    'Duas pessoas em uma sala online, em tempo real',
    'Mostrar o console: EC2, RDS, S3, Lambdas e logs',
  ];
  text(s, 'Roteiro', demo.map((t, i) => ({ text: t, options: { bullet: { type: 'number' }, breakLine: i < demo.length - 1, paraSpaceAfter: 8 } })), 0.6, 1.45, 5.6, 3.5, { fontSize: 16, color: C.text1 });
  card(s, 'Cartão endereço', 6.5, 1.5, 2.9, 1.6, C.text1);
  await badge(s, 'Ícone endereço', 'FaGlobe', 6.7, 1.7, 0.5, C.accent1);
  text(s, 'Título endereço', 'Endereço do jogo', 7.35, 1.78, 1.9, 0.35, { fontSize: 14, bold: true, color: C.background1 });
  text(s, 'Endereço', 'dvptoerdv0uyu.cloudfront.net', 6.65, 2.45, 2.7, 0.4, { fontSize: 12, bold: true, color: C.accent1, fontFace: 'Cambria' });
  text(s, 'Nota endereço', 'HTTPS pelo CloudFront', 6.7, 2.82, 2.55, 0.25, { fontSize: 12, color: C.background2 });
  text(s, 'Plano B demonstração', 'Plano B: prints do console e do jogo funcionando.', 6.5, 3.4, 2.9, 1.0, { fontSize: 12, color: C.accent5, italic: true });
  s.addNotes('Roteiro da demonstração de cerca de cinco minutos. Antes de apresentar, conferir que a EC2 e o RDS estão ligados e rodar a bateria de testes uma vez contra o endereço do CloudFront.');

  // ═════ 13. Lições ═════
  pres.addSection({ title: 'Encerramento' });
  s = pres.addSlide({ masterName: 'CONTEUDO', sectionTitle: 'Encerramento' });
  s.addText('Lições aprendidas', { placeholder: 'title' });
  const lessons = [
    ['FaCode', 'Reaproveitar em vez de reescrever', 'Substitutos das APIs da Cloudflare mantiveram a lógica das salas intacta'],
    ['FaVial', 'Testar no serviço de verdade', 'A bateria ao vivo achou o estouro de memória que o computador não mostrava'],
    ['FaNetworkWired', 'Rede e permissões dão trabalho', 'VPC, grupos de segurança, roles e o endpoint do S3 pedem cuidado'],
    ['FaDollarSign', 'Custo se decide no desenho', 'Sem NAT e sem load balancer, e parar o que não está em uso'],
  ];
  for (let i = 0; i < lessons.length; i++) {
    const x = 0.6 + (i % 2) * 4.5;
    const y = 1.45 + Math.floor(i / 2) * 1.8;
    card(s, `Cartão lição ${i + 1}`, x, y, 4.3, 1.6);
    await badge(s, `Ícone lição ${i + 1}`, lessons[i][0], x + 0.2, y + 0.2, 0.55, C.text1);
    text(s, `Título lição ${i + 1}`, lessons[i][1], x + 0.95, y + 0.2, 3.2, 0.55, { fontSize: 16, bold: true, color: C.text1, fontFace: 'Cambria', valign: 'middle' });
    text(s, `Detalhe lição ${i + 1}`, lessons[i][2], x + 0.2, y + 0.9, 3.9, 0.65, { fontSize: 14, color: C.accent5 });
  }
  s.addNotes('Quatro lições: reaproveitar código, testar com os serviços reais, planejar rede e permissões desde o início e tratar custo como parte do desenho.');

  // ═════ 14. Fechamento ═════
  s = pres.addSlide({ masterName: 'FECHAMENTO', sectionTitle: 'Encerramento' });
  s.addText('Obrigado! Perguntas?', { placeholder: 'title' });
  text(s, 'Repositório', 'Código: github.com/Josefflessa/ucl-immortals-aws', 0.7, 2.4, 8.6, 0.4, { fontSize: 20, color: C.accent1 });
  text(s, 'Jogo no ar', 'Jogo: https://dvptoerdv0uyu.cloudfront.net', 0.7, 2.95, 8.6, 0.4, { fontSize: 20, color: C.background1 });
  text(s, 'Autoria final', 'José Ferreira Lessa · 553886 · DAD2026', 0.7, 4.6, 8.6, 0.4, { fontSize: 14, color: C.background2 });
  await badge(s, 'Ícone final', 'FaFutbol', 8.35, 0.55, 0.9, C.accent1);
  s.addNotes('Encerramento e perguntas. O repositório é privado, então compartilhar o acesso se o professor pedir.');

  await pres.writeFile({ fileName: OUT });
  if (process.env.APPLY_THEME) {
    const { applyTheme } = require(process.env.APPLY_THEME);
    await applyTheme(OUT, THEME);
  }
  // Remove as entradas de pasta do zip (alguns serviços de nuvem recusam arquivos com elas).
  const JSZip = req('jszip');
  const source = await JSZip.loadAsync(require('fs').readFileSync(OUT));
  const clean = new JSZip();
  for (const name of Object.keys(source.files)) if (!source.files[name].dir) clean.file(name, await source.files[name].async('nodebuffer'), { createFolders: false });
  require('fs').writeFileSync(OUT, await clean.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' }));
  console.log('Gerado:', OUT);
})().catch(error => { console.error(error); process.exit(1); });
