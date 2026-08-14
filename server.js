require('dotenv').config();
const express = require('express');
const session = require('express-session');
const cors = require('cors');
const path = require('path');
const connectDB = require('./config/database');
const logger = require('./config/logger');
const { seedInitialAdmin } = require('./controllers/authController');

const app = express();
const PORT = process.env.PORT || 5000;

// Connect to MongoDB Database
connectDB();

// Core Middlewares
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Session Management Middleware
app.use(
  session({
    secret: process.env.SESSION_SECRET || 'lti_super_secret_session_key_2026',
    resave: false,
    saveUninitialized: false,
    cookie: {
      secure: process.env.NODE_ENV === 'production',
      httpOnly: true,
      maxAge: 24 * 60 * 60 * 1000 // 24 hours
    }
  })
);

// Serve Static Frontend Assets & Public Files
app.use(express.static(path.join(__dirname, 'public')));
app.use('/generated', express.static(path.join(__dirname, 'generated')));

// API Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/interns', require('./routes/interns'));
app.use('/api/letters', require('./routes/letters'));
app.use('/api/email', require('./routes/email'));
app.use('/api/settings', require('./routes/settings'));

// Server-side Page Auth Guard
const pageAuth = (req, res, next) => {
  if (req.session && req.session.admin) {
    return next();
  }
  return res.redirect('/login');
};

// HTML Views Route Handlers
app.get('/login', (req, res) => {
  if (req.session && req.session.admin) {
    return res.redirect('/dashboard');
  }
  res.sendFile(path.join(__dirname, 'views/login.html'));
});

app.get('/dashboard', pageAuth, (req, res) => {
  res.sendFile(path.join(__dirname, 'views/dashboard.html'));
});

app.get('/interns', pageAuth, (req, res) => {
  res.sendFile(path.join(__dirname, 'views/interns.html'));
});

app.get('/history', pageAuth, (req, res) => {
  res.sendFile(path.join(__dirname, 'views/history.html'));
});

app.get('/settings', pageAuth, (req, res) => {
  res.sendFile(path.join(__dirname, 'views/settings.html'));
});

// Default Root Redirect
app.get('/', (req, res) => {
  if (req.session && req.session.admin) {
    return res.redirect('/dashboard');
  }
  return res.redirect('/login');
});

// Global Error Handler Middleware
app.use((err, req, res, next) => {
  logger.error(`Unhandled Express Error: ${err.message}`, { stack: err.stack });
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Internal Server Error'
  });
});

// Start Express Server
app.listen(PORT, async () => {
  logger.info(`==================================================`);
  logger.info(`  LTI Internship Offer Letter Automation System`);
  logger.info(`  Server running on http://localhost:${PORT}`);
  logger.info(`  TEST_MODE: ${process.env.TEST_MODE || 'true'}`);
  logger.info(`==================================================`);

  // Auto seed admin account if none exists
  await seedInitialAdmin();
});
