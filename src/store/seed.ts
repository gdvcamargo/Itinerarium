import type { ChecklistItem, Expense, Place, RateTable, ShopItem, Stop, Trip } from '../domain/types';

// Valores revisados em 11/12/2026 para uma viagem em dez/2027. Fontes no README e em cada tabela.
const UPDATED = '2026-12-11';

const SRC = {
  cnCost: 'https://www.trip.com/guide/info/trip-to-china-cost.html',
  jpHotel: 'https://www.japantripcost.com/blog/average-hotel-prices-tokyo-2026',
  fx: 'https://www.poundsterlinglive.com/data/currencies/usd-pairs/USDCNY-exchange-rate/history/2026',
  gruChina: 'https://www.melhoresdestinos.com.br/promocao/china-bom-preco-voos-pequim-5616',
};

const stops: Stop[] = [
  { id: 'pek', name: 'Pequim', country: 'CN', lat: 39.9042, lng: 116.4074, nights: 4, notes: 'Hotel perto de Wangfujing / Dongcheng' },
  { id: 'xian', name: "Xi'an", country: 'CN', lat: 34.3416, lng: 108.9398, nights: 3, notes: 'Centro, perto da Torre do Sino' },
  // Roteiro "A enxuto": sem Chengdu e sem voo doméstico; Xi'an → Xangai só de trem-bala (~7 h no total, em 3 trechos)
  { id: 'nkg', name: 'Nanquim', country: 'CN', lat: 32.0603, lng: 118.7969, nights: 2, notes: 'Xinjiekou ou perto de Fuzimiao (metrô até Nanjing South)' },
  { id: 'szh', name: 'Suzhou', country: 'CN', lat: 31.2989, lng: 120.5853, nights: 1, notes: 'Centro antigo, perto da Pingjiang Road' },
  { id: 'sha', name: 'Xangai', country: 'CN', lat: 31.2304, lng: 121.4737, nights: 4, notes: "People's Square / Bund" },
  // Japão de oeste para leste: entra por Osaka (KIX) e sai de Tóquio, sem voltar pelo mesmo caminho
  { id: 'osa', name: 'Osaka', country: 'JP', lat: 34.6687, lng: 135.5013, nights: 1, notes: 'Namba / Dotonbori (trem Nankai direto do aeroporto KIX)' },
  { id: 'kyo', name: 'Quioto', country: 'JP', lat: 35.0116, lng: 135.7681, nights: 2, notes: 'Perto da estação de Quioto' },
  { id: 'hak', name: 'Hakone', country: 'JP', lat: 35.2324, lng: 139.1069, nights: 1, notes: 'Ryokan com onsen em Hakone-Yumoto ou Gora' },
  { id: 'tyo', name: 'Tóquio', country: 'JP', lat: 35.6896, lng: 139.7006, nights: 2, notes: 'Shinjuku (o Romancecar chega lá); Haneda no último dia' },
];

const P = (
  id: string,
  stopId: string,
  day: number,
  name: string,
  kind: string,
  amount: number,
  currency: 'CNY' | 'JPY',
  priority: Place['priority'],
  notes?: string,
  status: Place['status'] = 'planned',
): Place => ({ id, stopId, day, name, kind, price: { amount, currency }, priority, status, notes });

