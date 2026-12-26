import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App.jsx";
import PublicSeo from "./components/ui/PublicSeo.jsx";
import "./styles/global.css";
import { publicAliasCanonicalUrl } from "./services/institutionHost.js";

const canonicalUrl=publicAliasCanonicalUrl(window.location.href);
if(canonicalUrl){
  window.location.replace(canonicalUrl);
}else{
createRoot(document.getElementById("root")).render(
  <StrictMode>
    <BrowserRouter>
      <App />
      <PublicSeo />
    </BrowserRouter>
  </StrictMode>,
);

}
