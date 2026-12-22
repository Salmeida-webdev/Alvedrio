import React from "react";
import { createRoot } from "react-dom/client";
import "@fontsource-variable/literata";
import "@fontsource-variable/public-sans";
import "../app/globals.css";
import App from "../app/page";
createRoot(document.getElementById("root")!).render(<App />);
