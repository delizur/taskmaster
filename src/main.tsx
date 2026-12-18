import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
// Self-hosted fonts, so they're saved with the app and work offline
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
import { startInstallPrompt } from './hooks/useInstallPrompt';
import { supabase } from './lib/supabase';
import { PRIVACY_PATH, PrivacyPage } from './PrivacyPage';
import { SetupNeeded } from './SetupNeeded';

startDeviceSettings();
startInstallPrompt();

// the privacy policy is open to anyone, signed in or not
const page =
  window.location.pathname === PRIVACY_PATH ? <PrivacyPage /> : supabase ? <App client={supabase} /> : <SetupNeeded />;

createRoot(document.getElementById('root')!).render(<StrictMode>{page}</StrictMode>);
