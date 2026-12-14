import React from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import "leaflet/dist/leaflet.css";
import "./styles/index.css";
import App from "./App";
import { AuthProvider } from "./context/AuthContext";
import { PlannerProvider } from "./context/PlannerContext";
import { SetupProvider } from "./context/SetupContext";
import { ToastProvider } from "./context/ToastContext";

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <SetupProvider>
            <PlannerProvider>
              <App />
            </PlannerProvider>
          </SetupProvider>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  </React.StrictMode>
);
