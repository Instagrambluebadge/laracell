import { useState, useEffect } from 'react';
import { stateStore, AppState } from '../services/storage/stateStore';

const ADMIN_ROLES = new Set(['super_admin', 'admin', 'support_agent', 'finance_manager']);

export function useLaracell() {
  const [state, setState] = useState<AppState>(stateStore.getState());

  useEffect(() => {
    const unsubscribe = stateStore.subscribe(() => {
      setState({ ...stateStore.getState() });
    });
    return unsubscribe;
  }, []);

  return {
    ...state,
    store: stateStore,
    currentUser: state.currentUser,
    isAuthenticated: Boolean(state.currentUser),
    isAdmin: Boolean(state.currentUser && ADMIN_ROLES.has(state.currentUser.role)),
  };
}
