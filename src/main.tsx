import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import '@fontsource-variable/fredoka/wdth.css';
import '@fontsource-variable/nunito';
import './styles.css';
import { App } from './App';

// Offline support. Ignored where service workers are not allowed (for example inside a sandboxed preview).
registerSW({ immediate: true, onRegisterError: () => {} });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
