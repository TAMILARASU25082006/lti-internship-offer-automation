const express = require('express');
const router = express.Router();
const emailController = require('../controllers/emailController');
const { requireAuth } = require('../controllers/authController');

router.use(requireAuth);

router.post('/send/:id', emailController.sendSingleEmail);
router.post('/send-all', emailController.sendAllPendingEmails);
router.get('/history', emailController.getEmailHistory);

module.exports = router;
