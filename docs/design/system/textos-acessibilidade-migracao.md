# Design system: 5. Textos, 6. Acessibilidade e 7. Migração

Parte do [design system](../DESIGN_SYSTEM.md), que tem o índice e as regras de uso. A numeração das seções é a original.

## 5. Textos

1. **Português do Brasil e voz direta.** Fale com o jogador na segunda pessoa ("Escolha seu treinador"). Escreva frases curtas.
2. **Caixa.** Títulos, botões, abas, kickers e badges vão em caixa alta via CSS. Escreva o texto em caixa normal no código e deixe o `text-transform` cuidar do resto. Descrições e dicas vão em caixa normal, como frase.
3. **Botões.** Comece com um verbo que diga o que acontece: "Comprar pacote", "Iniciar draft", "Jogar rodada 1". Evite "OK", "Confirmar" sozinho e "Clique aqui". O rótulo precisa ser verdadeiro: um botão bloqueado até o jogador agir não pode se chamar "Pular".
4. **Números com unidade:** "36 times", "8 rodadas", "120 moedas". Em português, o símbolo de porcentagem fica colado ao número ("+10%").
5. **Dicas e erros.** Uma dica explica a regra antes do erro ("Pelo menos 2 letras"). Um erro diz o que fazer ("Escolha um nome com 2 letras ou mais").
6. **Carregando e espera:** use o caractere de reticências ("Carregando álbum…"), nunca três pontos. A frase diz o que está acontecendo, não só "Carregando…".
7. **Estados vazios** dizem o que falta e o próximo passo ("Seu álbum ainda está vazio. Abra pacotes na Loja para conseguir cartas.").
8. **Termos do jogo são fixos:**

| Use | Não use |
|---|---|
| Álbum | Álbum dos Imortais (nome antigo) |
| Moedas (moeda da conta) | |
| Créditos (moeda da competição) | |
| Química | |
| Geral (o número da carta) | Overall, OVR |
| Treinador | Técnico, em títulos e rótulos |
| Elenco | |
| Rodada | |
| Mata-mata | |
| Fase de liga | |

---

## 6. Acessibilidade

**Contraste:**
- `--ui-text` e `--ui-text-soft` passam no AA sobre qualquer superfície.
- `--ui-text-muted` passa no AA para texto a partir de 12px.
- `--ui-text-faint` (#848496) passa no AA em todas as superfícies, de 4.67:1 a 5.44:1. O tom antigo, #6a6a7a, tinha só 3.2 a 3.8:1. Não use hex de cinza solto no lugar dele.

**Foco e toque:**
- Todo elemento clicável mostra o anel `--ui-focus` no foco por teclado (regra global no `index.css`).
- Alvos de toque têm 44px ou mais no mobile. Em telas de toque (`pointer: coarse`), botões `ghost` e `small` e o `IconButton` sobem sozinhos para 44px. Nada clicável fica abaixo de 24px (WCAG 2.2 AA); a auditoria das telas da conta encontrou no mínimo 34px.
- No celular, segurar sobre texto, links e imagens da interface não seleciona o conteúdo nem abre o menu nativo. Campos de edição preservam seleção, cópia e colagem. O menu de contexto do mouse continua disponível.

**Rótulos e semântica:**
- Botão só com ícone usa `IconButton` com `label`.
- Uma imagem decorativa leva `alt=""`.
- `ChoiceCard` já expõe `aria-pressed`, e as abas usam Radix (setas do teclado).

**Movimento:** respeite `prefers-reduced-motion`. Nenhuma informação pode depender só da animação.

---

## 7. Migração (para os próximos lotes)

| Trocar | Por |
|---|---|
| `text-[10px]` | `text-micro` |
| `text-[11px]` | `text-caption` |
| `text-[12px]` | `text-label` |
| `text-[13px]` | `text-body-sm` |
| `text-[9px]` | `text-micro`, ou repensar o texto |
| `tracking-[0.12em]` | `tracking-wide-caps` |
| `tracking-[0.14em]` | `tracking-kicker` |
| `tracking-[0.08em]` | `tracking-caps` |
| `tracking-widest` em rótulos | `tracking-wide-caps` |
| `<button className="…rounded-xl bg-[#C9A84C]…">` | `<Button intent="primary">` |
| caixas com borda montadas à mão | `Panel` |
| `z-[60]`, `z-[90]`, `z-[100]` | `z-(--ui-z-modal-stacked)`, `z-(--ui-z-toast)`, `z-(--ui-z-splash)` |
| hex de cor de interface | o token equivalente da seção 2.1 (a arte de jogo pode manter hex) |

**Atenção ao `cn()`:** ele usa o tailwind-merge, configurado em `client/src/lib/utils.ts` para reconhecer os nomes da escala (`text-label`, `leading-ui-snug`, `tracking-caps`…). Ao criar um nome novo de tamanho, entrelinha ou tracking no `@theme`, acrescente-o lá também. Sem isso, o `cn()` trata `text-label` como cor e o descarta quando há outra classe `text-[…]` na mesma lista.

Para saber quanto ainda falta migrar:

```bash
grep -rhoE "text-\[[0-9]+px\]" client/src --include=*.tsx | sort | uniq -c
```