const places: Place[] = [
  P('p01', 'pek', 1, 'Templo do Céu (Tiantan)', 'História', 34, 'CNY', 'high', 'Metrô linha 5, Tiantan Dongmen'),
  P('p02', 'pek', 2, 'Cidade Proibida', 'Patrimônio mundial', 60, 'CNY', 'must', 'Reserva obrigatória com passaporte, abre 7 dias antes'),
  P('p03', 'pek', 2, 'Praça Tiananmen', 'História', 0, 'CNY', 'must', 'Reserva gratuita online'),
  P('p04', 'pek', 3, 'Grande Muralha — Mutianyu + teleférico', 'Maravilha do mundo', 180, 'CNY', 'must', 'Ingresso 40 + teleférico/tobogã ~140'),
  P('p05', 'pek', 4, 'Palácio de Verão', 'Cultura', 30, 'CNY', 'medium'),
  P('p06', 'pek', 4, 'Distrito de arte 798', 'Arte', 0, 'CNY', 'medium'),
  P('p07', 'xian', 5, 'Bairro Muçulmano (noite)', 'Gastronomia', 0, 'CNY', 'high'),
  P('p08', 'xian', 6, 'Guerreiros de Terracota', 'Arqueologia', 120, 'CNY', 'must', 'Metrô linha 9 + ônibus'),
  P('p09', 'xian', 7, 'Muralha da cidade (de bicicleta)', 'História', 54, 'CNY', 'high', 'Bicicleta ~45 CNY à parte'),
  // Dia 8: trem Xi'an → Nanquim de manhã · 9 Nanquim · 10 Suzhou (1 h de trem) · 11 Xangai (30 min de trem)
  P('p42', 'nkg', 8, 'Fuzimiao + Rio Qinhuai à noite', 'Cultura', 0, 'CNY', 'high', 'Passeio de barco no rio é opcional (~80 CNY)'),
  P('p43', 'nkg', 9, 'Mausoléu de Sun Yat-sen (Montanha Púrpura)', 'História', 0, 'CNY', 'must', 'Gratuito com reserva online pelo passaporte'),
  P('p44', 'nkg', 9, 'Muralha Ming — Portão Zhonghua', 'História', 50, 'CNY', 'high', 'Preço estimado'),
  P('p45', 'nkg', 9, 'Memorial do Massacre de Nanquim', 'História', 0, 'CNY', 'medium', 'Gratuito com reserva; fecha às segundas'),
  P('p46', 'szh', 10, 'Jardim do Administrador Humilde', 'Patrimônio mundial', 70, 'CNY', 'must', 'Preço estimado de baixa temporada. Reservar online, lota'),
  P('p47', 'szh', 10, 'Pingjiang Road + canais', 'Tradição', 0, 'CNY', 'high'),
  P('p48', 'szh', 10, 'Museu de Suzhou (I. M. Pei)', 'Arquitetura', 0, 'CNY', 'medium', 'Gratuito com reserva; fecha às segundas'),
  P('p13', 'sha', 11, 'The Bund à noite', 'Cartão-postal', 0, 'CNY', 'must'),
  P('p14', 'sha', 12, 'Cruzeiro no Rio Huangpu', 'Passeio', 120, 'CNY', 'high'),
  P('p15', 'sha', 12, 'Nanjing Road', 'Compras', 0, 'CNY', 'medium'),
  P('p16', 'sha', 13, 'Jardim Yu (Yuyuan)', 'Tradição', 40, 'CNY', 'high'),
  P('p17', 'sha', 13, 'Templo do Buda de Jade', 'Espiritualidade', 20, 'CNY', 'medium'),
  P('p18', 'sha', 14, 'Shanghai Tower — mirante 118º andar', 'Arquitetura', 180, 'CNY', 'high'),
  // Japão: dia 15 Osaka · 16 Nara e Fushimi Inari a caminho de Quioto · 17 Quioto · 18 Hakone · 19–21 Tóquio
  P('p38', 'osa', 15, 'Dotonbori + mercado Kuromon (noite)', 'Gastronomia', 0, 'JPY', 'must', 'Takoyaki, okonomiyaki e o letreiro da Glico'),
  P('p40', 'osa', 15, 'Castelo de Osaka', 'História', 1200, 'JPY', 'medium'),
  P('p29', 'kyo', 16, 'Nara: parque dos cervos + Todai-ji', 'Patrimônio', 2200, 'JPY', 'high', 'No caminho de Osaka a Quioto: Kintetsu de Namba (40 min) e depois JR Nara Line. Ingresso 800 + trens ~1.400'),
  P('p25', 'kyo', 16, 'Fushimi Inari Taisha', 'Tradição', 0, 'JPY', 'must', 'Fica na JR Nara Line, entre Nara e Quioto'),
  P('p26', 'kyo', 17, 'Kinkaku-ji (Pavilhão Dourado)', 'Patrimônio', 500, 'JPY', 'must'),
  P('p27', 'kyo', 17, 'Bosque de bambu de Arashiyama + Tenryu-ji', 'Natureza', 500, 'JPY', 'high'),
  P('p28', 'kyo', 17, 'Gion à noite', 'Tradição', 0, 'JPY', 'medium'),
  P('p35', 'hak', 18, 'Hakone Free Pass: lago Ashi, Owakudani e vista do Fuji', 'Natureza', 6000, 'JPY', 'must', 'Passe de 2 dias saindo de Odawara (¥6.000): trens, teleférico e barco no lago. Dezembro tem o céu mais limpo para o Fuji'),
  P('p41', 'hak', 18, 'Onsen e jantar kaiseki no ryokan', 'Experiência', 0, 'JPY', 'high', 'Custo do ryokan nas despesas'),
  P('p19', 'tyo', 19, 'Shinjuku + Shibuya Crossing (noite)', 'Metrópole', 0, 'JPY', 'must'),
  P('p23', 'tyo', 19, 'Santuário Meiji Jingu + Harajuku', 'Cultura', 0, 'JPY', 'must', 'Entre Shinjuku e Shibuya, na linha Yamanote'),
  P('p20', 'tyo', 20, 'Senso-ji (Asakusa)', 'Tradição', 0, 'JPY', 'must'),
  P('p21', 'tyo', 20, 'Tokyo Skytree', 'Mirante', 3100, 'JPY', 'high'),
  P('p22', 'tyo', 20, 'Akihabara', 'Tecnologia', 0, 'JPY', 'medium'),
  P('p30', 'tyo', 21, 'Tsukiji Outer Market (café da manhã)', 'Gastronomia', 0, 'JPY', 'high'),
  P('p24', 'tyo', 21, 'teamLab Planets (Toyosu)', 'Arte digital', 4200, 'JPY', 'high', 'Perto de Tsukiji e no caminho de Haneda. Comprar com antecedência'),
  P('p31', 'sha', 14, 'Hangzhou: Lago Oeste (bate-volta)', 'Natureza', 146, 'CNY', 'medium', 'Trem-bala de ~1 h saindo de Hongqiao, ~73 CNY cada trecho', 'idea'),
  P('p32', 'sha', 13, 'Shanghai Disneyland', 'Parque', 599, 'CNY', 'low', undefined, 'idea'),
  P('p33', 'tyo', 19, 'Shibuya Sky', 'Mirante', 2500, 'JPY', 'medium', undefined, 'idea'),
  P('p34', 'hak', 18, 'Kawaguchiko (Monte Fuji) no lugar de Hakone', 'Natureza', 6000, 'JPY', 'medium', 'Vista mais de perto do Fuji, mas sem o circuito de onsen e lago de Hakone', 'idea'),
  P('p36', 'tyo', 20, 'Kamakura: Grande Buda + templos à beira-mar', 'Tradição', 2300, 'JPY', 'medium', 'Bate-volta de 1h de trem. Kotoku-in 300 + JR ida e volta ~2.000', 'idea'),
  P('p37', 'tyo', 20, 'Nikko: santuário Toshogu entre cedros', 'Patrimônio', 4500, 'JPY', 'low', 'Bate-volta de 2h pela Tobu. Pode ter neve em dezembro', 'idea'),
  P('p39', 'osa', 15, 'Hiroshima + Miyajima (torii flutuante)', 'Patrimônio', 22000, 'JPY', 'low', 'Shinkansen de 1h20 a partir de Shin-Osaka, ~11.000 cada trecho. Só vale com 1 noite a mais', 'idea'),
];

