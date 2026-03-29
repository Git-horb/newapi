const mongoose = require('mongoose');

let _connected = false;

async function connect() {
  if (_connected) return;
  const uri = process.env.MONGO_URI;
  if (!uri) throw new Error('MONGO_URI environment variable is not set');
  await mongoose.connect(uri, { dbName: 'davidxtech-download-api' });
  _connected = true;
  console.log('[DB] MongoDB connected');
}

module.exports = { connect };
