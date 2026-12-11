import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { fmt, fromBRL, today } from './domain/money';
import { SCENARIOS, type ScenarioId } from './domain/types';
import { migrate } from './store/migrations';
import { repo, useTrip, useUi } from './store/useTrip';
import { useBudget, useHashRoute, type Route } from './ui/hooks';
import { IconChart, IconClose, IconData, IconGlobe, IconList, IconRedo, IconUndo } from './ui/icons';
import { Seg } from './ui/inputs';

const TripPage = lazy(() => import('./features/trip/TripPage'));
const PlanPage = lazy(() => import('./features/plan/PlanPage'));
const AnalyticsPage = lazy(() => import('./features/analytics/AnalyticsPage'));

const NAV: { id: Route; label: string; Icon: typeof IconGlobe }[] = [
  { id: 'viagem', label: 'Viagem', Icon: IconGlobe },
  { id: 'planejar', label: 'Planejar', Icon: IconList },
  { id: 'analytics', label: 'Analytics', Icon: IconChart },
];

export default function App() {
  const route = useHashRoute();
  const trip = useTrip((s) => s.trip);
  const { undo, redo, past, future } = useTrip();
  const budget = useBudget();
  const [dataOpen, setDataOpen] = useState(false);

  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (el.closest('input, textarea, select, [contenteditable]')) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        redo();
      }
    };
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, [undo, redo]);

  useEffect(() => {
    document.title = `${trip.name} · Itinerarium`;
  }, [trip.name]);

  return (
    <div className="app">
      <header className="top">
        <div className="brand">
          <b>Itinerarium</b>
          <span>{trip.name}</span>
        </div>
        <nav className="nav" aria-label="Seções">
          {NAV.map(({ id, label, Icon }) => (
            <a key={id} href={`#${id}`} aria-current={route === id ? 'page' : undefined}>
              <Icon size={17} />
              {label}
            </a>
          ))}
        </nav>
        <div className="spacer" />
        <div className="pills" aria-label="Total por viajante">
          {trip.travelers.map((t) => (
            <span className="pill" key={t.id} title={`Total de ${t.name} no cenário ${SCENARIOS.find((s) => s.id === trip.scenario)?.label}`}>
              <i style={{ background: t.color }} />
              {t.name}
              <b className="num">{fmt(fromBRL(budget.byTraveler[t.id] ?? 0, t.currency, trip.rates), t.currency)}</b>
            </span>
          ))}
        </div>
        <Seg<ScenarioId>
          label="Cenário de custos"
          value={trip.scenario}
          onChange={(s) => useTrip.getState().update((t) => void (t.scenario = s))}
          options={SCENARIOS.map((s) => ({ id: s.id, label: s.label, title: s.hint }))}
        />
        <div style={{ display: 'flex', gap: 4 }}>
          <button className="btn ghost icon" onClick={undo} disabled={!past.length} aria-label="Desfazer" title="Desfazer (Ctrl+Z)">
            <IconUndo />
          </button>
          <button className="btn ghost icon" onClick={redo} disabled={!future.length} aria-label="Refazer" title="Refazer (Ctrl+Shift+Z)">
            <IconRedo />
          </button>
          <button className="btn ghost icon" onClick={() => setDataOpen(true)} aria-label="Dados: exportar, importar, restaurar" title="Exportar / importar dados">
            <IconData />
          </button>
        </div>
      </header>
      <main className="main">
        {!repo.persistent && (
          <div className="banner" style={{ margin: '10px max(2vw,14px) 0' }}>
            Este navegador não permite salvar dados aqui. Suas alterações valem só até fechar a aba. Use “Dados → Copiar JSON” para guardar.
          </div>
        )}
        <Suspense fallback={<div className="boot"><span className="msg">Carregando…</span><div className="bar"><i /></div></div>}>
          {route === 'viagem' && <TripPage />}
          {route === 'planejar' && <PlanPage />}
          {route === 'analytics' && <AnalyticsPage />}
        </Suspense>
      </main>
      {dataOpen && <DataDialog onClose={() => setDataOpen(false)} />}
      <Toast />
    </div>
  );
}

