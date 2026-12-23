const express = require("express");
const router = express.Router();

const {listSimulations, simulationExam} = require("../controllers/SimulationController")

router.get("/", require("../middlewares/attemptIdentity"), listSimulations)

router.get("/:publicId", require("../middlewares/attemptIdentity"), simulationExam)

module.exports = router 