import { planPrice } from "./pricing";
import { checkoutPath } from "./checkout";
import { Crown, Rocket, ShieldCheck } from "lucide-react";

export const userPlansData = [
  {
    name: "Free",
    badge: "Essencial",
    price: planPrice("free"),
    period: "/mês",
    description: "Para testar a plataforma e organizar os primeiros estudos.",
    Icon: Rocket,
    iconClass: "bg-violet-100 text-violet-700",
    badgeClass: "bg-violet-50 text-violet-700",
    priceClass: "text-violet-700",
    buttonLabel: "Começar grátis",
    buttonTo: "/signup",
    buttonClass:
      "border border-slate-200 bg-white text-slate-600 hover:border-violet-200 hover:bg-violet-50 hover:text-violet-700",
    features: [
      "2 tentativas mensais no total",
      "Resumo de desempenho",
      "Treinos por matéria e assunto",
      "Histórico de tentativas e resultados",
      "Perfil e meta de aprovação",
    ],
  },
  {
    name: "Pro",
    badge: "Mais escolhido",
    price: planPrice("pro"),
    period: "/mês",
    description: "Para quem quer acompanhar evolução e estudar com direção.",
    Icon: Crown,
    iconClass: "bg-blue-600 text-white",
    badgeClass: "bg-blue-50 text-blue-700",
    priceClass: "text-blue-700",
    buttonLabel: "Assinar Pro",
    buttonTo: checkoutPath("pro",undefined,undefined,"subscribe"),
    buttonClass:
      "bg-blue-600 text-white shadow-sm shadow-blue-950/10 hover:-translate-y-0.5 hover:bg-blue-600 hover:shadow-xl",
    features: [
      "Simulados distintos ilimitados (sem refazer)",
      "Desempenho por matéria",
      "Análise e evolução da nota TRI estimada (ENEM)",
      "Histórico completo",
      "Comparativo mensal de evolução",
    ],
  },
  {
    name: "Premium",
    badge: "Mais completo",
    price: planPrice("premium"),
    period: "/mês",
    description:
      "Para estudar sem limites, revisar os erros e evoluir com recomendações inteligentes.",
    Icon: ShieldCheck,
    iconClass:
      "bg-teal-100 text-teal-700 ring-1 ring-teal-200 shadow-sm shadow-teal-500/10",
    badgeClass: "bg-teal-50 text-teal-700 ring-1 ring-teal-200",
    priceClass: "text-teal-700",
    buttonLabel: "Assinar Premium",
    buttonTo: checkoutPath("premium",undefined,undefined,"subscribe"),
    buttonClass:
      "bg-teal-700 text-white shadow-sm shadow-teal-950/10 hover:-translate-y-0.5 hover:bg-teal-600 hover:shadow-xl hover:shadow-teal-950/15",
    features: [
      "Tudo do Pro",
      "Refazer simulados sem limite",
      "Relatórios avançados de evolução",
      "Recomendações inteligentes de estudo",
      "Prática diária de redação: temas, editor e histórico",
    ],
  },
];
