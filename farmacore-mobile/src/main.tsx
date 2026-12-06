import React from "react";
import ReactDOM from "react-dom/client";
import "@ionic/react/css/core.css";
import "@ionic/react/css/normalize.css";
import "@ionic/react/css/structure.css";
import "@ionic/react/css/typography.css";
import "bootstrap/dist/css/bootstrap.min.css";
import "./theme/variables.css";
import { setupIonicReact } from "@ionic/react";
import App from "./App";

setupIonicReact();

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
