import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App";
import "./styles.css";

const rootElement = document.getElementById("root");
if (rootElement === null) {
  throw new Error("index.html has no #root element");
}

ReactDOM.createRoot(rootElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

// ui-ticket-mcp review panel: development only. Vite replaces import.meta.env.DEV with false in the
// production build, so this branch and the panel's chunk are left out of dist/ and of the Docker image.
// The port must match REVIEW_PORT of ui-ticket-mcp in .mcp.json.
const REVIEW_API_URL = "http://localhost:3201/api";
if (import.meta.env.DEV) {
  void import("ui-ticket-panel").then(({ defineReviewPanel }) => {
    defineReviewPanel();
    const panel = document.createElement("review-panel");
    panel.setAttribute("api-url", REVIEW_API_URL);
    document.body.appendChild(panel);
  });
}
