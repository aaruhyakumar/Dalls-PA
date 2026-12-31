const express = require('express');
const habitsController = require('../controllers/habitsController');
const { authenticate } = require('../middleware/auth');
const { validationChains } = require('../middleware/validation');

const router = express.Router();

router.use(authenticate);

router.get('/', habitsController.listHabits);
router.post('/', validationChains.createHabit, habitsController.createHabit);
router.get('/:id', habitsController.getHabit);
router.put('/:id', validationChains.updateHabit, habitsController.updateHabit);
router.patch('/:id', validationChains.updateHabit, habitsController.updateHabit);
router.delete('/:id', habitsController.deleteHabit);
router.post('/:id/log', validationChains.logHabit, habitsController.logHabitCompletion);
router.get('/:id/streak', habitsController.getHabitStreak);

module.exports = router;
