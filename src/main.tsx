import React from "react";
import ReactDOM from "react-dom/client";
import "./index.css";
import { initTheme } from "./services/theme";
import App from "./App.tsx";

initTheme();
ReactDOM.createRoot(document.getElementById("root")!).render(<App />);
