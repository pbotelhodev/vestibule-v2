import { ArrowLeft, FileSearch } from "lucide-react";
import { Link } from "react-router-dom";

// Estado de página reutilizável para erros, histórico vazio e limites.
const SimulationStateCard = ({
  icon: Icon = FileSearch,
  eyebrow = "Simulados",
  title,
  description,
  children,
}) => (
  <section className="mx-auto grid min-h-[52dvh] w-full max-w-2xl place-items-center px-2 py-6 sm:px-4">
    <div className="relative w-full overflow-hidden rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm sm:p-10">
      <div className="absolute inset-x-0 top-0 h-1 bg-linear-to-r from-violet-600 via-blue-500 to-teal-500" />
      <div className="mx-auto grid size-14 place-items-center rounded-2xl border border-violet-100 bg-violet-50 text-violet-600">
        <Icon className="size-7" strokeWidth={1.6} aria-hidden="true" />
      </div>
      <p className="mt-5 text-[11px] font-bold uppercase tracking-widest text-violet-600">{eyebrow}</p>
      <h1 className="mt-2 text-xl font-bold tracking-tight text-blue-950 sm:text-2xl">{title}</h1>
      <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-slate-500">{description}</p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
        <Link to="/student/simulados" className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-blue-950 transition hover:border-violet-200 hover:bg-violet-50 focus-visible:outline-2 focus-visible:outline-violet-500">
          <ArrowLeft className="size-4" aria-hidden="true" /> Voltar aos simulados
        </Link>
        {children}
      </div>
    </div>
  </section>
);

export default SimulationStateCard;
