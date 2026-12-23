import {
  ArrowLeft,
  BookOpenCheck,
  CheckCircle2,
  ChevronRight,
  Clock3,
  Flag,
  Lightbulb,
  LockKeyhole,
  RotateCcw,
  Target,
  TrendingUp,
  XCircle,
} from "lucide-react";

const StudentSimulationResultContent = () => {
  return (
    <section className="mx-auto flex w-full max-w-450 flex-col gap-4 px-3 py-3 sm:gap-5 sm:px-5 sm:py-4 lg:px-6 lg:py-5 2xl:gap-6 2xl:px-8 2xl:py-6 min-[1920px]:max-w-480 min-[1920px]:px-10">
      {/* CABEÇALHO */}
      <header className="rounded-xl border border-slate-200 bg-white px-4 py-4 sm:px-6 sm:py-5 lg:px-8">
        <div className="flex flex-col gap-5 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex min-w-0 items-start gap-3 sm:items-center">
            {/* TODO: LOGIC — Navegar de volta para simulados */}
            <button
              type="button"
              aria-label="Voltar para simulados"
              className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-lg border border-slate-200 text-slate-600 transition-colors hover:bg-slate-50 hover:text-violet-700"
            >
              <ArrowLeft className="size-5" strokeWidth={1.8} />
            </button>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                {/* TODO: DATA — Título do simulado */}
                <h1 className="text-lg font-bold tracking-tight text-blue-950 sm:text-xl 2xl:text-2xl">
                  Resultado · Nome do simulado
                </h1>

                {/* TODO: PLAN — Cor e nome do plano */}
                <span className="rounded-md border border-violet-200 bg-violet-50 px-2.5 py-1 text-[11px] font-semibold text-violet-700">
                  Plano Pro
                </span>
              </div>

              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-slate-500 sm:text-sm">
                {/* TODO: DATA — Matéria */}
                <span>Matéria</span>

                <span className="size-1 rounded-full bg-slate-300" />

                {/* TODO: DATA — Quantidade de questões */}
                <span>— questões</span>

                <span className="size-1 rounded-full bg-slate-300" />

                {/* TODO: DATA — Data de finalização */}
                <span>Finalizado em —</span>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            {/* TODO: LOGIC / PLAN — Permissão para refazer simulado */}
            <button
              type="button"
              className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
            >
              <RotateCcw className="size-4" strokeWidth={1.8} />
              Refazer simulado
            </button>

            {/* TODO: LOGIC — Navegação */}
            <button
              type="button"
              className="inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg bg-violet-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-violet-800"
            >
              Ver simulados
              <ChevronRight className="size-4" />
            </button>
          </div>
        </div>
      </header>

      {/* RESULTADO PRINCIPAL */}
      <div className="grid items-stretch gap-4 lg:grid-cols-[minmax(0,1fr)_19rem] xl:grid-cols-[minmax(0,1fr)_21rem] 2xl:grid-cols-[minmax(0,1fr)_25rem]">
        <main className="min-w-0 rounded-xl border border-slate-200 bg-white p-4 sm:p-6 lg:p-7 2xl:p-8">
          <div className="grid gap-6 md:grid-cols-[13rem_minmax(0,1fr)] xl:grid-cols-[14rem_minmax(0,1fr)] 2xl:grid-cols-[16rem_minmax(0,1fr)]">
            {/* APROVEITAMENTO */}
            <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-50 p-5 text-center">
              <div className="grid size-32 place-items-center rounded-full border-8 border-violet-100 bg-white sm:size-36">
                <div>
                  {/* TODO: DATA — Percentual real */}
                  <strong className="block text-4xl font-bold tracking-tight text-violet-700">
                    —%
                  </strong>

                  <span className="mt-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Aproveitamento
                  </span>
                </div>
              </div>

              {/* TODO: DATA — Largura da barra proporcional ao percentual */}
              <div className="mt-5 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                <div className="h-full w-0 rounded-full bg-violet-600" />
              </div>

              {/* TODO: LOGIC — Situação conforme desempenho */}
              <span className="mt-4 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600">
                <TrendingUp className="size-4" />
                Aguardando resultado
              </span>
            </div>

            {/* RESUMO */}
            <div className="flex min-w-0 flex-col justify-between gap-5">
              <div>
                <span className="inline-flex items-center gap-2 rounded-md border border-violet-100 bg-violet-50 px-3 py-1.5 text-xs font-semibold text-violet-700">
                  <BookOpenCheck className="size-4" />
                  Simulado concluído
                </span>

                {/* TODO: DATA — Acertos e total de questões */}
                <h2 className="mt-4 text-2xl font-bold tracking-tight text-blue-950 sm:text-3xl 2xl:text-4xl">
                  Você acertou — de — questões.
                </h2>

                {/* TODO: LOGIC — Mensagem conforme desempenho */}
                <p className="mt-3 max-w-2xl text-sm leading-7 text-slate-500 2xl:text-base">
                  Confira seu desempenho, identifique os assuntos que precisam
                  de atenção e revise as questões do simulado.
                </p>
              </div>

              {/* INDICADORES */}
              <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                  <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                    <Target className="size-4" />
                    Pontuação
                  </div>

                  {/* TODO: DATA — Pontuação calculada pelo backend */}
                  <strong className="mt-2 block text-2xl font-bold text-blue-950">
                    —
                  </strong>
                </div>

                <div className="rounded-lg border border-emerald-100 bg-emerald-50 p-3.5">
                  <div className="flex items-center gap-2 text-xs font-medium text-emerald-700">
                    <CheckCircle2 className="size-4" />
                    Acertos
                  </div>

                  {/* TODO: DATA — Quantidade de acertos */}
                  <strong className="mt-2 block text-2xl font-bold text-emerald-700">
                    —
                  </strong>
                </div>

                <div className="rounded-lg border border-rose-100 bg-rose-50 p-3.5">
                  <div className="flex items-center gap-2 text-xs font-medium text-rose-700">
                    <XCircle className="size-4" />
                    Erros
                  </div>

                  {/* TODO: DATA — Quantidade de erros */}
                  <strong className="mt-2 block text-2xl font-bold text-rose-700">
                    —
                  </strong>
                </div>

                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                  <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                    <Clock3 className="size-4" />
                    Tempo
                  </div>

                  {/* TODO: DATA — Tempo gasto na prova */}
                  <strong className="mt-2 block text-xl font-bold text-blue-950">
                    --:--:--
                  </strong>
                </div>
              </div>
            </div>
          </div>
        </main>

        {/* FOCO DE REVISÃO */}
        {/* TODO: PLAN — Exibir conforme acesso do estudante */}
        <aside className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 2xl:p-7">
          <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Análise de desempenho
              </span>

              <h3 className="mt-1 text-lg font-bold text-blue-950">
                Foco de revisão
              </h3>
            </div>

            <div className="grid size-10 place-items-center rounded-lg border border-violet-100 bg-violet-50 text-violet-700">
              <Lightbulb className="size-5" strokeWidth={1.8} />
            </div>
          </div>

          <p className="mt-4 text-sm leading-6 text-slate-500">
            Os assuntos com menor aproveitamento aparecerão nesta área.
          </p>

          {/* TODO: DATA / LOGIC — Renderizar assuntos mais fracos */}
          <div className="mt-5 rounded-lg border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center">
            <Lightbulb className="mx-auto size-5 text-slate-400" />
            <p className="mt-2 text-sm font-medium text-slate-600">
              Assuntos para revisar
            </p>
            <p className="mt-1 text-xs leading-5 text-slate-400">
              Aguardando dados da correção.
            </p>
          </div>

          {/* TODO: PLAN — No Free, substituir este bloco por publicidade,
              se essa regra comercial for mantida. */}
        </aside>
      </div>

      {/* DESEMPENHO POR ASSUNTO */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6 lg:p-8">
        <div className="flex flex-col gap-3 border-b border-slate-100 pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Desempenho
            </span>

            <h2 className="mt-1 text-xl font-bold text-blue-950">
              Resultado por assunto
            </h2>

            <p className="mt-2 text-sm leading-6 text-slate-500">
              Identifique seus pontos fortes e os conteúdos que precisam de mais
              atenção.
            </p>
          </div>

          {/* TODO: PLAN — Controle de acesso ao detalhamento */}
          <span className="inline-flex w-fit items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-500">
            <LockKeyhole className="size-4" />
            Disponibilidade conforme plano
          </span>
        </div>

        {/* TODO: DATA / LOGIC — Substituir pelo map de desempenho por assunto */}
        <div className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 px-5 py-8 text-center md:col-span-2 xl:col-span-3">
            <Target className="mx-auto size-6 text-slate-400" />
            <h3 className="mt-3 text-sm font-semibold text-slate-700">
              Desempenho por assunto
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              Os resultados serão exibidos após a correção.
            </p>
          </div>
        </div>
      </section>

      {/* QUESTÕES PARA REVISÃO */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6 lg:p-8">
        <div className="flex flex-col gap-4 border-b border-slate-100 pb-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Revisão
            </span>

            <h2 className="mt-1 text-xl font-bold text-blue-950">
              Questões para revisão
            </h2>

            <p className="mt-2 text-sm leading-6 text-slate-500">
              Consulte suas respostas e compare com o gabarito.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {/* TODO: DATA — Quantidade de erros */}
            <span className="inline-flex items-center gap-2 rounded-md border border-rose-100 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
              <XCircle className="size-4" />— erros
            </span>

            {/* TODO: DATA / PLAN — Quantidade marcada para revisão */}
            <span className="inline-flex items-center gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-700">
              <Flag className="size-4" />— marcadas
            </span>
          </div>
        </div>

        {/* TODO: DATA / LOGIC — Renderizar questões incorretas */}
        <div className="mt-5 grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {/* MODELO VISUAL — Substituir pelos dados da questão */}
          <article className="rounded-lg border border-slate-200 bg-slate-50 p-4 sm:p-5">
            <div className="flex flex-wrap items-center gap-2">
              {/* TODO: DATA — Número da questão */}
              <span className="grid size-8 place-items-center rounded-lg bg-rose-100 text-xs font-bold text-rose-700">
                —
              </span>

              {/* TODO: DATA — Assunto */}
              <span className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600">
                Assunto
              </span>

              {/* TODO: LOGIC — Exibir somente se marcada */}
              <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-1 text-[11px] font-medium text-amber-700">
                <Flag className="size-3" />
                Revisão
              </span>
            </div>

            {/* TODO: DATA — Enunciado da questão */}
            <p className="mt-4 text-sm font-medium leading-6 text-slate-700">
              O enunciado da questão aparecerá aqui após a correção.
            </p>

            <div className="mt-5 space-y-3">
              <div className="rounded-lg border border-slate-200 bg-white p-3.5">
                <span className="text-xs font-semibold text-slate-500">
                  Sua resposta
                </span>

                {/* TODO: DATA — Texto da alternativa escolhida */}
                <p className="mt-1.5 text-sm font-medium leading-6 text-slate-700">
                  Aguardando resposta
                </p>
              </div>

              <div className="rounded-lg border border-emerald-100 bg-emerald-50 p-3.5">
                <span className="text-xs font-semibold text-emerald-700">
                  Resposta correta
                </span>

                {/* TODO: DATA — Alternativa correta recebida do backend */}
                <p className="mt-1.5 text-sm font-medium leading-6 text-emerald-800">
                  Aguardando gabarito
                </p>
              </div>
            </div>
          </article>
        </div>
      </section>

      {/* RECOMENDAÇÕES INTELIGENTES */}
      {/* TODO: PLAN — Recurso planejado para Premium */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6 lg:p-8">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3">
            <div className="grid size-11 shrink-0 place-items-center rounded-lg border border-violet-100 bg-violet-50 text-violet-700">
              <Lightbulb className="size-5" strokeWidth={1.8} />
            </div>

            <div>
              <h2 className="text-lg font-bold text-blue-950 sm:text-xl">
                Recomendações inteligentes
              </h2>

              <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-500">
                Área reservada para futuras recomendações personalizadas com
                base no desempenho do estudante.
              </p>
            </div>
          </div>

          <span className="inline-flex w-fit items-center gap-2 rounded-md border border-violet-200 bg-violet-50 px-3 py-2 text-xs font-semibold text-violet-700">
            <LockKeyhole className="size-4" />
            Recurso planejado · Premium
          </span>
        </div>

        {/* TODO: DATA / LOGIC — Implementar somente quando o recurso existir */}
      </section>
    </section>
  );
};

export default StudentSimulationResultContent;
