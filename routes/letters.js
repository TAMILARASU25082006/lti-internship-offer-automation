const express = require('express');
const router = express.Router();
const letterController = require('../controllers/letterController');
const { requireAuth } = require('../controllers/authController');

router.use(requireAuth);

router.post('/generate/:id', letterController.generateLetterForIntern);
router.post('/generate-all', letterController.generateAllLetters);
router.get('/:id/preview', letterController.previewHtml);
router.get('/:id/download', letterController.downloadPdf);

module.exports = router;
