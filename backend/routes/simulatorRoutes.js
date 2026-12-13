const express = require("express");
const { calculateSimulation } = require("../controllers/simulatorController");

const router = express.Router();

router.post("/calculate", calculateSimulation);

module.exports = router;
