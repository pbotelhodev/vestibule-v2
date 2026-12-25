// Tema da resolução de simulados
export const planTheme = {
  free: {
    name: "Free",
    badge: "bg-violet-50 text-violet-700 border-violet-100",
    softBadge: "bg-violet-50 text-violet-600",
    imageBadge: "bg-violet-50 text-violet-700",
    iconBox: "bg-violet-50 text-violet-600",
    title: "text-blue-950",
    mutedIcon: "text-violet-600",
    backButton:
      "hover:border-violet-100 hover:bg-violet-50 hover:text-violet-600",
    timerBox: "border-violet-100 bg-violet-50 text-violet-700",
    timerIcon: "text-violet-600",
    button:
      "bg-violet-600 text-white hover:bg-violet-700 focus-visible:ring-violet-200",
    lightButton:
      "border-violet-100 bg-white text-violet-700 hover:bg-violet-50",
    activeQuestion:
      "border-violet-500 bg-violet-600 text-white shadow-violet-200",
    answeredQuestion:
      "border-violet-100 bg-violet-50 text-violet-700 hover:border-violet-200",
    reviewQuestion:
      "border-amber-200 bg-amber-50 text-amber-700 hover:border-amber-300",
    selectedAlternative:
      "border-violet-400 bg-violet-50 shadow-sm ring-4 ring-violet-100",
    selectedLetter: "bg-violet-600 text-white",
    selectedCheck: "text-violet-700",
    hoverAlternative: "hover:border-violet-200 hover:bg-violet-50/40",
    progress: "bg-violet-600",
  },

  pro: {
    name: "Pro",
    badge: "bg-blue-50 text-blue-700 border-blue-100",
    softBadge: "bg-blue-50 text-blue-600",
    imageBadge: "bg-blue-50 text-blue-700",
    iconBox: "bg-blue-50 text-blue-600",
    title: "text-blue-950",
    mutedIcon: "text-blue-700",
    backButton: "hover:border-blue-100 hover:bg-blue-50 hover:text-blue-700",
    timerBox: "border-blue-100 bg-blue-50 text-blue-700",
    timerIcon: "text-blue-700",
    button:
      "bg-blue-600 text-white hover:bg-blue-700 focus-visible:ring-blue-200",
    lightButton: "border-blue-100 bg-white text-blue-700 hover:bg-blue-50",
    activeQuestion: "border-blue-500 bg-blue-600 text-white shadow-blue-200",
    answeredQuestion:
      "border-blue-100 bg-blue-50 text-blue-700 hover:border-blue-200",
    reviewQuestion:
      "border-amber-200 bg-amber-50 text-amber-700 hover:border-amber-300",
    selectedAlternative:
      "border-blue-400 bg-blue-50 shadow-sm ring-4 ring-blue-100",
    selectedLetter: "bg-blue-600 text-white",
    selectedCheck: "text-blue-700",
    hoverAlternative: "hover:border-blue-200 hover:bg-blue-50/40",
    progress: "bg-blue-600",
  },

  premium: {
    name: "Premium",
    badge: "bg-teal-50 text-teal-800 border-teal-200",
    softBadge: "bg-cyan-50 text-teal-700",
    imageBadge: "bg-emerald-50 text-teal-800",
    iconBox: "bg-teal-50 text-teal-700",
    title: "text-blue-950",
    mutedIcon: "text-teal-700",
    backButton: "hover:border-teal-200 hover:bg-teal-50 hover:text-teal-800",
    timerBox: "border-teal-200 bg-teal-50 text-teal-800",
    timerIcon: "text-teal-700",

    button:
      "bg-linear-to-r from-[#087E76] to-[#087985] text-white hover:brightness-95 focus-visible:ring-teal-200",

    lightButton: "border-teal-200 bg-white text-teal-800 hover:bg-teal-50",

    activeQuestion:
      "border-teal-600 bg-linear-to-r from-[#087E76] to-[#087985] text-white shadow-teal-200",

    answeredQuestion:
      "border-teal-200 bg-teal-50 text-teal-800 hover:border-teal-300",

    reviewQuestion:
      "border-amber-200 bg-amber-50 text-amber-700 hover:border-amber-300",

    selectedAlternative:
      "border-teal-400 bg-teal-50 shadow-sm ring-4 ring-teal-100",

    selectedLetter:
      "bg-linear-to-r from-[#087E76] to-[#087985] text-white",

    selectedCheck: "text-teal-700",

    hoverAlternative: "hover:border-teal-200 hover:bg-teal-50/50",

    progress: "bg-linear-to-r from-[#087E76] to-[#087985]",
  },
};

