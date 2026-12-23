import api from "../api";
export const getStudentResults = async () => {
  const response = await api.get("/student/results");
  return response.data.results;
};
