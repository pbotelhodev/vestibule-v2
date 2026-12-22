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
    badge: "bg-teal-50 text-teal-700 border-teal-100",
    softBadge: "bg-teal-50 text-teal-600",
    imageBadge: "bg-teal-50 text-teal-700",
    iconBox: "bg-teal-50 text-teal-600",
    title: "text-blue-950",
    mutedIcon: "text-teal-700",
    backButton: "hover:border-teal-100 hover:bg-teal-50 hover:text-teal-700",
    timerBox: "border-teal-100 bg-teal-50 text-teal-700",
    timerIcon: "text-teal-700",
    button:
      "bg-teal-600 text-white hover:bg-teal-700 focus-visible:ring-teal-200",
    lightButton: "border-teal-100 bg-white text-teal-700 hover:bg-teal-50",
    activeQuestion: "border-teal-500 bg-teal-600 text-white shadow-teal-200",
    answeredQuestion:
      "border-teal-100 bg-teal-50 text-teal-700 hover:border-teal-200",
    reviewQuestion:
      "border-amber-200 bg-amber-50 text-amber-700 hover:border-amber-300",
    selectedAlternative:
      "border-teal-400 bg-teal-50 shadow-sm ring-4 ring-teal-100",
    selectedLetter: "bg-teal-600 text-white",
    selectedCheck: "text-teal-700",
    hoverAlternative: "hover:border-teal-200 hover:bg-teal-50/40",
    progress: "bg-teal-600",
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
      "bg-linear-to-r from-teal-800 via-cyan-600 to-emerald-500 text-white hover:opacity-90 focus-visible:ring-teal-200",

    lightButton: "border-teal-200 bg-white text-teal-800 hover:bg-teal-50",

    activeQuestion:
      "border-teal-600 bg-linear-to-r from-teal-800 via-cyan-600 to-emerald-500 text-white shadow-teal-200",

    answeredQuestion:
      "border-teal-200 bg-teal-50 text-teal-800 hover:border-teal-300",

    reviewQuestion:
      "border-amber-200 bg-amber-50 text-amber-700 hover:border-amber-300",

    selectedAlternative:
      "border-teal-400 bg-teal-50 shadow-sm ring-4 ring-teal-100",

    selectedLetter:
      "bg-linear-to-r from-teal-800 via-cyan-600 to-emerald-500 text-white",

    selectedCheck: "text-teal-700",

    hoverAlternative: "hover:border-teal-200 hover:bg-teal-50/50",

    progress: "bg-linear-to-r from-teal-800 via-cyan-600 to-emerald-500",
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
    badge: "border-teal-100 bg-teal-50 text-teal-700",
    iconBox: "border-teal-100 bg-teal-50 text-teal-700",
    iconText: "text-teal-700",
    gradientIcon: false,
    softBox: "border-teal-100 bg-teal-50",
    progress: "bg-teal-600",
    button: "text-white bg-teal-600 shadow-teal-600/25",
    lightButton: "border-teal-100 bg-teal-50 text-teal-700",
    accentText: "text-teal-700",
    backButton: "border-teal-200 bg-teal-50 text-teal-800",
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

    progress: "bg-linear-to-r from-teal-800 via-cyan-600 to-emerald-500",

    button:
      "text-white bg-linear-to-r from-teal-800 via-cyan-600 to-emerald-500 shadow-teal-700/25 hover:opacity-90",

    lightButton:
      "border-teal-200 bg-white text-teal-800 hover:bg-teal-50 shadow-teal-950/10",

    accentText:
      "bg-linear-to-r from-teal-800 via-cyan-600 to-emerald-500 bg-clip-text text-transparent",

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
    active: "bg-teal-600 text-white shadow-teal-950/10",
    hover: "hover:bg-teal-50 hover:text-teal-700",
    iconBox: "border-teal-100 bg-teal-50 text-teal-700",
    avatar: "bg-teal-600 text-white shadow-teal-950/15",
    border: "border-teal-100",
    softBorder: "border-teal-200",
    card: "from-teal-50 via-white to-cyan-50",
    text: "text-teal-700",
    textStrong: "text-teal-800",
    button: "bg-teal-600 hover:bg-teal-700",
    mobileButton: "border-teal-100 text-teal-700 hover:bg-teal-50",
    planDot: "bg-teal-600",
    iconText: "text-teal-700",
    gradientIcon: false,
    ring: "ring-teal-100",
  },

  premium: {
    active:
      "bg-linear-to-r from-teal-800 via-cyan-600 to-emerald-500 text-white shadow-teal-950/15",

    hover: "hover:bg-teal-50 hover:text-teal-700",

    iconBox:
      "border-teal-200 bg-white text-teal-700 shadow-sm shadow-teal-950/5",

    avatar:
      "bg-linear-to-r from-teal-800 via-cyan-600 to-emerald-500 text-white shadow-teal-950/20",

    border: "border-teal-100",
    softBorder: "border-teal-200",

    card: "from-teal-50 via-cyan-50 to-emerald-50",

    text: "bg-linear-to-r from-teal-800 via-cyan-600 to-emerald-500 bg-clip-text text-transparent",

    textStrong:
      "bg-linear-to-r from-teal-800 via-cyan-600 to-emerald-500 bg-clip-text text-transparent",

    button:
      "bg-linear-to-r from-teal-800 via-cyan-600 to-emerald-500 hover:shadow-teal-700/25",

    mobileButton: "border-teal-200 text-teal-700 hover:bg-teal-50",

    planDot: "bg-linear-to-r from-teal-800 via-cyan-600 to-emerald-500",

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
    accent: "text-teal-700",
    heading: "text-teal-700",
    icon: "text-teal-600",
    iconBox: "border-teal-100 bg-teal-50 text-teal-600",
    badge: "border-teal-200 bg-teal-50 text-teal-700",
    filter: "border-teal-200 bg-teal-50 text-teal-700",
    filterHover: "hover:border-teal-200 hover:text-teal-700",
    focus: "focus-within:border-teal-400 focus-within:ring-teal-100",
    button: "bg-teal-600 text-white hover:bg-teal-700",
    banner: "border-teal-100 bg-teal-50/60",
  },

  premium: {
    name: "Premium",
    accent: "text-teal-700",
    heading:
      "bg-linear-to-r from-teal-800 via-cyan-600 to-emerald-500 bg-clip-text text-transparent",
    icon: "text-teal-700",
    iconBox: "border-teal-200 bg-teal-50 text-teal-700",
    badge: "border-teal-200 bg-teal-50 text-teal-800",
    filter: "border-teal-200 bg-teal-50 text-teal-800",
    filterHover: "hover:border-teal-200 hover:text-teal-700",
    focus: "focus-within:border-teal-400 focus-within:ring-teal-100",
    button:
      "bg-linear-to-r from-teal-800 via-cyan-600 to-emerald-500 text-white hover:opacity-90",
    banner:
      "border-teal-100 bg-linear-to-br from-teal-50 via-cyan-50 to-emerald-50",
  },
};

export const simulationTheme = {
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
      "bg-linear-to-r from-teal-800 via-cyan-600 to-emerald-500 text-white hover:opacity-90",
    buttonBack: "hover:border-teal-100 hover:bg-teal-50 hover:text-teal-600",
    timerBox: "border-teal-200 bg-teal-50 text-teal-800",
    timerIcon: "text-teal-700",
    badge: "border-teal-200 bg-teal-50 text-teal-800",
    selectedAlternative: "border-teal-400 bg-teal-50",
    selectedLetter:
      "border-transparent bg-linear-to-r from-teal-600 via-cyan-600 to-emerald-400 text-white",
    progressBar: "bg-linear-to-r from-teal-600 via-cyan-600 to-emerald-400",
  },
};
