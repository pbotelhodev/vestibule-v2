import api from "../api";

export const planRank = { free: 1, pro: 2, premium: 3 };

export const planThemes = {
  free: {
    name: "Free", color: "#7750B5", dark: "#65439D", tint: "#F7F3FC", border: "#DDCFF1",
    text: "text-violet-700", button: "bg-violet-600 hover:bg-violet-700", progress: "bg-violet-600",
  },
  pro: {
    name: "Pro", color: "#2563EB", dark: "#1D4ED8", tint: "#EFF6FF", border: "#DBEAFE",
    text: "text-blue-700", button: "bg-blue-600 hover:bg-blue-700", progress: "bg-blue-600",
  },
  premium: {
    name: "Premium", color: "#14B8A6", dark: "#0F766E", tint: "#F0FDFA", border: "#CCFBF1",
    text: "text-teal-700", button: "bg-teal-700 hover:bg-teal-800", progress: "bg-teal-500",
  },
};

export const getStudentRanking = async () => {
  const { data } = await api.get("/student/ranking");
  return data;
};

export const formatPercent = (value) => value == null || !Number.isFinite(Number(value))
  ? "—" : `${Number(value).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;

export const formatDuration = (value) => {
  const seconds = Number(value);
  if (value == null || !Number.isFinite(seconds)) return "—";
  const total = Math.floor(Math.max(0, seconds));
  const hours = Math.floor(total / 3600), minutes = Math.floor(total / 60) % 60, remainder = total % 60;
  return [hours ? hours + " h" : "", minutes ? minutes + " min" : "", remainder || (!hours && !minutes) ? remainder + " s" : ""].filter(Boolean).join(" ");
};

export const formatDate = (value) => {
  if (!value) return "Data indisponível";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Data indisponível" : date.toLocaleDateString("pt-BR");
};