// Tema da página de resultados
export const planThemeResult = {
  free: {
    name: "Free",
    title: "text-blue-950",
    badge: "border-violet-100 bg-violet-50 text-violet-700",
    iconBox: "border-violet-100 bg-violet-50 text-violet-600",
    iconText: "text-violet-700",
    gradientIcon: false,
    softBox: "border-violet-100 bg-violet-50",
    progress: "bg-violet-600",
    button: "text-white bg-violet-600 shadow-violet-600/25",
    lightButton: "border-violet-100 bg-white text-violet-700 bg-violet-50",
    accentText: "text-violet-600",
    backButton: "border-violet-200 bg-violet-50 text-violet-700",
  },

  pro: {
    name: "Pro",
    title: "text-blue-950",
    badge: "border-blue-100 bg-blue-50 text-blue-700",
    iconBox: "border-blue-100 bg-blue-50 text-blue-700",
    iconText: "text-blue-700",
    gradientIcon: false,
    softBox: "border-blue-100 bg-blue-50",
    progress: "bg-blue-600",
    button: "text-white bg-blue-600 shadow-blue-600/25",
    lightButton: "border-blue-100 bg-blue-50 text-blue-700",
    accentText: "text-blue-700",
    backButton: "border-blue-200 bg-blue-50 text-blue-800",
  },

  premium: {
    name: "Premium",
    title: "text-blue-950",

    badge: "border-teal-200 bg-teal-50 text-teal-800",

    iconBox:
      "border-teal-200 bg-white text-teal-700 shadow-sm shadow-teal-950/5",

    iconText: "text-teal-700",
    gradientIcon: true,

    softBox:
      "border-teal-200 bg-linear-to-br from-teal-50 via-cyan-50 to-emerald-50",

    progress: "bg-linear-to-r from-[#087E76] to-[#087985]",

    button:
      "text-white bg-linear-to-r from-[#087E76] to-[#087985] shadow-teal-700/25 hover:brightness-95",

    lightButton:
      "border-teal-200 bg-white text-teal-800 hover:bg-teal-50 shadow-teal-950/10",

    accentText:
      "bg-linear-to-r from-[#087E76] to-[#087985] bg-clip-text text-transparent",

    backButton:
      "border-teal-200 bg-white text-teal-800 shadow-teal-950/10 hover:bg-teal-50",
  },
};

