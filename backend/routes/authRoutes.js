const express = require("express");
const { authenticate } = require("../middleware/auth");
const { login, me } = require("../controllers/authController");

const router = express.Router();
router.post("/login", login);
router.get("/me", authenticate, me);
module.exports = router;
