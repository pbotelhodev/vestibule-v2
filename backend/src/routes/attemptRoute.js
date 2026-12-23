const express = require("express");
const router = express.Router({ mergeParams: true });

const {
  registerAttempt,
  findAttempt,
  listAttempts,
} = require("../controllers/attemptController");

const attemptIdentity = require("../middlewares/attemptIdentity");
router.use(attemptIdentity);

router.post("/", registerAttempt);
router.get("/", listAttempts);
router.get("/:attemptId", findAttempt);

module.exports = router;

/*
 * PRINCIPAIS MÉTODOS HTTP
 *
 * GET     - Consultar ou recuperar recursos.
 * POST    - Enviar dados para processamento ou criar recursos.
 * PUT     - Substituir a representação de um recurso.
 * PATCH   - Atualizar parcialmente um recurso.
 * DELETE  - Remover um recurso.
 * HEAD    - Consultar somente os cabeçalhos da resposta.
 * OPTIONS - Consultar opções de comunicação e métodos permitidos.
 *
 * OUTROS MÉTODOS HTTP
 *
 * CONNECT - Estabelecer um túnel de comunicação.
 * TRACE   - Diagnosticar o caminho de uma requisição.
 *
 * Os métodos HTTP representam intenções.
 * As ações efetivas dependem da implementação do backend.
 */

// Registra uma rota GET no caminho "/".
// Quando acessada, o Express executa listarLivros.
// Passamos a referência da função, sem parênteses.
