import { useState, useEffect } from 'react';
import { stateStore, AppState } from '../services/storage/stateStore';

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
    isAdmin: state.currentUser?.role === 'admin',
  };
}
