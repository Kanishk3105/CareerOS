import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/instrument-serif/400.css";
import "@fontsource/instrument-serif/400-italic.css";
import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import "./styles/global.css";
import { App } from "./app/App";

// Navigating again while a route's view transition is still running makes the
// browser skip it and reject its `ready`/`finished` promises, which the router
// doesn't await. That rejection is expected and harmless; everything else still surfaces.
window.addEventListener("unhandledrejection", (event) => {
  const reason = event.reason as { name?: string; message?: string } | undefined;
  if (reason?.name === "AbortError" && /transition/i.test(reason.message ?? "")) event.preventDefault();
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
