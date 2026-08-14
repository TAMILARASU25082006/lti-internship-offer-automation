const mongoose = require('mongoose');

const emailLogSchema = new mongoose.Schema(
  {
    internId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Intern',
      required: true
    },
    internName: {
      type: String,
      required: true
    },
    recipientEmail: {
      type: String,
      required: true,
      index: true
    },
    offerLetterNumber: {
      type: String,
      required: true
    },
    status: {
      type: String,
      enum: ['SUCCESS', 'FAILED', 'SIMULATED'],
      required: true
    },
    subject: {
      type: String,
      required: true
    },
    errorMessage: {
      type: String,
      default: null
    },
    sentAt: {
      type: Date,
      default: Date.now
    }
  },
  {
    timestamps: true
  }
);

module.exports = mongoose.model('EmailLog', emailLogSchema);
