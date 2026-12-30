# Extensão Chrome — Radar de compras e revendas PVSR

Painel lateral (**Side Panel**, Manifest V3) do **Radar de compras e revendas PVSR** para ler anúncios reais que já estão abertos na sua tela em marketplaces onde você já está logado — **Facebook Marketplace, Mercado Livre, OLX, Shopee e AliExpress**.

## O que a extensão faz
- Abre como **Painel Lateral** ao lado do marketplace sem sair da página.
- Lê os anúncios já carregados no DOM da página aberta (foto real, título, preço, cidade, condição e link original).
- Permite **rolagem controlada** opcional (`Varrer + rolar mais`) com botão **Parar** a qualquer momento.
- Remove duplicados, calcula preço comum e destaca no topo **Mais barato** e **Melhor condição para você**.
- Ordena sempre do **menor preço para o maior**, com foto grande, preço em destaque, alertas de golpe, lucro estimado de revenda, **Comparar 2 anúncios**, **Busca livre com IA**, **Ideias com IA** e **Compra assistida** (abre o anúncio original).

## Privacidade e segurança
- **Nunca pede senha** nem lê campos de login.
- **Nunca lê mensagens**, chats ou caixas de entrada.
- **Nunca compra sozinha** nem clica em botões de pagamento.

## Como instalar agora no Google Chrome (Modo do desenvolvedor)
1. Baixe e descompacte o arquivo `radar-pvsr-chrome-extension.zip` em uma pasta do seu computador (ou use a pasta `extension/` deste repositório).
2. Abra o Google Chrome e acesse `chrome://extensions`.
3. Ative a chave **Modo do desenvolvedor** no canto superior direito.
4. Clique em **Carregar sem compactação** (*Load unpacked*).
5. Selecione a pasta descompactada (a pasta que contém `manifest.json`).
6. Fixe o ícone do **Radar de compras e revendas PVSR** na barra do Chrome, abra qualquer marketplace (ex.: Facebook Marketplace, OLX, Shopee, Mercado Livre ou AliExpress) e clique no ícone para abrir o painel lateral.

## Caminho para publicar na Chrome Web Store (opcional, no futuro)
*(Este projeto gera o pacote pronto para uso e submissão, mas não publica nem realiza nenhum pagamento.)*
1. Crie/acesse uma conta de desenvolvedor no **Chrome Web Store Developer Dashboard**.
2. Envie o mesmo arquivo `radar-pvsr-chrome-extension.zip` gerado automaticamente no build (`public/downloads/radar-pvsr-chrome-extension.zip`).
3. Preencha a declaração de privacidade confirmando uso somente-leitura de anúncios públicos/visíveis na aba ativa, sem coleta de senhas ou mensagens.
4. Envie para revisão do Google.
