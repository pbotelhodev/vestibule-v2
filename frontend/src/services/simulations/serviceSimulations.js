import api from "../api";

/* ======================================================
   LISTAR SIMULADOS
====================================================== */

export const getSimulations = async () => {
  const response = await api.get("/simulations", { params: { summary: 1 } });

  return response.data;
};

/* ======================================================
   CONSULTAR SIMULADO
====================================================== */

export const getSimulationExam = async (publicId,headers={}) => {
  const response = await api.get(`/simulations/${publicId}`,{headers});

  return response.data;
};

/* ======================================================
   REGISTRAR TENTATIVA
====================================================== */

export const setAttemptExam = async (publicId, data) => {
  const response = await api.post(`/simulations/${publicId}/attempts`, data);

  return response.data;
};

/* ======================================================
   CONSULTAR RESULTADO DE UMA TENTATIVA
====================================================== */

export const getAttemptResult = async (publicId, attemptId) => {
  const response = await api.get(
    `/simulations/${publicId}/attempts/${attemptId}`,
  );

  return response.data;
};

/* ======================================================
   LISTAR TENTATIVAS DO ESTUDANTE
====================================================== */

export const getSimulationAttempts = async (publicId) => {
  const response = await api.get(`/simulations/${publicId}/attempts`);

  return response.data;
};

export const getAttemptOverview = async () => {
  const response = await api.get("/simulations/attempt-summary");
  return response.data;
};
