# Qualidade & ISO / Angular

[Read in English](./README.md)

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE) ![Free](https://img.shields.io/badge/price-free-brightgreen)

Sistema de gestão da qualidade (ISO 9001) em Angular 19 + Tailwind: site público com política, certificações e um canal para reportar problema (com anonimato); SGQ com não conformidades cujo status sai do próprio preenchimento — registro, causa em cinco porquês e Ishikawa, plano de ação e verificação de eficácia, que só libera depois de todas as ações concluídas. Auditorias com checklist por requisito, onde cada item não conforme gera a NC vinculada; documentos controlados com versão, aprovação e revisão vencendo; indicadores que respeitam a direção da meta; e matriz de treinamento por cargo com validade. i18n pt-BR/en/es, PWA, dark mode.

## Destaques

- NC com causa, ação e verificação de eficácia
- Auditoria cujo achado vira NC vinculada
- Documentos controlados com versão e revisão
- Indicadores com direção da meta
- i18n pt-BR/en/es, PWA, dark mode

## Telas em destaque

- Não conformidade: Causa, ações e eficácia
- Auditoria: Checklist por requisito
- Documentos: Versão e revisão
- Indicadores: Meta e tendência

## Stack

- Angular 19
- TypeScript
- Tailwind CSS v4
- Transloco
- ApexCharts
- RxJS

## Requisitos

- Node.js 20 ou mais novo, com npm

## Como rodar

```bash
npm install
npm run dev
```

O servidor de desenvolvimento mostra a URL local para abrir.

Conta de demonstração:

- `qualidade@conforme.com` / `demo123`

## Build de produção

```bash
npm run build
```

Gera o pacote de produção em `dist/`; para conferir localmente, `npm run preview`. Qualquer hospedagem estática serve; para as rotas no cliente, redirecione caminhos desconhecidos para `index.html`.

## Estrutura do projeto

```
src/app/
├── components/  app, layout, qu, ui
├── core/  data, guards, services
├── lib/
├── pages/  app, public
```

## Outras tecnologias

Este template também existe em outras 4 tecnologias, com as mesmas telas e a mesma identidade visual. Todas são gratuitas:

- React 19: https://github.com/danilo62x/quality-react
- Vue 3: https://github.com/danilo62x/quality-vue3
- Laravel 11: https://github.com/danilo62x/quality-laravel
- HTML estático: https://github.com/danilo62x/quality-html

Mais templates gratuitos (painéis admin, sistemas por segmento e apps Flutter): https://github.com/danilo62x?tab=repositories

## Licença

[MIT](./LICENSE), copyright 2026 Danilo Quinelato.
