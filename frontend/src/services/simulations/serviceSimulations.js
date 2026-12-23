import api from "../api";

/* Coleta todos os simulados */

export const getSimulations = async () => {
  const response = await api.get("/simulations");
  return response.data;
};


export const getSimulationExam = async (publicId) => {
  const response = await api.get(`/simulations/${publicId}`)
  return response.data
}


export const setAttemptExam = async(publicId, data) => {
  const response = await api.post(`/simulations/${publicId}/attempts`, data)
  return response.data
}