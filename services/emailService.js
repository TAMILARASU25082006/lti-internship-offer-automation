const nodemailer = require('nodemailer');
const fs = require('fs');
const path = require('path');
const Settings = require('../models/Settings');
const EmailLog = require('../models/EmailLog');
const logger = require('../config/logger');

/**
 * Creates Nodemailer transporter based on current env/settings
 */
const createTransporter = () => {
  const host = process.env.EMAIL_HOST || 'smtp.gmail.com';
  const port = parseInt(process.env.EMAIL_PORT || '587', 10);
  const secure = process.env.EMAIL_SECURE === 'true';
  const user = process.env.EMAIL_USER;
  const pass = process.env.EMAIL_PASSWORD;

  return nodemailer.createTransport({
    host,
    port,
    secure,
    auth: {
      user,
      pass
    },
    tls: {
      rejectUnauthorized: false
    }
  });
};

/**
 * Renders HTML email body from template
 */
const renderEmailBody = async (intern, settings) => {
  const templatePath = path.join(__dirname, '../templates/email.html');
  let html = await fs.promises.readFile(templatePath, 'utf8');

  const replacements = {
    '{{NAME}}': intern.name,
    '{{COURSE}}': intern.course,
    '{{START_DATE}}': intern.startDate,
    '{{END_DATE}}': intern.endDate,
    '{{COMPANY_NAME}}': settings.companyName || 'LTI',
    '{{CTO_NAME}}': settings.ctoName || 'TAMILARASU P',
    '{{CTO_TITLE}}': settings.ctoTitle || 'CTO'
  };

  for (const [key, val] of Object.entries(replacements)) {
    html = html.replace(new RegExp(key, 'g'), val);
  }

  return html;
};

/**
 * Sends personalized offer letter email to intern
 */
const sendOfferLetterEmail = async (intern) => {
  const settings = await Settings.getSettings();
  const isTestMode = process.env.TEST_MODE === 'true' || settings.testMode === true;

  if (!intern.letterPath || !fs.existsSync(intern.letterPath)) {
    throw new Error(`PDF Offer Letter file not found for ${intern.name}. Generate PDF first.`);
  }

  const subject = `${settings.companyName || 'LTI'} Internship Offer Letter – ${intern.course}`;
  const htmlBody = await renderEmailBody(intern, settings);
  const pdfFilename = path.basename(intern.letterPath);

  if (isTestMode) {
    logger.info(`[TEST_MODE ACTIVE] Simulated email sending to: ${intern.email} (${subject})`);
    
    // Log simulated record
    await EmailLog.create({
      internId: intern._id,
      internName: intern.name,
      recipientEmail: intern.email,
      offerLetterNumber: intern.offerLetterNumber,
      status: 'SIMULATED',
      subject,
      errorMessage: null
    });

    return {
      success: true,
      simulated: true,
      message: `[TEST_MODE] Email dispatch simulated successfully for ${intern.email}`
    };
  }

  // Real Email Dispatch via SMTP
  const transporter = createTransporter();
  const fromAddress = `"${process.env.EMAIL_FROM_NAME || settings.companyName}" <${process.env.EMAIL_USER}>`;

  const mailOptions = {
    from: fromAddress,
    to: intern.email,
    subject,
    html: htmlBody,
    attachments: [
      {
        filename: pdfFilename,
        path: intern.letterPath,
        contentType: 'application/pdf'
      }
    ]
  };

  try {
    const info = await transporter.sendMail(mailOptions);
    logger.info(`Email successfully dispatched to ${intern.email}. Message ID: ${info.messageId}`);

    await EmailLog.create({
      internId: intern._id,
      internName: intern.name,
      recipientEmail: intern.email,
      offerLetterNumber: intern.offerLetterNumber,
      status: 'SUCCESS',
      subject,
      errorMessage: null
    });

    return {
      success: true,
      messageId: info.messageId
    };
  } catch (error) {
    logger.error(`SMTP Dispatch failed for ${intern.email}: ${error.message}`);

    await EmailLog.create({
      internId: intern._id,
      internName: intern.name,
      recipientEmail: intern.email,
      offerLetterNumber: intern.offerLetterNumber,
      status: 'FAILED',
      subject,
      errorMessage: error.message
    });

    throw error;
  }
};

/**
 * Utility to delay execution by ms
 */
const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));

module.exports = {
  sendOfferLetterEmail,
  delay
};
