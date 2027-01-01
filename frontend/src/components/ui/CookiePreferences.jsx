import { useEffect, useRef, useState } from "react";
import { useLocation, Link } from "react-router-dom";
import { Cookie, ChevronDown, ChevronUp, X } from "lucide-react";
import { currentTenantCode, mainSiteUrl } from "../../services/institutionHost";
import {
  clearOptionalStorage, readConsent, writeConsent, openCookiePreferences,
  COOKIE_PREFERENCES_EVENT, CONSENT_CHANGED_EVENT
} from "../../services/cookieConsent";
import "./CookiePreferences.css";

const footerRoutes = new Set(["/", "/sobre", "/ajuda", "/contato", "/termos-e-privacidade", "/anunciar", "/divulgadores"]);
export default function CookiePreferences() {
  const location = useLocation();
  const [choice, setChoice] = useState(readConsent);
  const [open, setOpen] = useState(() => !readConsent());
  const [details, setDetails] = useState(false);
  const [optional, setOptional] = useState(() => readConsent() === "functional");
  const [error, setError] = useState(false);
  const heading = useRef(null);
  const opener = useRef(null);
  const tenant = currentTenantCode();
  const hasFooter = !tenant && footerRoutes.has(location.pathname.replace(/\/$/, "") || "/");

  useEffect(() => {
    const refresh = () => {
      const saved = readConsent();
      if (saved !== "functional") clearOptionalStorage();
      setChoice(saved);
    };
    const reopen = () => {
      const saved = readConsent();
      setChoice(saved);
      setOptional(saved === "functional");
      setDetails(true);
      setError(false);
      opener.current = document.activeElement;
      setOpen(true);
      requestAnimationFrame(() => heading.current?.focus());
    };
    refresh();
    window.addEventListener(COOKIE_PREFERENCES_EVENT, reopen);
    window.addEventListener("focus", refresh);
    return () => {
      window.removeEventListener(COOKIE_PREFERENCES_EVENT, reopen);
      window.removeEventListener("focus", refresh);
    };
  }, []);

  function close() {
    setOpen(false);
    setDetails(false);
    opener.current?.focus?.();
  }
  function save(next) {
    const saved = writeConsent(next);
    setChoice(saved);
    window.dispatchEvent(new Event(CONSENT_CHANGED_EVENT));
    if (saved === next) close();
    else {
      // Do not activate optional storage if the preference could not be saved.
      setOptional(false);
      setError(true);
      if (next === "essential") close();
    }
  }
  const termsLink = tenant ? <a href={mainSiteUrl("/termos-e-privacidade#cookies")} target="_blank" rel="noopener noreferrer">Política de privacidade</a>
    : <Link to="/termos-e-privacidade#cookies">Política de privacidade</Link>;

  if (!open) return hasFooter ? null : <button type="button" className="cookie-preferences-trigger" onClick={openCookiePreferences} aria-label="Preferências de cookies"><Cookie size={14} aria-hidden="true"/> Cookies</button>;

  return <section className="cookie-preferences" aria-labelledby="cookie-preferences-title" onKeyDown={event => { if (event.key === "Escape" && choice) close(); }}>
    <div className="cookie-preferences-heading">
      <span className="cookie-preferences-icon"><Cookie size={22} aria-hidden="true"/></span>
      <h2 id="cookie-preferences-title" ref={heading} tabIndex={-1}>Preferências de cookies</h2>
      {choice && <button type="button" className="cookie-preferences-close" aria-label="Fechar preferências sem alterar" onClick={close}><X size={20} aria-hidden="true"/></button>}
    </div>
    <p>Usamos armazenamento essencial para a plataforma funcionar e, com sua permissão, para lembrar preferências de interface. Você pode mudar sua escolha quando quiser.</p>
    <div className="cookie-preferences-links">
      <button type="button" onClick={() => setDetails(value => !value)} aria-expanded={details} aria-controls="cookie-preferences-details">Preferências {details ? <ChevronUp size={15}/> : <ChevronDown size={15}/>}</button>
      {termsLink}
    </div>
    {details && <div id="cookie-preferences-details" className="cookie-preferences-details">
      <div><strong>Essenciais</strong><span className="cookie-essential-badge">Sempre ativos</span><p>Login, proteção de sessão, respostas em andamento, checkout e sua escolha de cookies.</p></div>
      <label><input type="checkbox" checked={optional} onChange={event => setOptional(event.target.checked)} /><span><strong>Funcionais (opcionais)</strong><p>Lembram nesta aba que a animação do cupom já foi exibida, para evitar repetição. Não interferem no desconto ou pagamento.</p></span></label>
      <p>Não usamos cookies de publicidade personalizada ou de análise de navegação.</p>
    </div>}
    {error && <p role="alert">Não foi possível salvar a preferência. Nenhum armazenamento opcional será ativado sem uma escolha salva.</p>}
    <div className="cookie-preferences-actions">
      <button type="button" onClick={() => save("essential")}>Somente essenciais</button>
      <button type="button" onClick={() => save("functional")}>Permitir opcionais</button>
    </div>
    {details && <button type="button" className="cookie-preferences-save" onClick={() => save(optional ? "functional" : "essential")}>Salvar preferências</button>}
  </section>;
}
