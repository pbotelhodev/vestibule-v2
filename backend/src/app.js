const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const app = express();

/* Imports dos Routes */
const simulationRoutes = require("./routes/SimulationsRoutes");
const attemptRoutes = require("./routes/attemptRoute");

/* Origens permitidas */
const allowedOrigins = [
  "https://vestibule.com.br",
  "https://vestibule-two.vercel.app",
  "http://localhost:5173",
  "http://localhost:3000",
  "http://localhost:3333",
  "http://192.168.10.14:5173",
  "http://192.168.1.9:5173",
  "http://192.168.10.12:5173",
];

app.use(helmet());

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error("CORS: origem não permitida"));
      }
    },
    credentials: true,
  }),
);

app.use(express.json());
app.use("/api/auth", require("./routes/AuthRoute"));
app.get("/api/student/results", require("./middlewares/attemptIdentity"), async (req,res,next) => {
  try { res.json({ results: await require("./services/StudentResultsService").getStudentResults(req.user) }); }
  catch (error) { next(error); }
});

app.get("/api/student/ranking", require("./middlewares/attemptIdentity"), async (req,res,next) => {
  try { res.json(await require("./services/studentRanking").getStudentRanking(require("./db/prisma"), req.user)); }
  catch (error) { next(error); }
});

/* Rotas dos simulados */
app.get("/api/simulations/attempt-summary",
  require("./middlewares/attemptIdentity"),
  require("./controllers/attemptController").attemptOverview,
);
app.use("/api/simulations", simulationRoutes);

/* Rotas das tentativas */
app.use("/api/simulations/:publicId/attempts", attemptRoutes);

/* Verificação da API */
app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    service: "Backend vestibule ativo 🟢",
  });
});

app.use((error, req, res, next) => {
  console.error("Erro na API:", error.code || error.name);
  if (res.headersSent) return next(error);
  const status = error.status || 500;
  return res.status(status).json({ error: status === 400 ? "Requisição inválida." : "Não foi possível concluir a operação." });
});

module.exports = app;
