// Same identity and motion as the first-paint loader in index.html.
// Inline mode leaves the surrounding page and dialogs interactive.
export default function Loading({ inline = false, compact = false, label = "Carregando conteúdo", className = "" }) {
  return (
    <div
      data-loading-kind="brand"
      role="status"
      aria-live="polite"
      aria-label={label}
      aria-busy="true"
      className={(inline
        ? "flex w-full min-w-0 flex-col items-center justify-center rounded-xl bg-white/45 backdrop-blur-sm " +
          (compact ? "min-h-16 gap-2 py-3" : "min-h-32 gap-3 px-4 py-6")
        : "fixed inset-0 z-9999 grid min-h-dvh w-full place-items-center overflow-hidden vestibule-loading-glass") + " " + className}
    >
      <div className="flex max-w-full flex-col items-center gap-3" aria-hidden="true">
        <img src="/boot-logo.png" alt="" width="148" height="24" className={(compact ? "w-24" : inline ? "w-32" : "w-[148px]") + " h-auto max-w-full object-contain"} />
        <div className="vestibule-boot-track" />
      </div>
      <span className={inline?"text-center text-[11px] font-medium text-slate-500":"sr-only"}>{label}</span>
    </div>
  );
}