const E = (e: Omit<Expense, 'source' | 'updatedAt'> & { sourceUrl?: string }): Expense => ({
  source: 'seed',
  updatedAt: UPDATED,
  ...e,
});

const expenses: Expense[] = [
  E({ id: 'e01', category: 'docs', description: 'Seguro viagem 21 dias — Gabriel', qty: 1, unit: { amount: 450, currency: 'BRL' }, split: { kind: 'individual', travelerId: 'gabriel' }, status: 'estimated' }),
  E({ id: 'e02', category: 'docs', description: 'Seguro viagem 21 dias — Gustavo', qty: 1, unit: { amount: 90, currency: 'USD' }, split: { kind: 'individual', travelerId: 'gustavo' }, status: 'estimated' }),
  E({ id: 'e03', category: 'docs', description: 'Visto chinês — Gustavo (EUA não tem isenção)', qty: 1, unit: { amount: 185, currency: 'USD' }, split: { kind: 'individual', travelerId: 'gustavo' }, status: 'estimated', sourceUrl: 'https://www.visaforchina.cn/' }),
  E({ id: 'e04', category: 'docs', description: 'Visto chinês — Gabriel (isento até 31/12/2028)', qty: 1, unit: { amount: 0, currency: 'BRL' }, split: { kind: 'individual', travelerId: 'gabriel' }, status: 'paid', sourceUrl: 'https://en.people.cn/n3/2026/1202/c90000-20525242.html' }),
  E({ id: 'e06', category: 'lodging', description: 'Ryokan em Hakone com jantar e café: diferença sobre o hotel comum', qty: 1, unit: { amount: 25000, currency: 'JPY' }, split: { kind: 'shared' }, status: 'estimated', stopId: 'hak' }),
  E({ id: 'e05', category: 'connectivity', description: 'eSIM China com roaming + Japão (2 celulares)', qty: 2, unit: { amount: 30, currency: 'USD' }, split: { kind: 'shared' }, status: 'estimated' }),
];

