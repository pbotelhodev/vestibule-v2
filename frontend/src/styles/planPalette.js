// Common plan identity: Free violet, Pro blue, Premium teal.
export const planPalette = Object.freeze({
  free: { accent: "#7C3AED", strong: "#6D28D9", text: "text-violet-700", primary: "text-violet-600", background: "bg-violet-600", soft: "bg-violet-100", active: "bg-violet-50", border: "border-violet-100", hover: "hover:text-violet-700" },
  pro: { accent: "#2563EB", strong: "#1D4ED8", text: "text-blue-700", primary: "text-blue-600", background: "bg-blue-600", soft: "bg-blue-100", active: "bg-blue-50", border: "border-blue-100", hover: "hover:text-blue-700" },
  premium: { accent: "#14B8A6", strong: "#0F766E", text: "text-teal-700", primary: "text-teal-700", background: "bg-linear-to-r from-teal-800 via-cyan-600 to-emerald-500", soft: "bg-teal-100", active: "bg-teal-50", border: "border-teal-100", hover: "hover:text-teal-700" },
});
export const getPlanPalette = plan => planPalette[String(plan ?? "free").toLowerCase()] ?? planPalette.free;
