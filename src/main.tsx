import React from "react";
import { createRoot } from "react-dom/client";
import { App } from "./ui";
import { PreviousProgress } from "./ui/PreviousProgress";
import { importRequested } from "./ui/previousGame";
import "./style.css";

const restore = import.meta.env.VITE_HOSTED === "true" && importRequested();
createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    {restore ? (
      <PreviousProgress>
        <App />
      </PreviousProgress>
    ) : (
      <App />
    )}
  </React.StrictMode>,
);
