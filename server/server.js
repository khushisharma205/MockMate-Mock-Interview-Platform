require('dotenv').config();

const app = require('./app');
const connectDB = require('./config/db');

async function startServer() {
  try {
    if (!process.env.JWT_SECRET) {
      throw new Error('JWT_SECRET is missing. Copy .env.example to .env and set it.');
    }

    await connectDB();

    const port = process.env.PORT || 5000;
    app.listen(port, () => {
      console.log(`MockMate API listening on port ${port}`);
    });
  } catch (error) {
    console.error('Server startup failed:', error.message);
    process.exitCode = 1;
  }
}

startServer();
