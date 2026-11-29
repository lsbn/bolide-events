import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import builtin from "virtual:fireballs";

import "./fonts.css";
import "./style.css";
import App from "./App.tsx";
import { STORE_KEY } from "./lib/constants.ts";
import { loadStored } from "./lib/data.ts";
import { connectFilter } from "./state/filter.ts";
import { makeData, useSettings } from "./state/settings.ts";

/* a refresh saved in this browser wins if it is at least as recent as the built-in data */
try {
  const stored = loadStored(localStorage, STORE_KEY, builtin);
  if (stored) useSettings.setState({ data: makeData(stored.rows, stored.meta) });
} catch (_err) {
  /* storage blocked: use the built-in data */
}
connectFilter();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
