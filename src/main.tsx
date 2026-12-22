/**
 * main.tsx: entry point of the app.
 *
 * Layer:    entry
 * Role:     Mounts <App /> into the #root element of index.html and loads the global stylesheet.
 *           Nothing else belongs here; the app itself starts in App.tsx.
 * Uses:     App.tsx, style.css
 * Used by:  index.html (via the <script> tag)
 */

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./style.css";

createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);
