import express from 'express';
import dotenv from 'dotenv';
import connectDB from './config/db.js';
import cron from 'node-cron';
import nodemailer from 'nodemailer';
import Complaint from './models/complaint.js';
import User from './models/user.js';

// Import Routes
import authRoutes from './routes/authRoutes.js';
import userRoutes from './routes/userRoutes.js';
import servicemanRoutes from './routes/servicemanRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import complaintRoutes from './routes/complaintRoutes.js';
import globalErrorHandler from './utils/errorHandler.js';
// server.js
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
// ...

// ...
// Load environment variables
dotenv.config();

// Connect to Database
connectDB();

const app = express();

// Middleware
app.use(express.json()); // Body parser for JSON data
app.use(cors()); // This enables all CORS requests (good for development)
// 🔑 CORS SETUP (Crucial for frontend fetching)
app.use((req, res, next) => {
  // Allows any origin during development (*)
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  next();
});
// 🔑 END CORS SETUP

// Add body parser for form data (for multer)
app.use(express.urlencoded({ extended: true }));

// Serve static files from uploads directory
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Define Routes
// In server.js, you likely need a dedicated route file for this:

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/servicemen', servicemanRoutes);
app.use('/api/admin', adminRoutes);

app.use('/api', complaintRoutes); // or similar

// Basic default route
app.get('/', (req, res) => {
  res.send('API is running...');
});
// ... all your app.use('/api/...') routes go here ...

// 404 handler for unknown routes
app.all('*', (req, res, next) => {
  // Pass the error to the global handler
  next(new Error(`Can't find ${req.originalUrl} on this server!`));
});

// Email transporter for cron jobs
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  }
});

// Cron job to check for pending complaints weekly
cron.schedule('0 0 * * 0', async () => { // Every Sunday at midnight
  try {
    const oneWeekAgo = new Date();
    oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);

    const pendingComplaints = await Complaint.find({
      status: { $in: ['New', 'In Progress'] },
      createdAt: { $lt: oneWeekAgo }
    }).populate('assignedTo', 'email name');

    for (const complaint of pendingComplaints) {
      if (complaint.assignedTo && complaint.assignedTo.email) {
        const mailOptions = {
          from: process.env.EMAIL_USER,
          to: complaint.assignedTo.email,
          subject: `Pending Complaint Reminder - ${complaint.title}`,
          text: `Dear ${complaint.assignedTo.name},\n\nThis is a reminder that the complaint "${complaint.title}" has been pending for more than a week. Please update its status.\n\nBest regards,\nQuickFix Team`
        };

        try {
          const info = await transporter.sendMail(mailOptions);
          console.log('Weekly reminder email sent successfully:', info.response);
        } catch (error) {
          console.error('Weekly reminder email send error:', error.message);
        }
      }
    }
  } catch (error) {
    console.error('Cron job error:', error);
  }
});

// GLOBAL ERROR HANDLING MIDDLEWARE: This is the last middleware to be called
app.use(globalErrorHandler);

// Create uploads directory if it doesn't exist
import fs from 'fs';
if (!fs.existsSync('uploads')) {
  fs.mkdirSync('uploads');
}

// Server Listen
const PORT = process.env.PORT || 5004;

app.listen(PORT, () => {
  console.log(`📡 Server running on port ${PORT}`);
});