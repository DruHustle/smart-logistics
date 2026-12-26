import { openSharedDemoAddress } from "./lib/open-demo";
import { captureResetToken } from "./lib/recovery";
openSharedDemoAddress();
captureResetToken();
window.addEventListener("hashchange", captureResetToken);
import { createRoot } from "react-dom/client";
import App from "./App";
import "./opening.css";
import "./index.css";

createRoot(document.getElementById("root")!).render(<App />);
