import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/geist';
import './styles/index.css';
import App from './app/App';
import { installChunkErrorHandlers } from './utils/chunkRecovery';
import { initPwaInstallListener } from './utils/pwaInstall';

installChunkErrorHandlers();
initPwaInstallListener();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
