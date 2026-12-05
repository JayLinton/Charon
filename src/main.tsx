import ReactDOM from "react-dom/client";
import "./styles/fonts.css";
import "./styles/misans.css";
import "./styles/prototype.css";
import "./styles/app.css";
import App from "./App";

// Keep dropped files from navigating the WebView away from the app.
window.addEventListener("dragover", (event) => {
  if (event.dataTransfer?.types.includes("Files")) event.preventDefault();
});
window.addEventListener("drop", (event) => {
  if (event.dataTransfer?.types.includes("Files")) event.preventDefault();
});

// The prototype provides its own context menus; suppress Chromium's page menu.
window.addEventListener("contextmenu", (event) => {
  const target = event.target as HTMLElement | null;
  if (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target?.isContentEditable
  ) {
    return;
  }
  event.preventDefault();
});

ReactDOM.createRoot(document.getElementById("root")!).render(<App />);
