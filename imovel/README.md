# Landing page de imóveis · Téssera

Página única que mostra um imóvel pelo código:
`https://tesseraimb-dev.github.io/stories/imovel/?codigo=CA0183`
(e `&finalidade=locacao` para abrir direto na aba de locação).

## Todos os imóveis do site, automático

A ação **Sincronizar imóveis** roda todo dia às 04:30 (antes da publicação das 05:40) e
copia todos os imóveis publicados no site da Téssera para `dados/`. Assim, **qualquer código
do site funciona na página**, sem passo manual. Também pode ser rodada à mão
(Actions → Sincronizar imóveis → Run workflow), e aí republica o site em seguida.

- As fotos são exibidas direto do site da Téssera (já têm o emblema no centro; a página
  acrescenta o código no canto).
- A lista de códigos vem do **sitemap do site** (`/sitemap.xml`, que traz todos os anúncios,
  inclusive lançamentos e os que as páginas de listagem não mostram), somada às listagens de
  venda, locação e novos.
- A região é calculada por bairro e guardada em `importar/cache-regiao.json`; bairros novos
  entram aos poucos (até 40 por dia, no máximo 25 minutos por execução).
- Um imóvel só sai da página quando o próprio anúncio no site responde que não existe mais
  (404/410). Se o site estiver instável, nada é apagado.
- Código que ainda não entrou mostra botões para o anúncio no site da Téssera e para o WhatsApp do corretor.
- Imóveis importados um a um (abaixo) não são sobrescritos: só valores e disponibilidade são atualizados.

Script: `importar/sincronizar.mjs`.

## Caprichar um imóvel (importação completa)

Para fotos baixadas com a marca gravada no arquivo e separadas por ambiente:

1. No GitHub, aba **Actions** → **Importar imóvel** → **Run workflow**.
2. Digite o código (ou vários, separados por espaço) e confirme.
3. Em poucos minutos o link aparece no resumo da execução.

O importador (`importar/importar.mjs`) busca no site da Téssera (Kenlo):
fotos (com marca d'água no canto e o código), valores, áreas, frente do terreno,
quartos, descrição e características; separa as fotos por ambiente
(`importar/ambientes.mjs`), monta a planta 3D ilustrativa a partir da área, dos cômodos e dos
ambientes citados (`importar/planta.mjs`, exibida por `planta3d.js`) e busca os pontos próximos pelo OpenStreetMap (`importar/regiao.mjs`).

O contato em todas as páginas é sempre **Gabriel Zulian · (43) 99987-7766**
(definido em `app.js` → `CORRETOR` e em `importar/importar.mjs` → `CORRETOR`).

### Fotos por ambiente

As fotos do site não vêm com legenda. Para separá-las (fachada, sala, cozinha, suítes,
banheiros, área comum...) há duas formas:

- **Automática:** cadastre o secret `ANTHROPIC_API_KEY` no repositório
  (Settings → Secrets and variables → Actions). O importador manda as fotos reduzidas
  para a API do Claude, que devolve o ambiente e uma legenda curta de cada uma.
- **Manual:** em `dados/extra/<CODIGO>.json`, informe `"ambientes"` por número da foto
  (veja `dados/extra/CA0183.json`). Isso tem prioridade sobre a automática.

Sem nenhuma das duas, as fotos aparecem juntas numa única galeria.

Funciona com todos os tipos do site (testado nos 862 códigos publicados em dez/2026):
casas, sobrados, apartamentos, kitnets, terrenos, salas, lojas, salões, pontos, barracões,
galpões, andares corporativos, chácaras, sítios e fazendas. A planta 3D só é montada para
imóveis residenciais com quartos; áreas rurais aparecem em alqueires (com hectares e m²);
imóveis rurais não têm a seção de região; sem preço no cadastro, o valor vem do título do
anúncio ou aparece como "Sob consulta".

Para rodar localmente: `node imovel/importar/importar.mjs CA0183`.

### Completar o que o site não tem

Crie `dados/extra/<CODIGO>.json` com o que quiser acrescentar ou corrigir, e rode o
importador de novo. Exemplo:

```json
{
  "valores": { "condominio": 650, "iptuAnual": 2400 },
  "destaques": ["Casa térrea nova", "Piscina e área gourmet"],
  "condominio": { "nome": "Golden Park 2", "sobre": "...", "construtora": "..." }
}
```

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
- `dados/<CODIGO>.json` dados de cada imóvel (`dados/AP0123.json` é o exemplo de layout)
- `dados/extra/<CODIGO>.json` complementos manuais
- `fotos/<CODIGO>/` fotos do imóvel
