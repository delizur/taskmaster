import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { App } from './App';
import { supabase } from './lib/supabase';
import { SetupNeeded } from './SetupNeeded';

createRoot(document.getElementById('root')!).render(
  <StrictMode>{supabase ? <App client={supabase} /> : <SetupNeeded />}</StrictMode>,
);
