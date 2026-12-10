import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
// Self-hosted fonts, so they work offline once the app is installable
import '@fontsource/bebas-neue/400.css';
import '@fontsource/caveat/600.css';
import '@fontsource/caveat/700.css';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/inter/800.css';
import './index.css';
import { App } from './App';
import { startDeviceSettings } from './hooks/useDeviceSettings';
import { supabase } from './lib/supabase';
import { SetupNeeded } from './SetupNeeded';

startDeviceSettings();

createRoot(document.getElementById('root')!).render(
  <StrictMode>{supabase ? <App client={supabase} /> : <SetupNeeded />}</StrictMode>,
);
