const mongoose = require('mongoose');
const Settings = require('../models/Settings');
const logger = require('../config/logger');

let memorySettings = {
  companyName: process.env.COMPANY_NAME || 'LTI',
  ctoName: process.env.CTO_NAME || 'TAMILARASU P',
  ctoTitle: process.env.CTO_TITLE || 'CTO',
  emailDelayMs: parseInt(process.env.EMAIL_DELAY_MS || '1500', 10),
  testMode: process.env.TEST_MODE === 'true'
};

/**
 * GET /api/settings
 */
const getSettings = async (req, res) => {
  try {
    let s = memorySettings;

    if (mongoose.connection.readyState === 1) {
      try {
        s = await Settings.getSettings();
      } catch (err) {
        logger.warn(`MongoDB settings fetch error, using memory defaults: ${err.message}`);
      }
    }

    const safeResponse = {
      companyName: s.companyName,
      ctoName: s.ctoName,
      ctoTitle: s.ctoTitle,
      emailDelayMs: s.emailDelayMs,
      testMode: s.testMode,
      smtpHost: process.env.EMAIL_HOST || 'smtp.gmail.com',
      smtpPort: process.env.EMAIL_PORT || '587',
      smtpSecure: process.env.EMAIL_SECURE === 'true',
      smtpUser: process.env.EMAIL_USER ? `${process.env.EMAIL_USER.substring(0, 3)}***` : 'Not Configured',
      smtpConfigured: !!(process.env.EMAIL_USER && process.env.EMAIL_PASSWORD)
    };

    return res.json({ success: true, settings: safeResponse });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * POST /api/settings
 */
const updateSettings = async (req, res) => {
  try {
    const { companyName, ctoName, ctoTitle, emailDelayMs, testMode } = req.body;

    if (companyName) memorySettings.companyName = companyName;
    if (ctoName) memorySettings.ctoName = ctoName;
    if (ctoTitle) memorySettings.ctoTitle = ctoTitle;
    if (emailDelayMs) memorySettings.emailDelayMs = parseInt(emailDelayMs, 10);
    if (typeof testMode === 'boolean') memorySettings.testMode = testMode;

    if (mongoose.connection.readyState === 1) {
      try {
        let dbSettings = await Settings.findOne();
        if (!dbSettings) dbSettings = new Settings();

        if (companyName) dbSettings.companyName = companyName;
        if (ctoName) dbSettings.ctoName = ctoName;
        if (ctoTitle) dbSettings.ctoTitle = ctoTitle;
        if (emailDelayMs) dbSettings.emailDelayMs = parseInt(emailDelayMs, 10);
        if (typeof testMode === 'boolean') dbSettings.testMode = testMode;

        await dbSettings.save();
      } catch (err) {
        logger.warn(`Failed to sync settings to MongoDB: ${err.message}`);
      }
    }

    logger.info('System settings updated successfully.');
    return res.json({ success: true, message: 'Settings updated successfully.', settings: memorySettings });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = {
  getSettings,
  updateSettings
};
