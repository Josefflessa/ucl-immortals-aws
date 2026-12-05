# Prompts dos conjuntos de Ascensão

Spec: [ascensao-dos-deuses.md](ascensao-dos-deuses.md). Prompts em inglês porque o gerador responde melhor. Os mesmos textos foram usados no Codex para gerar as imagens paradas.

## Estilo único: "Ícones do Olimpo"

Todo deus segue o mesmo estilo (revisão de 2026-12-04, pedido do usuário: algo marcante, com a imagem do próprio deus, estilo padronizado): ícone divino pintado à mão, em guache e folha de ouro, entre o cartaz Art Nouveau e o ícone bizantino. Silhueta forte, pincelada visível, estampas planas no tecido, um grande halo de ouro batido atrás da cabeça gravado com o símbolo do deus, luz de contorno e paleta restrita (a cor do deus mais ouro sobre neutros escuros). Fosco, nada de 3D, brilho ou luz de lente.

## Como usar

1. **Capa e fundo do avatar:** o deus aparece pintado. A capa tem o deus à direita (45% da largura) e a esquerda calma para o perfil. A capa fica parada (decisão de 2026-12-04: sem animação). Os prompts de animação ficam no fim de cada deus só como opção, caso mude de ideia.
2. **Moldura:** anel com relevo temático e um elemento gigante que rompe o aro e identifica o deus. Fundo de cor chapada (a chave está no prompt, escolhida para não existir na paleta do deus). O gerador não respeita medidas de espessura, então a grossura do anel é padronizada por código depois: tire a cor com despill, meça a abertura e o anel, escale para a abertura padrão (520 px) e remapeie só a faixa do anel para a grossura padrão (75 px). Exporte WebP com transparência, com a tela do tamanho que o elemento gigante pedir.
3. **Estilo de nome:** textura ladrilhável, corte em WebP 192 px, fonte do Google Fonts (receita em `.agents/skills/ucl-immortals-cosmetics/references/casos-de-temporada-e-skins.md`).
4. Compare cada resultado com as molduras e capas vizinhas do Olimpo antes de aceitar.

## Quadro dos deuses

