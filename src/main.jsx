import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
const API = import.meta.env.VITE_API_URL || "http://localhost:5000";
const originalFetch = window.fetch.bind(window);

window.fetch = async (url, options = {}) => {
  if (!String(url).startsWith(API) || options.method !== "POST") {
    return originalFetch(url, options);
  }

  const code =
    localStorage.getItem("accessCode") ||
    window.prompt("Enter the AnimeLife access code") ||
    "";
  localStorage.setItem("accessCode", code);

  const response = await originalFetch(url, {
    ...options,
    headers: { ...options.headers, "x-access-code": code },
  });

  if (response.status === 401) localStorage.removeItem("accessCode");
  return response;
};

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
