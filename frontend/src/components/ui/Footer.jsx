/* eslint-disable no-unused-vars */
import { Instagram, Linkedin, Mail } from "lucide-react";
import { Link } from "react-router-dom";
/* Component */
import Logo from "./Logo";
import { openCookiePreferences } from "../../services/cookieConsent";

const footerColumns = [
  {
    title: "Plataforma",
    links: [
      { label: "Início", href: "/" },
      { label: "Planos", href: "/planos" },
    ],
  },
  {
    title: "Para instituições",
    links: [
      { label: "Instituições", href: "/enterprise" },
      { label: "Plataforma e benefícios", href: "/enterprise#plataforma" },
      { label: "Avaliações", href: "/enterprise#avaliacoes" },
      { label: "Implantação", href: "/enterprise#implantacao" },
      { label: "Valores e proposta", href: "/enterprise#precos" },
      { label: "Portal da instituição", href: "/instituicao/login" },
      { label: "Falar com especialista", href: "/contato" },
    ],
  },
  {
    title: "Conta",
    links: [
      { label: "Entrar", href: "/login" },
      { label: "Criar conta", href: "/signup" },
      { label: "Recuperar senha", href: "/credenciais/recuperar" },
      { label: "Portal do aluno", href: "/portal" },
    ],
  },
  {
    title: "Empresa",
    links: [
      { label: "Sobre", href: "/sobre" },
      { label: "Seja um divulgador", href: "/divulgadores" },
      { label: "Contato", href: "/contato" },
      { label: "Anuncie conosco", href: "/anunciar" },
      { label: "Aprenda a usar", href: "/ajuda/guias" },
      { label: "Ajuda", href: "/ajuda" },
      { label: "Dúvidas frequentes", href: "/#perguntas" },
      { label: "Termos e privacidade", href: "/termos-e-privacidade" },
    ],
  },
];

const socialLinks = [
  {
    label: "Instagram",
    href: "https://www.instagram.com/ppdbotelho_/",
    icon: Instagram,
  },
  {
    label: "LinkedIn",
    href: "https://www.linkedin.com/in/pbotelhodev/",
    icon: Linkedin,
  },
  {
    label: "Email",
    href: "/contato",
    icon: Mail,
  },
];

const Footer = () => {
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-12 lg:max-w-5xl xl:max-w-6xl xl:py-12 2xl:max-w-360 2xl:px-8 2xl:py-16">
        <div className="grid gap-10 lg:grid-cols-[0.9fr_1.7fr] lg:items-start xl:gap-12 2xl:grid-cols-[0.85fr_1.85fr] 2xl:gap-16">
          {/* Marca */}
          <div className="flex flex-col items-center text-center lg:items-start lg:text-left">
            <Logo variant="teal" />

            <p className="mt-5 max-w-sm text-sm leading-6 text-slate-500 2xl:max-w-md 2xl:text-base 2xl:leading-7">
              Simulados online, acompanhamento de desempenho e ferramentas de estudo para alunos, escolas e cursinhos.
            </p>

            <div className="mt-6 flex items-center justify-center gap-3 lg:justify-start">
              {socialLinks.map(({ label, href, icon: Icon }) => (
                <SocialButton key={label} href={href} label={label}>
                  <Icon className="size-4" />
                </SocialButton>
              ))}
            </div>
          </div>

          {/* Colunas */}
          <div className="min-w-0">
            <div className="grid grid-cols-2 items-start gap-x-3 gap-y-5 sm:gap-x-5 lg:grid-cols-4 lg:gap-6 xl:gap-5 2xl:gap-8">
              {footerColumns.map((column) => (
                <FooterColumn
                  key={column.title}
                  title={column.title}
                  links={column.links}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Direitos */}
        <div className="mt-10 flex flex-col items-center gap-3 border-t border-slate-200 pt-6 text-center text-sm text-slate-500 sm:flex-row sm:justify-between sm:text-left xl:mt-9 2xl:mt-12 2xl:pt-7">
          <p>© {year} Vestibule. Todos os direitos reservados.</p>

          <button type="button" onClick={openCookiePreferences} className="inline-flex min-h-9 items-center rounded-lg px-2 font-semibold text-teal-800 transition hover:bg-teal-50 hover:underline focus-visible:outline-2 focus-visible:outline-teal-600">Preferências de cookies</button>
          <Link to="/staff/login" className="inline-flex min-h-9 items-center rounded-lg px-2 font-semibold text-teal-800 transition hover:bg-teal-50 hover:underline focus-visible:outline-2 focus-visible:outline-teal-600">Área do colaborador</Link>

          <p>
            Desenvolvido com tecnologia de ponta por{" "}
            <a
              href="https://smarttex.com.br"
              target="_blank"
              rel="noopener noreferrer"
              className="font-bold text-teal-700 transition hover:text-teal-800"
            >
              Smarttex
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
};

const FooterColumn = ({ title, links }) => {
  return (
    <div className="min-w-0 rounded-2xl border border-slate-100 bg-white p-3 sm:p-5 shadow-sm lg:border-none lg:p-0 lg:shadow-none">
      <h3 className="text-sm font-extrabold tracking-tight text-slate-950">
        {title}
      </h3>

      <ul className="mt-4 space-y-3 xl:space-y-2.5 2xl:space-y-3">
        {links.map((link) => (
          <li key={link.label}>
            <Link
              to={link.href}
              className="
                group inline-flex min-w-0 max-w-full items-start wrap-break-word gap-1.5 text-xs font-medium leading-5 text-slate-500 sm:text-sm lg:items-start
                transition-all duration-300 hover:translate-x-1 hover:text-teal-700
              "
            >
              <span aria-hidden="true" className="mt-1.5 hidden size-1.5 shrink-0 rounded-full bg-teal-300 opacity-0 transition-all duration-300 group-hover:opacity-100 lg:block" />
              <span className="min-w-0 wrap-break-word">{link.label}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
};

const SocialButton = ({ href, label, children }) => {
  const internal = href.startsWith("/");
  const Component = internal ? Link : "a";
  return (
    <Component
      {...(internal ? { to: href } : { href })}
      target={href.startsWith("https://") ? "_blank" : undefined}
      rel={href.startsWith("https://") ? "noopener noreferrer" : undefined}
      aria-label={label}
      className="
        group relative flex size-10 items-center justify-center overflow-hidden rounded-2xl
        border border-slate-200 bg-white text-slate-500 shadow-sm transition-all duration-300
        hover:-translate-y-0.5 hover:border-teal-200 hover:bg-linear-to-br
        hover:from-teal-50 hover:via-white hover:to-cyan-50
        hover:text-teal-700 hover:shadow-md
        2xl:size-11
      "
    >
      <span className="relative z-10 transition-transform duration-300 group-hover:scale-110">
        {children}
      </span>

      <span
        className="
          absolute inset-y-0 -left-10 w-8 rotate-12 bg-white/70 blur-sm
          transition-all duration-700 group-hover:left-[120%]
        "
      />
    </Component>
  );
};

export default Footer;
