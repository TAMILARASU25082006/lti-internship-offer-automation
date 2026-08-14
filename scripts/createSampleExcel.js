const xlsx = require('xlsx');
const path = require('path');
const fs = require('fs');

const sampleData = [
  {
    Name: 'Arun Kumar',
    Email: 'arun.kumar@example.com',
    Phone: '9876543210',
    Course: 'Full Stack Web Development',
    StartDate: '01-08-2026',
    EndDate: '30-09-2026',
    InternshipType: 'Internship'
  },
  {
    Name: 'Priya Sharma',
    Email: 'priya.sharma@example.com',
    Phone: '9876543211',
    Course: 'Data Science & AI',
    StartDate: '15-08-2026',
    EndDate: '15-10-2026',
    InternshipType: 'Internship'
  },
  {
    Name: 'Rahul Verma',
    Email: 'rahul.verma@example.com',
    Phone: '9876543212',
    Course: 'Cyber Security',
    StartDate: '01-09-2026',
    EndDate: '30-11-2026',
    InternshipType: 'Internship'
  },
  {
    Name: 'Invalid Email Intern',
    Email: 'invalid-email-format',
    Phone: '9876543213',
    Course: 'UI/UX Design',
    StartDate: '01-08-2026',
    EndDate: '30-09-2026',
    InternshipType: 'Internship'
  },
  {
    Name: 'Duplicate Email Intern',
    Email: 'arun.kumar@example.com',
    Phone: '9876543214',
    Course: 'Cloud Computing',
    StartDate: '01-08-2026',
    EndDate: '30-09-2026',
    InternshipType: 'Internship'
  }
];

const worksheet = xlsx.utils.json_to_sheet(sampleData);
const workbook = xlsx.utils.book_new();
xlsx.utils.book_append_sheet(workbook, worksheet, 'Interns');

const outputPath = path.join(__dirname, '../sample_interns.xlsx');
xlsx.writeFile(workbook, outputPath);

console.log(`Sample Excel file created successfully at: ${outputPath}`);
