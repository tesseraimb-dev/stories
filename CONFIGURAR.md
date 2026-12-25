# Como usar

**Link diário:** https://tesseraimb-dev.github.io/stories/

A página se atualiza sozinha **todo dia, das 07:00 às 12:50**. Um "vigia" confere as fontes **a cada 2 minutos**:
- **Grãos e pecuária:** Fito App e Agrolink. Para cada produto vale a cotação com a data mais recente.
- **Dólar:** PTAX do Banco Central. Nos dias úteis entra o boletim de abertura (~10h) e os seguintes até o fechamento (~13h); antes disso, e em fins de semana e feriados, vale o último fechamento.

**Sem cotação do dia para Londrina:** se o boi gordo, por exemplo, ainda não tiver preço de hoje em Londrina, mas as outras praças do Paraná já publicaram, o story mostra a **média do Paraná** e, embaixo do preço, o **menor e o maior valor** encontrados como referência (ex.: "mín R$ 395,00 · máx R$ 400,00"). Se o bloco inteiro for média, o título muda de "Londrina" para "Paraná".

Quando alguma cotação muda, a página é regerada na hora; o dólar conta como mudança a partir de R$ 0,01. Entre a mudança e a página nova no ar passam cerca de 3 minutos.

O story mostra **"Agro: boletim de hoje, dd/mm"** quando o boletim do dia já saiu, ou **"Agro: último boletim de sexta, dd/mm"** quando ainda não. O dólar sempre traz o horário da cotação.
Ninguém precisa rodar nada.

## No celular, todo dia

1. Abra o link. Vale salvar na tela inicial: no Safari, Compartilhar → *Adicionar à Tela de Início*; no Chrome, ⋮ → *Adicionar à tela inicial*.
2. Toque e segure a imagem do story e escolha **Salvar imagem**, ou toque em **Salvar story**.
3. Poste nos Stories do Instagram ou envie no WhatsApp.

Abaixo do story, a página também mostra o quadro de preços completo, o gráfico do dólar e o histórico,
que pode ser baixado em planilha.

## Ativação (uma vez só)

- [ ] Em **Settings → Pages → Source**, escolha **GitHub Actions**.
- [ ] Na aba **Actions**, abra **Atualizar cotações Téssera** e clique em **Run workflow** para gerar a primeira página.

Para atualizar fora do horário, por exemplo quando o boletim sair mais tarde, é só clicar em **Run workflow** de novo.

## Ajustes

- Itens, nomes e fontes de cada cotação: `config.json` → `cotacoes`
- Valores digitados à mão (bezerro e bezerra): `dados/cotacoes.json`
- Visual do story: `src/layout.js` e `src/resumo.js` · Visual da página: `src/pagina.js`

