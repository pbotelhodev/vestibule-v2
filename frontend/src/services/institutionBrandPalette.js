/** Fixed contrast-safe colors; never accept arbitrary CSS from institutional settings. */
export const palettes = Object.freeze({
  teal: { label: "Turquesa", primary: "#087E76", dark: "#073D3B", light: "#E6F6F3", border: "#C4E7E0", muted: "#127068" },
  blue: { label: "Azul", primary: "#1D4ED8", dark: "#102B5B", light: "#EBF2FF", border: "#C9DBFE", muted: "#2548A3" },
  violet: { label: "Violeta", primary: "#6D28D9", dark: "#322064", light: "#F3EBFF", border: "#E1D1FB", muted: "#5F29A8" },
  emerald: { label: "Verde", primary: "#047857", dark: "#0B4636", light: "#E5F7EE", border: "#BCE7D3", muted: "#166C50" },
  amber: { label: "Âmbar", primary: "#A35B09", dark: "#5A3511", light: "#FFF4DD", border: "#F0D9AE", muted: "#884D0C" },
  indigo: { label: "Índigo", primary: "#4338CA", dark: "#292760", light: "#EEEDFF", border: "#D6D2FA", muted: "#433BA0" },
  cyan: { label: "Ciano", primary: "#0E7490", dark: "#164557", light: "#E5F6FA", border: "#B9E4ED", muted: "#126C83" },
  navy: { label: "Marinho", primary: "#254C80", dark: "#142A49", light: "#EAF0F9", border: "#C9D8EC", muted: "#294F7D" },
  slate: { label: "Grafite", primary: "#475569", dark: "#263443", light: "#EEF2F6", border: "#CFD9E2", muted: "#445466" },
  red: { label: "Vermelho", primary: "#DC2626", dark: "#7F1D1D", light: "#FEF2F2", border: "#FECACA", muted: "#B91C1C" },
  orange: { label: "Laranja", primary: "#C2410C", dark: "#7C2D12", light: "#FFF7ED", border: "#FED7AA", muted: "#9A3412" },
  fuchsia: { label: "Fúcsia", primary: "#A21CAF", dark: "#701A75", light: "#FDF4FF", border: "#F5D0FE", muted: "#86198F" },
  lime: { label: "Lima", primary: "#4D7C0F", dark: "#365314", light: "#F7FEE7", border: "#D9F99D", muted: "#3F6212" },
  sky: { label: "Celeste", primary: "#0369A1", dark: "#0C4A6E", light: "#F0F9FF", border: "#BAE6FD", muted: "#075985" },
  green: { label: "Verde vivo", primary: "#15803D", dark: "#14532D", light: "#F0FDF4", border: "#BBF7D0", muted: "#166534" },
  yellow: { label: "Amarelo vivo", primary: "#806400", dark: "#493900", light: "#FFF9D6", border: "#F2D35A", muted: "#725600", accent: "#FFD400", accentFg: "#332600" },
});
export function themeVariables(color) {
  const p = palettes[color === "rose" ? "fuchsia" : color] ?? palettes.teal;
  const cardGradient=p.accent?"linear-gradient(90deg, "+p.border+", "+p.accent+")":"linear-gradient(90deg, "+p.dark+", "+p.primary+", "+p.muted+")";
  return { "--inst-card-gradient":cardGradient, "--inst-primary": p.primary, "--inst-dark": p.dark, "--inst-light": p.light, "--inst-border": p.border, "--inst-muted": p.muted, "--inst-accent": p.accent ?? p.primary, "--inst-accent-fg": p.accentFg ?? "#FFFFFF" };
}
