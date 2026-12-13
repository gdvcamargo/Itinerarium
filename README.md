# Itinerarium

Planejador de viagem com globo 3D, roteiro editável e orçamento automático. O primeiro roteiro é **China + Japão, dezembro de 2027** (21 dias: Pequim → Xi'an → Nanquim → Suzhou → Xangai ✈ Osaka → Quioto (via Nara) → Hakone → Tóquio), migrado da planilha `data/China 2027.ods` com os valores revisados.

## O que tem

| Página | Para quê |
|---|---|
| **Viagem** (`#viagem`) | Globo 3D com rotas animadas, mapa 2D vetorial (offline) e mapa de ruas (MapLibre + OpenFreeMap). Clique no mapa para criar uma parada, arraste para reordenar, ajuste noites, meio de transporte e preço de cada trecho. Botão ▶ percorre a viagem dia a dia. |
| **Planejar** (`#planejar`) | Totais por viajante na moeda de cada um, orçamento linha a linha, roteiro dia a dia, compras, checklist, poupança, câmbio, diárias por país e viajantes. |
| **Analytics** (`#analytics`) | Rosca por categoria, custo por cidade, Sankey viajante → categoria → país, gasto acumulado, cenários, status e maiores itens. |

### Como o orçamento é calculado

- **Diárias automáticas**: cada parada gera hospedagem (quarto × noites, dividido entre os viajantes), comida e transporte local (por pessoa × dias), usando a tabela de diárias do país no cenário escolhido (Econômico / Realista / Conservador).
- **Trechos**: sem preço informado, o app estima pela distância, calibrado com tarifas reais (G-train ~0,43 CNY/km, Shinkansen ~27 JPY/km, low-cost Xangai–Osaka ~US$ 110). Digitar um preço fixa o valor.
- **Passagem internacional**: por viajante e por cenário (multi-destino: ida para a 1ª cidade, volta da última).
- **Ingressos**: pontos turísticos "planejados" entram no orçamento; os marcados como "ideia" ficam de fora.
- **Despesas manuais e compras**, com divisão compartilhada, individual ou por pesos.
- **Reserva de imprevistos**: % sobre os custos variáveis da viagem.

Mudou a rota, tudo se recalcula. Tudo tem desfazer (Ctrl+Z).

## Dados

- Ficam no `localStorage` do navegador (chave `itinerarium:v1`, com migrações de versão). Se o navegador bloquear o storage, o app avisa e funciona só na memória.
- **Dados → Baixar .json / Copiar JSON / Importar** para backup ou para levar a outro aparelho.
- Cada despesa e tabela de diárias guarda `source` (`seed` | `manual` | `api` | `ai`), `sourceUrl` e `updatedAt`: é o encaixe para um agente de IA preencher valores no futuro.

## Integrações opcionais (sem chave de API)

| Serviço | Uso | Sem internet |
|---|---|---|
| [Frankfurter](https://www.frankfurter.app/) (BCE) | "Atualizar câmbio" | taxas salvas |
| [Nominatim/OSM](https://nominatim.org/) | buscar qualquer cidade ou endereço | gazetteer embutido com ~80 cidades |
| [OpenFreeMap](https://openfreemap.org/) | mapa de ruas | globo e mapa 2D vetorial |
| [Open-Meteo](https://open-meteo.com/) | clima típico da cidade no mês da viagem | o card some |

No GitHub Pages tudo funciona. No Artifacts do Claude o acesso externo é bloqueado, então o app roda no modo offline.

## Desenvolvimento

```bash
npm install
npm run dev       # http://localhost:5173
npm test          # vitest: motor de orçamento, divisão, agenda, migrações
npm run build     # gera dist/ (caminhos relativos)
npm run preview
```

Stack: Vite + React 19 + TypeScript, Zustand, globe.gl/three.js, d3-geo, MapLibre GL, ECharts, dnd-kit.

```
src/
  domain/     tipos, dinheiro/datas, orçamento (budget.ts), agregações (selectors.ts), geo, gazetteer
  store/      Zustand com desfazer, persistência segura, migrações, seed, ações
  services/   chamadas externas com timeout e fallback
  features/   trip/ (globo, mapa 2D, ruas, editor de rota), plan/, analytics/
  ui/         inputs, ícones, hooks
```

## Deploy

**GitHub Pages**: o workflow `.github/workflows/pages.yml` testa, builda e publica a cada push na `main`. Ative em *Settings → Pages → Source: GitHub Actions*.

## Revisão de custos (dez/2026, para dez/2027)

Para o Gabriel, com a parte dele das despesas compartilhadas:

| Cenário | Total | Sem a passagem internacional |
|---|---|---|
| Econômico (passagem R$ 6,5 mil) | ~R$ 17,3 mil | ~R$ 10,8 mil |
| Realista (passagem R$ 7,5 mil) | ~R$ 20,9 mil | ~R$ 13,4 mil |
| Conservador (passagem R$ 9 mil) | ~R$ 25,1 mil | ~R$ 16,1 mil |
| Planilha original (Gemini) | R$ 28,1 mil | R$ 20,3 mil |

Principais correções em relação à planilha:
- Brasileiro não precisa de visto na China (isenção estendida até 31/12/2028) nem no Japão (até 29/09/2029, com passaporte eletrônico).
- Basta o trecho Xangai→Osaka só de ida, se a passagem for multi-destino.
- No Japão, a rota vai de oeste para leste (Osaka → Quioto → Hakone → Tóquio) e termina onde saem os voos de volta. Os trens custam ~¥16 mil por pessoa, contra ~¥28 mil no vai e volta Tóquio–Quioto–Tóquio.
- Passagem internacional multi-destino (chega em Pequim, volta de Tóquio). Só ida, pelos menores preços vistos em 2026: GRU→Pequim R$ 3.300–3.800 e Tóquio→GRU R$ 3.300–3.500; Houston→Pequim US$ 405–630 e Tóquio→Houston US$ 285–700. Os cenários ficam em R$ 6,5 / 7,5 / 9 mil (Gabriel) e US$ 800 / 1.050 / 1.350 (Gustavo), já contando a alta de dezembro.
- Comida e ingressos na China caem pela metade.
- Câmbio atualizado (USD/BRL 5,50, USD/CNY 6,65, USD/JPY 160). O yuan valorizou, então a China ficou um pouco *mais cara* em reais.

Alertas no checklist: o Gustavo (EUA) **precisa** de visto chinês; evitar 28/12–03/01 no Japão; Pequim chega a −10 °C em dezembro. As fontes estão em Planejar → Câmbio e diárias.
