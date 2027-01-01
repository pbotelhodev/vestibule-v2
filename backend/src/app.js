const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const app = express();
const {tenantFromOrigin,publicTenant,publicTenantLogo}=require("./services/institutionHost");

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
      if (!origin || allowedOrigins.includes(origin) || tenantFromOrigin(origin)) {
        callback(null, true);
      } else {
        callback(new Error("CORS: origem não permitida"));
      }
    },
    credentials: true,
  }),
);

// Only a single valid institutional host label is accepted; identity remains token and DB based.
app.use((req,res,next)=>{ req.tenantCode=tenantFromOrigin(req.get("origin")); next(); });
app.get("/api/tenant/:code",require("express-rate-limit").rateLimit({windowMs:60_000,limit:120,standardHeaders:"draft-7",legacyHeaders:false}),async(req,res,next)=>{
 try{res.set("Cache-Control","no-store");const code=String(req.params.code).toLowerCase();if(req.tenantCode&&req.tenantCode!==code)return res.status(404).json({message:"Instituição indisponível."});const tenant=await publicTenant(require("./db/prisma"),code);if(!tenant)return res.status(404).json({message:"Instituição indisponível."});return res.json(tenant);}catch(e){next(e);}
});
app.get("/api/tenant/:code/logo",require("express-rate-limit").rateLimit({windowMs:60_000,limit:120,standardHeaders:"draft-7",legacyHeaders:false}),async(req,res,next)=>{
 try{const code=String(req.params.code).toLowerCase();if(req.tenantCode&&req.tenantCode!==code)return res.sendStatus(404);const data=await publicTenantLogo(require("./db/prisma"),code);if(!data)return res.sendStatus(404);res.set("Cache-Control","no-store");res.set("Cross-Origin-Resource-Policy","cross-origin");res.set("Content-Type",data.mime);res.set("Content-Disposition","inline");res.set("X-Content-Type-Options","nosniff");res.end(data.buffer);}catch(e){next(e);}
});
app.use((req,res,next)=>{if(!req.tenantCode&&/^\/api\/(?:institution(?:-auth)?|school-student|student\/school)(?:\/|$)/.test(req.path))return res.status(403).json({message:"Acesse pelo endereço da sua instituição."});next();});
app.use((req,res,next)=>{if(req.tenantCode&&/^\/api\/staff(?:-auth)?(?:\/|$)/.test(req.path))return res.status(403).json({message:"Utilize o domínio principal da Vestibule para acesso da equipe."});next();});

