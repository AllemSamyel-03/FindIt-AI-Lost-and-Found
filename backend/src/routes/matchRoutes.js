const express = require('express');
const matchController = require('../controllers/matchController');
const { authenticate } = require('../middleware/auth');
const { validate } = require('../middleware/validate');

const router = express.Router();

router.use(authenticate);
router.post('/run', matchController.runMatching);
router.get('/', matchController.listMatches);
router.get('/:id', matchController.getMatch);
router.post('/:id/reject', validate(matchController.rejectSchema), matchController.rejectMatch);

module.exports = router;
