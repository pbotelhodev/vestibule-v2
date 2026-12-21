const express = require("express");
const router = express.Router();

const {listSimulations, simulationExam} = require("../controllers/SimulationController")

router.get("/", listSimulations)

router.get("/:publicId", simulationExam)

module.exports = router 