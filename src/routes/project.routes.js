const express = require('express');
const router = express.Router();
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const projectController = require('../controllers/project.controller');

router.use(authenticate);

router.post('/', authorize('ADMIN', 'MANAGER'), projectController.createProject);
router.get('/',  authorize('ADMIN', 'MANAGER', 'MEMBER'), projectController.getProjects);

module.exports = router;