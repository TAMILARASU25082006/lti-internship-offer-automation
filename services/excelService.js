const xlsx = require('xlsx');
const Intern = require('../models/Intern');

/**
 * Validates basic email syntax
 */
const isValidEmail = (email) => {
  if (!email || typeof email !== 'string') return false;
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email.trim());
};

/**
 * Parses and validates Excel/CSV file buffer or path
 */
const parseAndValidateExcel = async (filePath) => {
  const workbook = xlsx.readFile(filePath);
  const firstSheetName = workbook.SheetNames[0];
  const worksheet = workbook.Sheets[firstSheetName];
  
  // Convert sheet to JSON rows
  const rawRows = xlsx.utils.sheet_to_json(worksheet, { defval: '' });

  if (!rawRows || rawRows.length === 0) {
    throw new Error('The uploaded file is empty or contains no readable data rows.');
  }

  // Detect column mapping (handle case variations and trimmed headers)
  const sampleRow = rawRows[0];
  const keys = Object.keys(sampleRow).map(k => String(k).trim());

  const getColVal = (row, possibleNames) => {
    for (const key of Object.keys(row)) {
      const cleanKey = key.trim().toLowerCase();
      if (possibleNames.map(p => p.toLowerCase()).includes(cleanKey)) {
        return String(row[key]).trim();
      }
    }
    return '';
  };

  const validRows = [];
  const invalidRows = [];
  const seenEmailsInFile = new Set();

  // Fetch existing emails from database for duplicate check
  const existingInterns = await Intern.find({}, 'email').lean();
  const dbEmailsSet = new Set(existingInterns.map(i => i.email.toLowerCase()));

  for (let i = 0; i < rawRows.length; i++) {
    const row = rawRows[i];
    const rowNumber = i + 2; // Row number in sheet (accounting for header)

    const name = getColVal(row, ['Name', 'Student Name', 'Intern Name', 'Full Name']);
    const email = getColVal(row, ['Email', 'Email Address', 'EmailID']);
    const phone = getColVal(row, ['Phone', 'Phone Number', 'Mobile', 'Contact']);
    const course = getColVal(row, ['Course', 'Program', 'Domain', 'Technology']);
    const startDate = getColVal(row, ['StartDate', 'Start Date', 'From']);
    const endDate = getColVal(row, ['EndDate', 'End Date', 'To']);
    const internshipType = getColVal(row, ['InternshipType', 'Internship Type', 'Type']) || 'Internship';

    const errors = [];

    // Validation checks
    if (!name) errors.push('Missing Name');
    if (!email) {
      errors.push('Missing Email');
    } else if (!isValidEmail(email)) {
      errors.push(`Invalid email format: "${email}"`);
    } else {
      const lowerEmail = email.toLowerCase();
      if (seenEmailsInFile.has(lowerEmail)) {
        errors.push(`Duplicate email in uploaded file: "${email}"`);
      } else if (dbEmailsSet.has(lowerEmail)) {
        errors.push(`Email already exists in database: "${email}"`);
      }
    }

    if (!course) errors.push('Missing Course');
    if (!startDate) errors.push('Missing Start Date');
    if (!endDate) errors.push('Missing End Date');

    const parsedRecord = {
      rowNumber,
      name,
      email: email ? email.toLowerCase() : '',
      phone,
      course,
      startDate,
      endDate,
      internshipType
    };

    if (errors.length > 0) {
      invalidRows.push({
        ...parsedRecord,
        errors
      });
    } else {
      seenEmailsInFile.add(email.toLowerCase());
      validRows.push(parsedRecord);
    }
  }

  return {
    validRows,
    invalidRows,
    summary: {
      total: rawRows.length,
      valid: validRows.length,
      invalid: invalidRows.length
    }
  };
};

module.exports = {
  parseAndValidateExcel,
  isValidEmail
};
