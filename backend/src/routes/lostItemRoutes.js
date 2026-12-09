const express = require('express');
const lostController = require('../controllers/lostItemController');
const { authenticate, optionalAuth } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { uploadImage, validateUploadedFile } = require('../middleware/upload');

const router = express.Router();

router.post(
  '/',
  authenticate,
  uploadImage.single('image'),
  validateUploadedFile,
  validate(lostController.lostItemSchema),
  lostController.createLostItem
);
router.get('/', optionalAuth, lostController.listLostItems);
router.get('/:id', optionalAuth, lostController.getLostItem);
router.put('/:id', authenticate, validate(lostController.lostItemUpdateSchema), lostController.updateLostItem);
router.delete('/:id', authenticate, lostController.deleteLostItem);

module.exports = router;
