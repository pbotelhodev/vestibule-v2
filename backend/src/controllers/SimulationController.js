const { findSimulationCatalog, findPersonalCatalogPage, findSimulationExam } = require(
  `../services/SimulationService`,
);

const listSimulations = async (req, res) => {
  try {
    const listedSimulations = req.query.pageSize ? await findPersonalCatalogPage(undefined,req.user,req.query) : await findSimulationCatalog(undefined,req.user,{personalOnly:true,subject:req.query.subject,plan:req.query.plan,sort:req.query.sort,summary:req.query.summary==="1"});
    return res.status(200).json(listedSimulations);
  } catch (error) {
    return res.status(500).json({
      error: "Erro ao buscar os simulados",
    });
  }
};

const simulationExam  = async (req, res) => {
  try {
    const showExam = await findSimulationExam(req.params.publicId, req.user,undefined,{personalOnly:true,contentRevisionToken:req.get("X-Content-Revision-Token")||null});
    if (!showExam) {
      return res.status(404).json({
        error: "Simulado não encontrado",
      });
    }
    return res.set("Cache-Control","no-store").status(200).json(showExam);
  } catch (error) {
    console.error("Erro ao buscar simulado:", error);

    return res.status(error.statusCode||500).json({error:error.statusCode?error.message:"Erro ao buscar o simulado"});
  }

}

module.exports = { listSimulations, simulationExam }
