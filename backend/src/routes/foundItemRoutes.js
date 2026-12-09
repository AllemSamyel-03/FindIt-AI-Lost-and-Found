const express = require('express');
const foundController = require('../controllers/foundItemController');
const { authenticate, optionalAuth } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { uploadImage, validateUploadedFile } = require('../middleware/upload');

const router = express.Router();

router.post(
  '/',
  authenticate,
  uploadImage.single('image'),
  validateUploadedFile,
  validate(foundController.foundItemSchema),
  foundController.createFoundItem
);
router.get('/', optionalAuth, foundController.listFoundItems);
router.get('/:id', optionalAuth, foundController.getFoundItem);
router.put('/:id', authenticate, validate(foundController.foundItemUpdateSchema), foundController.updateFoundItem);
router.delete('/:id', authenticate, foundController.deleteFoundItem);

module.exports = router;