// Tema da barra lateral
export const planThemesAside = {
  free: {
    active: "bg-violet-600 text-white shadow-violet-950/10",
    hover: "hover:bg-violet-50 hover:text-violet-700",
    iconBox: "border-violet-100 bg-violet-50 text-violet-600",
    avatar: "bg-violet-600 text-white shadow-violet-950/15",
    border: "border-violet-100",
    softBorder: "border-violet-200",
    card: "from-violet-50 via-white to-blue-50",
    text: "text-violet-600",
    textStrong: "text-violet-700",
    button: "bg-violet-600 hover:bg-violet-700",
    mobileButton: "border-violet-100 text-violet-700 hover:bg-violet-50",
    planDot: "bg-violet-600",
    iconText: "text-violet-600",
    gradientIcon: false,
    ring: "ring-violet-100",
  },

  pro: {
    active: "bg-blue-600 text-white shadow-blue-950/10",
    hover: "hover:bg-blue-50 hover:text-blue-700",
    iconBox: "border-blue-100 bg-blue-50 text-blue-700",
    avatar: "bg-blue-600 text-white shadow-blue-950/15",
    border: "border-blue-100",
    softBorder: "border-blue-200",
    card: "from-blue-50 via-white to-sky-50",
    text: "text-blue-700",
    textStrong: "text-blue-800",
    button: "bg-blue-600 hover:bg-blue-700",
    mobileButton: "border-blue-100 text-blue-700 hover:bg-blue-50",
    planDot: "bg-blue-600",
    iconText: "text-blue-700",
    gradientIcon: false,
    ring: "ring-blue-100",
  },

  premium: {
    active:
      "bg-linear-to-r from-[#087E76] to-[#087985] text-white shadow-teal-950/15",

    hover: "hover:bg-teal-50 hover:text-teal-700",

    iconBox:
      "border-teal-200 bg-white text-teal-700 shadow-sm shadow-teal-950/5",

    avatar:
      "bg-linear-to-r from-[#087E76] to-[#087985] text-white shadow-teal-950/20",

    border: "border-teal-100",
    softBorder: "border-teal-200",

    card: "from-teal-50 via-cyan-50 to-emerald-50",

    text: "bg-linear-to-r from-[#087E76] to-[#087985] bg-clip-text text-transparent",

    textStrong:
      "bg-linear-to-r from-[#087E76] to-[#087985] bg-clip-text text-transparent",

    button:
      "bg-linear-to-r from-[#087E76] to-[#087985] hover:shadow-teal-700/25",

    mobileButton: "border-teal-200 text-teal-700 hover:bg-teal-50",

    planDot: "bg-linear-to-r from-[#087E76] to-[#087985]",

    iconText: "text-teal-700",
    gradientIcon: true,
    ring: "ring-teal-100",
  },
};

// Tema da listagem de simulados
export const planThemesSimulation = {
  free: {
    name: "Free",
    accent: "text-violet-700",
    heading: "text-violet-700",
    icon: "text-violet-600",
    iconBox: "border-violet-100 bg-violet-50 text-violet-600",
    badge: "border-violet-200 bg-violet-50 text-violet-700",
    filter: "border-violet-200 bg-violet-50 text-violet-700",
    filterHover: "hover:border-violet-200 hover:text-violet-700",
    focus: "focus-within:border-violet-400 focus-within:ring-violet-100",
    button: "bg-violet-600 text-white hover:bg-violet-700",
    banner: "border-violet-100 bg-violet-50/60",
  },

  pro: {
    name: "Pro",
    accent: "text-blue-700",
    heading: "text-blue-700",
    icon: "text-blue-600",
    iconBox: "border-blue-100 bg-blue-50 text-blue-600",
    badge: "border-blue-200 bg-blue-50 text-blue-700",
    filter: "border-blue-200 bg-blue-50 text-blue-700",
    filterHover: "hover:border-blue-200 hover:text-blue-700",
    focus: "focus-within:border-blue-400 focus-within:ring-blue-100",
    button: "bg-blue-600 text-white hover:bg-blue-700",
    banner: "border-blue-100 bg-blue-50/60",
  },

  premium: {
    name: "Premium",
    accent: "text-teal-700",
    heading:
      "bg-linear-to-r from-[#087E76] to-[#087985] bg-clip-text text-transparent",
    icon: "text-teal-700",
    iconBox: "border-teal-200 bg-teal-50 text-teal-700",
    badge: "border-teal-200 bg-teal-50 text-teal-800",
    filter: "border-teal-200 bg-teal-50 text-teal-800",
    filterHover: "hover:border-teal-200 hover:text-teal-700",
    focus: "focus-within:border-teal-400 focus-within:ring-teal-100",
    button:
      "bg-linear-to-r from-[#087E76] to-[#087985] text-white hover:brightness-95",
    banner:
      "border-teal-100 bg-linear-to-br from-teal-50 via-cyan-50 to-emerald-50",
  },
};

