# Landing page de imóveis · Téssera

Página única que mostra um imóvel pelo código: `imovel/?codigo=AP0123`
(e `&finalidade=locacao` para abrir direto na aba de locação).

## Identidade visual (obrigatória)

Sempre a identidade da Téssera, igual à página de cotações e ao story:

| Uso | Cor |
|---|---|
| Verde da marca (botões, destaques em fundo claro) | `#0e4a33` |
| Verde profundo (capa, fechamento, rodapé) | `#0b2a20` / `#0f3528` |
| Creme (textos e detalhes sobre o verde) | `#eadcc2` |
| Fundo das páginas | `#ffffff` |

- Fonte: **Plus Jakarta Sans**
- Logo: `assets/logo.png` (fundo claro) e `assets/marca-branca.png` (fundo escuro e marca d'água)
- Materiais de referência de terceiros (ex.: PDF de construtora) servem só para estrutura e conteúdo, nunca para cores ou fontes.

## Arquivos

- `index.html` estilo e estrutura · `app.js` montagem da página · `planta3d.js` planta 3D e planta baixa
- `dados/<CODIGO>.json` dados de cada imóvel (modelo: `dados/AP0123.json`, de exemplo)
- `fotos/<CODIGO>/` fotos do imóvel