const shop: ShopItem[] = [
  { id: 's01', name: 'Chá Longjing / Pu’er', stopId: 'sha', price: { amount: 300, currency: 'CNY' }, travelerId: 'gabriel', bought: false },
  { id: 's02', name: 'Lembranças de Xi’an', stopId: 'xian', price: { amount: 200, currency: 'CNY' }, travelerId: 'gabriel', bought: false },
  { id: 's03', name: 'Eletrônicos / gadgets em Akihabara', stopId: 'tyo', price: { amount: 15000, currency: 'JPY' }, travelerId: 'gabriel', bought: false },
  { id: 's04', name: 'Presentes e gadgets', stopId: 'tyo', price: { amount: 200, currency: 'USD' }, travelerId: 'gustavo', bought: false },
];

const C = (id: string, text: string, travelerId?: string, dueMonth?: string): ChecklistItem => ({ id, text, done: false, travelerId, dueMonth });

const checklist: ChecklistItem[] = [
  C('c01', 'Passaporte com chip válido até depois de jun/2028 (o Japão exige passaporte eletrônico)', 'gabriel', '2027-06'),
  C('c02', 'Visto chinês: EUA não têm isenção e o trânsito de 240h não cobre 14 dias', 'gustavo', '2027-09'),
  C('c03', 'Comprar passagem multi-destino: chegada em Pequim e volta saindo de Tóquio', undefined, '2027-06'),
  C('c04', 'Instalar Alipay e WeChat Pay e vincular cartão internacional', undefined, '2027-10'),
  C('c05', 'eSIM com roaming ou VPN (Google e WhatsApp são bloqueados na China)', undefined, '2027-11'),
  C('c06', 'Reservar Cidade Proibida (abre 7 dias antes, com passaporte)', undefined, '2027-11'),
  C('c07', 'Comprar trens no Trip.com/12306 (vendas abrem ~15 dias antes)', undefined, '2027-11'),
  C('c08', 'Comprar ingresso do teamLab Planets', undefined, '2027-11'),
  C('c12', 'Reservar ryokan com onsen em Hakone (lota cedo em dezembro)', undefined, '2027-08'),
  C('c09', 'Contratar seguro viagem', undefined, '2027-10'),
  C('c10', 'Roupas de inverno: Pequim chega a −10 °C em dezembro', undefined, '2027-11'),
  C('c11', 'Evitar 28/12–03/01 no Japão (alta temporada, atrações fechadas no Ano-Novo)'),
];

const T = (label: string, currency: RateTable['eco']['currency'], eco: number[], real: number[], cons: number[], sourceUrl?: string): RateTable => ({
  label,
  eco: { currency, lodging: eco[0], food: eco[1], local: eco[2] },
  real: { currency, lodging: real[0], food: real[1], local: real[2] },
  cons: { currency, lodging: cons[0], food: cons[1], local: cons[2] },
  source: 'seed',
  sourceUrl,
  updatedAt: UPDATED,
});

// [diária do quarto, comida/pessoa/dia, transporte local/pessoa/dia]
const rateTables: Record<string, RateTable> = {
  CN: T('China', 'CNY', [200, 70, 20], [320, 110, 35], [420, 150, 50], SRC.cnCost),
  JP: T('Japão', 'JPY', [9000, 3500, 800], [13000, 5000, 1200], [17000, 7000, 1600], SRC.jpHotel),
  HK: T('Hong Kong (em CNY)', 'CNY', [450, 120, 30], [650, 180, 45], [900, 250, 60]),
  KR: T('Coreia do Sul', 'KRW', [70000, 30000, 6000], [100000, 45000, 9000], [140000, 65000, 12000]),
  TW: T('Taiwan (em USD)', 'USD', [45, 15, 4], [70, 25, 6], [100, 35, 10]),
  TH: T('Tailândia', 'THB', [900, 400, 100], [1500, 700, 200], [2500, 1100, 350]),
  VN: T('Vietnã (em USD)', 'USD', [25, 10, 3], [45, 18, 5], [70, 28, 8]),
  SG: T('Singapura (em USD)', 'USD', [90, 25, 6], [140, 40, 10], [200, 60, 15]),
};

