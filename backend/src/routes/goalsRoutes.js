const express = require('express');
const goalsController = require('../controllers/goalsController');
const { authenticate } = require('../middleware/auth');
const { validationChains } = require('../middleware/validation');

const router = express.Router();

router.use(authenticate);

router.get('/', goalsController.listGoals);
router.post('/', validationChains.createGoal, goalsController.createGoal);
router.get('/:id', goalsController.getGoal);
router.put('/:id', validationChains.updateGoal, goalsController.updateGoal);
router.patch('/:id', validationChains.updateGoal, goalsController.updateGoal);
router.delete('/:id', goalsController.deleteGoal);
router.get('/:id/progress', goalsController.getGoalProgress);

module.exports = router;
