/* eslint-disable no-unused-vars */
import { useEffect, useId, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { getPlanPalette } from "../../../styles/planPalette";
import { logoutStudent } from "../../../services/authServices";
import MediaImage from "../../ui/MediaImage";
import {palettes} from "../../../services/institutionBrandPalette";

import {
  BarChart3,
  BookOpenCheck,
  LayoutDashboard,
  HelpCircle,
  LogOut,
  Menu,
  Notebook,
  Trophy,
  UserRound,
  X,
} from "lucide-react";

import IconLogo from "../../../assets/vestibule-icon.png";
import IconLogoPro from "../../../assets/vestibule-icon-blue.png";
import IconPremium from "../../../assets/vestibule-icon-green.png";

// Configurações dos planos
const planConfig = {
  free: {
    name: "Plano Free",
    rank: 1,
    iconLogo: IconLogo,

    text: "text-violet-600",
    hover: "hover:text-violet-600",
    border: "border-violet-100",
    badge: "border-violet-100 bg-violet-50",
  },

  pro: {
    name: "Plano Pro",
    rank: 2,
    iconLogo: IconLogoPro,

    text: "text-blue-700",
    hover: "hover:text-blue-700",
    border: "border-blue-100",
    badge: "border-blue-100 bg-blue-50",
  },

  premium: {
    name: "Plano Premium",
    rank: 3,
    iconLogo: IconPremium,

    text: "text-teal-700",
    hover: "hover:text-teal-700",
    border: "border-teal-100",
    badge:
      "border-teal-200 bg-linear-to-br from-teal-50 via-cyan-50 to-emerald-50",
  },
};

// Gradiente Premium
const premiumTextGradient =
  "bg-linear-to-r from-teal-800 via-cyan-600 to-emerald-500 bg-clip-text text-transparent";

// Páginas
const navItems = [
  {
    label: "Painel",
    path: "/student/dashboard",
    Icon: LayoutDashboard,
    minPlan: 1,
  },
  {
    label: "Simulados",
    path: "/student/simulados",
    Icon: BookOpenCheck,
    minPlan: 1,
  },
  {
    label: "Desempenho",
    path: "/student/desempenho",
    Icon: BarChart3,
    minPlan: 1,
  },
  {
    label: "Ranking",
    path: "/student/ranking",
    Icon: Trophy,
    minPlan: 1,
  },
  {
    label: "Redação",
    path: "/student/redação",
    Icon: Notebook,
    minPlan: 3,
  },
  {
    label: "Meu perfil",
    path: "/student/perfil",
    Icon: UserRound,
    minPlan: 1,
  },
  {label:"Ajuda",path:"/ajuda/guias",Icon:HelpCircle,minPlan:1},
];

const PanelAside = ({ student }) => {
  const [isOpen, setIsOpen] = useState(false);

  const navigate = useNavigate();
  useEffect(() => {
    if (!isOpen) return;
    const desktop=window.matchMedia("(min-width: 768px)");
    const closeOnDesktop=()=>{if(desktop.matches)setIsOpen(false);};
    const closeOnEscape=e=>{if(e.key==="Escape")setIsOpen(false);};
    desktop.addEventListener("change",closeOnDesktop);
    window.addEventListener("keydown",closeOnEscape);
    closeOnDesktop();
    return()=>{desktop.removeEventListener("change",closeOnDesktop);window.removeEventListener("keydown",closeOnEscape);};
  },[isOpen]);
  const gradientId = `premium-aside-${useId().replace(/:/g, "")}`;

  const planKey = student?.planActive?.toLowerCase() ?? "free";
  const currentPlan = planConfig[planKey] ? planKey : "free";
  const theme = { ...planConfig[currentPlan], ...getPlanPalette(currentPlan) };

  const branding=student?.institutionBranding;
  const brand=branding?(palettes[branding.color]??palettes.teal):null;
  const isPremium = currentPlan === "premium"&&!brand;

  const visibleNavItems = navItems.filter((item) => theme.rank >= item.minPlan);

  const openAside = () => setIsOpen(true);
  const closeAside = () => setIsOpen(false);

  const handleExitUser = async () => {
    closeAside();
    try { await logoutStudent(); } catch (error) { console.error("Erro ao encerrar sessão", error); }
    navigate("/login", { replace: true });
  };

  return (
    <>
      {/* Gradiente Premium */}
      {isPremium && (
        <svg
          aria-hidden="true"
          focusable="false"
          className="pointer-events-none absolute size-0"
        >
          <defs>
            <linearGradient
              id={gradientId}
              x1="0"
              y1="0"
              x2="24"
              y2="24"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#115E59" />
              <stop offset="50%" stopColor="#14B8A6" />
              <stop offset="100%" stopColor="#10B981" />
            </linearGradient>
          </defs>
        </svg>
      )}

      {/* Botão para abrir no celular */}
      <button
        type="button"
        onClick={openAside}
        aria-label="Abrir menu lateral"
        aria-expanded={isOpen}
        aria-controls="student-sidebar"
        className={[
          "fixed top-4 left-4 z-40 grid size-11 cursor-pointer place-items-center rounded-xl border bg-white shadow-sm transition-colors md:hidden",
          theme.border,
          theme.text,
          isOpen ? "hidden" : "",
        ].join(" ")}
      >
        <Menu className="size-5" />
      </button>

      {/* Fundo escurecido no celular */}
      {isOpen && (
        <button
          type="button"
          onClick={closeAside}
          aria-label="Fechar menu lateral"
          className="fixed inset-0 z-40 bg-slate-950/30 backdrop-blur-sm md:hidden"
        />
      )}

      {/* Sidebar */}
      <aside
        id="student-sidebar"
        className={[
          "fixed inset-y-0 left-0 z-50 flex w-20 flex-col overflow-hidden border-r bg-white shadow-sm",
          "transition-transform duration-300 ease-in-out",
          theme.border,
          isOpen ? "visible translate-x-0" : "invisible -translate-x-full",
          "md:visible md:translate-x-0",
        ].join(" ")}
      >
        {/* Cabeçalho */}
        <header className="relative flex h-18 shrink-0 items-center justify-center border-b border-slate-100">
          {branding?<div className="grid size-12 place-items-center overflow-hidden rounded-xl border" style={{borderColor:brand.border,background:brand.light}} title={branding.name}>{branding.logoUrl?<MediaImage src={branding.logoUrl} alt={branding.name} className="size-10 object-contain" loading="eager" fallback={<span className="text-sm font-bold" style={{color:brand.primary}}>{branding.name?.slice(0,2).toUpperCase()}</span>}/>:<span className="text-sm font-bold" style={{color:brand.primary}}>{branding.name?.slice(0,2).toUpperCase()}</span>}</div>:<img src={theme.iconLogo} alt="Vestibule" className="size-9 object-contain"/>}

          {/* Botão para fechar no celular */}
          <button
            type="button"
            onClick={closeAside}
            aria-label="Fechar menu lateral"
            className="absolute top-1 right-1 grid size-5 cursor-pointer place-items-center rounded-md text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 md:hidden"
          >
            <X className="size-3.5" />
          </button>
        </header>

        {/* Navegação */}
        <nav
          aria-label="Navegação do estudante"
          className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto overflow-x-hidden px-1.5 pt-4"
        >
          {visibleNavItems.map(({ label, path, Icon }) => (
            <NavLink
              key={path}
              to={path}
              title={label}
              aria-label={label}
              onClick={closeAside}
              style={({isActive})=>brand&&isActive?{backgroundColor:brand.light,color:brand.primary}:undefined}
              className={({ isActive }) =>
                [
                  "flex h-15 w-full shrink-0 flex-col items-center justify-center gap-1 rounded-xl px-0.5 transition-colors duration-200",
                  isActive
                    ? `${theme.active} ${theme.text}`
                    : `text-slate-400 hover:bg-slate-50 ${theme.hover}`,
                  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current",
                ].join(" ")
              }
            >
              {({ isActive }) => (
                <>
                  <Icon
                    className="size-5 shrink-0"
                    stroke={
                      isActive && isPremium
                        ? `url(#${gradientId})`
                        : "currentColor"
                    }
                    strokeWidth={isActive ? 2.3 : 2}
                  />

                  <span
                    className={[
                      "w-full truncate text-center text-[9px] font-semibold leading-tight",
                      isActive && isPremium ? premiumTextGradient : "",
                    ].join(" ")}
                  >
                    {label}
                  </span>
                </>
              )}
            </NavLink>
          ))}
        </nav>

        {/* Assinatura e saída */}
        <div className="shrink-0 space-y-2 border-slate-100 px-1.5 pt-3 pb-4">
         
          <button
            type="button"
            onClick={handleExitUser}
            title="Sair"
            aria-label="Sair"
            className="flex h-12 w-full cursor-pointer items-center justify-center rounded-xl text-slate-400 transition-colors duration-200 hover:bg-red-50 hover:text-red-500"
          >
            <LogOut className="size-5" />
          </button>
        </div>
      </aside>
    </>
  );
};

export default PanelAside;
