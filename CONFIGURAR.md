# Como usar

**Link diário:** https://tesseraimb-dev.github.io/stories/

A página é atualizada sozinha várias vezes de madrugada e fica pronta antes das 06:00 com o último fechamento do dólar e das cotações de Londrina. Nos fins de semana e às segundas cedo, o último fechamento é o de sexta (o story mostra "Último fechamento: sexta, dd/mm").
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
