import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import { BrowserRouter } from "react-router";
import App from "./App.tsx";
import { MOCK_MODE } from "@lib/supabaseClient";

// npm run dev:mock: make it obvious in the tab that this is fake local data
if (MOCK_MODE) document.title = `[Mock] ${document.title}`;

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
);
