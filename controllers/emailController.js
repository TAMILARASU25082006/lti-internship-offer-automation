const mongoose = require('mongoose');
const Intern = require('../models/Intern');
const EmailLog = require('../models/EmailLog');
const Settings = require('../models/Settings');
const { sendOfferLetterEmail, delay } = require('../services/emailService');
const { generateOfferLetterPDF } = require('../services/pdfService');
const { memoryInterns } = require('./internController');
const logger = require('../config/logger');

let memoryEmailLogs = [];

const findInternById = async (id) => {
  if (mongoose.connection.readyState === 1) {
    try {
      const intern = await Intern.findById(id);
      if (intern) return intern;
    } catch (e) {}
  }
  return memoryInterns.find(i => String(i._id) === String(id));
};

const saveIntern = async (intern) => {
  if (typeof intern.save === 'function') {
    await intern.save();
  }
};

/**
 * POST /api/email/send/:id
 */
const sendSingleEmail = async (req, res) => {
  try {
    const { forceResend } = req.body;
    const intern = await findInternById(req.params.id);

    if (!intern) {
      return res.status(404).json({ success: false, message: 'Intern record not found.' });
    }

    if (intern.emailStatus === 'SENT' && !forceResend) {
      return res.status(400).json({
        success: false,
        message: `Email already sent to ${intern.email} on ${intern.emailSentAt}. Check force resend option to override.`
      });
    }

    if (!intern.letterPath) {
      const pdfResult = await generateOfferLetterPDF(intern);
      intern.letterPath = pdfResult.filePath;
    }

    const result = await sendOfferLetterEmail(intern);

    intern.emailStatus = 'SENT';
    intern.emailSentAt = new Date();
    intern.emailError = null;
    await saveIntern(intern);

    logger.info(`Email successfully processed for ${intern.email}`);

    return res.json({
      success: true,
      message: result.simulated ? `[TEST_MODE] Email simulated for ${intern.name}` : `Offer letter email sent to ${intern.email}`,
      simulated: !!result.simulated,
      intern
    });
  } catch (error) {
    const intern = await findInternById(req.params.id);
    if (intern) {
      intern.emailStatus = 'FAILED';
      intern.emailError = error.message;
      await saveIntern(intern);
    }

    logger.error(`Send single email failed: ${error.message}`);
    return res.status(500).json({ success: false, message: `Email Dispatch Failed: ${error.message}` });
  }
};

/**
 * POST /api/email/send-all
 */
const sendAllPendingEmails = async (req, res) => {
  try {
    const settings = await Settings.getSettings();
    const delayMs = settings.emailDelayMs || parseInt(process.env.EMAIL_DELAY_MS || '1500', 10);

    let pendingInterns = [];

    if (mongoose.connection.readyState === 1) {
      try {
        pendingInterns = await Intern.find({
          emailStatus: { $in: ['PENDING', 'GENERATED', 'FAILED'] }
        });
      } catch (err) {
        pendingInterns = memoryInterns.filter(i => ['PENDING', 'GENERATED', 'FAILED'].includes(i.emailStatus));
      }
    } else {
      pendingInterns = memoryInterns.filter(i => ['PENDING', 'GENERATED', 'FAILED'].includes(i.emailStatus));
    }

    if (pendingInterns.length === 0) {
      return res.json({
        success: true,
        message: 'No pending emails to send.',
        sentCount: 0,
        failedCount: 0
      });
    }

    logger.info(`Starting batch email dispatch for ${pendingInterns.length} interns. Delay between sends: ${delayMs}ms`);

    let sentCount = 0;
    let failedCount = 0;
    const results = [];

    for (const intern of pendingInterns) {
      try {
        if (!intern.letterPath) {
          const pdfResult = await generateOfferLetterPDF(intern);
          intern.letterPath = pdfResult.filePath;
        }

        const dispatchResult = await sendOfferLetterEmail(intern);

        intern.emailStatus = 'SENT';
        intern.emailSentAt = new Date();
        intern.emailError = null;
        await saveIntern(intern);

        sentCount++;
        results.push({ id: intern._id, email: intern.email, status: 'SENT', simulated: !!dispatchResult.simulated });

        await delay(delayMs);
      } catch (err) {
        failedCount++;
        intern.emailStatus = 'FAILED';
        intern.emailError = err.message;
        await saveIntern(intern);

        results.push({ id: intern._id, email: intern.email, status: 'FAILED', error: err.message });
      }
    }

    logger.info(`Batch email dispatch completed: ${sentCount} sent, ${failedCount} failed.`);
    return res.json({
      success: true,
      message: `Batch sending complete. ${sentCount} sent, ${failedCount} failed.`,
      sentCount,
      failedCount,
      results
    });
  } catch (error) {
    logger.error(`Send all pending failed: ${error.message}`);
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * GET /api/email/history
 */
const getEmailHistory = async (req, res) => {
  try {
    const { status, search } = req.query;
    let logs = [];

    if (mongoose.connection.readyState === 1) {
      try {
        const query = {};
        if (status) query.status = status;
        if (search) {
          query.$or = [
            { internName: new RegExp(search, 'i') },
            { recipientEmail: new RegExp(search, 'i') },
            { offerLetterNumber: new RegExp(search, 'i') }
          ];
        }
        logs = await EmailLog.find(query).sort({ sentAt: -1 }).limit(200).lean();
      } catch (err) {
        logs = memoryEmailLogs;
      }
    } else {
      logs = memoryEmailLogs;
    }

    return res.json({ success: true, count: logs.length, logs });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = {
  sendSingleEmail,
  sendAllPendingEmails,
  getEmailHistory
};
