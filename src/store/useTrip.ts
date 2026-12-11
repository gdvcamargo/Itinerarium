import { create } from 'zustand';
import type { Trip } from '../domain/types';
import { createSeedTrip } from './seed';
import { createLocalRepository } from './storage';

export const repo = createLocalRepository();

const HISTORY = 40;

interface TripState {
  trip: Trip;
  past: Trip[];
  future: Trip[];
  /** Aplica uma alteração num rascunho (cópia profunda) e registra no histórico. */
  update: (recipe: (draft: Trip) => void, opts?: { merge?: string }) => void;
  replace: (trip: Trip) => void;
  undo: () => void;
  redo: () => void;
  reset: () => void;
}

let lastMergeKey: string | undefined;
let lastMergeAt = 0;

export const useTrip = create<TripState>((set, get) => ({
  trip: repo.load() ?? createSeedTrip(),
  past: [],
  future: [],
  update(recipe, opts) {
    const prev = get().trip;
    const draft = structuredClone(prev);
    recipe(draft);
    // edições contínuas no mesmo campo (digitar, arrastar) viram um único passo de desfazer
    const now = Date.now();
    const merge = opts?.merge && opts.merge === lastMergeKey && now - lastMergeAt < 1200;
    lastMergeKey = opts?.merge;
    lastMergeAt = now;
    set((s) => ({
      trip: draft,
      past: merge ? s.past : [...s.past.slice(-HISTORY + 1), prev],
      future: [],
    }));
  },
  replace(trip) {
    set((s) => ({ trip, past: [...s.past.slice(-HISTORY + 1), s.trip], future: [] }));
  },
  undo() {
    const { past, trip, future } = get();
    if (!past.length) return;
    lastMergeKey = undefined;
    set({ trip: past[past.length - 1], past: past.slice(0, -1), future: [trip, ...future] });
  },
  redo() {
    const { past, trip, future } = get();
    if (!future.length) return;
    lastMergeKey = undefined;
    set({ trip: future[0], past: [...past, trip], future: future.slice(1) });
  },
  reset() {
    get().replace(createSeedTrip());
  },
}));

// salva com debounce
let timer: ReturnType<typeof setTimeout> | undefined;
useTrip.subscribe((s, prev) => {
  if (s.trip === prev.trip) return;
  clearTimeout(timer);
  timer = setTimeout(() => repo.save(s.trip), 250);
});

// ---------- estado de UI (não persistido) ----------

interface UiState {
  selectedStopId?: string;
  activeDay?: number;
  playing: boolean;
  toast?: { text: string; at: number };
  select: (id?: string) => void;
  setDay: (d?: number) => void;
  setPlaying: (p: boolean) => void;
  notify: (text: string) => void;
}

export const useUi = create<UiState>((set) => ({
  playing: false,
  select: (selectedStopId) => set({ selectedStopId }),
  setDay: (activeDay) => set({ activeDay }),
  setPlaying: (playing) => set({ playing }),
  notify: (text) => set({ toast: { text, at: Date.now() } }),
}));
