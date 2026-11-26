import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { store } from './store';
import { setUnauthorizedHandler } from './lib/axios';
import { resetAuthState } from './features/authentication/store/authSlice';
import './index.css';
import App from './App.jsx';

setUnauthorizedHandler(() => {
  store.dispatch(resetAuthState());
});

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Provider store={store}>
      <App />
    </Provider>
  </StrictMode>
);
