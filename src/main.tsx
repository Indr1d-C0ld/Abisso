import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "@/components/abisso/App";
import "@fontsource/barlow/400.css";
import "@fontsource/barlow/400-italic.css";
import "@fontsource/barlow/500.css";
import "@fontsource/barlow/600.css";
import "@fontsource/barlow/700.css";
import "@fontsource-variable/literata/opsz.css";
import "@fontsource-variable/literata/opsz-italic.css";
import "./styles.css";

// Dopo una pubblicazione i pezzi caricati a richiesta cambiano nome: una pagina rimasta aperta
// non li trova più. Si ricarica, una volta sola; il caso corrente è conservato nel browser.
window.addEventListener("vite:preloadError", (e) => {
  const last = Number(sessionStorage.getItem("abisso.reload") ?? 0);
  if (Date.now() - last < 60_000) return;
  sessionStorage.setItem("abisso.reload", String(Date.now()));
  e.preventDefault();
  window.location.reload();
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
