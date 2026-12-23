import api from "../api";

export const planRank = { free: 1, pro: 2, premium: 3 };

export const planThemes = {
  free: {
    name: "Free", color: "#7C3AED", dark: "#6D28D9", tint: "#F5F3FF", border: "#DDD6FE",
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
  if (seconds > 0 && seconds < 60) return "< 1 min";
  const minutes = Math.floor(Math.max(0, seconds) / 60);
  return minutes >= 60 ? `${Math.floor(minutes / 60)}h ${minutes % 60}min` : `${minutes}min`;
};

export const formatDate = (value) => {
  if (!value) return "Data indisponível";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Data indisponível" : date.toLocaleDateString("pt-BR");
};
