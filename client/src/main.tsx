import { createRoot } from "react-dom/client";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import App from "./App";
import "./index.css";

// Measured, because not every phone browser agrees on what "full height" means.
const measure = () => document.documentElement.style.setProperty("--app-height", `${window.innerHeight}px`);
measure();
window.addEventListener("resize", measure);

createRoot(document.getElementById("root")!).render(
  <BrowserRouter>
    <Routes>
      <Route path="/" element={<App />} />
    </Routes>
  </BrowserRouter>
);
