import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./styles/index.css";
import App from "./App.tsx";
import { registerAllWebMcpTools } from "./app/webmcp";

// Expose read-only tools to browser AI agents (WebMCP).
// No-op in browsers without the API; tools are stateless, so no tab needs to be open.
registerAllWebMcpTools();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
