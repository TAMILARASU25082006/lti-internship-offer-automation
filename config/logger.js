const fs = require('fs');
const path = require('path');

const logDir = path.join(__dirname, '../logs');
if (!fs.existsSync(logDir)) {
  fs.mkdirSync(logDir, { recursive: true });
}

const logFilePath = path.join(logDir, 'app.log');

const maskSecrets = (message) => {
  if (typeof message !== 'string') return message;
  return message
    .replace(/(password|EMAIL_PASSWORD|secret|token)\s*=\s*['"]?[^'"\s]+['"]?/gi, '$1=***MASKED***')
    .replace(/"(password|smtpPass|token)":\s*"[^"]+"/gi, '"$1":"***MASKED***"');
};

const writeLog = (level, message, meta = {}) => {
  const timestamp = new Date().toISOString();
  const safeMessage = maskSecrets(message);
  const metaString = Object.keys(meta).length ? ` | ${JSON.stringify(meta)}` : '';
  const logLine = `[${timestamp}] [${level.toUpperCase()}] ${safeMessage}${metaString}\n`;

  console.log(`[${level.toUpperCase()}] ${safeMessage}`);

  fs.appendFile(logFilePath, logLine, (err) => {
    if (err) console.error('Failed to write to app.log:', err.message);
  });
};

module.exports = {
  info: (msg, meta) => writeLog('info', msg, meta),
  warn: (msg, meta) => writeLog('warn', msg, meta),
  error: (msg, meta) => writeLog('error', msg, meta),
  debug: (msg, meta) => writeLog('debug', msg, meta)
};