export const simulationTheme = {
  institutional:{
    name:"Institucional", badge:"border-[var(--inst-border)] bg-[var(--inst-light)] text-[var(--inst-dark)]",
    softBadge:"bg-[var(--inst-light)] text-[var(--inst-muted)]", imageBadge:"bg-[var(--inst-light)] text-[var(--inst-dark)]",
    iconBox:"bg-[var(--inst-light)] text-[var(--inst-primary)]",title:"text-slate-900",mutedIcon:"text-[var(--inst-primary)]",
    buttonBack:"hover:border-[var(--inst-border)] hover:bg-[var(--inst-light)] hover:text-[var(--inst-primary)]",
    timerBox:"border-[var(--inst-border)] bg-[var(--inst-light)] text-[var(--inst-dark)]",timerIcon:"text-[var(--inst-primary)]",
    button:"bg-[var(--inst-primary)] text-white hover:bg-[var(--inst-muted)] focus-visible:ring-[var(--inst-border)]",
    lightButton:"border-[var(--inst-border)] bg-white text-[var(--inst-primary)] hover:bg-[var(--inst-light)]",
    activeQuestion:"border-[var(--inst-primary)] bg-[var(--inst-primary)] text-white",
    answeredQuestion:"border-[var(--inst-border)] bg-[var(--inst-light)] text-[var(--inst-dark)]",
    reviewQuestion:"border-amber-200 bg-amber-50 text-amber-700",
    selectedAlternative:"border-[var(--inst-primary)] bg-[var(--inst-light)] shadow-sm ring-4 ring-[var(--inst-border)]",
    selectedLetter:"bg-[var(--inst-primary)] text-white",selectedCheck:"text-[var(--inst-primary)]",
    hoverAlternative:"hover:border-[var(--inst-border)] hover:bg-[var(--inst-light)]",progressBar:"bg-[var(--inst-primary)]"
  },
  free: {
    button: "bg-violet-600 text-white hover:bg-violet-700",
    buttonBack:
      "hover:border-violet-100 hover:bg-violet-50 hover:text-violet-600",
    timerBox: "border-violet-100 bg-violet-50 text-violet-700",
    timerIcon: "text-violet-600",
    badge: "border-violet-100 bg-violet-50 text-violet-700",
    selectedAlternative: "border-violet-400 bg-violet-50",
    selectedLetter: "border-violet-600 bg-violet-600 text-white",
    progressBar: "bg-violet-700",
  },

  pro: {
    button: "bg-blue-700 text-white hover:bg-blue-800",
    buttonBack: "hover:border-blue-100 hover:bg-blue-50 hover:text-blue-600",
    timerBox: "border-blue-100 bg-blue-50 text-blue-700",
    timerIcon: "text-blue-700",
    badge: "border-blue-100 bg-blue-50 text-blue-700",
    selectedAlternative: "border-blue-400 bg-blue-50",
    selectedLetter: "border-blue-700 bg-blue-700 text-white",
    progressBar: "bg-blue-700",
  },

  premium: {
    button:
      "bg-linear-to-r from-[#087E76] to-[#087985] text-white hover:brightness-95",
    buttonBack: "hover:border-teal-100 hover:bg-teal-50 hover:text-teal-600",
    timerBox: "border-teal-200 bg-teal-50 text-teal-800",
    timerIcon: "text-teal-700",
    badge: "border-teal-200 bg-teal-50 text-teal-800",
    selectedAlternative: "border-teal-400 bg-teal-50",
    selectedLetter:
      "border-transparent bg-linear-to-r from-[#087E76] to-[#087985] text-white",
    progressBar: "bg-linear-to-r from-[#087E76] to-[#087985]",
  },
};
