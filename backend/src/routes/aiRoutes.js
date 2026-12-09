const express = require('express');
const aiController = require('../controllers/aiController');
const { authenticate } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { uploadImage, validateUploadedFile } = require('../middleware/upload');

const router = express.Router();

router.use(authenticate);
router.post('/analyze-image', uploadImage.single('image'), validateUploadedFile, aiController.analyzeImage);
router.post('/analyze-description', validate(aiController.analyzeDescriptionSchema), aiController.analyzeDescription);
router.get('/agents/status', aiController.getAgentsStatus);

module.exports = router;
