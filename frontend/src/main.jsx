import React from 'react';
import ReactDOM from 'react-dom/client';
import 'framework7/css/bundle';
import 'leaflet/dist/leaflet.css';
import './styles/app.css';
import './styles/layout.css';
import './styles/forms.css';
import './styles/tables.css';
import './styles/components.css';
import './styles/pages.css';
import './styles/pages-extra.css';
import './styles/auth.css';
import './styles/responsive.css';
import App from './App';

ReactDOM.createRoot(document.getElementById('app')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
