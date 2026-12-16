import { create } from 'zustand';
import { cloudEnabled } from './config';

type Cloud = {
  user: string | null;
  status: 'off' | 'connecting' | 'saving' | 'synced' | 'error';
  error: string | null;
};

export const useCloud = create<Cloud>(() => ({ user: null, status: 'off', error: null }));

/** Firebase is only downloaded when it is configured. */
export const loadSync = () => import('./sync');
if (cloudEnabled) loadSync().catch((e) => useCloud.setState({ status: 'error', error: e.message }));