// Authenticate before the larger, route-specific evidence JSON parser.
app.post("/api/staff/support/:id/refund/submit",require("./middlewares/staffIdentity").staffIdentity,require("./middlewares/staffIdentity").requireStaffRole("ADMIN","SALES"),express.json({limit:"4mb"}));
// Ticket evidence: authenticate before larger JSON parsing, then ownership/assignment is checked by the service.
const supportStudentAuth=require("./middlewares/attemptIdentity");
const supportStaffIdentity=require("./middlewares/staffIdentity");
const supportEvidenceLimit=require("express-rate-limit").rateLimit({windowMs:15*60*1000,limit:120,keyGenerator:req=>req.staff?.studentId?"staff:"+req.staff.studentId:req.member?.id?"institution:"+req.member.id:"student:"+req.user.id,standardHeaders:"draft-7",legacyHeaders:false,message:{message:"Muitos envios. Aguarde alguns minutos."}});
for(const suffix of ["","/refund","/refund/:id/contest","/:id/messages"]){
 app.post("/api/student/support"+suffix,supportStudentAuth,supportEvidenceLimit,express.json({limit:"4mb",strict:true}));
}
for(const suffix of ["","/:id/messages"]){
 app.post("/api/student/school/support"+suffix,supportStudentAuth,supportEvidenceLimit,express.json({limit:"4mb",strict:true}));
 app.post("/api/staff/support"+suffix,supportStaffIdentity.staffIdentity,supportStaffIdentity.requireStaffRole("ADMIN","SALES"),supportEvidenceLimit,express.json({limit:"4mb",strict:true}));
}
// Reference images are tightly bounded and require staff authorization before larger parsing.
app.post("/api/staff/simulations",require("./middlewares/staffIdentity").staffIdentity,require("./middlewares/staffIdentity").requireStaffRole("ADMIN","CONTENT"),express.json({limit:"6mb"}));
app.patch("/api/staff/simulations/:id",require("./middlewares/staffIdentity").staffIdentity,require("./middlewares/staffIdentity").requireStaffRole("ADMIN","CONTENT"),express.json({limit:"6mb"}));
const {createMediaRouter}=require("./routes/MediaRoute");
const {institutionIdentity,requireInstitutionRole}=require("./middlewares/institutionIdentity");
for(const suffix of ["","/:id/messages"]){app.post("/api/institution/support"+suffix,institutionIdentity,requireInstitutionRole("ADMIN","MANAGER","TEACHER"),supportEvidenceLimit,express.json({limit:"4mb",strict:true}));}
// Media storage authenticates before its larger upload body parser.
app.use("/api/student/media",createMediaRouter("student"));
app.use("/api/staff/media",createMediaRouter("staff"));
app.use("/api/institution/media",createMediaRouter("institution"));
app.post("/api/institution/simulations",institutionIdentity,requireInstitutionRole("ADMIN","MANAGER","TEACHER"),express.json({limit:"6mb"}));
app.patch("/api/institution/simulations/:id",institutionIdentity,requireInstitutionRole("ADMIN","MANAGER","TEACHER"),express.json({limit:"6mb"}));
const advertisingRoutes=require("./routes/AdvertisingRoute");
app.use("/api/advertising",advertisingRoutes.publicRoute);
app.use("/api/student/advertising",advertisingRoutes.student);
// Renewal documents are private and bounded. Authenticate before accepting the larger body.
const renewalUploadLimit=require("express-rate-limit").rateLimit({windowMs:15*60*1000,limit:40,keyGenerator:req=>req.staff?.studentId?"staff-renewal:"+req.staff.studentId:"institution-renewal:"+req.member?.id,standardHeaders:"draft-7",legacyHeaders:false});
app.put("/api/staff/renewals/:id/documents/:kind",supportStaffIdentity.staffIdentity,supportStaffIdentity.requireStaffRole("ADMIN","SALES"),renewalUploadLimit,express.json({limit:"5mb",strict:true}));
app.put("/api/institution/renewals/:id/documents/PAYMENT_PROOF",institutionIdentity,requireInstitutionRole("ADMIN"),renewalUploadLimit,express.json({limit:"5mb",strict:true}));
app.use(express.json());
const {createProfileAddressRouter}=require("./routes/ProfileAddressRoute");
app.use("/api/student/address",require("./middlewares/attemptIdentity"),createProfileAddressRouter("student"));
app.use("/api/staff/me/address",require("./middlewares/staffIdentity").staffIdentity,createProfileAddressRouter("staff"));
app.use("/api/institution/address",institutionIdentity,createProfileAddressRouter("institution"));
app.use("/api/institution-auth",require("./routes/InstitutionAuthRoute"));
app.use("/api/institution/unlink-requests",institutionIdentity,require("./routes/InstitutionUnlinkRequestsRoute"));
app.use("/api/institution/reports",institutionIdentity,require("./routes/InstitutionReportsRoute"));
app.use("/api/institution/support",require("./routes/InstitutionSupportRoute"));
app.use("/api/institution",institutionIdentity,require("./routes/InstitutionPeopleRoute"),require("./routes/InstitutionSimulationRoute"),require("./routes/InstitutionBrandingRoute"),require("./routes/InstitutionAccountRoute"),require("./routes/InstitutionDiagnosticsRoute"),require("./routes/InstitutionRenewalRoute").tenantRouter);
const phoneRoutes=require("./routes/PhoneVerificationRoute");
app.use("/api/auth/phone/signup",phoneRoutes.signup);
app.use("/api/student/phone",phoneRoutes.student);
app.use("/api/student/billing-document",require("./routes/StudentBillingDocumentRoute"));
app.use("/api/student/school/phone",phoneRoutes.student);
app.use("/api/staff/me/phone",phoneRoutes.staff);
app.use("/api/institution/phone",phoneRoutes.institution);
app.use("/api/auth", require("./routes/AuthRoute"));
app.use("/api/student/essays",require("./routes/EssayRoute").student);
app.use("/api/student/school/essays",require("./routes/EssayRoute").school);
app.use("/api/institution/essays",require("./routes/EssayRoute").staff);
app.use("/api/student/school/support",require("./routes/SchoolStudentSupportRoute"));
app.use("/api/student/school",require("./routes/SchoolStudentRoute"));
app.use("/api/school-student/unlink-requests",require("./routes/SchoolStudentUnlinkRoute"));
app.use("/api/student/email-change",require("./routes/EmailChangeRoute").student);
app.use("/api/email-change",require("./routes/EmailChangeRoute").publicRoute);
app.use("/api/student/support",require("./routes/StudentSupportRoute"));
app.use("/api/student/attempt-removals",require("./routes/AttemptRemovalRoute").student);
app.use("/api/enterprise", require("./routes/EnterpriseRoute"));
app.use("/api/public/affiliate-applications",require("./routes/AffiliateApplicationRoute").publicRoute);
app.use("/api/public/contact",require("./routes/PublicContactRoute").publicRoute);
app.use("/api/checkout", require("./routes/CheckoutQuoteRoute"));
app.use("/api/checkout/asaas", require("./routes/AsaasRoute"));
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
  require("./routes/PublicContactRoute").staff,
  require("./routes/InstitutionStaffCredentialsRoute"),
  require("./routes/InstitutionOversightRoute"),
  require("./routes/StaffInstitutionRoute"),
  require("./routes/StaffInstitutionApprovalRoute"),
  require("./routes/InstitutionRenewalRoute").staffRouter,
  require("./routes/StaffCommissionRoute"),
  require("./routes/AffiliateApplicationRoute").staff,
  advertisingRoutes.staff,
  require("./routes/StaffFinanceRoute"),
  require("./routes/StaffSimulationRoute"),
  require("./routes/StaffEssayRoute"),
  require("./routes/EmailChangeRoute").staff,
  require("./routes/AttemptRemovalRoute").staff
);
app.get("/api/student/results/history",require("./middlewares/attemptIdentity"),async(req,res,next)=>{
 try{res.json(await require("./services/StudentResultsService").getStudentHistoryPage(req.user,req.query));}
 catch(error){if(error.status||error.statusCode)return res.status(error.status||error.statusCode).json({message:error.message});next(error);}
});
app.get("/api/student/results", require("./middlewares/attemptIdentity"), async (req,res,next) => {
  try { res.json({ results: await require("./services/StudentResultsService").getStudentResults(req.user) }); }
  catch (error) { next(error); }
});

