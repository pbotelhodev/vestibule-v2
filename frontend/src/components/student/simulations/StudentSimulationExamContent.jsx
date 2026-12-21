import { ArrowLeft, CheckCircle2, Flag, Timer, Play, Send } from "lucide-react";

const StudentSimulationContent = () => {
  return (
    <section className="mx-auto flex w-full max-w-450 flex-col gap-4 px-3 py-3 sm:gap-5 sm:px-5 sm:py-4 md:px-6 lg:px-6 lg:py-5 xl:gap-6 2xl:px-8 2xl:py-6 min-[1920px]:max-w-480 min-[1920px]:px-10">
      {/* Cabeçalho */}
      <header className="rounded-xl border border-slate-200 bg-white px-4 py-4 sm:px-5 lg:px-6 2xl:px-7 2xl:py-5">
        <div className="flex flex-col gap-5 xl:flex-row xl:items-center xl:justify-between 2xl:gap-8">
          {/* Identificação do simulado */}
          <div className="flex min-w-0 items-center gap-3 sm:gap-4">
            {/* TODO: ACTION - Voltar para simulados */}
            {/* TODO: THEME - Botão de voltar */}
            <button
              type="button"
              aria-label="Voltar para simulados"
              className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-lg border border-slate-200 text-slate-500 transition-colors hover:border-violet-100 hover:bg-violet-50 hover:text-violet-600 2xl:size-11"
            >
              <ArrowLeft className="size-5" strokeWidth={1.8} />
            </button>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <h1 className="wrap-break-word text-base font-bold tracking-tight text-blue-950 sm:text-lg 2xl:text-xl min-[1920px]:text-2xl">
                  {/* TODO: DATA - Título do simulado */}
                  Simulado de Matemática
                </h1>

                {/* TODO: THEME - Badge do plano */}
                <span className="shrink-0 rounded-md border border-violet-100 bg-violet-50 px-2.5 py-1 text-[11px] font-semibold text-violet-700 2xl:text-xs">
                  {/* TODO: DATA - Nome do plano */}
                  Plano Free
                </span>
              </div>

              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 2xl:text-sm">
                <span>
                  {/* TODO: DATA - Matéria do simulado */}
                  Matemática
                </span>

                <span className="size-1 rounded-full bg-slate-300" />

                <span>
                  {/* TODO: DATA - Quantidade de questões */}
                  25 questões
                </span>

                <span className="size-1 rounded-full bg-slate-300" />

                <span>
                  {/* TODO: DATA - Duração total */}
                  01:55:30
                </span>
              </div>
            </div>
          </div>

          {/* Indicadores */}
          <div className="grid grid-cols-[1fr_1fr_auto] items-center gap-x-4 gap-y-4 border-t border-slate-100 pt-4 sm:flex sm:flex-wrap sm:gap-5 xl:shrink-0 xl:border-0 xl:pt-0 2xl:gap-6">
            {/* Progresso */}
            <div className="col-span-3 min-w-0 sm:min-w-40 sm:flex-1 xl:w-40 2xl:w-52 min-[1920px]:w-60">
              <div className="mb-2 flex items-center justify-between gap-3 text-xs">
                <span className="font-medium text-slate-500">Progresso</span>

                <span className="font-semibold text-slate-700">
                  {/* TODO: DATA - Percentual de progresso */}
                  0%
                </span>
              </div>

              <div className="h-1.5 overflow-hidden rounded-full bg-slate-100 2xl:h-2">
                {/* TODO: DATA - Largura da barra de progresso */}
                {/* TODO: THEME - Cor da barra de progresso */}
                <div className="h-full w-[0%] rounded-full bg-violet-600" />
              </div>
            </div>

            <div className="hidden h-8 w-px bg-slate-200 lg:block" />

            {/* Respondidas */}
            <div
              title="Questões respondidas"
              className="flex items-center gap-2 text-xs font-medium text-slate-600 sm:text-sm"
            >
              <CheckCircle2
                className="size-4 shrink-0 text-emerald-600"
                strokeWidth={1.8}
              />

              <span className="tabular-nums">
                {/* TODO: DATA - Quantidade respondida e total */}
                0/25
              </span>
            </div>

            {/* Revisão */}
            <div
              title="Questões marcadas para revisão"
              className="flex items-center gap-2 text-xs font-medium text-slate-600 sm:text-sm"
            >
              <Flag
                className="size-4 shrink-0 text-amber-500"
                strokeWidth={1.8}
              />

              <span className="tabular-nums">
                {/* TODO: DATA - Quantidade marcada para revisão */}0
              </span>
            </div>

            {/* Cronômetro */}
            {/* TODO: THEME - Cores do cronômetro */}
            <div className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg border border-violet-100 bg-violet-50 px-3 py-2.5 text-violet-700 sm:px-4 2xl:px-5 2xl:py-3">
              <Timer
                className="size-4 shrink-0 text-violet-600"
                strokeWidth={1.8}
              />

              <span className="text-sm font-semibold tabular-nums 2xl:text-base">
                {/* TODO: DATA - Tempo restante */}
                01:55:30
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* Área central */}
      <main className="mx-auto flex w-full min-w-0 flex-col gap-4 sm:gap-5 md:max-w-3xl lg:max-w-4xl xl:max-w-5xl xl:gap-6 2xl:max-w-6xl min-[1920px]:max-w-7xl">
        {/* Instruções iniciais */}
        {/* TODO: CONDITION - Exibir antes de iniciar o simulado */}
        <section className="rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-4 py-5 sm:px-6 lg:px-8 2xl:px-10 2xl:py-6">
            <h2 className="text-lg font-bold tracking-tight text-blue-950 sm:text-xl 2xl:text-2xl">
              Instruções do simulado
            </h2>

            <p className="mt-1.5 text-sm leading-6 text-slate-500 2xl:text-base">
              Leia as orientações antes de iniciar sua prova.
            </p>
          </div>

          <div className="px-4 py-5 sm:px-6 sm:py-6 lg:px-8 2xl:px-10 2xl:py-8">
            {/* Informações gerais */}
            <dl className="grid grid-cols-2 gap-x-4 gap-y-5 border-b border-slate-200 pb-6 sm:grid-cols-3 sm:gap-6 2xl:pb-8">
              <div>
                <dt className="text-xs font-medium text-slate-500 2xl:text-sm">
                  Total de questões
                </dt>

                <dd className="mt-1.5 text-lg font-semibold text-blue-950 2xl:text-xl">
                  {/* TODO: DATA - Total de questões */}
                  25
                </dd>
              </div>

              <div>
                <dt className="text-xs font-medium text-slate-500 2xl:text-sm">
                  Tempo disponível
                </dt>

                <dd className="mt-1.5 text-lg font-semibold text-blue-950 2xl:text-xl">
                  {/* TODO: DATA - Duração total */}
                  01:55:30
                </dd>
              </div>

              <div className="col-span-2 sm:col-span-1">
                <dt className="text-xs font-medium text-slate-500 2xl:text-sm">
                  Área de conhecimento
                </dt>

                <dd className="mt-1.5 text-lg font-semibold text-blue-950 2xl:text-xl">
                  {/* TODO: DATA - Área de conhecimento */}
                  Matemática
                </dd>
              </div>
            </dl>

            {/* Orientações */}
            <div className="mt-6 2xl:mt-8">
              <h3 className="text-sm font-semibold text-blue-950 2xl:text-base">
                Orientações gerais
              </h3>

              <ol className="mt-4 list-decimal space-y-3 pl-5 text-sm leading-6 text-slate-600 marker:font-semibold marker:text-slate-400 2xl:space-y-4 2xl:text-base 2xl:leading-7">
                <li className="pl-1">
                  Leia atentamente o enunciado de cada questão.
                </li>

                <li className="pl-1">
                  Selecione apenas uma alternativa por questão.
                </li>

                <li className="pl-1">
                  Utilize a opção de revisão para sinalizar questões que deseja
                  conferir posteriormente.
                </li>

                <li className="pl-1">
                  Acompanhe o tempo disponível durante a realização do simulado.
                </li>

                <li className="pl-1">
                  Revise suas respostas antes de finalizar a prova.
                </li>
              </ol>
            </div>
          </div>

          {/* Iniciar simulado */}
          <div className="flex flex-col gap-4 border-t border-slate-200 px-4 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8 2xl:px-10 2xl:py-6">
            <p className="max-w-sm text-xs leading-5 text-slate-500 2xl:text-sm">
              A contagem do tempo começa ao iniciar o simulado.
            </p>

            {/* TODO: ACTION - Iniciar simulado */}
            {/* TODO: THEME - Botão principal */}
            <button
              type="button"
              className="inline-flex w-full shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg bg-violet-600 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-violet-700 sm:w-auto 2xl:px-8 2xl:py-3.5"
            >
              <Play className="size-4" strokeWidth={1.8} />
              Iniciar simulado
            </button>
          </div>
        </section>

        {/* Caderno de prova */}
        {/* TODO: CONDITION - Exibir após iniciar o simulado */}
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          {/* Identificação do caderno */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50/60 px-4 py-4 sm:px-6 lg:px-8 2xl:px-10 2xl:py-5">
            <h2 className="text-sm font-semibold text-blue-950 2xl:text-base">
              Caderno de questões
            </h2>

            <span className="text-xs font-medium text-slate-500 2xl:text-sm">
              {/* TODO: DATA - Total de questões */}
              25 questões
            </span>
          </div>

          {/* Questões */}
          <div className="divide-y divide-slate-200">
            {/* TODO: LOOP - Renderizar todas as questões */}
            <article className="min-w-0 px-4 py-6 sm:px-6 sm:py-8 md:px-8 lg:px-10 lg:py-9 2xl:px-12 2xl:py-10 min-[1920px]:px-14 min-[1920px]:py-12">
              {/* Cabeçalho da questão */}
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
                  <h3 className="text-sm font-bold uppercase tracking-wide text-blue-950 2xl:text-base">
                    {/* TODO: DATA - Número da questão */}
                    Questão 01
                  </h3>

                  <span className="h-4 w-px bg-slate-200" />

                  <span className="text-xs font-medium text-slate-500 2xl:text-sm">
                    {/* TODO: DATA - Matéria da questão */}
                    Matemática
                  </span>

                  {/* TODO: CONDITION - Exibir caso exista tópico */}
                  <span className="text-xs text-slate-400 2xl:text-sm">
                    {/* TODO: DATA - Tópico da questão */}
                    Álgebra
                  </span>
                </div>

                {/* TODO: ACTION - Marcar questão para revisão */}
                {/* TODO: CONDITION - Estilo da questão marcada */}
                <button
                  type="button"
                  className="inline-flex min-h-10 w-fit shrink-0 cursor-pointer items-center gap-2 rounded-md px-2.5 py-2 text-xs font-medium text-slate-500 transition-colors hover:bg-amber-50 hover:text-amber-700 2xl:text-sm"
                >
                  <Flag className="size-4 shrink-0" strokeWidth={1.8} />
                  Marcar para revisar
                </button>
              </div>

              {/* Enunciado */}
              <div className="mt-4 sm:mt-6 2xl:mt-7">
                <p className="whitespace-pre-wrap wrap-break-word text-[15px] leading-7 text-slate-800 sm:text-base sm:leading-8 2xl:text-[17px] 2xl:leading-8 min-[1920px]:text-lg min-[1920px]:leading-9">
                  {/* TODO: DATA - Enunciado da questão */}
                  Enunciado da questão.
                </p>

                {/* TODO: CONDITION - Exibir imagem quando existir */}
                <figure className="my-5 sm:my-7 2xl:my-8">
                  {/* TODO: DATA - URL e descrição da imagem */}
                  {/* 
                  <img
                    src=""
                    alt=""
                    className="mx-auto max-h-72 max-w-full object-contain sm:max-h-96 lg:max-h-112 2xl:max-h-128 min-[1920px]:max-h-144"
                  />
                  */}

                  {/* TODO: CONDITION - Exibir legenda quando existir */}
                  {/*
                  <figcaption className="mt-3 text-center text-xs leading-5 text-slate-500 2xl:text-sm">
                    Legenda da imagem
                  </figcaption>
                  */}
                </figure>
              </div>

              {/* Alternativas */}
              <div className="mt-5 space-y-1 sm:mt-7 sm:space-y-2 2xl:mt-8">
                {/* TODO: LOOP - Renderizar alternativas da questão */}

                {/* TODO: ACTION - Selecionar alternativa */}
                {/* TODO: CONDITION - Estilo da alternativa selecionada */}
                {/* TODO: THEME - Cor da alternativa selecionada */}
                <button
                  type="button"
                  className="group flex min-h-12 w-full cursor-pointer items-start gap-3 rounded-lg border border-transparent px-2 py-3 text-left transition-colors hover:border-slate-200 hover:bg-slate-50 sm:gap-4 sm:px-3 lg:px-4 2xl:gap-5 2xl:py-3.5"
                >
                  <span className="grid size-8 shrink-0 place-items-center rounded-full border border-slate-300 bg-white text-xs font-semibold text-slate-600 transition-colors group-hover:border-slate-400 2xl:size-9 2xl:text-sm">
                    {/* TODO: DATA - Letra da alternativa */}A
                  </span>

                  <span className="min-w-0 flex-1 pt-0.5 2xl:pt-1">
                    {/* TODO: CONDITION - Exibir imagem da alternativa */}
                    {/* TODO: DATA - URL e descrição da imagem */}
                    {/*
                    <img
                      src=""
                      alt=""
                      className="mb-3 max-h-48 max-w-full object-contain sm:max-h-64 2xl:max-h-80"
                    />
                    */}

                    <span className="block whitespace-pre-wrap wrap-break-word text-sm leading-7 text-slate-700 sm:text-[15px] 2xl:text-base 2xl:leading-8 min-[1920px]:text-[17px]">
                      {/* TODO: DATA - Texto da alternativa */}
                      Texto da alternativa.
                    </span>
                  </span>
                </button>
              </div>
            </article>
          </div>

          {/* Finalização */}
          <footer className="border-t border-slate-200 bg-slate-50/60 px-4 py-6 sm:px-6 lg:px-10 2xl:px-12 2xl:py-8 min-[1920px]:px-14">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-base font-semibold text-blue-950 2xl:text-lg">
                  Finalização do simulado
                </h3>

                <p className="mt-1 text-sm leading-6 text-slate-500 2xl:text-base">
                  Confira suas respostas antes de entregar a prova.
                </p>
              </div>

              {/* TODO: ACTION - Finalizar simulado */}
              {/* TODO: THEME - Botão principal */}
              <button
                type="button"
                className="inline-flex w-full shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg bg-violet-600 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-violet-700 sm:w-auto 2xl:px-8 2xl:py-3.5"
              >
                Finalizar simulado
                <Send className="size-4" strokeWidth={1.8} />
              </button>
            </div>
          </footer>
        </section>
      </main>
    </section>
  );
};

export default StudentSimulationContent;
