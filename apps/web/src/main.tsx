import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { analyze } from "@briefready/nlp-engine";
import AppRouter from "./app/router";
import { configureStore } from "./store";
import "./index.css";

configureStore({ analyze });

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AppRouter />
  </StrictMode>
);
