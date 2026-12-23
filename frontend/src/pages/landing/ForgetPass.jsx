import { Link } from "react-router-dom";
import { LockKeyhole, ArrowLeft } from "lucide-react";
import Logo from "../../components/ui/Logo";
import { usePageTitle } from "../../components/hooks/usePageTitle";

const ForgotPasswordPage = () => {
  usePageTitle("Recuperar senha");
  return (
    <main className="relative grid min-h-dvh place-items-center bg-violet-50/30 p-4">
      <Link to="/" className="absolute left-6 top-6"><Logo /></Link>
      <section className="w-full max-w-lg rounded-2xl border border-violet-100 bg-white p-7 text-center shadow-sm sm:p-10">
        <div className="mx-auto grid size-14 place-items-center rounded-xl bg-violet-50 text-violet-700"><LockKeyhole className="size-6" /></div>
        <h1 className="mt-4 text-xl font-bold text-blue-950">Recuperação de senha</h1>
        <p className="mt-3 text-sm leading-6 text-slate-500">O envio de códigos de recuperação por e-mail ainda está sendo configurado. Nenhuma mensagem foi enviada e nenhuma senha foi alterada.</p>
        <Link to="/login" className="mt-6 inline-flex items-center gap-2 rounded-lg bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-violet-700"><ArrowLeft className="size-4" /> Voltar ao login</Link>
      </section>
    </main>
  );
};
export default ForgotPasswordPage;
