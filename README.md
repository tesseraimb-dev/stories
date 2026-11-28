# Téssera · Story "Resumo do dia"

Gera um único story (PNG 1080×1920) com:

- **Dólar comercial:** buscado automaticamente (AwesomeAPI, com a PTAX do Banco Central como reserva)
- **Grãos · Londrina:** soja, milho e trigo
- **Pecuária · Paraná:** boi gordo, vaca gorda e novilha (R$/@); bezerro e bezerra nelore (R$/cabeça)

## Rodar

```bash
npm install
npx playwright install chromium
npm run gerar   # saida/AAAA-MM-DD-resumo.png
npm run demo    # mesmo layout, com faixa "DADOS DE EXEMPLO"
```

## Cotações do agro

Ordem de busca de cada item (configurada em `config.json` → `cotacoes`):

1. **Fito App** (`fitoapp.com.br/cotacoes/londrina-pr/`, boletim DERAL-PR/Integrada): soja, milho, trigo (R$/sc 60 kg), boi gordo e vaca de corte (R$/@)
2. **Agrolink** (reserva, e fonte da novilha, como média das praças do Paraná)
3. **Valor manual** em `dados/cotacoes.json` (bezerro e bezerra nelore, que nenhuma das duas fontes publica no PR)

Se uma fonte cair, o story usa o último valor salvo dela (`dados/cache-*.json`), sempre com a data da cotação ao lado.

## Identidade visual

- Logo oficial: `assets/logo-original.png` (arquivo enviado) e `assets/logo.png` (versão branca, fundo transparente, usada em todos os templates)
- Foto de fundo opcional: `assets/fundos/resumo.jpg`
- Cores e fontes: variáveis no topo de `src/layout.js`




## Publicação automática

Todo dia às **06:00** o story é enviado no WhatsApp e publicado nos Stories do Instagram
(`.github/workflows/resumo-diario.yml` e `src/publicar.js`). O passo a passo para ativar está em **CONFIGURAR.md**.

```bash
npm run publicar   # gera e publica agora (precisa das variáveis do CONFIGURAR.md)
```
