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
  "http://127.0.0.1:5173",
  "http://[::1]:5173",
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

// Authenticate before the larger, route-specific evidence JSON parser.
app.post("/api/staff/support/:id/refund/submit",require("./middlewares/staffIdentity").staffIdentity,require("./middlewares/staffIdentity").requireStaffRole("ADMIN","SALES"),express.json({limit:"4mb"}));
// Reference images are tightly bounded and require staff authorization before larger parsing.
app.post("/api/staff/simulations",require("./middlewares/staffIdentity").staffIdentity,require("./middlewares/staffIdentity").requireStaffRole("ADMIN","CONTENT"),express.json({limit:"6mb"}));
app.patch("/api/staff/simulations/:id",require("./middlewares/staffIdentity").staffIdentity,require("./middlewares/staffIdentity").requireStaffRole("ADMIN","CONTENT"),express.json({limit:"6mb"}));
app.use(express.json());
app.use("/api/auth", require("./routes/AuthRoute"));
app.use("/api/student/email-change",require("./routes/EmailChangeRoute").student);
app.use("/api/email-change",require("./routes/EmailChangeRoute").publicRoute);
app.use("/api/student/support",require("./routes/StudentSupportRoute"));
app.use("/api/student/attempt-removals",require("./routes/AttemptRemovalRoute").student);
app.use("/api/enterprise", require("./routes/EnterpriseRoute"));
app.use("/api/checkout", require("./routes/CheckoutQuoteRoute"));
// Staff permissions are fetched afresh on every request, never trusted from JWT claims.
app.use("/api/staff-auth", require("./routes/StaffAuthRoute"));
app.use("/api/staff",
  require("./middlewares/staffIdentity").staffIdentity,
  require("./routes/StaffIdentityRoute"),
  require("./routes/StaffManagementRoute"),
  require("./routes/StudentRemovalRoute"),
  require("./routes/PermanentTrashRoute"),
  require("./routes/InstitutionRemovalRoute"),
  require("./routes/StaffCollaboratorMetricsRoute"),
  require("./routes/StaffSupportRoute"),
  require("./routes/StaffInstitutionRoute"),
  require("./routes/StaffInstitutionApprovalRoute"),
  require("./routes/StaffCommissionRoute"),
  require("./routes/StaffFinanceRoute"),
  require("./routes/StaffSimulationRoute"),
  require("./routes/EmailChangeRoute").staff,
  require("./routes/AttemptRemovalRoute").staff
);
app.get("/api/student/results", require("./middlewares/attemptIdentity"), async (req,res,next) => {
  try { res.json({ results: await require("./services/StudentResultsService").getStudentResults(req.user) }); }
  catch (error) { next(error); }
});

app.get("/api/student/ranking", require("./middlewares/attemptIdentity"), async (req,res,next) => {
  try { res.json(await require("./services/studentRanking").getStudentRanking(require("./db/prisma"), req.user)); }
  catch (error) { next(error); }
});

app.get("/api/student/review-queue", require("./middlewares/attemptIdentity"), async (req,res,next) => {
  try { res.json({ questions: await require("./services/reviewQueue").listReviewQueue(require("./db/prisma"), req.user) }); }
  catch (error) { if (error.status) return res.status(error.status).json({ error: error.message }); next(error); }
});
app.patch("/api/student/review-queue/:id", require("./middlewares/attemptIdentity"), async (req,res,next) => {
  try { await require("./services/reviewQueue").markReviewed(require("./db/prisma"), req.user, req.params.id); res.sendStatus(204); }
  catch (error) { if (error.status) return res.status(error.status).json({ error: error.message }); next(error); }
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