export function createSeedTrip(): Trip {
  // structuredClone: o seed nunca pode ser mutado por quem edita a viagem
  return structuredClone<Trip>({
    version: 2,
    id: 'china-japao-2027',
    name: 'China + Japão 2027',
    startDate: '2027-12-01',
    baseCurrency: 'BRL',
    // BRL por unidade: USD/BRL 5,50 (Focus fim de 2027), USD/CNY 6,65, USD/JPY 160 (dez/2026)
    rates: { BRL: 1, USD: 5.5, CNY: 0.8271, JPY: 0.03438, EUR: 6.38, KRW: 0.00393, THB: 0.1667 },
    ratesMeta: { source: 'seed', sourceUrl: SRC.fx, updatedAt: UPDATED },
    scenario: 'real',
    contingencyPct: 10,
    travelers: [
      {
        id: 'gabriel',
        name: 'Gabriel',
        currency: 'BRL',
        color: '#d28e05',
        home: { name: 'São Paulo (GRU)', lat: -23.4356, lng: -46.4731 },
        // Multi-destino GRU → PEK + HND/NRT → GRU. Só ida (mín. vistos em 2026): GRU→PEK R$ 3.300–3.800,
        // TYO→GRU R$ 3.300–3.500. Dezembro é alta temporada, então o realista fica acima da soma dos mínimos.
        intlFlight: { eco: 3300, real: 3800, cons: 4500 },
        intlFlightStatus: 'estimated',
        returnFlight: { eco: 3200, real: 3700, cons: 4500 },
        returnFlightStatus: 'estimated',
      },
      {
        id: 'gustavo',
        name: 'Gustavo',
        currency: 'USD',
        color: '#338ced',
        home: { name: 'Houston (IAH)', lat: 29.9902, lng: -95.3368 },
        // Multi-destino IAH → PEK + HND/NRT → IAH. Só ida (mín. vistos em 2026): IAH→PEK US$ 405–630
        // (sem voo direto), TYO→IAH US$ 285–700 (United/ANA têm direto Narita–Houston, mais caro).
        intlFlight: { eco: 450, real: 575, cons: 725 },
        intlFlightStatus: 'estimated',
        returnFlight: { eco: 350, real: 475, cons: 625 },
        returnFlightStatus: 'estimated',
      },
    ],
    stops,
    legs: {
      'pek>xian': { mode: 'train', price: { amount: 515, currency: 'CNY' }, durationH: 4.5, carrier: 'G-train 2ª classe', status: 'estimated' },
      'xian>nkg': { mode: 'train', price: { amount: 520, currency: 'CNY' }, durationH: 5, carrier: 'G-train 2ª classe (Xi\'an Norte → Nanjing Sul)', status: 'estimated', notes: 'Estimativa (Xi\'an–Luoyang + Luoyang–Nanjing 396). Confirmar no 12306/Trip.com' },
      'nkg>szh': { mode: 'train', durationH: 1, carrier: 'G-train 2ª classe', status: 'estimated' },
      'szh>sha': { mode: 'train', durationH: 0.5, carrier: 'G-train 2ª classe (Suzhou → Hongqiao)', status: 'estimated' },
      'sha>osa': { mode: 'flight', status: 'estimated', carrier: 'Spring / Peach (low-cost)', notes: 'PVG → KIX; só ida US$ 65–120 (preço parecido com Xangai→Tóquio)' },
      'osa>kyo': { mode: 'train', price: { amount: 1400, currency: 'JPY' }, durationH: 1.5, carrier: 'Kintetsu + JR Nara Line (via Nara)', status: 'estimated', notes: 'Parando em Nara e Fushimi Inari no caminho' },
      'kyo>hak': { mode: 'train', price: { amount: 12100, currency: 'JPY' }, durationH: 2.3, carrier: 'Shinkansen Hikari até Odawara', status: 'estimated', notes: 'https://ekitan.com/en/article/kyoto-to-odawara-shinkansen · de Odawara a Hakone o Free Pass cobre' },
      'hak>tyo': { mode: 'train', price: { amount: 2500, currency: 'JPY' }, durationH: 1.5, carrier: 'Odakyu Romancecar até Shinjuku', status: 'estimated', notes: 'Tarifa ~1.300 + Romancecar 1.200' },
    },
    places,
    expenses,
    shop,
    checklist,
    savings: { startMonth: '2026-12', deposits: [] },
    rateTables,
  });
}
