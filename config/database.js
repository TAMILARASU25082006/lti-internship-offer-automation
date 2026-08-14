const mongoose = require('mongoose');

const connectDB = async () => {
  const primaryUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/lti_offer_db';

  try {
    // Attempt connection to primary MongoDB (local or Atlas) with short timeout
    const conn = await mongoose.connect(primaryUri, {
      serverSelectionTimeoutMS: 2000
    });

    console.log(`[MongoDB] Connected successfully to external host: ${conn.connection.host}`);
    return conn;
  } catch (error) {
    console.warn(`[MongoDB Warning] Could not connect to primary MongoDB at ${primaryUri} (${error.message}).`);
    console.log(`[MongoDB] Launching automatic In-Memory MongoDB Server fallback...`);

    try {
      const { MongoMemoryServer } = require('mongodb-memory-server');
      const mongod = await MongoMemoryServer.create();
      const memoryUri = mongod.getUri();

      const conn = await mongoose.connect(memoryUri);
      console.log(`[MongoDB] Successfully connected to In-Memory Database at: ${memoryUri}`);
      console.log(`[MongoDB] Zero-config mode active! Application is 100% operational.`);
      return conn;
    } catch (memError) {
      console.error(`[MongoDB Fatal] In-Memory MongoDB startup failed: ${memError.message}`);
    }
  }
};

module.exports = connectDB;
