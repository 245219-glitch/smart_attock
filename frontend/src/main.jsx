import React from "react";
import { createRoot } from "react-dom/client";
import { HashRouter } from "react-router-dom";
import "@fontsource-variable/red-hat-display/wght.css";
import "@fontsource-variable/red-hat-text/wght.css";
import "@fontsource-variable/noto-nastaliq-urdu/wght.css";
import "leaflet/dist/leaflet.css";
import "./styles.css";
import App from "./App.jsx";

createRoot(document.getElementById("root")).render(
  <HashRouter>
    <App />
  </HashRouter>
);
