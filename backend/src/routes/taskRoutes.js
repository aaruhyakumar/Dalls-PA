const express = require('express');
const taskController = require('../controllers/taskController');
const { authenticate } = require('../middleware/auth');
const { validationChains } = require('../middleware/validation');

const router = express.Router();

router.use(authenticate);

router.get('/', taskController.listTasks);
router.post('/', validationChains.createTask, taskController.createTask);
router.get('/:id', taskController.getTask);
router.put('/:id', validationChains.updateTask, taskController.updateTask);
router.patch('/:id', validationChains.updateTask, taskController.updateTask);
router.post('/:id/complete', taskController.completeTask);
router.post('/:id/snooze', validationChains.snoozeTask, taskController.snoozeTask);
router.post('/:id/skip', taskController.skipTask);
router.delete('/:id', taskController.deleteTask);

module.exports = router;
