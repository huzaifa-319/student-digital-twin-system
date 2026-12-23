const express = require("express");
const { authenticate, authorize } = require("../middleware/auth");
const { listUsers, getUser, createUser, updateUser, deleteUser } = require("../controllers/userController");

const router = express.Router();
router.use(authenticate);
router.get("/", authorize("SUPER_ADMIN", "ADMIN"), listUsers);
router.post("/", authorize("SUPER_ADMIN", "ADMIN"), createUser);
router.get("/:id", authorize("SUPER_ADMIN", "ADMIN"), getUser);
router.put("/:id", authorize("SUPER_ADMIN", "ADMIN"), updateUser);
router.patch("/:id/status", authorize("SUPER_ADMIN", "ADMIN"), updateUser);
router.delete("/:id", authorize("SUPER_ADMIN"), deleteUser);
module.exports = router;
