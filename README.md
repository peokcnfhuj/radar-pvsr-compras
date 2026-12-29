# Radar de compras e revendas PVSR

Varre os marketplaces — Facebook Marketplace, Mercado Livre, Shopee, OLX e AliExpress — para achar produtos abaixo do preço comum, avisar quando o anúncio parece golpe, mostrar sinais de defeito, financiamento e parcelas, e estimar quanto dá para revender com lucro, já contando frete, taxas e reparos.

**Objetivo:** você comprar bem, evitar prejuízo e revender ganhando.

## Publicação na Vercel (Build Vite + Funções Serverless `/api`)

Este projeto é compatível diretamente com o deploy na **Vercel**:

- **Build Command:** `npm run build`
- **Output Directory:** `dist`
- **Funções de servidor:** pasta `api/ai/*` (executadas no servidor da Vercel, sem expor chaves no navegador)

## Variáveis de ambiente no servidor

Cadastre na Vercel em **Project Settings → Environment Variables** (somente os nomes abaixo — nunca coloque chaves no código do navegador):

- `GEMINI_API_KEY` — **Principal** (ativa o Gemini Flash-Lite primeiro, com reserva automática para Gemini Flash). Sem esta variável, o site continua funcionando inteiro (busca real, links filtrados, importação de anúncios, auditoria local, calculadora, estoque e compra assistida) e a IA avisa claramente que falta cadastrar `GEMINI_API_KEY` no servidor.
- `GROQ_API_KEY` — **Opcional** (primeira fila de reserva automática caso o Gemini esteja indisponível; usada somente se cadastrada).
- `OPENROUTER_API_KEY` — **Opcional** (segunda fila de reserva automática; usada somente se cadastrada).
- `APP_URL` — **Opcional** (URL pública do seu deploy).

## Desenvolvimento local

```bash
npm install
npm run dev
```

## Testes e build

```bash
npx tsx --test src/utils/radarEngine.test.ts src/utils/aiClient.test.ts
npm run lint
npm run build
```
