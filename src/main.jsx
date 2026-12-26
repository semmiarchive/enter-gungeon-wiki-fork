import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.jsx";
import { ArtMotionProvider } from "./media/accessibleArt.jsx";
import "./styles.css";
import "./field-guide.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <ArtMotionProvider><App /></ArtMotionProvider>
  </React.StrictMode>
);