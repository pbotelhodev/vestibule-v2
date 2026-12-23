const { createAttempt } = require("../services/AttemptService");

const registerAttempt = async (req, res) => {
  try {
    const attempt = await createAttempt(req.params.publicId, req.body);

    return res.status(201).json(attempt);
  } catch (error) {
    console.error("ERRO REAL DO BACKEND:", error);

    return res.status(error.statusCode || 500).json({
      error: error.statusCode
        ? error.message
        : "Erro interno ao registrar a tentativa.",
    });
  }
};

module.exports = { registerAttempt };
