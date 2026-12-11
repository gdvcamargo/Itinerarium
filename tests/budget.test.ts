import { describe, expect, it } from 'vitest';
import { computeBudget, resolveLegs, schedule, splitShares, stopForDay, totalDays } from '../src/domain/budget';
import { estimateLeg } from '../src/domain/geo';
import { convert, toBRL } from '../src/domain/money';
import { daily, scenarioComparison } from '../src/domain/selectors';
import { migrate } from '../src/store/migrations';
import { createSeedTrip } from '../src/store/seed';

describe('seed', () => {
  const trip = createSeedTrip();

  it('tem 21 dias e 20 noites, como a planilha', () => {
    expect(totalDays(trip)).toBe(21);
    const s = schedule(trip);
    expect(s[0].arrive).toBe('2027-12-01');
    expect(s.find((x) => x.id === 'osa')!.dayStart).toBe(15);
    expect(s.find((x) => x.id === 'kyo')!.dayStart).toBe(16);
    expect(s.find((x) => x.id === 'hak')!.dayStart).toBe(18);
    expect(s.find((x) => x.id === 'tyo')!.dayStart).toBe(19);
    expect(s[s.length - 1].days).toBe(3); // 2 noites em Tóquio + dia de partida
  });

  it('cenários em ordem crescente e dentro das faixas da pesquisa', () => {
    const cmp = scenarioComparison(trip);
    const g = cmp.map((c) => c.byTraveler.gabriel);
    expect(g[0]).toBeLessThan(g[1]);
    expect(g[1]).toBeLessThan(g[2]);
    // Gabriel: conservador abaixo dos R$ 28,1k da planilha do Gemini
    expect(g[2]).toBeLessThan(28_145);
    expect(g[0]).toBeGreaterThan(12_000);
  });

  it('soma das partes por viajante = total', () => {
    const b = computeBudget(trip);
    const sum = Object.values(b.byTraveler).reduce((a, x) => a + x, 0);
    expect(sum).toBeCloseTo(b.total, 6);
  });

  it('ideias ficam fora do orçamento', () => {
    const b = computeBudget(trip);
    expect(b.ideas).toBeGreaterThan(0);
    expect(b.lines.some((l) => l.label.includes('Disneyland'))).toBe(false);
  });

  it('curva acumulada termina no total', () => {
    const b = computeBudget(trip);
    const d = daily(b);
    expect(d).toHaveLength(22);
    expect(d[d.length - 1].cumulative).toBeCloseTo(b.total, 6);
  });
});

describe('dinheiro', () => {
  const rates = createSeedTrip().rates;
  it('converte via BRL', () => {
    expect(toBRL({ amount: 100, currency: 'USD' }, rates)).toBeCloseTo(550);
    expect(convert({ amount: 6.65, currency: 'CNY' }, 'USD', rates)).toBeCloseTo(1, 2);
  });
});

describe('divisão', () => {
  const trip = createSeedTrip();
  it('compartilhado 50/50', () => {
    expect(splitShares(trip, { kind: 'shared' }, 100)).toEqual({ gabriel: 50, gustavo: 50 });
  });
  it('individual', () => {
    expect(splitShares(trip, { kind: 'individual', travelerId: 'gustavo' }, 100)).toEqual({ gabriel: 0, gustavo: 100 });
  });
  it('pesos personalizados', () => {
    const s = splitShares(trip, { kind: 'custom', weights: { gabriel: 3, gustavo: 1 } }, 100);
    expect(s.gabriel).toBeCloseTo(75);
  });
});

describe('rota → orçamento', () => {
  it('mais noites aumentam hospedagem e comida', () => {
    const trip = createSeedTrip();
    const before = computeBudget(trip).total;
    trip.stops[0].nights += 2;
    const after = computeBudget(trip).total;
    expect(after).toBeGreaterThan(before);
    expect(totalDays(trip)).toBe(23);
  });

  it('nova parada gera trecho estimado automaticamente', () => {
    const trip = createSeedTrip();
    trip.stops.splice(4, 0, { id: 'sel', name: 'Seul', country: 'KR', lat: 37.5665, lng: 126.978, nights: 2 });
    const legs = resolveLegs(trip);
    const toSeoul = legs.find((l) => l.to.id === 'sel')!;
    expect(toSeoul.estimated).toBe(true);
    expect(toSeoul.mode).toBe('flight');
    expect(computeBudget(trip).lines.some((l) => l.id === 'auto:lodging:sel')).toBe(true);
  });

  it('estimativas calibradas (G-train e Shinkansen)', () => {
    const trip = createSeedTrip();
    const [pek, xian] = trip.stops;
    const g = estimateLeg(pek, xian, 'train', 'real');
    expect(g.currency).toBe('CNY');
    expect(g.amount).toBeGreaterThan(350);
    expect(g.amount).toBeLessThan(600);
  });

  it('stopForDay respeita o dia de chegada', () => {
    const s = schedule(createSeedTrip());
    expect(stopForDay(s, 5)!.id).toBe('xian');
    expect(stopForDay(s, 21)!.id).toBe('tyo');
  });
});

describe('passagens internacionais', () => {
  it('ida e volta viram duas linhas por viajante', () => {
    const trip = createSeedTrip();
    const b = computeBudget(trip, 'real');
    const g = b.lines.filter((l) => l.kind === 'flight' && l.refId === 'gabriel');
    expect(g.map((l) => l.id)).toEqual(['flight:gabriel', 'flight-back:gabriel']);
    expect(g[1].label).toContain('Tóquio → São Paulo');
    expect(g.reduce((a, l) => a + l.brl, 0)).toBe(trip.travelers[0].intlFlight.real + trip.travelers[0].returnFlight.real);
  });
});

describe('migrações', () => {
  it('carrega dados salvos v1 e completa campos faltantes', () => {
    const saved = JSON.parse(JSON.stringify(createSeedTrip()));
    delete saved.shop;
    saved.stops[0].nights = 9;
    const t = migrate(saved);
    expect(t.shop).toEqual([]);
    expect(t.stops[0].nights).toBe(9);
  });
  it('v1 → v2: divide a passagem ida+volta em dois trechos sem mudar o total', () => {
    const saved = JSON.parse(JSON.stringify(createSeedTrip()));
    saved.version = 1;
    for (const tr of saved.travelers) {
      tr.intlFlight = { eco: 6001, real: 8000, cons: 10000 };
      delete tr.returnFlight;
      delete tr.returnFlightStatus;
      tr.intlFlightStatus = 'booked';
    }
    const t = migrate(saved);
    const g = t.travelers[0];
    expect(g.intlFlight.eco + g.returnFlight.eco).toBe(6001);
    expect(g.returnFlight.real).toBe(4000);
    expect(g.returnFlightStatus).toBe('booked');
    expect(t.version).toBe(2);
  });
  it('recusa versão futura', () => {
    expect(() => migrate({ version: 99 })).toThrow();
  });
});
