import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles/app.css';

declare global {
  interface Window {
    __itnBootFail?: (why?: string) => void;
  }
}

try {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
} catch (err) {
  console.error(err);
  window.__itnBootFail?.(`Erro ao iniciar: ${String((err as Error)?.message ?? err).replace(/[<>&]/g, '')}`);
}
