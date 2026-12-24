import { ArrowLeft, FileSearch } from "lucide-react";
import { Link, useOutletContext } from "react-router-dom";

// Estado de página reutilizável para erros, histórico vazio e limites.
const SimulationStateCard = ({
  // eslint-disable-next-line no-unused-vars
  icon: Icon = FileSearch,
  eyebrow = "Simulados",
  title,
  description,
  children,
}) => {
  const { student } = useOutletContext() ?? {};
  const color = { free: { bar: "bg-violet-600", icon: "border-violet-100 bg-violet-50 text-violet-600", text: "text-violet-600", action: "hover:border-violet-200 hover:bg-violet-50 focus-visible:outline-violet-500" }, pro: { bar: "bg-blue-600", icon: "border-blue-100 bg-blue-50 text-blue-600", text: "text-blue-600", action: "hover:border-blue-200 hover:bg-blue-50 focus-visible:outline-blue-500" }, premium: { bar: "bg-linear-to-r from-teal-800 via-cyan-600 to-emerald-500", icon: "border-teal-100 bg-teal-50 text-teal-600", text: "text-teal-600", action: "hover:border-teal-200 hover:bg-teal-50 focus-visible:outline-teal-500" } };
  const theme = color[student?.planActive?.toLowerCase()] ?? color.free;
  return (
  <section className="mx-auto grid w-full max-w-2xl place-items-start px-2 py-4 sm:px-4">
    <div className="student-focus-header relative w-full overflow-hidden rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm sm:p-7">
      <div className={`absolute inset-x-0 top-0 h-1 ${theme.bar}`} />
      <div className={`mx-auto grid size-14 place-items-center rounded-2xl border ${theme.icon}`}>
        <Icon className="size-7" strokeWidth={1.6} aria-hidden="true" />
      </div>
      <p className={`mt-5 text-[11px] font-bold uppercase tracking-widest ${theme.text}`}>{eyebrow}</p>
      <h1 className="mt-2 text-xl font-bold tracking-tight text-blue-950 sm:text-2xl">{title}</h1>
      <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-slate-500">{description}</p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
        <Link to="/student/simulados" className={`inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-blue-950 transition focus-visible:outline-2 ${theme.action}`}>
          <ArrowLeft className="size-4" aria-hidden="true" /> Voltar aos simulados
        </Link>
        {children}
      </div>
    </div>
  </section>
);
};

export default SimulationStateCard;
