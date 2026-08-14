const puppeteer = require('puppeteer');
const fs = require('fs');
const path = require('path');
const Settings = require('../models/Settings');
const logger = require('../config/logger');

const generatedDir = path.join(__dirname, '../generated');
if (!fs.existsSync(generatedDir)) {
  fs.mkdirSync(generatedDir, { recursive: true });
}

/**
 * Sanitizes strings for safe filesystem filenames
 */
const sanitizeFilename = (str) => {
  return str.replace(/[^a-zA-Z0-9_-]/g, '_').replace(/_+/g, '_');
};

/**
 * Generates rendered HTML string for preview or PDF generation
 */
const renderOfferLetterHtml = async (intern) => {
  const templatePath = path.join(__dirname, '../templates/offer-letter.html');
  let htmlTemplate = fs.readFileSync(templatePath, 'utf8');

  const settings = await Settings.getSettings();

  const formattedDate = new Date().toLocaleDateString('en-US', {
    day: '2-digit',
    month: 'long',
    year: 'numeric'
  });

  const placeholders = {
    '{{NAME}}': intern.name || '',
    '{{OFFER_NUMBER}}': intern.offerLetterNumber || '',
    '{{DATE}}': formattedDate,
    '{{COURSE}}': intern.course || '',
    '{{START_DATE}}': intern.startDate || '',
    '{{END_DATE}}': intern.endDate || '',
    '{{INTERNSHIP_TYPE}}': intern.internshipType || 'Internship',
    '{{CTO_NAME}}': settings.ctoName || 'TAMILARASU P',
    '{{CTO_TITLE}}': settings.ctoTitle || 'CTO',
    '{{COMPANY_NAME}}': settings.companyName || 'LTI'
  };

  let renderedHtml = htmlTemplate;
  for (const [key, val] of Object.entries(placeholders)) {
    const regex = new RegExp(key, 'g');
    renderedHtml = renderedHtml.replace(regex, val);
  }

  return renderedHtml;
};

/**
 * Renders HTML to PDF using Puppeteer
 */
const generateOfferLetterPDF = async (intern) => {
  let browser = null;
  try {
    const htmlContent = await renderOfferLetterHtml(intern);

    // Clean safe filename: LTI_Offer_Letter_Arun_Kumar_LTI_INT_2026_001.pdf
    const safeName = sanitizeFilename(intern.name);
    const safeOfferNum = sanitizeFilename(intern.offerLetterNumber);
    const fileName = `LTI_Offer_Letter_${safeName}_${safeOfferNum}.pdf`;
    const outputPath = path.join(generatedDir, fileName);

    logger.info(`Starting PDF generation for intern: ${intern.name} (${intern.offerLetterNumber})`);

    browser = await puppeteer.launch({
      headless: 'new',
      args: ['--no-sandbox', '--disable-setuid-sandbox']
    });

    const page = await browser.newPage();
    await page.setContent(htmlContent, { waitUntil: 'networkidle0' });

    await page.pdf({
      path: outputPath,
      format: 'A4',
      printBackground: true,
      margin: {
        top: '15mm',
        bottom: '15mm',
        left: '15mm',
        right: '15mm'
      }
    });

    await browser.close();
    browser = null;

    logger.info(`PDF successfully created at: ${outputPath}`);
    return {
      fileName,
      filePath: outputPath,
      relativeUrl: `/generated/${fileName}`
    };
  } catch (error) {
    if (browser) await browser.close();
    logger.error(`PDF generation failed for ${intern.email}: ${error.message}`);
    throw error;
  }
};

module.exports = {
  renderOfferLetterHtml,
  generateOfferLetterPDF
};
