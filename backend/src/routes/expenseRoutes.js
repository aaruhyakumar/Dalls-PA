const express = require('express');
const expenseController = require('../controllers/expenseController');
const { authenticate } = require('../middleware/auth');
const { validationChains } = require('../middleware/validation');

const router = express.Router();

router.use(authenticate);

router.get('/', expenseController.list);
router.post('/', validationChains.createExpense, expenseController.create);
router.put('/:id', validationChains.updateExpense, expenseController.update);
router.patch('/:id', validationChains.updateExpense, expenseController.update);
router.delete('/:id', expenseController.remove);

module.exports = router;
