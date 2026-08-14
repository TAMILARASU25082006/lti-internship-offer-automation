const path = require('path');
const fs = require('fs');
const multer = require('multer');
const mongoose = require('mongoose');
const { parseAndValidateExcel } = require('../services/excelService');
const Intern = require('../models/Intern');
const logger = require('../config/logger');

// In-Memory Fallback Array for Intern Records
let memoryInterns = [];
let memoryOfferSeq = 1;

const generateMemoryOfferNumber = () => {
  const year = new Date().getFullYear();
  const numStr = String(memoryOfferSeq++).padStart(3, '0');
  return `LTI/INT/${year}/${numStr}`;
};

// Multer Storage setup for file uploads
const uploadDir = path.join(__dirname, '../uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    const ext = path.extname(file.originalname);
    cb(null, `interns_${uniqueSuffix}${ext}`);
  }
});

const fileFilter = (req, file, cb) => {
  const allowedExtensions = ['.xlsx', '.xls', '.csv'];
  const ext = path.extname(file.originalname).toLowerCase();
  if (allowedExtensions.includes(ext)) {
    cb(null, true);
  } else {
    cb(new Error('Invalid file type. Only .xlsx, .xls, and .csv files are allowed.'));
  }
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 10 * 1024 * 1024 }
}).single('file');

/**
 * POST /api/interns/upload-preview
 */
const uploadAndPreview = (req, res) => {
  upload(req, res, async (err) => {
    if (err) {
      return res.status(400).json({ success: false, message: err.message });
    }

    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Please select an Excel or CSV file to upload.' });
    }

    try {
      const filePath = req.file.path;
      logger.info(`Excel upload received: ${req.file.originalname} (${req.file.size} bytes)`);

      const result = await parseAndValidateExcel(filePath);

      fs.unlink(filePath, () => {});

      return res.json({
        success: true,
        summary: result.summary,
        validRows: result.validRows,
        invalidRows: result.invalidRows
      });
    } catch (error) {
      if (req.file && fs.existsSync(req.file.path)) {
        fs.unlink(req.file.path, () => {});
      }
      logger.error(`Excel processing error: ${error.message}`);
      return res.status(400).json({ success: false, message: error.message });
    }
  });
};

/**
 * POST /api/interns/confirm-import
 */
