import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.jsx";
import Hero from "./Hero.jsx";
import LocomotiveScroll from "locomotive-scroll";
import "locomotive-scroll/dist/locomotive-scroll.css";
import "@fortawesome/fontawesome-free/css/all.min.css";
import Onboarding from "./Pages/Onboarding.jsx";
const scroll = new LocomotiveScroll();

createRoot(document.getElementById("root")).render(
  <StrictMode>
    {/* <Onboarding /> */}
    <App />
    {/* <Hero /> */}
  </StrictMode>,
);
