const {
  createAttempt,
  getAttemptResult,
  getSimulationAttempts,
  getAttemptOverview,
} = require("../services/AttemptService");

/* ======================================================
   TRATAMENTO DE ERROS
====================================================== */

const handleError = (res, error) => {
  console.error("Erro na tentativa:", error);

  return res.status(error.statusCode || 500).json({
    error: error.statusCode
      ? error.message
      : "Erro interno ao processar a tentativa.",
  });
};

/* ======================================================
   REGISTRAR TENTATIVA
   POST /api/simulations/:publicId/attempts
====================================================== */

const registerAttempt = async (req, res) => {
  try {
    const { publicId } = req.params;

    const student = req.user;

    if (!student?.id) {
      return res.status(401).json({
        error: "Usuário não autenticado.",
      });
    }

    const attempt = await createAttempt(publicId, req.body, student,undefined,{personalOnly:true});

    return res.status(201).json(attempt);
  } catch (error) {
    return handleError(res, error);
  }
};

/* ======================================================
   CONSULTAR RESULTADO DE UMA TENTATIVA
   GET /api/simulations/:publicId/attempts/:attemptId
====================================================== */

const findAttempt = async (req, res) => {
  try {
    const { publicId, attemptId } = req.params;

    const student = req.user;

    if (!student?.id) {
      return res.status(401).json({
        error: "Usuário não autenticado.",
      });
    }

    const result = await getAttemptResult(publicId, attemptId, student,{personalOnly:true});

    return res.status(200).json(result);
  } catch (error) {
    return handleError(res, error);
  }
};

/* ======================================================
   LISTAR TENTATIVAS DO ESTUDANTE
   GET /api/simulations/:publicId/attempts
====================================================== */

const listAttempts = async (req, res) => {
  try {
    const { publicId } = req.params;

    const student = req.user;

    if (!student?.id) {
      return res.status(401).json({
        error: "Usuário não autenticado.",
      });
    }

    const attempts = await getSimulationAttempts(publicId, student,undefined,{personalOnly:true,query:req.query});

    return res.status(200).json(attempts);
  } catch (error) {
    return handleError(res, error);
  }
};

/* ======================================================
   EXPORTAÇÕES
====================================================== */

const attemptOverview = async (req, res) => {
  try {
    return res.json(await getAttemptOverview(req.user,undefined,{personalOnly:true}));
  } catch (error) {
    return handleError(res, error);
  }
};

module.exports = {
  attemptOverview,
  registerAttempt,
  findAttempt,
  listAttempts,
};
