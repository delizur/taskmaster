import { createContext, useContext } from 'react';

export interface ToastOptions {
  /** Said first, in bold, e.g. "“Vacuum” done." */
  lead?: string;
  message: string;
  /** Shows a small DONE stamp, for a task just completed. */
  stamp?: boolean;
  tone?: 'info' | 'error';
  /** A button in the toast, such as Undo. */
  action?: { label: string; run: () => Promise<void> };
}

export type ShowToast = (options: ToastOptions) => void;

export const ToastContext = createContext<ShowToast | null>(null);

/** Shows a short message at the bottom of the screen, replacing any current one. */
export function useToast(): ShowToast {
  const show = useContext(ToastContext);
  if (!show) throw new Error('useToast must be used inside <ToastHost>');
  return show;
}
