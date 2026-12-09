const express = require('express');
const recoveryController = require('../controllers/recoveryController');
const { authenticate } = require('../middleware/auth');
const { validate } = require('../middleware/validate');

const router = express.Router();

router.use(authenticate);
router.get('/', recoveryController.listRecoveries);
router.get('/:id', recoveryController.getRecovery);
router.patch('/:id/status', validate(recoveryController.updateStatusSchema), recoveryController.updateRecoveryStatus);

module.exports = router;
