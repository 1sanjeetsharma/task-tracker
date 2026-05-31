const express = require("express");
const router = express.Router();
const { body } = require("express-validator");
const authenticate = require("../middleware/authenticate");
const authorize = require("../middleware/authorize");
const taskController = require("../controllers/task.controller");

router.use(authenticate); // all task routes require login

const createTaskRules = [
  body("projectId").isUUID().withMessage("projectId must be valid UUID"),
  body("title").trim().notEmpty().withMessage("Title is required"),
  body("priority")
    .optional()
    .isIn(["LOW", "MEDIUM", "HIGH"])
    .withMessage("Invalid priority"),
  body("dueDate")
    .optional()
    .isISO8601()
    .toDate()
    .withMessage("Invalid date format"),
];

// ADMIN + MANAGER can create/delete, all roles can read
router.post(
  "/",
  authorize("ADMIN", "MANAGER"),
  createTaskRules,
  taskController.createTask,
);
router.get(
  "/",
  authorize("ADMIN", "MANAGER", "MEMBER"),
  taskController.getTasks,
);
router.get(
  "/:id",
  authorize("ADMIN", "MANAGER", "MEMBER"),
  taskController.getTask,
);
router.patch(
  "/:id",
  authorize("ADMIN", "MANAGER", "MEMBER"),
  taskController.updateTask,
);
router.patch(
  "/:id/status",
  authorize("ADMIN", "MANAGER", "MEMBER"),
  taskController.updateStatus,
);
router.delete("/:id", authorize("ADMIN", "MANAGER"), taskController.deleteTask);

module.exports = router;
