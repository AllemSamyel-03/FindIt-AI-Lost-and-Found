const express = require('express');
const dashboardController = require('../controllers/dashboardController');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.get('/public-summary', dashboardController.getPublicSummary);
router.get('/stats', authenticate, dashboardController.getDashboardStats);
router.get('/activity', authenticate, dashboardController.getDashboardActivity);

module.exports = router;
