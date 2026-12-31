const express = require('express');
const areaController = require('../controllers/areaController');
const { authenticate } = require('../middleware/auth');
const { validationChains } = require('../middleware/validation');

const router = express.Router();

router.use(authenticate);

router.get('/', areaController.listProjects);
router.post('/', validationChains.createProject, areaController.createProject);
router.get('/:id', areaController.getProject);
router.put('/:id', validationChains.updateProject, areaController.updateProject);
router.patch('/:id', validationChains.updateProject, areaController.updateProject);
router.delete('/:id', areaController.deleteProject);

module.exports = router;
