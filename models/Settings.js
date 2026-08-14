const mongoose = require('mongoose');

const settingsSchema = new mongoose.Schema(
  {
    companyName: {
      type: String,
      default: 'LTI'
    },
    ctoName: {
      type: String,
      default: 'TAMILARASU P'
    },
    ctoTitle: {
      type: String,
      default: 'CTO'
    },
    logoUrl: {
      type: String,
      default: ''
    },
    emailDelayMs: {
      type: Number,
      default: 1500
    },
    testMode: {
      type: Boolean,
      default: true
    }
  },
  {
    timestamps: true
  }
);

// Helper static method to get or create singleton settings document
settingsSchema.statics.getSettings = async function () {
  let settings = await this.findOne();
  if (!settings) {
    settings = await this.create({
      companyName: process.env.COMPANY_NAME || 'LTI',
      ctoName: process.env.CTO_NAME || 'TAMILARASU P',
      ctoTitle: process.env.CTO_TITLE || 'CTO',
      testMode: process.env.TEST_MODE === 'true'
    });
  }
  return settings;
};

module.exports = mongoose.model('Settings', settingsSchema);
