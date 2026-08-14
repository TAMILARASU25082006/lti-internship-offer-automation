const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const Intern = require('../models/Intern');
const { generateOfferLetterPDF, renderOfferLetterHtml } = require('../services/pdfService');
const { memoryInterns } = require('./internController');
const logger = require('../config/logger');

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
 * POST /api/letters/generate/:id
 */
const generateLetterForIntern = async (req, res) => {
  try {
    const intern = await findInternById(req.params.id);
    if (!intern) {
      return res.status(404).json({ success: false, message: 'Intern record not found.' });
    }

    const pdfResult = await generateOfferLetterPDF(intern);

    intern.letterPath = pdfResult.filePath;
    if (intern.emailStatus === 'PENDING') {
      intern.emailStatus = 'GENERATED';
    }
    await saveIntern(intern);

    logger.info(`Offer letter PDF generated for ${intern.name}: ${pdfResult.fileName}`);

    return res.json({
      success: true,
      message: `PDF generated successfully for ${intern.name}`,
      pdfUrl: pdfResult.relativeUrl,
      intern
    });
  } catch (error) {
    logger.error(`Generate PDF failed for intern ID ${req.params.id}: ${error.message}`);
    return res.status(500).json({ success: false, message: `PDF Generation Error: ${error.message}` });
  }
};

/**
 * POST /api/letters/generate-all
 */
const generateAllLetters = async (req, res) => {
  try {
    let interns = [];

    if (mongoose.connection.readyState === 1) {
      try {
        interns = await Intern.find({
          $or: [{ emailStatus: 'PENDING' }, { letterPath: null }]
        });
      } catch (err) {
        interns = memoryInterns.filter(i => i.emailStatus === 'PENDING' || !i.letterPath);
      }
    } else {
      interns = memoryInterns.filter(i => i.emailStatus === 'PENDING' || !i.letterPath);
    }

    if (interns.length === 0) {
      return res.json({ success: true, message: 'All interns already have generated offer letters.', count: 0 });
    }

    let successCount = 0;
    let failCount = 0;
    const errors = [];

    for (const intern of interns) {
      try {
        const pdfResult = await generateOfferLetterPDF(intern);
        intern.letterPath = pdfResult.filePath;
        if (intern.emailStatus === 'PENDING') {
          intern.emailStatus = 'GENERATED';
        }
        await saveIntern(intern);
        successCount++;
      } catch (err) {
        failCount++;
        errors.push({ name: intern.name, email: intern.email, error: err.message });
      }
    }

    logger.info(`Batch PDF generation complete: ${successCount} generated, ${failCount} failed.`);
    return res.json({
      success: true,
      message: `Batch PDF generation complete: ${successCount} generated, ${failCount} failed.`,
      successCount,
      failCount,
      errors
    });
  } catch (error) {
    logger.error(`Batch PDF generation error: ${error.message}`);
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * GET /api/letters/:id/preview-html
 */
const previewHtml = async (req, res) => {
  try {
    const intern = await findInternById(req.params.id);
    if (!intern) {
      return res.status(404).send('Intern not found');
    }

    const htmlContent = await renderOfferLetterHtml(intern);
    res.setHeader('Content-Type', 'text/html');
    return res.send(htmlContent);
  } catch (error) {
    return res.status(500).send(`Preview Error: ${error.message}`);
  }
};

/**
 * GET /api/letters/:id/download-pdf
 */
const downloadPdf = async (req, res) => {
  try {
    const intern = await findInternById(req.params.id);
    if (!intern || !intern.letterPath) {
      return res.status(404).json({ success: false, message: 'PDF letter not found. Generate PDF first.' });
    }

    if (!fs.existsSync(intern.letterPath)) {
      return res.status(404).json({ success: false, message: 'PDF file does not exist on disk.' });
    }

    const filename = path.basename(intern.letterPath);
    return res.download(intern.letterPath, filename);
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = {
  generateLetterForIntern,
  generateAllLetters,
  previewHtml,
  downloadPdf
};
