/* Imports Tools */
import { ArrowLeft, Eye, EyeOff } from "lucide-react";
import { useState, useEffect } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { usePageTitle } from "../../components/hooks/usePageTitle";

/* imports components */
import Loading from "../../components/ui/Loading";
import Alert from "../../components/ui/Alert";

/* import assets */
import Logo from "../../components/ui/Logo";
import dashboardPreview from "../../assets/dashboard-desktop.png";

/* Imports services */
import { loginStudent } from "../../services/authServices";
import { postAuthDestination, shouldPreserveCheckout } from "../../services/checkout";

const LoginPage = () => {
  /* Navigate */
  const navigate = useNavigate();
  const location = useLocation();

  /* States */
  const [showPassword, setShowPassword] = useState(false);
  const [alertData, setAlertData] = useState(location.state?.alert ?? null);
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState(location.state?.email ?? "");
  const [password, setPassword] = useState("");

  /* Functions */
  const handleLogin = async (event) => {
    event.preventDefault();
    if (loading) return;
    setLoading(true);
    setAlertData(null);
    try {
      await loginStudent({ email, password });
      const from = location.state?.from;
      navigate(postAuthDestination(from), { replace: true });
    } catch (error) {
      setAlertData({ type: "error", title: "Não foi possível entrar", message: error.response?.data?.message ?? "Verifique sua conexão e tente novamente." });
    } finally { setLoading(false); }
  };

  /* Hooks */
  usePageTitle("Entrar");

  /* Effects */
  useEffect(() => {
    document.title = "Entrar | Vestibule";
  }, []);

  return (
    <div>
      {loading && <Loading />}

      {alertData && (
        <Alert data={alertData} onClose={() => setAlertData(null)} />
      )}

      <main className="relative isolate min-h-dvh overflow-x-hidden bg-white px-4 py-4 sm:px-6 lg:px-8 xl:h-dvh xl:overflow-hidden 2xl:px-10">
        {/* Background */}
        <div className="pointer-events-none fixed inset-0 z-0 h-dvh overflow-hidden bg-white">
          <div className="absolute inset-0 bg-[linear-gradient(rgba(15,23,42,0.035)_1px,transparent_1px),linear-gradient(90deg,rgba(15,23,42,0.035)_1px,transparent_1px)] bg-size-[32px_32px] sm:bg-size-[36px_36px] 2xl:bg-size-[40px_40px]" />

          <div className="absolute -top-24 -right-16 size-56 animate-[floatSoft_10s_ease-in-out_infinite] rounded-full border border-blue-200/50 bg-blue-100/60 shadow-[0_30px_120px_rgba(59,130,246,0.18)] sm:right-8 sm:size-72 xl:size-80 2xl:size-96" />

          <div className="absolute -bottom-24 -left-16 size-52 animate-[floatReverse_11s_ease-in-out_infinite] rounded-full border border-amber-200/70 bg-amber-100/70 shadow-[0_30px_120px_rgba(245,158,11,0.18)] sm:left-8 sm:size-64 xl:size-72 2xl:size-88" />

          <div className="absolute top-40 left-1/2 hidden size-2 animate-[dotFloat_5s_ease-in-out_infinite] rounded-full bg-violet-500/50 md:block" />

          <div className="absolute right-1/3 bottom-40 hidden size-2 animate-[dotFloat_6s_ease-in-out_infinite_reverse] rounded-full bg-blue-500/40 md:block" />
        </div>

        {/* Área central */}
        <section className="relative z-10 grid min-h-[calc(100dvh-32px)] place-items-center xl:h-[calc(100dvh-32px)] xl:min-h-0">
          <div className="mx-auto grid w-full max-w-6xl items-center gap-8 xl:grid-cols-[0.95fr_1.05fr] 2xl:max-w-360 2xl:grid-cols-[1fr_1.05fr] 2xl:gap-12">
            {/* Esquerda */}
            <div className="hidden min-w-0 w-full flex-col items-start justify-center xl:flex">
              <button
                type="button"
                onClick={() => window.history.state?.idx > 0 ? navigate(-1) : navigate("/")}
                className="mb-7 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-600 transition hover:border-violet-200 hover:text-violet-700"
              >
                <ArrowLeft className="size-4" />
                Voltar
              </button>
              <div className="max-w-xl">
                <h1 className="text-4xl font-extrabold leading-[1.12] tracking-tight text-slate-950 2xl:text-5xl">
                  Continue de onde <span className="text-violet-700">você parou.</span>
                </h1>
                <p className="mt-4 max-w-lg text-base leading-7 text-slate-600">
                  Acompanhe seus resultados, encontre seu próximo simulado e estude com mais direção.
                </p>
              </div>
              <figure className="mt-7 w-full max-w-xl 2xl:max-w-2xl">
                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white p-2 shadow-xl shadow-violet-950/10">
                  <img src={dashboardPreview} alt="Painel do Vestibule com desempenho, metas e simulados" className="block aspect-video w-full rounded-xl border border-slate-100 object-cover" />
                </div>
              </figure>
            </div>
            {/* Direita */}
            <div className="mx-auto flex w-full max-w-md flex-col justify-center rounded-3xl border border-slate-200 bg-white/90 p-5 shadow-2xl shadow-violet-950/10 backdrop-blur-xl sm:p-6 lg:max-w-xl lg:p-7 xl:max-w-xl xl:p-6 2xl:max-w-2xl 2xl:p-9">
              {/* Topo mobile/tablet */}
              <div
                onClick={() => navigate("/")}
                className="cursor-pointer flex items-center justify-between gap-4 xl:hidden"
              >
                <Logo />

                <button
                  type="button"
                  onClick={() => navigate(-1)}
                  className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-500 shadow-sm transition hover:-translate-x-0.5 hover:border-violet-200 hover:bg-violet-50 hover:text-violet-600 hover:shadow-md"
                >
                  <ArrowLeft className="size-4" />
                  Voltar
                </button>
              </div>

              {/* Logo desktop */}
              <div
                onClick={() => navigate("/")}
                className="cursor-pointer hidden xl:block 2xl:mb-8"
              >
                <Logo />
              </div>

              <div>
                <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-slate-950 2xl:text-3xl">
                  Entre na sua conta.
                </h1>

                <p className="mt-2 text-sm leading-6 text-slate-500 2xl:max-w-xl 2xl:text-base 2xl:leading-7">
                  Acesse seus simulados, desempenho por matéria e trilhas de
                  estudo personalizadas.
                </p>
              </div>

              <form
                onSubmit={handleLogin}
                className="mt-5 grid gap-3.5 2xl:mt-6 2xl:gap-4"
              >
                {/* Email */}
                <div>
                  <label className="text-sm font-bold text-slate-700">
                    E-mail
                  </label>

                  <input
                    type="email"
                    required autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="joao@email.com"
                    className="mt-1.5 w-full rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-violet-300 focus:ring-4 focus:ring-violet-100 2xl:py-3"
                  />
                </div>

                {/* Senha */}
                <div>
                  <div className="flex items-center justify-between gap-4">
                    <label className="text-sm font-bold text-slate-700">
                      Senha
                    </label>

                    <Link
                      to="/credenciais/recuperar"
                      className="text-xs font-bold text-violet-600 transition hover:text-violet-700"
                    >
                      Esqueci minha senha
                    </Link>
                  </div>

                  <div className="relative mt-1.5">
                    <input
                      type={showPassword ? "text" : "password"}
                      required autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-2.5 pr-12 text-sm text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-violet-300 focus:ring-4 focus:ring-violet-100 2xl:py-3"
                    />

                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute cursor-pointer top-1/2 right-4 -translate-y-1/2 text-slate-400 transition hover:text-violet-600"
                      aria-label={
                        showPassword ? "Ocultar senha" : "Mostrar senha"
                      }
                    >
                      {showPassword ? (
                        <EyeOff className="size-4" />
                      ) : (
                        <Eye className="size-4" />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit" disabled={loading}
                  className="group relative cursor-pointer overflow-hidden rounded-2xl bg-violet-900 px-5 py-3 text-sm font-extrabold text-white shadow-sm transition hover:-translate-y-0.5 hover:bg-linear-to-r hover:from-violet-600 hover:via-purple-500 hover:to-blue-600 hover:shadow-xl 2xl:py-3.5"
                >
                  <span className="relative z-10">Entrar na plataforma</span>

                  <span className="absolute inset-y-0 -left-12 w-10 rotate-12 bg-white/40 blur-sm transition-all duration-700 group-hover:left-[120%]" />
                </button>

                <button
                  type="button"
                  disabled title="Login com Google indisponível"
                  className="flex cursor-not-allowed opacity-60 items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-3 text-sm font-extrabold text-slate-700 shadow-sm transition hover:-translate-y-0.5 hover:border-violet-200 hover:bg-slate-50 hover:text-violet-600 hover:shadow-md 2xl:py-3.5"
                >
                  <span className="grid size-5 place-items-center rounded-full border border-slate-200 text-xs font-extrabold text-blue-600">
                    G
                  </span>
                  Entrar com Google
                </button>
              </form>

              <p className="mt-4 text-center text-sm text-slate-500 2xl:mt-5">
                Ainda não tem conta?{" "}
                <Link
                  to="/signup"
                  state={{ infosLogin: { email }, from: shouldPreserveCheckout(location.state?.from) ? location.state.from : undefined }}
                  className="font-extrabold text-violet-600 transition hover:text-violet-700"
                >
                  Criar conta
                </Link>
              </p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
};

export default LoginPage;