const confirmImport = async (req, res) => {
  try {
    const { validRows } = req.body;

    if (!Array.isArray(validRows) || validRows.length === 0) {
      return res.status(400).json({ success: false, message: 'No valid rows provided for import.' });
    }

    const insertedInterns = [];
    const isDbConnected = mongoose.connection.readyState === 1;

    for (const record of validRows) {
      let offerLetterNumber;

      if (isDbConnected) {
        try {
          offerLetterNumber = await Intern.generateNextOfferNumber();
          const newIntern = new Intern({
            name: record.name,
            email: record.email,
            phone: record.phone || '',
            course: record.course,
            startDate: record.startDate,
            endDate: record.endDate,
            internshipType: record.internshipType || 'Internship',
            offerLetterNumber,
            emailStatus: 'PENDING'
          });
          await newIntern.save();
          insertedInterns.push(newIntern);
          continue;
        } catch (dbErr) {
          logger.warn(`MongoDB save failed (${dbErr.message}). Using memory fallback...`);
        }
      }

      // Memory Fallback
      offerLetterNumber = generateMemoryOfferNumber();
      const memIntern = {
        _id: 'mem_' + Date.now() + '_' + Math.random().toString(36).substring(2, 7),
        name: record.name,
        email: record.email,
        phone: record.phone || '',
        course: record.course,
        startDate: record.startDate,
        endDate: record.endDate,
        internshipType: record.internshipType || 'Internship',
        offerLetterNumber,
        letterPath: null,
        emailStatus: 'PENDING',
        emailSentAt: null,
        emailError: null,
        createdAt: new Date(),
        updatedAt: new Date()
      };
      memoryInterns.push(memIntern);
      insertedInterns.push(memIntern);
    }

    logger.info(`Successfully imported ${insertedInterns.length} interns.`);
    return res.json({
      success: true,
      message: `Successfully imported ${insertedInterns.length} interns.`,
      count: insertedInterns.length
    });
  } catch (error) {
    logger.error(`Confirm import failed: ${error.message}`);
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * GET /api/interns
 */
const getInterns = async (req, res) => {
  try {
    const { search, status } = req.query;
    let list = [];

    if (mongoose.connection.readyState === 1) {
      try {
        const query = {};
        if (status) query.emailStatus = status;
        if (search) {
          query.$or = [
            { name: new RegExp(search, 'i') },
            { email: new RegExp(search, 'i') },
            { course: new RegExp(search, 'i') },
            { offerLetterNumber: new RegExp(search, 'i') }
          ];
        }
        list = await Intern.find(query).sort({ createdAt: -1 }).lean();
      } catch (err) {
        logger.warn(`MongoDB query error (${err.message}). Using memory list...`);
        list = memoryInterns;
      }
    } else {
      list = memoryInterns;
    }

    // Apply filter on memory list if used
    if (list === memoryInterns) {
      if (status) {
        list = list.filter(i => i.emailStatus === status);
      }
      if (search) {
        const s = search.toLowerCase();
        list = list.filter(i =>
          i.name.toLowerCase().includes(s) ||
          i.email.toLowerCase().includes(s) ||
          i.course.toLowerCase().includes(s) ||
          i.offerLetterNumber.toLowerCase().includes(s)
        );
      }
    }

    const totalInterns = list.length;
    const lettersGenerated = list.filter(i => ['GENERATED', 'SENT'].includes(i.emailStatus)).length;
    const emailsSent = list.filter(i => i.emailStatus === 'SENT').length;
    const emailsPending = list.filter(i => i.emailStatus === 'PENDING').length;
    const emailsFailed = list.filter(i => i.emailStatus === 'FAILED').length;

    return res.json({
      success: true,
      stats: {
        totalInterns,
        lettersGenerated,
        emailsSent,
        emailsPending,
        emailsFailed
      },
      count: list.length,
      interns: list
    });
  } catch (error) {
    logger.error(`Failed to fetch interns: ${error.message}`);
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * GET /api/interns/:id
 */
const getInternById = async (req, res) => {
  try {
    if (mongoose.connection.readyState === 1) {
      try {
        const intern = await Intern.findById(req.params.id);
        if (intern) return res.json({ success: true, intern });
      } catch (err) {}
    }

    const memIntern = memoryInterns.find(i => String(i._id) === String(req.params.id));
    if (!memIntern) {
      return res.status(404).json({ success: false, message: 'Intern not found' });
    }
    return res.json({ success: true, intern: memIntern });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * DELETE /api/interns/:id
 */
const deleteIntern = async (req, res) => {
  try {
    let deletedPath = null;

    if (mongoose.connection.readyState === 1) {
      try {
        const intern = await Intern.findByIdAndDelete(req.params.id);
        if (intern) {
          if (intern.letterPath && fs.existsSync(intern.letterPath)) {
            fs.unlink(intern.letterPath, () => {});
          }
          return res.json({ success: true, message: 'Intern record deleted successfully.' });
        }
      } catch (err) {}
    }

    const idx = memoryInterns.findIndex(i => String(i._id) === String(req.params.id));
    if (idx !== -1) {
      const removed = memoryInterns.splice(idx, 1)[0];
      if (removed.letterPath && fs.existsSync(removed.letterPath)) {
        fs.unlink(removed.letterPath, () => {});
      }
      return res.json({ success: true, message: 'Intern record deleted successfully.' });
    }

    return res.status(404).json({ success: false, message: 'Intern record not found.' });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = {
  uploadAndPreview,
  confirmImport,
  getInterns,
  getInternById,
  deleteIntern,
  memoryInterns
};
