const express = require('express');
const adminController = require('../controllers/adminController');
const { authenticate, requireAdmin } = require('../middleware/auth');
const { validate } = require('../middleware/validate');

const router = express.Router();

router.use(authenticate, requireAdmin);
router.get('/overview', adminController.getAdminOverview);
router.patch('/users/:id/role', validate(adminController.roleUpdateSchema), adminController.updateUserRole);
router.patch('/reports/:type/:id/flag', validate(adminController.flagSchema), adminController.toggleReportFlag);
router.post('/matches/manual', validate(adminController.manualMatchSchema), adminController.createManualMatch);

module.exports = router;
