const express = require('express');
const router = express.Router();
const internController = require('../controllers/internController');
const { requireAuth } = require('../controllers/authController');

router.use(requireAuth);

router.post('/upload', internController.uploadAndPreview);
router.post('/confirm-import', internController.confirmImport);
router.get('/', internController.getInterns);
router.get('/:id', internController.getInternById);
router.delete('/:id', internController.deleteIntern);

module.exports = router;
