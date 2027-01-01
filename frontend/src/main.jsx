import { StrictMode } from "react";
import BootHandoff from "./components/ui/BootHandoff";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App.jsx";
import PublicSeo from "./components/ui/PublicSeo.jsx";
import CookiePreferences from "./components/ui/CookiePreferences.jsx";
import "./styles/global.css";
import { publicAliasCanonicalUrl,institutionLoginCanonicalUrl } from "./services/institutionHost.js";

const canonicalUrl=publicAliasCanonicalUrl(window.location.href);
if(canonicalUrl){
  window.location.replace(canonicalUrl);
}else{
const tenantLogin=institutionLoginCanonicalUrl(window.location.href);
if(tenantLogin){const url=new URL(tenantLogin);window.history.replaceState(window.history.state,"",url.pathname+url.search+url.hash);}
createRoot(document.getElementById("root")).render(
  <StrictMode>
    <BrowserRouter>
      <BootHandoff />
      <App />
      <PublicSeo />
      <CookiePreferences />
    </BrowserRouter>
  </StrictMode>,
);

}
