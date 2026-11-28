# Ativar o Resumo diário (WhatsApp + Stories às 06:00)

Todo dia o GitHub Actions roda às 05:40: busca as cotações, gera o story, espera até **06:00** e então:

1. envia a imagem no **WhatsApp** para os números cadastrados;
2. publica a imagem nos **Stories do Instagram** da Téssera.

Se algo falhar, o GitHub manda e-mail avisando, e a imagem do dia fica disponível para download na aba *Actions*.

---

## 1. Instagram e Facebook

- [ ] O Instagram da Téssera precisa ser uma **conta profissional** (Empresa) **ligada a uma Página do Facebook**
      (Instagram → Configurações → Conta → Página do Facebook).
- [ ] Em **developers.facebook.com**, crie um app do tipo **Empresa** e adicione os produtos
      **Instagram** (API com login do Facebook) e **WhatsApp**.

## 2. Token permanente (Gerenciador de Negócios)

Em **business.facebook.com → Configurações → Usuários → Usuários do sistema**:

- [ ] Crie um usuário do sistema **Administrador**.
- [ ] Em *Atribuir ativos*, dê acesso a: a Página, a conta do Instagram, a conta do WhatsApp e o app.
- [ ] Clique em **Gerar token**, escolha o app, validade **Nunca** e marque as permissões:
      `instagram_basic`, `instagram_content_publish`, `pages_show_list`, `pages_read_engagement`,
      `pages_manage_posts`, `business_management`, `whatsapp_business_messaging`, `whatsapp_business_management`.
- [ ] Guarde esse token: ele é o **META_TOKEN**.

Para descobrir os IDs, rode `META_TOKEN=seu_token npm run ids`. O comando mostra `FB_PAGE_ID`, `IG_USER_ID` e `WA_PHONE_ID`.

## 3. WhatsApp (Cloud API)

- [ ] Em developers.facebook.com → seu app → **WhatsApp → Configuração da API**, cadastre o número remetente.
      **Atenção:** esse número não pode estar em uso no app do WhatsApp. Use um chip dedicado.
      Para começar, o **número de teste** da Meta também serve: ele envia para até 5 números verificados.
- [ ] Cadastre uma forma de pagamento na conta do WhatsApp. A Meta cobra por conversa iniciada pela empresa, com valores baixos para a categoria Utilidade.
- [ ] Crie um **modelo de mensagem** (Gerenciador do WhatsApp → Modelos de mensagem):
  - Nome: `resumo_diario` · Idioma: Português (BR) · Categoria: Utilidade
  - Cabeçalho: **Imagem**
  - Corpo: `Bom dia! Segue o resumo do dia da Téssera: dólar e cotações do agro em Londrina.`
  - Aguarde a aprovação, que normalmente sai em minutos.

> A Meta exige modelo aprovado para mensagens que a empresa inicia. Sem modelo, a mensagem só chega
> para quem conversou com o número nas últimas 24 h.

## 4. GitHub

- [ ] Crie um repositório **privado** em github.com e envie todos os arquivos desta pasta.
- [ ] Em **Settings → Secrets and variables → Actions → Secrets**, crie:

| Nome | Valor |
|---|---|
| `META_TOKEN` | token do passo 2 |
| `FB_PAGE_ID` | ID da Página |
| `IG_USER_ID` | ID do Instagram |
| `WA_PHONE_ID` | ID do número remetente |
| `WA_DESTINOS` | números que recebem, com DDI e DDD, separados por vírgula. Ex.: `5543988370005,5543999999999` |
| `WA_TOKEN` | *(opcional)* só se for diferente do META_TOKEN |

- [ ] Na aba **Variables**, crie `WA_TEMPLATE` = `resumo_diario`.

## 5. Primeiro teste

Na aba **Actions → Resumo diário Téssera → Run workflow**:

1. Primeiro rode com o campo **vazio**: só gera a imagem. Baixe e confira.
2. Depois rode com `whatsapp`: confere se a mensagem chega.
3. Por fim, rode com `instagram`: publica o story.

A partir daí, roda sozinho todos os dias às 06:00.

---

### Como a imagem chega ao Instagram

A API do Instagram só publica imagens a partir de um link público. Para não depender de outra hospedagem,
o script envia a imagem como foto **não publicada** na Página do Facebook, que não aparece no feed, e usa o
link gerado pela própria Meta. Se preferir hospedar a imagem em outro lugar, defina o secret `IMAGEM_URL_PUBLICA`.

---

## 6. Landing page de cotações

Todo dia, junto com o story, é gerada a página `saida/site/` com:
- quadro de preços de Londrina, mais as outras cotações da praça;
- gráfico do dólar dos últimos 20 pregões;
- story do dia para baixar;
- histórico diário, que também pode ser baixado em planilha (CSV).

**Para colocar no ar (GitHub Pages):** em Settings → Pages → *Source*, escolha **GitHub Actions**. O endereço será
`https://<usuario>.github.io/<repositorio>/` e pode virar, por exemplo, `cotacoes.tessera.imb.br` em
Settings → Pages → *Custom domain* (crie um registro CNAME no DNS apontando para `<usuario>.github.io`).

> No GitHub gratuito, o Pages só funciona em repositório **público**. Os dados da página já são públicos e as chaves
> da Meta ficam nos *Secrets*, que não aparecem no código. Se preferirem manter o repositório privado, as opções são o
> plano GitHub Pro/Team ou enviar `saida/site/` por FTP para o site da Téssera.