| Deus | Fonte sugerida | Elemento gigante da moldura | Domínio no fundo |
|---|---|---|---|
| Zeus | Cinzel Decorative (peso 900) | a huge gold double-ended thunderbolt crossing the ring diagonally from the lower left to the upper right with its tips reaching the canvas corners | towering storm clouds split by lightning |
| Poseidon | Original Surfer | a golden trident rising from the top of the ring by only about 10% of the canvas width | deep ocean waves with spray and a sunlit surface far above |
| Hades | Pirata One | a tall crown of seven iron spikes rising from the top of the ring with a bident crossing behind it (exactly TWO prongs | the underworld, a cavern with a black river, violet fire and pale ghost lights |
| Atena | Gloock | a tall Corinthian helm crest with a long midnight-blue horsehair plume rising at the top | a moonlit night sky with marble columns and olive branches |
| Ares | Black Ops One | two huge spears crossing behind the ring with their points reaching the top corners | a battlefield at sunset with black smoke and torn red banners |
| Apolo | Abril Fatface | a huge sunburst of long and short golden rays of uneven lengths radiating from the whole outer edge to the canvas border | a sunrise sky with long rays of light and laurel branches |
| Ártemis | Uncial Antiqua | a large silver crescent moon resting on top of the ring | a moonlit forest with a huge full moon and drifting mist |
| Hermes | Racing Sans One | a pair of swept-back metal wings attached to the left and right of the ring | racing clouds and streaks of wind across a pale cyan sky |
| Afrodite | Yeseva One | a large open scallop shell crowning the top of the ring | a sunset sea with a giant scallop shell and drifting rose petals |
| Hefesto | Alfa Slab One | a heavy smith hammer and a pair of tongs crossing behind the top of the ring | a forge with flying sparks, glowing metal and big cogwheels |
| Deméter | Chonburi | two large sheaves of wheat crossing at the top of the ring and leaning outward to the canvas edge | a wheat field at golden hour with red poppies |
| Dionísio | Bagel Fat One | a heavy cluster of grapes with vine leaves hanging on one side | a night vineyard with torches, hanging masks and grape vines |
| Prometeu | Jolly Lodger | a single tall torch flame rising from the top of the ring to the canvas edge | a night mountain crag with stars and drifting embers |

## Zeus

Fonte sugerida: Cinzel Decorative (peso 900). Chave da moldura: magenta #FF00FF.

### Textura do nome

```text
Seamless tileable square texture, 1024x1024, flat frontal view of a material surface. No objects, no text, no cast shadows, no vignette, no glow, no sparkles.
Material: storm-cloud slate and polished blue steel cut by thin white-blue lightning filaments, a few hairlines of old gold.
Palette: storm slate blue, electric blue (#4F9BFF), white-blue lightning, old gold.
Even frontal lighting, medium-high contrast, bright enough to stay readable as the fill of thick lettering over a dark background (no muddy or very dark areas). Looks like a macro photograph of a real material with natural imperfections, not a digital illustration and not glossy plastic. Largest features about 1/8 of the image width so it still reads when shrunk to 192 px.
```

### Moldura

```text
Front view of a circular avatar frame, one single handcrafted object, centered on a square 1:1 canvas. It must feel unmistakably like the frame of Zeus.
Fixed construction, identical for the whole set of gods: a perfectly circular SLIM ring band only about 7% of the canvas width thick (elegant and slender, much thinner than a heavy picture frame), outer diameter of the band exactly 80% of the canvas, perfectly circular clean inner opening exactly 66% of the canvas width, a thin fine gold lip along the inner edge, soft key light from the top-left, strong ambient occlusion, photographed like a museum masterpiece.
Ring band: dark blue-black bronze in high relief with curling storm clouds and lightning veins, electric-blue enamel inlay in the grooves, with the relief scaled down to fit the slim band, fine and delicate, same artistic style and richness of material.
Oversized signature element, the part that makes this frame instantly recognizable: a huge gold double-ended thunderbolt crossing the ring diagonally from the lower left to the upper right with its tips reaching the canvas corners, and two smaller bolts flaring at the top. It is bold and instantly recognizable but slender and elegant, and compact: it rises out of the ring by no more than about 10% of the canvas width on any side, so the whole frame stays close to a circle, and the inner opening stays clean and perfectly circular.
Background AND inner opening: flat solid magenta (#FF00FF), no gradient, no shadow, no reflection; do not use that color anywhere in the object.
Palette: storm slate blue, electric blue (#4F9BFF), white-blue lightning, old gold.
Handcrafted look: slightly asymmetric ornament, real wear (patina, tool marks, tiny chips), rich material contrast between enamel, metal and relief, restrained highlights. No glow, no sparkles, no generic gemstones, no text, no human faces, no watermark.
```

### Fundo do avatar

```text
Art direction "Ícones do Olimpo", identical for all thirteen gods: a hand-painted divine icon, as if painted in gouache and beaten gold leaf by a master poster artist (Art Nouveau poster composition meets Byzantine icon). Bold readable silhouette, confident visible brushwork, flat decorative patterns on the cloth, a large halo disc of beaten gold behind the head engraved with a lightning-bolt rosette, strong rim light on the figure, restricted palette of storm slate blue, electric blue (#4F9BFF), white-blue lightning, old gold plus gold over deep dark neutral tones, slightly rough paper-and-pigment texture, matte finish. The god is heroic, dignified and instantly recognizable. NOT a 3D render, NOT glossy, NOT airbrushed fantasy, NOT photorealistic, no bloom, no lens flare, no sparkles, no text, no watermark.
Square 1:1 portrait of Zeus: a mature, majestic king with a thick silver-white beard and flowing storm-grey hair, a gold laurel crown, bare powerful shoulders under a deep-blue drape pinned with gold, a stern gaze, the right hand raised gripping a forked thunderbolt that crackles electric blue. Bust, from the chest up, centered, the head slightly above the center, the golden halo disc behind the head, the shoulders reaching the bottom edge. Behind the figure: towering storm clouds split by lightning, simplified and painterly. The face area is clear and well lit. Fills the whole square, no border.
```

### Capa (imagem parada)

```text
Art direction "Ícones do Olimpo", identical for all thirteen gods: a hand-painted divine icon, as if painted in gouache and beaten gold leaf by a master poster artist (Art Nouveau poster composition meets Byzantine icon). Bold readable silhouette, confident visible brushwork, flat decorative patterns on the cloth, a large halo disc of beaten gold behind the head engraved with a lightning-bolt rosette, strong rim light on the figure, restricted palette of storm slate blue, electric blue (#4F9BFF), white-blue lightning, old gold plus gold over deep dark neutral tones, slightly rough paper-and-pigment texture, matte finish. The god is heroic, dignified and instantly recognizable. NOT a 3D render, NOT glossy, NOT airbrushed fantasy, NOT photorealistic, no bloom, no lens flare, no sparkles, no text, no watermark.
Wide 3:2 landscape cover illustration of Zeus: a mature, majestic king with a thick silver-white beard and flowing storm-grey hair, a gold laurel crown, bare powerful shoulders under a deep-blue drape pinned with gold, a stern gaze, the right hand raised gripping a forked thunderbolt that crackles electric blue. The god is a monumental half-length figure placed in the right 45% of the frame, the head near the upper third, turned three quarters toward the center, the golden halo disc behind the head. Behind and around: towering storm clouds split by lightning. The left 40% of the frame fades into calm dark atmosphere with almost no detail, because the profile UI sits over it. Fills the whole frame, no border.
```

### Capa (animação, Gemini)

```text
Use the provided image as the first and last frame. Animate it as a seamless 6-second loop.
Locked camera: no zoom, no pan, no cut. Keep the painted look exactly: same brushwork, same palette, no smoothing, no morphing of the face.
Only these elements move: the lightning flashing behind the clouds, the clouds drifting, the thunderbolt in his hand crackling, strands of hair and the drape swaying. The face stays calm and nearly still, with at most a slow breath.
Everything else stays still. No new objects, no text, no global flicker. The last frame must match the first frame.
```

## Poseidon

Fonte sugerida: Original Surfer. Chave da moldura: magenta #FF00FF.

### Textura do nome

```text
Seamless tileable square texture, 1024x1024, flat frontal view of a material surface. No objects, no text, no cast shadows, no vignette, no glow, no sparkles.
Material: aquamarine sea glass with trapped bubbles, white sea-foam veins and a pearly sheen.
Palette: deep teal, turquoise (#2FC4C0), sea-foam white, verdigris bronze, pearl.
Even frontal lighting, medium-high contrast, bright enough to stay readable as the fill of thick lettering over a dark background (no muddy or very dark areas). Looks like a macro photograph of a real material with natural imperfections, not a digital illustration and not glossy plastic. Largest features about 1/8 of the image width so it still reads when shrunk to 192 px.
```

### Moldura

```text
Front view of a circular avatar frame, one single handcrafted object, centered on a square 1:1 canvas. It must feel unmistakably like the frame of Poseidon.
Fixed construction, identical for the whole set of gods: a perfectly circular SLIM ring band only about 7% of the canvas width thick (elegant and slender, much thinner than a heavy picture frame), outer diameter of the band exactly 80% of the canvas, perfectly circular clean inner opening exactly 66% of the canvas width, a thin fine gold lip along the inner edge, soft key light from the top-left, strong ambient occlusion, photographed like a museum masterpiece.
Ring band: verdigris bronze in high relief with curling waves and leaping dolphins, turquoise enamel and small pearls set into the band, with the relief scaled down to fit the slim band, fine and delicate, same artistic style and richness of material.
Oversized signature element, the part that makes this frame instantly recognizable: a golden trident rising from the top of the ring by only about 10% of the canvas width, a wave crest curling at its base, and one single scallop shell set into the band at the bottom that extends beyond the ring by no more than 4% of the canvas width. It is bold and instantly recognizable but slender and elegant, and compact: it rises out of the ring by no more than about 10% of the canvas width on any side, so the whole frame stays close to a circle, and the inner opening stays clean and perfectly circular.
Background AND inner opening: flat solid magenta (#FF00FF), no gradient, no shadow, no reflection; do not use that color anywhere in the object.
Palette: deep teal, turquoise (#2FC4C0), sea-foam white, verdigris bronze, pearl.
Handcrafted look: slightly asymmetric ornament, real wear (patina, tool marks, tiny chips), rich material contrast between enamel, metal and relief, restrained highlights. No glow, no sparkles, no generic gemstones, no text, no human faces, no watermark.
```

### Fundo do avatar

```text
Art direction "Ícones do Olimpo", identical for all thirteen gods: a hand-painted divine icon, as if painted in gouache and beaten gold leaf by a master poster artist (Art Nouveau poster composition meets Byzantine icon). Bold readable silhouette, confident visible brushwork, flat decorative patterns on the cloth, a large halo disc of beaten gold behind the head engraved with a trident-and-wave rosette, strong rim light on the figure, restricted palette of deep teal, turquoise (#2FC4C0), sea-foam white, verdigris bronze, pearl plus gold over deep dark neutral tones, slightly rough paper-and-pigment texture, matte finish. The god is heroic, dignified and instantly recognizable. NOT a 3D render, NOT glossy, NOT airbrushed fantasy, NOT photorealistic, no bloom, no lens flare, no sparkles, no text, no watermark.
Square 1:1 portrait of Poseidon: a powerful bearded sea king with sea-green hair and a beard braided with pearls, a crown of coral, a heavy bronze trident held upright beside him, teal drapery with a wave pattern, spray on the shoulders. Bust, from the chest up, centered, the head slightly above the center, the golden halo disc behind the head, the shoulders reaching the bottom edge. Behind the figure: deep ocean waves with spray and a sunlit surface far above, simplified and painterly. The face area is clear and well lit. Fills the whole square, no border.
```

### Capa (imagem parada)

```text
Art direction "Ícones do Olimpo", identical for all thirteen gods: a hand-painted divine icon, as if painted in gouache and beaten gold leaf by a master poster artist (Art Nouveau poster composition meets Byzantine icon). Bold readable silhouette, confident visible brushwork, flat decorative patterns on the cloth, a large halo disc of beaten gold behind the head engraved with a trident-and-wave rosette, strong rim light on the figure, restricted palette of deep teal, turquoise (#2FC4C0), sea-foam white, verdigris bronze, pearl plus gold over deep dark neutral tones, slightly rough paper-and-pigment texture, matte finish. The god is heroic, dignified and instantly recognizable. NOT a 3D render, NOT glossy, NOT airbrushed fantasy, NOT photorealistic, no bloom, no lens flare, no sparkles, no text, no watermark.
Wide 3:2 landscape cover illustration of Poseidon: a powerful bearded sea king with sea-green hair and a beard braided with pearls, a crown of coral, a heavy bronze trident held upright beside him, teal drapery with a wave pattern, spray on the shoulders. The god is a monumental half-length figure placed in the right 45% of the frame, the head near the upper third, turned three quarters toward the center, the golden halo disc behind the head. Behind and around: deep ocean waves with spray and a sunlit surface far above. The left 40% of the frame fades into calm dark atmosphere with almost no detail, because the profile UI sits over it. Fills the whole frame, no border.
```

### Capa (animação, Gemini)

```text
Use the provided image as the first and last frame. Animate it as a seamless 6-second loop.
Locked camera: no zoom, no pan, no cut. Keep the painted look exactly: same brushwork, same palette, no smoothing, no morphing of the face.
Only these elements move: waves rolling, spray lifting, bubbles rising, the beard braids and drapery swaying. The face stays calm and nearly still, with at most a slow breath.
Everything else stays still. No new objects, no text, no global flicker. The last frame must match the first frame.
```

## Hades

Fonte sugerida: Pirata One. Chave da moldura: magenta #FF00FF.

### Textura do nome

```text
Seamless tileable square texture, 1024x1024, flat frontal view of a material surface. No objects, no text, no cast shadows, no vignette, no glow, no sparkles.
Material: polished obsidian with violet smoke trapped in veins and flecks of dull gold.
Palette: obsidian black, violet (#8B6FD0), dull gold, cold pale green ghost light.
Even frontal lighting, medium-high contrast, bright enough to stay readable as the fill of thick lettering over a dark background (no muddy or very dark areas). Looks like a macro photograph of a real material with natural imperfections, not a digital illustration and not glossy plastic. Largest features about 1/8 of the image width so it still reads when shrunk to 192 px.
```

### Moldura

```text
Front view of a circular avatar frame, one single handcrafted object, centered on a square 1:1 canvas. It must feel unmistakably like the frame of Hades.
Fixed construction, identical for the whole set of gods: a perfectly circular SLIM ring band only about 7% of the canvas width thick (elegant and slender, much thinner than a heavy picture frame), outer diameter of the band exactly 80% of the canvas, perfectly circular clean inner opening exactly 66% of the canvas width, a thin fine gold lip along the inner edge, soft key light from the top-left, strong ambient occlusion, photographed like a museum masterpiece.
Ring band: blackened wrought iron in high relief with coiling smoke and faint skulls, violet enamel veins in the grooves, with the relief scaled down to fit the slim band, fine and delicate, same artistic style and richness of material.
Oversized signature element, the part that makes this frame instantly recognizable: a tall crown of seven iron spikes rising from the top of the ring with a bident crossing behind it (exactly TWO prongs, NOT a trident), and heavy broken chains hanging from the bottom. It is bold and instantly recognizable but slender and elegant, and compact: it rises out of the ring by no more than about 10% of the canvas width on any side, so the whole frame stays close to a circle, and the inner opening stays clean and perfectly circular.
Background AND inner opening: flat solid magenta (#FF00FF), no gradient, no shadow, no reflection; do not use that color anywhere in the object.
Palette: obsidian black, violet (#8B6FD0), dull gold, cold pale green ghost light.
Handcrafted look: slightly asymmetric ornament, real wear (patina, tool marks, tiny chips), rich material contrast between enamel, metal and relief, restrained highlights. No glow, no sparkles, no generic gemstones, no text, no human faces, no watermark.
```

### Fundo do avatar

```text
Art direction "Ícones do Olimpo", identical for all thirteen gods: a hand-painted divine icon, as if painted in gouache and beaten gold leaf by a master poster artist (Art Nouveau poster composition meets Byzantine icon). Bold readable silhouette, confident visible brushwork, flat decorative patterns on the cloth, a large halo disc of beaten gold behind the head engraved with a rosette of cypress branches and pomegranates, strong rim light on the figure, restricted palette of obsidian black, violet (#8B6FD0), dull gold, cold pale green ghost light plus gold over deep dark neutral tones, slightly rough paper-and-pigment texture, matte finish. The god is heroic, dignified and instantly recognizable. NOT a 3D render, NOT glossy, NOT airbrushed fantasy, NOT photorealistic, no bloom, no lens flare, no sparkles, no text, no watermark.
Square 1:1 portrait of Hades: a pale austere king with long black hair and a short dark beard, a dark iron crown of spikes, a black cloak lined with violet, hollow calm eyes, a bident held at his side, a staff with exactly TWO prongs (a bident, NOT a trident, NOT three prongs). Bust, from the chest up, centered, the head slightly above the center, the golden halo disc behind the head, the shoulders reaching the bottom edge. Behind the figure: the underworld, a cavern with a black river, violet fire and pale ghost lights, simplified and painterly. The face area is clear and well lit. Fills the whole square, no border.
```

### Capa (imagem parada)

```text
Art direction "Ícones do Olimpo", identical for all thirteen gods: a hand-painted divine icon, as if painted in gouache and beaten gold leaf by a master poster artist (Art Nouveau poster composition meets Byzantine icon). Bold readable silhouette, confident visible brushwork, flat decorative patterns on the cloth, a large halo disc of beaten gold behind the head engraved with a rosette of cypress branches and pomegranates, strong rim light on the figure, restricted palette of obsidian black, violet (#8B6FD0), dull gold, cold pale green ghost light plus gold over deep dark neutral tones, slightly rough paper-and-pigment texture, matte finish. The god is heroic, dignified and instantly recognizable. NOT a 3D render, NOT glossy, NOT airbrushed fantasy, NOT photorealistic, no bloom, no lens flare, no sparkles, no text, no watermark.
Wide 3:2 landscape cover illustration of Hades: a pale austere king with long black hair and a short dark beard, a dark iron crown of spikes, a black cloak lined with violet, hollow calm eyes, a bident held at his side, a staff with exactly TWO prongs (a bident, NOT a trident, NOT three prongs). The god is a monumental half-length figure placed in the right 45% of the frame, the head near the upper third, turned three quarters toward the center, the golden halo disc behind the head. Behind and around: the underworld, a cavern with a black river, violet fire and pale ghost lights. The left 40% of the frame fades into calm dark atmosphere with almost no detail, because the profile UI sits over it. Fills the whole frame, no border.
```

### Capa (animação, Gemini)

```text
Use the provided image as the first and last frame. Animate it as a seamless 6-second loop.
Locked camera: no zoom, no pan, no cut. Keep the painted look exactly: same brushwork, same palette, no smoothing, no morphing of the face.
Only these elements move: the violet flames flickering, ghost lights drifting, smoke curling, the cloak and hair moving slowly. The face stays calm and nearly still, with at most a slow breath.
Everything else stays still. No new objects, no text, no global flicker. The last frame must match the first frame.
```

## Atena

Fonte sugerida: Gloock. Chave da moldura: magenta #FF00FF.

### Textura do nome

```text
Seamless tileable square texture, 1024x1024, flat frontal view of a material surface. No objects, no text, no cast shadows, no vignette, no glow, no sparkles.
Material: brushed silver with fine engraved olive-leaf pattern, midnight-blue enamel patches.
Palette: cool silver (#C8D2E0), midnight blue, olive green, bronze.
Even frontal lighting, medium-high contrast, bright enough to stay readable as the fill of thick lettering over a dark background (no muddy or very dark areas). Looks like a macro photograph of a real material with natural imperfections, not a digital illustration and not glossy plastic. Largest features about 1/8 of the image width so it still reads when shrunk to 192 px.
```

### Moldura

```text
Front view of a circular avatar frame, one single handcrafted object, centered on a square 1:1 canvas. It must feel unmistakably like the frame of Atena.
Fixed construction, identical for the whole set of gods: a perfectly circular SLIM ring band only about 7% of the canvas width thick (elegant and slender, much thinner than a heavy picture frame), outer diameter of the band exactly 80% of the canvas, perfectly circular clean inner opening exactly 66% of the canvas width, a thin fine gold lip along the inner edge, soft key light from the top-left, strong ambient occlusion, photographed like a museum masterpiece.
Ring band: brushed silver in high relief with olive leaves, midnight-blue enamel inlay, with the relief scaled down to fit the slim band, fine and delicate, same artistic style and richness of material.
Oversized signature element, the part that makes this frame instantly recognizable: a tall Corinthian helm crest with a long midnight-blue horsehair plume rising at the top, a small owl perched at the right of the ring, a spear crossing behind. It is bold and instantly recognizable but slender and elegant, and compact: it rises out of the ring by no more than about 10% of the canvas width on any side, so the whole frame stays close to a circle, and the inner opening stays clean and perfectly circular.
Background AND inner opening: flat solid magenta (#FF00FF), no gradient, no shadow, no reflection; do not use that color anywhere in the object.
Palette: cool silver (#C8D2E0), midnight blue, olive green, bronze.
Handcrafted look: slightly asymmetric ornament, real wear (patina, tool marks, tiny chips), rich material contrast between enamel, metal and relief, restrained highlights. No glow, no sparkles, no generic gemstones, no text, no human faces, no watermark.
```

### Fundo do avatar

```text
Art direction "Ícones do Olimpo", identical for all thirteen gods: a hand-painted divine icon, as if painted in gouache and beaten gold leaf by a master poster artist (Art Nouveau poster composition meets Byzantine icon). Bold readable silhouette, confident visible brushwork, flat decorative patterns on the cloth, a large halo disc of beaten gold behind the head engraved with an owl-and-olive rosette, strong rim light on the figure, restricted palette of cool silver (#C8D2E0), midnight blue, olive green, bronze plus gold over deep dark neutral tones, slightly rough paper-and-pigment texture, matte finish. The god is heroic, dignified and instantly recognizable. NOT a 3D render, NOT glossy, NOT airbrushed fantasy, NOT photorealistic, no bloom, no lens flare, no sparkles, no text, no watermark.
Square 1:1 portrait of Atena: a calm, sharp-eyed warrior woman with a Corinthian helm pushed back on her head, a tall midnight-blue plume, silver armor with a gorgon-head aegis on the chest, an olive branch in one hand and a spear upright in the other, a small owl on her shoulder. Bust, from the chest up, centered, the head slightly above the center, the golden halo disc behind the head, the shoulders reaching the bottom edge. Behind the figure: a moonlit night sky with marble columns and olive branches, simplified and painterly. The face area is clear and well lit. Fills the whole square, no border.
```

### Capa (imagem parada)

```text
Art direction "Ícones do Olimpo", identical for all thirteen gods: a hand-painted divine icon, as if painted in gouache and beaten gold leaf by a master poster artist (Art Nouveau poster composition meets Byzantine icon). Bold readable silhouette, confident visible brushwork, flat decorative patterns on the cloth, a large halo disc of beaten gold behind the head engraved with an owl-and-olive rosette, strong rim light on the figure, restricted palette of cool silver (#C8D2E0), midnight blue, olive green, bronze plus gold over deep dark neutral tones, slightly rough paper-and-pigment texture, matte finish. The god is heroic, dignified and instantly recognizable. NOT a 3D render, NOT glossy, NOT airbrushed fantasy, NOT photorealistic, no bloom, no lens flare, no sparkles, no text, no watermark.
Wide 3:2 landscape cover illustration of Atena: a calm, sharp-eyed warrior woman with a Corinthian helm pushed back on her head, a tall midnight-blue plume, silver armor with a gorgon-head aegis on the chest, an olive branch in one hand and a spear upright in the other, a small owl on her shoulder. The god is a monumental half-length figure placed in the right 45% of the frame, the head near the upper third, turned three quarters toward the center, the golden halo disc behind the head. Behind and around: a moonlit night sky with marble columns and olive branches. The left 40% of the frame fades into calm dark atmosphere with almost no detail, because the profile UI sits over it. Fills the whole frame, no border.
```

### Capa (animação, Gemini)

```text
Use the provided image as the first and last frame. Animate it as a seamless 6-second loop.
Locked camera: no zoom, no pan, no cut. Keep the painted look exactly: same brushwork, same palette, no smoothing, no morphing of the face.
Only these elements move: the helm plume swaying, olive leaves moving, the owl blinking once, moonlit dust drifting. The face stays calm and nearly still, with at most a slow breath.
Everything else stays still. No new objects, no text, no global flicker. The last frame must match the first frame.
```

## Ares

Fonte sugerida: Black Ops One. Chave da moldura: magenta #FF00FF.

### Textura do nome

```text
Seamless tileable square texture, 1024x1024, flat frontal view of a material surface. No objects, no text, no cast shadows, no vignette, no glow, no sparkles.
Material: battle-scarred bronze with sword scratches, rust, and red ember glow in the cracks.
Palette: battered bronze, blood red (#E0483E), soot black, rust orange.
Even frontal lighting, medium-high contrast, bright enough to stay readable as the fill of thick lettering over a dark background (no muddy or very dark areas). Looks like a macro photograph of a real material with natural imperfections, not a digital illustration and not glossy plastic. Largest features about 1/8 of the image width so it still reads when shrunk to 192 px.
```

### Moldura

```text
Front view of a circular avatar frame, one single handcrafted object, centered on a square 1:1 canvas. It must feel unmistakably like the frame of Ares.
Fixed construction, identical for the whole set of gods: a perfectly circular SLIM ring band only about 7% of the canvas width thick (elegant and slender, much thinner than a heavy picture frame), outer diameter of the band exactly 80% of the canvas, perfectly circular clean inner opening exactly 66% of the canvas width, a thin fine gold lip along the inner edge, soft key light from the top-left, strong ambient occlusion, photographed like a museum masterpiece.
Ring band: dented bronze in high relief with rows of marching shields and spears, red enamel inlay and scratches from blades, with the relief scaled down to fit the slim band, fine and delicate, same artistic style and richness of material.
Oversized signature element, the part that makes this frame instantly recognizable: two huge spears crossing behind the ring with their points reaching the top corners, a tall red helmet plume at the top center and a dented shield boss at the bottom. It is bold and instantly recognizable but slender and elegant, and compact: it rises out of the ring by no more than about 10% of the canvas width on any side, so the whole frame stays close to a circle, and the inner opening stays clean and perfectly circular.
Background AND inner opening: flat solid magenta (#FF00FF), no gradient, no shadow, no reflection; do not use that color anywhere in the object.
Palette: battered bronze, blood red (#E0483E), soot black, rust orange.
Handcrafted look: slightly asymmetric ornament, real wear (patina, tool marks, tiny chips), rich material contrast between enamel, metal and relief, restrained highlights. No glow, no sparkles, no generic gemstones, no text, no human faces, no watermark.
```

### Fundo do avatar

```text
Art direction "Ícones do Olimpo", identical for all thirteen gods: a hand-painted divine icon, as if painted in gouache and beaten gold leaf by a master poster artist (Art Nouveau poster composition meets Byzantine icon). Bold readable silhouette, confident visible brushwork, flat decorative patterns on the cloth, a large halo disc of beaten gold behind the head engraved with a spear-and-shield rosette, strong rim light on the figure, restricted palette of battered bronze, blood red (#E0483E), soot black, rust orange plus gold over deep dark neutral tones, slightly rough paper-and-pigment texture, matte finish. The god is heroic, dignified and instantly recognizable. NOT a 3D render, NOT glossy, NOT airbrushed fantasy, NOT photorealistic, no bloom, no lens flare, no sparkles, no text, no watermark.
Square 1:1 portrait of Ares: a scarred, muscular war god mid battle cry, a crested bronze helmet with a red plume, a blood-red cloak, a spear in one hand and a dented round shield on the other arm. Bust, from the chest up, centered, the head slightly above the center, the golden halo disc behind the head, the shoulders reaching the bottom edge. Behind the figure: a battlefield at sunset with black smoke and torn red banners, simplified and painterly. The face area is clear and well lit. Fills the whole square, no border.
```

### Capa (imagem parada)

```text
Art direction "Ícones do Olimpo", identical for all thirteen gods: a hand-painted divine icon, as if painted in gouache and beaten gold leaf by a master poster artist (Art Nouveau poster composition meets Byzantine icon). Bold readable silhouette, confident visible brushwork, flat decorative patterns on the cloth, a large halo disc of beaten gold behind the head engraved with a spear-and-shield rosette, strong rim light on the figure, restricted palette of battered bronze, blood red (#E0483E), soot black, rust orange plus gold over deep dark neutral tones, slightly rough paper-and-pigment texture, matte finish. The god is heroic, dignified and instantly recognizable. NOT a 3D render, NOT glossy, NOT airbrushed fantasy, NOT photorealistic, no bloom, no lens flare, no sparkles, no text, no watermark.
Wide 3:2 landscape cover illustration of Ares: a scarred, muscular war god mid battle cry, a crested bronze helmet with a red plume, a blood-red cloak, a spear in one hand and a dented round shield on the other arm. The god is a monumental half-length figure placed in the right 45% of the frame, the head near the upper third, turned three quarters toward the center, the golden halo disc behind the head. Behind and around: a battlefield at sunset with black smoke and torn red banners. The left 40% of the frame fades into calm dark atmosphere with almost no detail, because the profile UI sits over it. Fills the whole frame, no border.
```

### Capa (animação, Gemini)

```text
Use the provided image as the first and last frame. Animate it as a seamless 6-second loop.
Locked camera: no zoom, no pan, no cut. Keep the painted look exactly: same brushwork, same palette, no smoothing, no morphing of the face.
Only these elements move: the banners and cloak waving, smoke rising, embers drifting, the helmet plume moving. The face stays calm and nearly still, with at most a slow breath.
Everything else stays still. No new objects, no text, no global flicker. The last frame must match the first frame.
```

## Apolo

Fonte sugerida: Abril Fatface. Chave da moldura: magenta #FF00FF.

### Textura do nome

```text
Seamless tileable square texture, 1024x1024, flat frontal view of a material surface. No objects, no text, no cast shadows, no vignette, no glow, no sparkles.
Material: polished sun-gold with radial engraving and warm cream highlights.
Palette: polished sun gold (#F2C24B), warm cream, laurel green, sunrise orange.
Even frontal lighting, medium-high contrast, bright enough to stay readable as the fill of thick lettering over a dark background (no muddy or very dark areas). Looks like a macro photograph of a real material with natural imperfections, not a digital illustration and not glossy plastic. Largest features about 1/8 of the image width so it still reads when shrunk to 192 px.
```

### Moldura

```text
Front view of a circular avatar frame, one single handcrafted object, centered on a square 1:1 canvas. It must feel unmistakably like the frame of Apolo.
Fixed construction, identical for the whole set of gods: a perfectly circular SLIM ring band only about 7% of the canvas width thick (elegant and slender, much thinner than a heavy picture frame), outer diameter of the band exactly 80% of the canvas, perfectly circular clean inner opening exactly 66% of the canvas width, a thin fine gold lip along the inner edge, soft key light from the top-left, strong ambient occlusion, photographed like a museum masterpiece.
Ring band: polished yellow gold in high relief with laurel leaves and sun rays, thin green enamel lines, with the relief scaled down to fit the slim band, fine and delicate, same artistic style and richness of material.
Oversized signature element, the part that makes this frame instantly recognizable: a huge sunburst of long and short golden rays of uneven lengths radiating from the whole outer edge to the canvas border, a golden lyre at the top. It is bold and instantly recognizable but slender and elegant, and compact: it rises out of the ring by no more than about 10% of the canvas width on any side, so the whole frame stays close to a circle, and the inner opening stays clean and perfectly circular.
Background AND inner opening: flat solid magenta (#FF00FF), no gradient, no shadow, no reflection; do not use that color anywhere in the object.
Palette: polished sun gold (#F2C24B), warm cream, laurel green, sunrise orange.
Handcrafted look: slightly asymmetric ornament, real wear (patina, tool marks, tiny chips), rich material contrast between enamel, metal and relief, restrained highlights. No glow, no sparkles, no generic gemstones, no text, no human faces, no watermark.
```

### Fundo do avatar

```text
Art direction "Ícones do Olimpo", identical for all thirteen gods: a hand-painted divine icon, as if painted in gouache and beaten gold leaf by a master poster artist (Art Nouveau poster composition meets Byzantine icon). Bold readable silhouette, confident visible brushwork, flat decorative patterns on the cloth, a large halo disc of beaten gold behind the head engraved with a sun-and-lyre rosette, strong rim light on the figure, restricted palette of polished sun gold (#F2C24B), warm cream, laurel green, sunrise orange plus gold over deep dark neutral tones, slightly rough paper-and-pigment texture, matte finish. The god is heroic, dignified and instantly recognizable. NOT a 3D render, NOT glossy, NOT airbrushed fantasy, NOT photorealistic, no bloom, no lens flare, no sparkles, no text, no watermark.
Square 1:1 portrait of Apolo: a radiant young man with golden curls, a laurel wreath, a serene face, cream and gold robes, a golden lyre held against his body. Bust, from the chest up, centered, the head slightly above the center, the golden halo disc behind the head, the shoulders reaching the bottom edge. Behind the figure: a sunrise sky with long rays of light and laurel branches, simplified and painterly. The face area is clear and well lit. Fills the whole square, no border.
```

### Capa (imagem parada)

```text
Art direction "Ícones do Olimpo", identical for all thirteen gods: a hand-painted divine icon, as if painted in gouache and beaten gold leaf by a master poster artist (Art Nouveau poster composition meets Byzantine icon). Bold readable silhouette, confident visible brushwork, flat decorative patterns on the cloth, a large halo disc of beaten gold behind the head engraved with a sun-and-lyre rosette, strong rim light on the figure, restricted palette of polished sun gold (#F2C24B), warm cream, laurel green, sunrise orange plus gold over deep dark neutral tones, slightly rough paper-and-pigment texture, matte finish. The god is heroic, dignified and instantly recognizable. NOT a 3D render, NOT glossy, NOT airbrushed fantasy, NOT photorealistic, no bloom, no lens flare, no sparkles, no text, no watermark.
Wide 3:2 landscape cover illustration of Apolo: a radiant young man with golden curls, a laurel wreath, a serene face, cream and gold robes, a golden lyre held against his body. The god is a monumental half-length figure placed in the right 45% of the frame, the head near the upper third, turned three quarters toward the center, the golden halo disc behind the head. Behind and around: a sunrise sky with long rays of light and laurel branches. The left 40% of the frame fades into calm dark atmosphere with almost no detail, because the profile UI sits over it. Fills the whole frame, no border.
```

### Capa (animação, Gemini)

```text
Use the provided image as the first and last frame. Animate it as a seamless 6-second loop.
Locked camera: no zoom, no pan, no cut. Keep the painted look exactly: same brushwork, same palette, no smoothing, no morphing of the face.
Only these elements move: the sun rays slowly sweeping, golden dust floating, laurel leaves moving, the robe swaying. The face stays calm and nearly still, with at most a slow breath.
Everything else stays still. No new objects, no text, no global flicker. The last frame must match the first frame.
```

## Ártemis

Fonte sugerida: Uncial Antiqua. Chave da moldura: magenta #FF00FF.

### Textura do nome

```text
Seamless tileable square texture, 1024x1024, flat frontal view of a material surface. No objects, no text, no cast shadows, no vignette, no glow, no sparkles.
Material: aged yew wood grain with inlaid silver moonlight and patches of green moss.
Palette: moon silver, moss green (#6FCF8A), dark forest green, pale ivory.
Even frontal lighting, medium-high contrast, bright enough to stay readable as the fill of thick lettering over a dark background (no muddy or very dark areas). Looks like a macro photograph of a real material with natural imperfections, not a digital illustration and not glossy plastic. Largest features about 1/8 of the image width so it still reads when shrunk to 192 px.
```

### Moldura

```text
Front view of a circular avatar frame, one single handcrafted object, centered on a square 1:1 canvas. It must feel unmistakably like the frame of Ártemis.
Fixed construction, identical for the whole set of gods: a perfectly circular SLIM ring band only about 7% of the canvas width thick (elegant and slender, much thinner than a heavy picture frame), outer diameter of the band exactly 80% of the canvas, perfectly circular clean inner opening exactly 66% of the canvas width, a thin fine gold lip along the inner edge, soft key light from the top-left, strong ambient occlusion, photographed like a museum masterpiece.
Ring band: twisted yew branches bound with silver wire in high relief with leaves and ferns, moss green accents, with the relief scaled down to fit the slim band, fine and delicate, same artistic style and richness of material.
Oversized signature element, the part that makes this frame instantly recognizable: a large silver crescent moon resting on top of the ring, a drawn bow arcing across the left side with two arrows crossing the ring, leafy twigs trailing along one side. It is bold and instantly recognizable but slender and elegant, and compact: it rises out of the ring by no more than about 10% of the canvas width on any side, so the whole frame stays close to a circle, and the inner opening stays clean and perfectly circular.
Background AND inner opening: flat solid magenta (#FF00FF), no gradient, no shadow, no reflection; do not use that color anywhere in the object.
Palette: moon silver, moss green (#6FCF8A), dark forest green, pale ivory.
Handcrafted look: slightly asymmetric ornament, real wear (patina, tool marks, tiny chips), rich material contrast between enamel, metal and relief, restrained highlights. No glow, no sparkles, no generic gemstones, no text, no human faces, no watermark.
```

### Fundo do avatar

```text
Art direction "Ícones do Olimpo", identical for all thirteen gods: a hand-painted divine icon, as if painted in gouache and beaten gold leaf by a master poster artist (Art Nouveau poster composition meets Byzantine icon). Bold readable silhouette, confident visible brushwork, flat decorative patterns on the cloth, a large halo disc of beaten gold behind the head engraved with a crescent-moon-and-arrow rosette, strong rim light on the figure, restricted palette of moon silver, moss green (#6FCF8A), dark forest green, pale ivory plus gold over deep dark neutral tones, slightly rough paper-and-pigment texture, matte finish. The god is heroic, dignified and instantly recognizable. NOT a 3D render, NOT glossy, NOT airbrushed fantasy, NOT photorealistic, no bloom, no lens flare, no sparkles, no text, no watermark.
Square 1:1 portrait of Ártemis: a young huntress with a long braid, a silver crescent-moon diadem, a deerskin tunic, a bow held in one hand and a quiver of arrows over the shoulder, an alert, wild gaze. Bust, from the chest up, centered, the head slightly above the center, the golden halo disc behind the head, the shoulders reaching the bottom edge. Behind the figure: a moonlit forest with a huge full moon and drifting mist, simplified and painterly. The face area is clear and well lit. Fills the whole square, no border.
```

### Capa (imagem parada)

```text
Art direction "Ícones do Olimpo", identical for all thirteen gods: a hand-painted divine icon, as if painted in gouache and beaten gold leaf by a master poster artist (Art Nouveau poster composition meets Byzantine icon). Bold readable silhouette, confident visible brushwork, flat decorative patterns on the cloth, a large halo disc of beaten gold behind the head engraved with a crescent-moon-and-arrow rosette, strong rim light on the figure, restricted palette of moon silver, moss green (#6FCF8A), dark forest green, pale ivory plus gold over deep dark neutral tones, slightly rough paper-and-pigment texture, matte finish. The god is heroic, dignified and instantly recognizable. NOT a 3D render, NOT glossy, NOT airbrushed fantasy, NOT photorealistic, no bloom, no lens flare, no sparkles, no text, no watermark.
Wide 3:2 landscape cover illustration of Ártemis: a young huntress with a long braid, a silver crescent-moon diadem, a deerskin tunic, a bow held in one hand and a quiver of arrows over the shoulder, an alert, wild gaze. The god is a monumental half-length figure placed in the right 45% of the frame, the head near the upper third, turned three quarters toward the center, the golden halo disc behind the head. Behind and around: a moonlit forest with a huge full moon and drifting mist. The left 40% of the frame fades into calm dark atmosphere with almost no detail, because the profile UI sits over it. Fills the whole frame, no border.
```

### Capa (animação, Gemini)

```text
Use the provided image as the first and last frame. Animate it as a seamless 6-second loop.
Locked camera: no zoom, no pan, no cut. Keep the painted look exactly: same brushwork, same palette, no smoothing, no morphing of the face.
Only these elements move: fireflies drifting, mist moving, leaves swaying, the braid and tunic moving, a thin cloud crossing the moon. The face stays calm and nearly still, with at most a slow breath.
Everything else stays still. No new objects, no text, no global flicker. The last frame must match the first frame.
```

## Hermes

Fonte sugerida: Racing Sans One. Chave da moldura: magenta #FF00FF.

### Textura do nome

```text
Seamless tileable square texture, 1024x1024, flat frontal view of a material surface. No objects, no text, no cast shadows, no vignette, no glow, no sparkles.
Material: polished bronze overlaid with fine metallic feathers and cyan reflections.
Palette: polished bronze, cyan (#46D9E8), white feather, pale sky blue.
Even frontal lighting, medium-high contrast, bright enough to stay readable as the fill of thick lettering over a dark background (no muddy or very dark areas). Looks like a macro photograph of a real material with natural imperfections, not a digital illustration and not glossy plastic. Largest features about 1/8 of the image width so it still reads when shrunk to 192 px.
```

### Moldura

```text
Front view of a circular avatar frame, one single handcrafted object, centered on a square 1:1 canvas. It must feel unmistakably like the frame of Hermes.
Fixed construction, identical for the whole set of gods: a perfectly circular SLIM ring band only about 7% of the canvas width thick (elegant and slender, much thinner than a heavy picture frame), outer diameter of the band exactly 80% of the canvas, perfectly circular clean inner opening exactly 66% of the canvas width, a thin fine gold lip along the inner edge, soft key light from the top-left, strong ambient occlusion, photographed like a museum masterpiece.
Ring band: polished bronze in high relief with overlapping feathers, cyan enamel inlay, with the relief scaled down to fit the slim band, fine and delicate, same artistic style and richness of material.
Oversized signature element, the part that makes this frame instantly recognizable: a pair of swept-back metal wings attached to the left and right of the ring, each rising and spreading about 12% of the canvas width beyond the band, richly detailed with many layered feathers and a curled bronze scroll at the root, plus a caduceus with two entwined serpents and tiny wings set at the bottom of the ring rising about 8% of the canvas width beyond the band. Rich, elaborate and characteristic, not plain. It is bold and instantly recognizable but slender and elegant, and compact: it rises out of the ring by no more than about 10% of the canvas width on any side, so the whole frame stays close to a circle, and the inner opening stays clean and perfectly circular.
Background AND inner opening: flat solid magenta (#FF00FF), no gradient, no shadow, no reflection; do not use that color anywhere in the object.
Palette: polished bronze, cyan (#46D9E8), white feather, pale sky blue.
Handcrafted look: slightly asymmetric ornament, real wear (patina, tool marks, tiny chips), rich material contrast between enamel, metal and relief, restrained highlights. No glow, no sparkles, no generic gemstones, no text, no human faces, no watermark.
```

### Fundo do avatar

```text
Art direction "Ícones do Olimpo", identical for all thirteen gods: a hand-painted divine icon, as if painted in gouache and beaten gold leaf by a master poster artist (Art Nouveau poster composition meets Byzantine icon). Bold readable silhouette, confident visible brushwork, flat decorative patterns on the cloth, a large halo disc of beaten gold behind the head engraved with a winged-sandal rosette, strong rim light on the figure, restricted palette of polished bronze, cyan (#46D9E8), white feather, pale sky blue plus gold over deep dark neutral tones, slightly rough paper-and-pigment texture, matte finish. The god is heroic, dignified and instantly recognizable. NOT a 3D render, NOT glossy, NOT airbrushed fantasy, NOT photorealistic, no bloom, no lens flare, no sparkles, no text, no watermark.
Square 1:1 portrait of Hermes: a youthful, mischievous messenger in a travelers hat with small wings on each side, a cyan cloak flying behind him, a caduceus staff in one hand, a quick smile. Bust, from the chest up, centered, the head slightly above the center, the golden halo disc behind the head, the shoulders reaching the bottom edge. Behind the figure: racing clouds and streaks of wind across a pale cyan sky, simplified and painterly. The face area is clear and well lit. Fills the whole square, no border.
```

### Capa (imagem parada)

```text
Art direction "Ícones do Olimpo", identical for all thirteen gods: a hand-painted divine icon, as if painted in gouache and beaten gold leaf by a master poster artist (Art Nouveau poster composition meets Byzantine icon). Bold readable silhouette, confident visible brushwork, flat decorative patterns on the cloth, a large halo disc of beaten gold behind the head engraved with a winged-sandal rosette, strong rim light on the figure, restricted palette of polished bronze, cyan (#46D9E8), white feather, pale sky blue plus gold over deep dark neutral tones, slightly rough paper-and-pigment texture, matte finish. The god is heroic, dignified and instantly recognizable. NOT a 3D render, NOT glossy, NOT airbrushed fantasy, NOT photorealistic, no bloom, no lens flare, no sparkles, no text, no watermark.
Wide 3:2 landscape cover illustration of Hermes: a youthful, mischievous messenger in a travelers hat with small wings on each side, a cyan cloak flying behind him, a caduceus staff in one hand, a quick smile. The god is a monumental half-length figure placed in the right 45% of the frame, the head near the upper third, turned three quarters toward the center, the golden halo disc behind the head. Behind and around: racing clouds and streaks of wind across a pale cyan sky. The left 40% of the frame fades into calm dark atmosphere with almost no detail, because the profile UI sits over it. Fills the whole frame, no border.
```

### Capa (animação, Gemini)

```text
Use the provided image as the first and last frame. Animate it as a seamless 6-second loop.
Locked camera: no zoom, no pan, no cut. Keep the painted look exactly: same brushwork, same palette, no smoothing, no morphing of the face.
Only these elements move: the clouds racing, the cloak flying, feathers drifting, wind streaks sweeping across. The face stays calm and nearly still, with at most a slow breath.
Everything else stays still. No new objects, no text, no global flicker. The last frame must match the first frame.
```

## Afrodite

Fonte sugerida: Yeseva One. Chave da moldura: chroma green #00B140.

### Textura do nome

```text
Seamless tileable square texture, 1024x1024, flat frontal view of a material surface. No objects, no text, no cast shadows, no vignette, no glow, no sparkles.
Material: pink mother-of-pearl with rose-gold veins and a soft iridescent sheen.
Palette: rose pink (#F08CB4), rose gold, pearl white, soft coral.
Even frontal lighting, medium-high contrast, bright enough to stay readable as the fill of thick lettering over a dark background (no muddy or very dark areas). Looks like a macro photograph of a real material with natural imperfections, not a digital illustration and not glossy plastic. Largest features about 1/8 of the image width so it still reads when shrunk to 192 px.
```

### Moldura

```text
Front view of a circular avatar frame, one single handcrafted object, centered on a square 1:1 canvas. It must feel unmistakably like the frame of Afrodite.
Fixed construction, identical for the whole set of gods: a perfectly circular SLIM ring band only about 7% of the canvas width thick (elegant and slender, much thinner than a heavy picture frame), outer diameter of the band exactly 80% of the canvas, perfectly circular clean inner opening exactly 66% of the canvas width, a thin fine gold lip along the inner edge, soft key light from the top-left, strong ambient occlusion, photographed like a museum masterpiece.
Ring band: rose gold and mother-of-pearl in high relief with roses and doves, small pearls set into the band, with the relief scaled down to fit the slim band, fine and delicate, same artistic style and richness of material.
Oversized signature element, the part that makes this frame instantly recognizable: a large open scallop shell crowning the top of the ring, two doves flanking it, rose vines winding around the ring down to the bottom. It is bold and instantly recognizable but slender and elegant, and compact: it rises out of the ring by no more than about 10% of the canvas width on any side, so the whole frame stays close to a circle, and the inner opening stays clean and perfectly circular.
Background AND inner opening: flat solid chroma green (#00B140), no gradient, no shadow, no reflection; do not use that color anywhere in the object.
Palette: rose pink (#F08CB4), rose gold, pearl white, soft coral.
Handcrafted look: slightly asymmetric ornament, real wear (patina, tool marks, tiny chips), rich material contrast between enamel, metal and relief, restrained highlights. No glow, no sparkles, no generic gemstones, no text, no human faces, no watermark.
```

### Fundo do avatar

```text
Art direction "Ícones do Olimpo", identical for all thirteen gods: a hand-painted divine icon, as if painted in gouache and beaten gold leaf by a master poster artist (Art Nouveau poster composition meets Byzantine icon). Bold readable silhouette, confident visible brushwork, flat decorative patterns on the cloth, a large halo disc of beaten gold behind the head engraved with a shell-and-dove rosette, strong rim light on the figure, restricted palette of rose pink (#F08CB4), rose gold, pearl white, soft coral plus gold over deep dark neutral tones, slightly rough paper-and-pigment texture, matte finish. The god is heroic, dignified and instantly recognizable. NOT a 3D render, NOT glossy, NOT airbrushed fantasy, NOT photorealistic, no bloom, no lens flare, no sparkles, no text, no watermark.
Square 1:1 portrait of Afrodite: a serene woman of striking beauty with long rose-gold hair adorned with pearls and small roses, pale pink silk drapery, a white dove at her shoulder, a gentle knowing smile. Bust, from the chest up, centered, the head slightly above the center, the golden halo disc behind the head, the shoulders reaching the bottom edge. Behind the figure: a sunset sea with a giant scallop shell and drifting rose petals, simplified and painterly. The face area is clear and well lit. Fills the whole square, no border.
```

### Capa (imagem parada)

```text
Art direction "Ícones do Olimpo", identical for all thirteen gods: a hand-painted divine icon, as if painted in gouache and beaten gold leaf by a master poster artist (Art Nouveau poster composition meets Byzantine icon). Bold readable silhouette, confident visible brushwork, flat decorative patterns on the cloth, a large halo disc of beaten gold behind the head engraved with a shell-and-dove rosette, strong rim light on the figure, restricted palette of rose pink (#F08CB4), rose gold, pearl white, soft coral plus gold over deep dark neutral tones, slightly rough paper-and-pigment texture, matte finish. The god is heroic, dignified and instantly recognizable. NOT a 3D render, NOT glossy, NOT airbrushed fantasy, NOT photorealistic, no bloom, no lens flare, no sparkles, no text, no watermark.
Wide 3:2 landscape cover illustration of Afrodite: a serene woman of striking beauty with long rose-gold hair adorned with pearls and small roses, pale pink silk drapery, a white dove at her shoulder, a gentle knowing smile. The god is a monumental half-length figure placed in the right 45% of the frame, the head near the upper third, turned three quarters toward the center, the golden halo disc behind the head. Behind and around: a sunset sea with a giant scallop shell and drifting rose petals. The left 40% of the frame fades into calm dark atmosphere with almost no detail, because the profile UI sits over it. Fills the whole frame, no border.
```

### Capa (animação, Gemini)

```text
Use the provided image as the first and last frame. Animate it as a seamless 6-second loop.
Locked camera: no zoom, no pan, no cut. Keep the painted look exactly: same brushwork, same palette, no smoothing, no morphing of the face.
Only these elements move: rose petals falling, gentle waves, the hair and silk swaying, the dove shifting its wings once. The face stays calm and nearly still, with at most a slow breath.
Everything else stays still. No new objects, no text, no global flicker. The last frame must match the first frame.
```

## Hefesto

Fonte sugerida: Alfa Slab One. Chave da moldura: magenta #FF00FF.

### Textura do nome

```text
Seamless tileable square texture, 1024x1024, flat frontal view of a material surface. No objects, no text, no cast shadows, no vignette, no glow, no sparkles.
Material: hammered black iron with glowing molten-orange cracks and copper flecks.
Palette: forge-black iron, molten orange (#F08A3C), copper, ash grey.
Even frontal lighting, medium-high contrast, bright enough to stay readable as the fill of thick lettering over a dark background (no muddy or very dark areas). Looks like a macro photograph of a real material with natural imperfections, not a digital illustration and not glossy plastic. Largest features about 1/8 of the image width so it still reads when shrunk to 192 px.
```

### Moldura

```text
Front view of a circular avatar frame, one single handcrafted object, centered on a square 1:1 canvas. It must feel unmistakably like the frame of Hefesto.
Fixed construction, identical for the whole set of gods: a perfectly circular SLIM ring band only about 7% of the canvas width thick (elegant and slender, much thinner than a heavy picture frame), outer diameter of the band exactly 80% of the canvas, perfectly circular clean inner opening exactly 66% of the canvas width, a thin fine gold lip along the inner edge, soft key light from the top-left, strong ambient occlusion, photographed like a museum masterpiece.
Ring band: forged black iron in high relief with cogwheels and hammer marks, glowing molten-orange seams, copper inlay, with the relief scaled down to fit the slim band, fine and delicate, same artistic style and richness of material.
Oversized signature element, the part that makes this frame instantly recognizable: a heavy smith hammer and a pair of tongs crossing behind the top of the ring, their ends rising about 10% of the canvas width beyond the band, and a small anvil set into the band at the bottom with a few carved flame tongues around it, no cogwheels anywhere, extending beyond the ring by no more than 4% of the canvas width. It is bold and instantly recognizable but slender and elegant, and compact: it rises out of the ring by no more than about 10% of the canvas width on any side, so the whole frame stays close to a circle, and the inner opening stays clean and perfectly circular.
Background AND inner opening: flat solid magenta (#FF00FF), no gradient, no shadow, no reflection; do not use that color anywhere in the object.
Palette: forge-black iron, molten orange (#F08A3C), copper, ash grey.
Handcrafted look: slightly asymmetric ornament, real wear (patina, tool marks, tiny chips), rich material contrast between enamel, metal and relief, restrained highlights. No glow, no sparkles, no generic gemstones, no text, no human faces, no watermark.
```

### Fundo do avatar

```text
Art direction "Ícones do Olimpo", identical for all thirteen gods: a hand-painted divine icon, as if painted in gouache and beaten gold leaf by a master poster artist (Art Nouveau poster composition meets Byzantine icon). Bold readable silhouette, confident visible brushwork, flat decorative patterns on the cloth, a large halo disc of beaten gold behind the head engraved with a hammer-and-cogwheel rosette, strong rim light on the figure, restricted palette of forge-black iron, molten orange (#F08A3C), copper, ash grey plus gold over deep dark neutral tones, slightly rough paper-and-pigment texture, matte finish. The god is heroic, dignified and instantly recognizable. NOT a 3D render, NOT glossy, NOT airbrushed fantasy, NOT photorealistic, no bloom, no lens flare, no sparkles, no text, no watermark.
Square 1:1 portrait of Hefesto: a broad, burly bearded smith with a soot-streaked face, a leather apron, a heavy smith hammer resting on his shoulder, forge light on his face, a slightly crooked stance. Bust, from the chest up, centered, the head slightly above the center, the golden halo disc behind the head, the shoulders reaching the bottom edge. Behind the figure: a forge with flying sparks, glowing metal and big cogwheels, simplified and painterly. The face area is clear and well lit. Fills the whole square, no border.
```

### Capa (imagem parada)

```text
Art direction "Ícones do Olimpo", identical for all thirteen gods: a hand-painted divine icon, as if painted in gouache and beaten gold leaf by a master poster artist (Art Nouveau poster composition meets Byzantine icon). Bold readable silhouette, confident visible brushwork, flat decorative patterns on the cloth, a large halo disc of beaten gold behind the head engraved with a hammer-and-cogwheel rosette, strong rim light on the figure, restricted palette of forge-black iron, molten orange (#F08A3C), copper, ash grey plus gold over deep dark neutral tones, slightly rough paper-and-pigment texture, matte finish. The god is heroic, dignified and instantly recognizable. NOT a 3D render, NOT glossy, NOT airbrushed fantasy, NOT photorealistic, no bloom, no lens flare, no sparkles, no text, no watermark.
Wide 3:2 landscape cover illustration of Hefesto: a broad, burly bearded smith with a soot-streaked face, a leather apron, a heavy smith hammer resting on his shoulder, forge light on his face, a slightly crooked stance. The god is a monumental half-length figure placed in the right 45% of the frame, the head near the upper third, turned three quarters toward the center, the golden halo disc behind the head. Behind and around: a forge with flying sparks, glowing metal and big cogwheels. The left 40% of the frame fades into calm dark atmosphere with almost no detail, because the profile UI sits over it. Fills the whole frame, no border.
```

### Capa (animação, Gemini)

```text
Use the provided image as the first and last frame. Animate it as a seamless 6-second loop.
Locked camera: no zoom, no pan, no cut. Keep the painted look exactly: same brushwork, same palette, no smoothing, no morphing of the face.
Only these elements move: the forge fire flickering, sparks rising, smoke curling, the glow on the metal pulsing. The face stays calm and nearly still, with at most a slow breath.
Everything else stays still. No new objects, no text, no global flicker. The last frame must match the first frame.
```

## Deméter

Fonte sugerida: Chonburi. Chave da moldura: magenta #FF00FF.

### Textura do nome

```text
Seamless tileable square texture, 1024x1024, flat frontal view of a material surface. No objects, no text, no cast shadows, no vignette, no glow, no sparkles.
Material: woven golden wheat straw and amber grain with tiny poppy-red flecks.
Palette: amber (#D9A441), wheat gold, poppy red, warm brown.
Even frontal lighting, medium-high contrast, bright enough to stay readable as the fill of thick lettering over a dark background (no muddy or very dark areas). Looks like a macro photograph of a real material with natural imperfections, not a digital illustration and not glossy plastic. Largest features about 1/8 of the image width so it still reads when shrunk to 192 px.
```

### Moldura

```text
Front view of a circular avatar frame, one single handcrafted object, centered on a square 1:1 canvas. It must feel unmistakably like the frame of Deméter.
Fixed construction, identical for the whole set of gods: a perfectly circular SLIM ring band only about 7% of the canvas width thick (elegant and slender, much thinner than a heavy picture frame), outer diameter of the band exactly 80% of the canvas, perfectly circular clean inner opening exactly 66% of the canvas width, a thin fine gold lip along the inner edge, soft key light from the top-left, strong ambient occlusion, photographed like a museum masterpiece.
Ring band: braided wheat stalks bound with twine in high relief, bronze-gold with small poppy accents, with the relief scaled down to fit the slim band, fine and delicate, same artistic style and richness of material.
Oversized signature element, the part that makes this frame instantly recognizable: two large sheaves of wheat crossing at the top of the ring and leaning outward to the canvas edge, a sickle blade at the lower left, three red poppies. It is bold and instantly recognizable but slender and elegant, and compact: it rises out of the ring by no more than about 10% of the canvas width on any side, so the whole frame stays close to a circle, and the inner opening stays clean and perfectly circular.
Background AND inner opening: flat solid magenta (#FF00FF), no gradient, no shadow, no reflection; do not use that color anywhere in the object.
Palette: amber (#D9A441), wheat gold, poppy red, warm brown.
Handcrafted look: slightly asymmetric ornament, real wear (patina, tool marks, tiny chips), rich material contrast between enamel, metal and relief, restrained highlights. No glow, no sparkles, no generic gemstones, no text, no human faces, no watermark.
```

### Fundo do avatar

```text
Art direction "Ícones do Olimpo", identical for all thirteen gods: a hand-painted divine icon, as if painted in gouache and beaten gold leaf by a master poster artist (Art Nouveau poster composition meets Byzantine icon). Bold readable silhouette, confident visible brushwork, flat decorative patterns on the cloth, a large halo disc of beaten gold behind the head engraved with a wheat-ear rosette, strong rim light on the figure, restricted palette of amber (#D9A441), wheat gold, poppy red, warm brown plus gold over deep dark neutral tones, slightly rough paper-and-pigment texture, matte finish. The god is heroic, dignified and instantly recognizable. NOT a 3D render, NOT glossy, NOT airbrushed fantasy, NOT photorealistic, no bloom, no lens flare, no sparkles, no text, no watermark.
Square 1:1 portrait of Deméter: a warm, dignified mature woman with long amber-brown hair under a crown of wheat, a wheat-gold robe with poppy embroidery, a sheaf of wheat held in the arm, a gentle look. Bust, from the chest up, centered, the head slightly above the center, the golden halo disc behind the head, the shoulders reaching the bottom edge. Behind the figure: a wheat field at golden hour with red poppies, simplified and painterly. The face area is clear and well lit. Fills the whole square, no border.
```

### Capa (imagem parada)

```text
Art direction "Ícones do Olimpo", identical for all thirteen gods: a hand-painted divine icon, as if painted in gouache and beaten gold leaf by a master poster artist (Art Nouveau poster composition meets Byzantine icon). Bold readable silhouette, confident visible brushwork, flat decorative patterns on the cloth, a large halo disc of beaten gold behind the head engraved with a wheat-ear rosette, strong rim light on the figure, restricted palette of amber (#D9A441), wheat gold, poppy red, warm brown plus gold over deep dark neutral tones, slightly rough paper-and-pigment texture, matte finish. The god is heroic, dignified and instantly recognizable. NOT a 3D render, NOT glossy, NOT airbrushed fantasy, NOT photorealistic, no bloom, no lens flare, no sparkles, no text, no watermark.
Wide 3:2 landscape cover illustration of Deméter: a warm, dignified mature woman with long amber-brown hair under a crown of wheat, a wheat-gold robe with poppy embroidery, a sheaf of wheat held in the arm, a gentle look. The god is a monumental half-length figure placed in the right 45% of the frame, the head near the upper third, turned three quarters toward the center, the golden halo disc behind the head. Behind and around: a wheat field at golden hour with red poppies. The left 40% of the frame fades into calm dark atmosphere with almost no detail, because the profile UI sits over it. Fills the whole frame, no border.
```

### Capa (animação, Gemini)

```text
Use the provided image as the first and last frame. Animate it as a seamless 6-second loop.
Locked camera: no zoom, no pan, no cut. Keep the painted look exactly: same brushwork, same palette, no smoothing, no morphing of the face.
Only these elements move: the wheat swaying in waves, seed dust drifting in the light, the hair and robe moving, poppies bobbing. The face stays calm and nearly still, with at most a slow breath.
Everything else stays still. No new objects, no text, no global flicker. The last frame must match the first frame.
```

## Dionísio

Fonte sugerida: Bagel Fat One. Chave da moldura: chroma green #00B140.

### Textura do nome

```text
Seamless tileable square texture, 1024x1024, flat frontal view of a material surface. No objects, no text, no cast shadows, no vignette, no glow, no sparkles.
Material: deep red wine glass with a glossy skin and gold vine-leaf veins.
Palette: wine burgundy (#A8366A), deep purple, vine gold, warm torch orange.
Even frontal lighting, medium-high contrast, bright enough to stay readable as the fill of thick lettering over a dark background (no muddy or very dark areas). Looks like a macro photograph of a real material with natural imperfections, not a digital illustration and not glossy plastic. Largest features about 1/8 of the image width so it still reads when shrunk to 192 px.
```

### Moldura

```text
Front view of a circular avatar frame, one single handcrafted object, centered on a square 1:1 canvas. It must feel unmistakably like the frame of Dionísio.
Fixed construction, identical for the whole set of gods: a perfectly circular SLIM ring band only about 7% of the canvas width thick (elegant and slender, much thinner than a heavy picture frame), outer diameter of the band exactly 80% of the canvas, perfectly circular clean inner opening exactly 66% of the canvas width, a thin fine gold lip along the inner edge, soft key light from the top-left, strong ambient occlusion, photographed like a museum masterpiece.
Ring band: dark carved wood with gilded vine leaves and grape clusters in high relief, tinted glass grapes, with the relief scaled down to fit the slim band, fine and delicate, same artistic style and richness of material.
Oversized signature element, the part that makes this frame instantly recognizable: a heavy cluster of grapes with vine leaves hanging on one side, ivy climbing the ring, a large golden two-handled cup and a theater mask at the top. It is bold and instantly recognizable but slender and elegant, and compact: it rises out of the ring by no more than about 10% of the canvas width on any side, so the whole frame stays close to a circle, and the inner opening stays clean and perfectly circular.
Background AND inner opening: flat solid chroma green (#00B140), no gradient, no shadow, no reflection; do not use that color anywhere in the object.
Palette: wine burgundy (#A8366A), deep purple, vine gold, warm torch orange.
Handcrafted look: slightly asymmetric ornament, real wear (patina, tool marks, tiny chips), rich material contrast between enamel, metal and relief, restrained highlights. No glow, no sparkles, no generic gemstones, no text, no human faces, no watermark.
```

### Fundo do avatar

```text
Art direction "Ícones do Olimpo", identical for all thirteen gods: a hand-painted divine icon, as if painted in gouache and beaten gold leaf by a master poster artist (Art Nouveau poster composition meets Byzantine icon). Bold readable silhouette, confident visible brushwork, flat decorative patterns on the cloth, a large halo disc of beaten gold behind the head engraved with a grape-and-ivy rosette, strong rim light on the figure, restricted palette of wine burgundy (#A8366A), deep purple, vine gold, warm torch orange plus gold over deep dark neutral tones, slightly rough paper-and-pigment texture, matte finish. The god is heroic, dignified and instantly recognizable. NOT a 3D render, NOT glossy, NOT airbrushed fantasy, NOT photorealistic, no bloom, no lens flare, no sparkles, no text, no watermark.
Square 1:1 portrait of Dionísio: a laughing young god with an ivy and grape crown, a wine-dark robe half open over a leopard pelt, a golden cup tilted and spilling wine, a wild, joyful face. Bust, from the chest up, centered, the head slightly above the center, the golden halo disc behind the head, the shoulders reaching the bottom edge. Behind the figure: a night vineyard with torches, hanging masks and grape vines, simplified and painterly. The face area is clear and well lit. Fills the whole square, no border.
```

### Capa (imagem parada)

```text
Art direction "Ícones do Olimpo", identical for all thirteen gods: a hand-painted divine icon, as if painted in gouache and beaten gold leaf by a master poster artist (Art Nouveau poster composition meets Byzantine icon). Bold readable silhouette, confident visible brushwork, flat decorative patterns on the cloth, a large halo disc of beaten gold behind the head engraved with a grape-and-ivy rosette, strong rim light on the figure, restricted palette of wine burgundy (#A8366A), deep purple, vine gold, warm torch orange plus gold over deep dark neutral tones, slightly rough paper-and-pigment texture, matte finish. The god is heroic, dignified and instantly recognizable. NOT a 3D render, NOT glossy, NOT airbrushed fantasy, NOT photorealistic, no bloom, no lens flare, no sparkles, no text, no watermark.
Wide 3:2 landscape cover illustration of Dionísio: a laughing young god with an ivy and grape crown, a wine-dark robe half open over a leopard pelt, a golden cup tilted and spilling wine, a wild, joyful face. The god is a monumental half-length figure placed in the right 45% of the frame, the head near the upper third, turned three quarters toward the center, the golden halo disc behind the head. Behind and around: a night vineyard with torches, hanging masks and grape vines. The left 40% of the frame fades into calm dark atmosphere with almost no detail, because the profile UI sits over it. Fills the whole frame, no border.
```

### Capa (animação, Gemini)

```text
Use the provided image as the first and last frame. Animate it as a seamless 6-second loop.
Locked camera: no zoom, no pan, no cut. Keep the painted look exactly: same brushwork, same palette, no smoothing, no morphing of the face.
Only these elements move: the torch flames flickering, the wine pouring, vine leaves swaying, the robe moving. The face stays calm and nearly still, with at most a slow breath.
Everything else stays still. No new objects, no text, no global flicker. The last frame must match the first frame.
```

## Prometeu

Fonte sugerida: Jolly Lodger. Chave da moldura: chroma green #00B140.

### Textura do nome

```text
Seamless tileable square texture, 1024x1024, flat frontal view of a material surface. No objects, no text, no cast shadows, no vignette, no glow, no sparkles.
Material: glowing embers and charcoal with a living flame texture and gold sparks.
Palette: ember orange (#FF7A1A), charcoal black, cracked iron grey, pale gold flame.
Even frontal lighting, medium-high contrast, bright enough to stay readable as the fill of thick lettering over a dark background (no muddy or very dark areas). Looks like a macro photograph of a real material with natural imperfections, not a digital illustration and not glossy plastic. Largest features about 1/8 of the image width so it still reads when shrunk to 192 px.
```

### Moldura

```text
Front view of a circular avatar frame, one single handcrafted object, centered on a square 1:1 canvas. It must feel unmistakably like the frame of Prometeu.
Fixed construction, identical for the whole set of gods: a perfectly circular SLIM ring band only about 7% of the canvas width thick (elegant and slender, much thinner than a heavy picture frame), outer diameter of the band exactly 80% of the canvas, perfectly circular clean inner opening exactly 66% of the canvas width, a thin fine gold lip along the inner edge, soft key light from the top-left, strong ambient occlusion, photographed like a museum masterpiece.
Ring band: cracked cast iron in high relief with flames and open shackles, glowing ember seams, with the relief scaled down to fit the slim band, fine and delicate, same artistic style and richness of material.
Oversized signature element, the part that makes this frame instantly recognizable: a single tall torch flame rising from the top of the ring to the canvas edge, heavy broken chains swinging open on both sides. It is bold and instantly recognizable but slender and elegant, and compact: it rises out of the ring by no more than about 10% of the canvas width on any side, so the whole frame stays close to a circle, and the inner opening stays clean and perfectly circular.
Background AND inner opening: flat solid chroma green (#00B140), no gradient, no shadow, no reflection; do not use that color anywhere in the object.
Palette: ember orange (#FF7A1A), charcoal black, cracked iron grey, pale gold flame.
Handcrafted look: slightly asymmetric ornament, real wear (patina, tool marks, tiny chips), rich material contrast between enamel, metal and relief, restrained highlights. No glow, no sparkles, no generic gemstones, no text, no human faces, no watermark.
```

### Fundo do avatar

```text
Art direction "Ícones do Olimpo", identical for all thirteen gods: a hand-painted divine icon, as if painted in gouache and beaten gold leaf by a master poster artist (Art Nouveau poster composition meets Byzantine icon). Bold readable silhouette, confident visible brushwork, flat decorative patterns on the cloth, a large halo disc of beaten gold behind the head engraved with a flame-and-chain rosette, strong rim light on the figure, restricted palette of ember orange (#FF7A1A), charcoal black, cracked iron grey, pale gold flame plus gold over deep dark neutral tones, slightly rough paper-and-pigment texture, matte finish. The god is heroic, dignified and instantly recognizable. NOT a 3D render, NOT glossy, NOT airbrushed fantasy, NOT photorealistic, no bloom, no lens flare, no sparkles, no text, no watermark.
Square 1:1 portrait of Prometeu: a powerful defiant titan lifting a blazing torch, broken iron shackles on his wrists, the fire lighting his determined face, a rough ember-lit cloak. Bust, from the chest up, centered, the head slightly above the center, the golden halo disc behind the head, the shoulders reaching the bottom edge. Behind the figure: a night mountain crag with stars and drifting embers, simplified and painterly. The face area is clear and well lit. Fills the whole square, no border.
```

### Capa (imagem parada)

```text
Art direction "Ícones do Olimpo", identical for all thirteen gods: a hand-painted divine icon, as if painted in gouache and beaten gold leaf by a master poster artist (Art Nouveau poster composition meets Byzantine icon). Bold readable silhouette, confident visible brushwork, flat decorative patterns on the cloth, a large halo disc of beaten gold behind the head engraved with a flame-and-chain rosette, strong rim light on the figure, restricted palette of ember orange (#FF7A1A), charcoal black, cracked iron grey, pale gold flame plus gold over deep dark neutral tones, slightly rough paper-and-pigment texture, matte finish. The god is heroic, dignified and instantly recognizable. NOT a 3D render, NOT glossy, NOT airbrushed fantasy, NOT photorealistic, no bloom, no lens flare, no sparkles, no text, no watermark.
Wide 3:2 landscape cover illustration of Prometeu: a powerful defiant titan lifting a blazing torch, broken iron shackles on his wrists, the fire lighting his determined face, a rough ember-lit cloak. The god is a monumental half-length figure placed in the right 45% of the frame, the head near the upper third, turned three quarters toward the center, the golden halo disc behind the head. Behind and around: a night mountain crag with stars and drifting embers. The left 40% of the frame fades into calm dark atmosphere with almost no detail, because the profile UI sits over it. Fills the whole frame, no border.
```

### Capa (animação, Gemini)

```text
Use the provided image as the first and last frame. Animate it as a seamless 6-second loop.
Locked camera: no zoom, no pan, no cut. Keep the painted look exactly: same brushwork, same palette, no smoothing, no morphing of the face.
Only these elements move: the torch flame flickering, sparks rising, smoke drifting, the cloak moving, stars twinkling. The face stays calm and nearly still, with at most a slow breath.
Everything else stays still. No new objects, no text, no global flicker. The last frame must match the first frame.
```
