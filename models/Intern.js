const mongoose = require('mongoose');

const internSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Intern name is required'],
      trim: true
    },
    email: {
      type: String,
      required: [true, 'Intern email is required'],
      trim: true,
      lowercase: true,
      index: true
    },
    phone: {
      type: String,
      trim: true,
      default: ''
    },
    course: {
      type: String,
      required: [true, 'Course name is required'],
      trim: true
    },
    startDate: {
      type: String,
      required: [true, 'Start date is required'],
      trim: true
    },
    endDate: {
      type: String,
      required: [true, 'End date is required'],
      trim: true
    },
    internshipType: {
      type: String,
      default: 'Internship',
      trim: true
    },
    offerLetterNumber: {
      type: String,
      unique: true,
      required: true,
      index: true
    },
    letterPath: {
      type: String,
      default: null
    },
    emailStatus: {
      type: String,
      enum: ['PENDING', 'GENERATED', 'SENT', 'FAILED'],
      default: 'PENDING',
      index: true
    },
    emailSentAt: {
      type: Date,
      default: null
    },
    emailError: {
      type: String,
      default: null
    }
  },
  {
    timestamps: true
  }
);

// Helper static function to generate next offer letter number (e.g. LTI/INT/2026/001)
internSchema.statics.generateNextOfferNumber = async function () {
  const currentYear = new Date().getFullYear();
  const prefix = `LTI/INT/${currentYear}/`;
  
  // Find highest offer number for the current year
  const lastIntern = await this.findOne({
    offerLetterNumber: new RegExp(`^LTI/INT/${currentYear}/`)
  })
    .sort({ offerLetterNumber: -1 })
    .lean();

  let nextSequence = 1;
  if (lastIntern && lastIntern.offerLetterNumber) {
    const parts = lastIntern.offerLetterNumber.split('/');
    const lastNum = parseInt(parts[parts.length - 1], 10);
    if (!isNaN(lastNum)) {
      nextSequence = lastNum + 1;
    }
  }

  const paddedNum = String(nextSequence).padStart(3, '0');
  return `${prefix}${paddedNum}`;
};

module.exports = mongoose.model('Intern', internSchema);