app.get("/api/student/ranking", require("./middlewares/attemptIdentity"), async (req,res,next) => {
  try { res.json(await require("./services/studentRanking").getStudentRanking(require("./db/prisma"), req.user,new Date(),req.query)); }
  catch (error) { next(error); }
});

app.get("/api/student/review-queue", require("./middlewares/attemptIdentity"), async (req,res,next) => {
  try { const service=require("./services/reviewQueue"),db=require("./db/prisma"); res.json(req.query?.pageSize?await service.listReviewQueuePage(db,req.user,req.query):{questions:await service.listReviewQueue(db,req.user)}); }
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

/* Capacidades públicas: apenas estados de disponibilidade, nunca credenciais. */
app.get("/api/public/catalog-summary", async (req, res, next) => {
  try {
    res.set("Cache-Control", "no-store");
    res.json(await require("./services/PublicCatalogService").getPublicCatalogSummary());
  } catch (error) { next(error); }
});
app.get("/api/public/features", (req, res) => {
  res.set("Cache-Control", "no-store");
  res.json({ essayAiAvailable: require("./services/EssayService").aiReady() });
});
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
  const status = error.status || error.statusCode || 500;
  if(status===413)return res.status(413).json({message:"Arquivo ou conteúdo acima do limite permitido."});
  return res.status(status).json({ error: status === 400 ? "Requisição inválida." : "Não foi possível concluir a operação." });
});

module.exports = app;
