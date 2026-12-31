const express = require('express');
const areaController = require('../controllers/areaController');
const { authenticate } = require('../middleware/auth');
const { validationChains } = require('../middleware/validation');

const router = express.Router();

router.use(authenticate);

router.get('/', areaController.listAreas);
router.post('/', validationChains.createArea, areaController.createArea);
router.get('/:id', areaController.getArea);
router.put('/:id', validationChains.updateArea, areaController.updateArea);
router.patch('/:id', validationChains.updateArea, areaController.updateArea);
router.delete('/:id', areaController.deleteArea);

module.exports = router;
