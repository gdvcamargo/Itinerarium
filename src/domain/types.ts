// Modelo de dados do Itinerarium. Tudo é serializável em JSON (localStorage / export).

export type Currency = 'BRL' | 'USD' | 'CNY' | 'JPY' | 'EUR' | 'KRW' | 'THB';
export const CURRENCIES: Currency[] = ['BRL', 'USD', 'CNY', 'JPY', 'EUR', 'KRW', 'THB'];

export type ScenarioId = 'eco' | 'real' | 'cons';
export const SCENARIOS: { id: ScenarioId; label: string; hint: string }[] = [
  { id: 'eco', label: 'Econômico', hint: 'Hostel/quarto privado, comida de rua, metrô' },
  { id: 'real', label: 'Realista', hint: 'Redes 3★ (Atour/Ji/Toyoko), restaurantes locais' },
  { id: 'cons', label: 'Conservador', hint: 'Margem alta: hotéis melhores, táxi, imprevistos' },
];

/** De onde veio um valor. 'ai' fica reservado para o agente futuro. */
export type Source = 'seed' | 'manual' | 'api' | 'ai';
export interface Provenance {
  source: Source;
  sourceUrl?: string;
  updatedAt: string; // ISO date (YYYY-MM-DD)
}

export interface Money {
  amount: number;
  currency: Currency;
}

export type Status = 'estimated' | 'booked' | 'paid';
export const STATUS_LABEL: Record<Status, string> = {
  estimated: 'Estimado',
  booked: 'Reservado',
  paid: 'Pago',
};

export type Category =
  | 'flight'
  | 'lodging'
  | 'transport'
  | 'food'
  | 'tickets'
  | 'shopping'
  | 'docs'
  | 'connectivity'
  | 'contingency'
  | 'other';

export const CATEGORY_LABEL: Record<Category, string> = {
  flight: 'Voos internacionais',
  lodging: 'Hospedagem',
  transport: 'Transporte',
  food: 'Alimentação',
  tickets: 'Ingressos & passeios',
  shopping: 'Compras',
  docs: 'Documentos & seguro',
  connectivity: 'Conectividade',
  contingency: 'Reserva / imprevistos',
  other: 'Outros',
};

export interface Traveler {
  id: string;
  name: string;
  currency: Currency;
  color: string;
  home: { name: string; lat: number; lng: number };
  /** Passagem internacional de ida (casa → primeira parada), por cenário, na moeda do viajante. */
  intlFlight: Record<ScenarioId, number>;
  intlFlightStatus: Status;
  /** Passagem de volta (última parada → casa), por cenário, na moeda do viajante. */
  returnFlight: Record<ScenarioId, number>;
  returnFlightStatus: Status;
}

export interface Stop {
  id: string;
  name: string;
  country: string; // ISO-3166 alpha-2
  lat: number;
  lng: number;
  nights: number;
  notes?: string;
}

export type LegMode = 'flight' | 'train' | 'bus' | 'car' | 'boat';
export const LEG_MODE_LABEL: Record<LegMode, string> = {
  flight: 'Voo',
  train: 'Trem-bala',
  bus: 'Ônibus',
  car: 'Carro/Didi',
  boat: 'Barco',
};

/** Trecho entre duas paradas consecutivas. Chave: `${fromId}>${toId}`. */
export interface Leg {
  mode: LegMode;
  /** Preço por pessoa. Ausente = estimativa automática por distância. */
  price?: Money;
  durationH?: number;
  carrier?: string;
  status: Status;
  notes?: string;
}

export type Priority = 'must' | 'high' | 'medium' | 'low';
export const PRIORITY_LABEL: Record<Priority, string> = {
  must: 'Imperdível',
  high: 'Alta',
  medium: 'Média',
  low: 'Baixa',
};

export type PlaceStatus = 'idea' | 'planned' | 'done';
export const PLACE_STATUS_LABEL: Record<PlaceStatus, string> = {
  idea: 'Ideia',
  planned: 'Planejado',
  done: 'Feito',
};

export interface Place {
  id: string;
  stopId: string;
  /** Dia da viagem (1..N). Ausente = sem dia definido. */
  day?: number;
  name: string;
  kind: string; // categoria livre: História, Natureza, Gastronomia...
  /** Preço por pessoa. */
  price: Money;
  priority: Priority;
  status: PlaceStatus;
  lat?: number;
  lng?: number;
  url?: string;
  notes?: string;
}

export type Split =
  | { kind: 'shared' }
  | { kind: 'individual'; travelerId: string }
  | { kind: 'custom'; weights: Record<string, number> };

export interface Expense extends Provenance {
  id: string;
  category: Category;
  description: string;
  qty: number;
  unit: Money;
  split: Split;
  status: Status;
  stopId?: string;
  /** Valor efetivamente pago (na moeda do item), se diferente do estimado. */
  actual?: number;
}

export interface ShopItem {
  id: string;
  name: string;
  stopId?: string;
  price: Money;
  travelerId: string;
  bought: boolean;
  notes?: string;
}

export interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
  travelerId?: string;
  dueMonth?: string; // YYYY-MM
}

export interface Deposit {
  id: string;
  travelerId: string;
  month: string; // YYYY-MM
  amount: number; // na moeda do viajante
}

export interface Savings {
  startMonth: string; // YYYY-MM
  deposits: Deposit[];
}

/** Custos diários por país e cenário, na moeda local. */
export interface RateRow {
  currency: Currency;
  /** Diária do quarto (compartilhado entre os viajantes). */
  lodging: number;
  /** Comida por pessoa por dia. */
  food: number;
  /** Transporte local (metrô, táxi) por pessoa por dia. */
  local: number;
}
export type RateTable = Record<ScenarioId, RateRow> & Provenance & { label: string };

export interface Trip {
  version: number;
  id: string;
  name: string;
  /** Data de chegada na primeira parada (YYYY-MM-DD). */
  startDate: string;
  baseCurrency: 'BRL';
  /** Quantos BRL vale 1 unidade de cada moeda. */
  rates: Record<Currency, number>;
  ratesMeta: Provenance;
  scenario: ScenarioId;
  contingencyPct: number;
  travelers: Traveler[];
  stops: Stop[];
  legs: Record<string, Leg>;
  places: Place[];
  expenses: Expense[];
  shop: ShopItem[];
  checklist: ChecklistItem[];
  savings: Savings;
  rateTables: Record<string, RateTable>;
}
