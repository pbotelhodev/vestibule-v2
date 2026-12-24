import { Link } from "react-router-dom";
import { LockKeyhole, ArrowLeft } from "lucide-react";
import Logo from "../../components/ui/Logo";
import BrandMotionLines from "../../components/ui/BrandMotionLines";
import { usePageTitle } from "../../components/hooks/usePageTitle";

const ForgotPasswordPage = () => {
  usePageTitle("Recuperar senha");
  return (
    <main className="relative isolate grid min-h-dvh place-items-center overflow-hidden bg-[#f7faf9] p-4">
      <BrandMotionLines className="-z-10 opacity-60"/><Link to="/" className="absolute left-6 top-6"><Logo variant="teal" /></Link>
      <section className="student-editorial-header w-full max-w-lg rounded-3xl border p-7 text-center shadow-sm sm:p-10">
        <div className="mx-auto grid size-14 place-items-center rounded-xl bg-white/10 text-[#9DEBDD]"><LockKeyhole className="size-6" /></div>
        <h1 className="mt-4 text-2xl font-bold student-editorial-title">Recuperação de senha</h1>
        <p className="mt-3 text-sm leading-6 student-editorial-copy">A recuperação de senha está indisponível no momento. Nenhuma mensagem foi enviada.</p>
        <Link to="/login" className="mt-6 inline-flex items-center gap-2 rounded-lg bg-[#9DEBDD] px-4 py-2.5 text-sm font-semibold text-[#073D3B] hover:bg-[#BCF5EB]"><ArrowLeft className="size-4" /> Voltar ao login</Link>
      </section>
    </main>
  );
};
export default ForgotPasswordPage;
