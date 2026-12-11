import type { Currency } from '../domain/types';
import { cached, fetchJson } from './net';

// ---------- câmbio: Frankfurter (BCE), sem chave, com CORS ----------

const FX_SYMBOLS: Currency[] = ['USD', 'CNY', 'JPY', 'EUR', 'KRW', 'THB'];

/** Retorna quantos BRL vale 1 unidade de cada moeda, e a data de referência. */
export async function fetchRates(): Promise<{ rates: Partial<Record<Currency, number>>; date: string; url: string }> {
  const urls = [
    `https://api.frankfurter.dev/v1/latest?base=BRL&symbols=${FX_SYMBOLS.join(',')}`,
    `https://api.frankfurter.app/latest?from=BRL&to=${FX_SYMBOLS.join(',')}`,
  ];
  let lastErr: unknown;
  for (const url of urls) {
    try {
      const data = await fetchJson<{ date: string; rates: Record<string, number> }>(url);
      const rates: Partial<Record<Currency, number>> = {};
      for (const c of FX_SYMBOLS) {
        const perBrl = data.rates[c];
        if (perBrl) rates[c] = 1 / perBrl;
      }
      return { rates, date: data.date, url: 'https://www.frankfurter.app/' };
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr;
}

// ---------- busca de lugares: Nominatim (OpenStreetMap) ----------

export interface GeoResult {
  name: string;
  detail: string;
  country: string; // ISO2 maiúsculo
  lat: number;
  lng: number;
}

let lastNominatim = 0;

export async function searchPlaces(q: string, signal?: AbortSignal): Promise<GeoResult[]> {
  // política de uso do Nominatim: no máximo 1 requisição por segundo
  const wait = 1000 - (Date.now() - lastNominatim);
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  if (signal?.aborted) return [];
  lastNominatim = Date.now();
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=6&accept-language=pt-BR&q=${encodeURIComponent(q)}`;
  const data = await cached(`nom:${q.toLowerCase()}`, () =>
    fetchJson<{ lat: string; lon: string; name: string; display_name: string; address?: { country_code?: string } }[]>(url, { signal }),
  );
  return data.map((d) => ({
    name: d.name || d.display_name.split(',')[0],
    detail: d.display_name,
    country: (d.address?.country_code ?? '').toUpperCase(),
    lat: Number(d.lat),
    lng: Number(d.lon),
  }));
}

// ---------- clima médio: Open-Meteo (arquivo histórico), sem chave ----------

export interface Climate {
  tmax: number;
  tmin: number;
  rainDays: number;
  year: number;
}

/** Médias do mesmo mês no último ano completo, como referência para a viagem. */
export async function fetchClimate(lat: number, lng: number, month: number): Promise<Climate> {
  const year = new Date().getFullYear() - 1;
  const mm = String(month).padStart(2, '0');
  const last = new Date(year, month, 0).getDate();
  const url = `https://archive-api.open-meteo.com/v1/archive?latitude=${lat.toFixed(3)}&longitude=${lng.toFixed(3)}&start_date=${year}-${mm}-01&end_date=${year}-${mm}-${last}&daily=temperature_2m_max,temperature_2m_min,precipitation_sum&timezone=auto`;
  const d = await cached(`clim:${lat.toFixed(2)},${lng.toFixed(2)},${year}-${mm}`, () =>
    fetchJson<{ daily: { temperature_2m_max: number[]; temperature_2m_min: number[]; precipitation_sum: number[] } }>(url, { timeout: 8000 }),
  );
  const avg = (a: number[]) => a.filter((x) => x != null).reduce((s, x) => s + x, 0) / Math.max(1, a.filter((x) => x != null).length);
  return {
    tmax: Math.round(avg(d.daily.temperature_2m_max)),
    tmin: Math.round(avg(d.daily.temperature_2m_min)),
    rainDays: d.daily.precipitation_sum.filter((x) => x > 1).length,
    year,
  };
}

// ---------- mapa de ruas: OpenFreeMap (estilos vetoriais gratuitos) ----------

export const STREET_STYLES = ['https://tiles.openfreemap.org/styles/dark', 'https://tiles.openfreemap.org/styles/positron'];

export async function pickStreetStyle(): Promise<string> {
  for (const url of STREET_STYLES) {
    try {
      await fetchJson(url, { timeout: 5000 });
      return url;
    } catch {
      /* tenta o próximo */
    }
  }
  throw new Error('Mapa de ruas indisponível (offline ou hospedagem sem acesso à internet)');
}