function Toast() {
  const toast = useUi((s) => s.toast);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!toast) return;
    setVisible(true);
    const t = setTimeout(() => setVisible(false), 3200);
    return () => clearTimeout(t);
  }, [toast]);
  return visible && toast ? (
    <div className="toast" role="status">
      {toast.text}
    </div>
  ) : null;
}

function DataDialog({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const trip = useTrip((s) => s.trip);
  const [paste, setPaste] = useState('');
  const [msg, setMsg] = useState<string>();
  const [confirmReset, setConfirmReset] = useState(false);
  useEffect(() => ref.current?.showModal(), []);
  const json = JSON.stringify(trip, null, 2);

  const importText = (text: string) => {
    try {
      const t = migrate(JSON.parse(text));
      useTrip.getState().replace(t);
      setMsg(`Importado: ${t.name} (${t.stops.length} paradas). Ctrl+Z desfaz.`);
      setPaste('');
    } catch (e) {
      setMsg(`Não foi possível importar: ${(e as Error).message}`);
    }
  };

  return (
    <dialog ref={ref} className="dlg" onClose={onClose} aria-labelledby="data-title">
      <header>
        <h2 id="data-title">Seus dados</h2>
        <button className="btn ghost icon" aria-label="Fechar" onClick={() => ref.current?.close()}>
          <IconClose />
        </button>
      </header>
      <div className="body">
        <p className="muted" style={{ margin: 0, fontSize: 14 }}>
          Tudo fica salvo neste navegador ({repo.persistent ? 'localStorage' : 'só na memória desta aba'}). Exporte para guardar um backup ou levar para outro aparelho.
        </p>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            className="btn primary"
            onClick={() => {
              try {
                const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
                const a = document.createElement('a');
                a.href = url;
                a.download = `itinerarium-${today()}.json`;
                a.click();
                setTimeout(() => URL.revokeObjectURL(url), 2000);
                setMsg('Download iniciado. Se nada aconteceu, use “Copiar JSON”.');
              } catch {
                setMsg('Download bloqueado aqui; use “Copiar JSON”.');
              }
            }}
          >
            Baixar .json
          </button>
          <button
            className="btn"
            onClick={() =>
              navigator.clipboard
                .writeText(json)
                .then(() => setMsg('JSON copiado para a área de transferência.'))
                .catch(() => setMsg('Não foi possível copiar; selecione o texto abaixo manualmente.'))
            }
          >
            Copiar JSON
          </button>
          <label className="btn">
            Importar arquivo
            <input
              type="file"
              accept="application/json,.json"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) f.text().then(importText);
              }}
            />
          </label>
        </div>
        <label className="f">
          Ou cole um JSON exportado
          <textarea className="in" rows={4} value={paste} onChange={(e) => setPaste(e.target.value)} placeholder='{"version":1, ...}' />
        </label>
        <div style={{ display: 'flex', gap: 8, justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <button className="btn" disabled={!paste.trim()} onClick={() => importText(paste)}>
            Importar texto colado
          </button>
          {confirmReset ? (
            <span style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              <span className="muted" style={{ fontSize: 13 }}>Substituir tudo pelo roteiro de exemplo?</span>
              <button
                className="btn danger"
                onClick={() => {
                  useTrip.getState().reset();
                  setConfirmReset(false);
                  setMsg('Roteiro de exemplo restaurado. Ctrl+Z desfaz.');
                }}
              >
                Sim, restaurar
              </button>
              <button className="btn" onClick={() => setConfirmReset(false)}>
                Não
              </button>
            </span>
          ) : (
            <button className="btn ghost danger" onClick={() => setConfirmReset(true)}>
              Restaurar exemplo
            </button>
          )}
        </div>
        {msg && <div className="banner">{msg}</div>}
      </div>
    </dialog>
  );
}
