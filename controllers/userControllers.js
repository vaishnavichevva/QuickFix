import asyncHandler from 'express-async-handler';
import Complaint from '../models/complaint.js';
import User from '../models/user.js'; // 🔑 REQUIRED for getProfile
import { CustomError } from '../utils/errorHandler.js';
import multer from 'multer';
import path from 'path';
import nodemailer from 'nodemailer';

// Configure multer for image uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/');
  },
  filename: (req, file, cb) => {
    cb(null, Date.now() + path.extname(file.originalname));
  }
});

const upload = multer({
  storage: storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed!'), false);
    }
  }
});

// Email transporter
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  }
});

// 🔑 NOTE: I'm using the function name 'createComplaint' here to match 
// the export in this file. If your routes use 'submitComplaint', you must rename this function.

// Function 1: createComplaint (Matches the export name in this file)
export const createComplaint = [
  upload.array('images', 5), // Allow up to 5 images
  asyncHandler(async (req, res) => {
    console.log('Request body:', req.body);
    console.log('Request files:', req.files);

    const { title, description, category } = req.body;

    if (!title || !category) {
      throw new CustomError('Title and category are required', 400);
    }

    const imagePaths = req.files ? req.files.map(file => file.path) : [];

    const complaint = await Complaint.create({
      title,
      description,
      category,
      images: imagePaths, // Store array of image paths
      submittedBy: req.user.id,
    });

    // Auto-assign to serviceman based on category
    if (category === 'Other') {
      // For "Other" category, don't auto-assign - send to admin for manual assignment
      complaint.status = 'New';
      await complaint.save();

      // Send email to admin about new "Other" category complaint
      const admin = await User.findOne({ role: 'admin' });
      if (admin && admin.email) {
        const mailOptions = {
          from: process.env.EMAIL_USER,
          to: admin.email,
          subject: `New Complaint in "Other" Category - Manual Assignment Required`,
          text: `Dear Admin,\n\nA new complaint has been submitted in the "Other" category that requires manual assignment.\n\nComplaint Details:\nTitle: ${complaint.title}\nDescription: ${complaint.description}\nSubmitted by: ${req.user.name}\n\nPlease review and assign this complaint to an appropriate serviceman.\n\nBest regards,\nQuickFix System`
        };

        transporter.sendMail(mailOptions, (error, info) => {
          if (error) {
            console.error('Admin notification email send error:', error);
          } else {
            console.log('Admin notification email sent successfully:', info.response);
          }
        });
      }
    } else {
      // Auto-assign for specific categories
      const serviceman = await User.findOne({ role: 'service', category: category });
      if (serviceman) {
        complaint.assignedTo = serviceman._id;
        complaint.status = 'In Progress';
        await complaint.save();

        // Send assignment email to serviceman
        let imageText = '';
        if (imagePaths.length > 0) {
          const imageUrls = imagePaths.map(path => `http://localhost:5003/${path}`).join('\n');
          imageText = `\n\nImages uploaded by student:\n${imageUrls}`;
        }
        const mailOptions = {
          from: process.env.EMAIL_USER,
          to: serviceman.email,
          subject: `New Complaint Assigned - ${complaint.title}`,
          text: `Dear ${serviceman.name},\n\nA new complaint has been assigned to you:\n\nTitle: ${complaint.title}\nCategory: ${complaint.category}\nDescription: ${complaint.description}\nSubmitted by: ${req.user.name}${imageText}\n\nPlease check your dashboard and update the status accordingly.\n\nBest regards,\nQuickFix Team`
        };

        transporter.sendMail(mailOptions, (error, info) => {
          if (error) {
            console.error('Assignment email send error:', error);
          } else {
            console.log('Assignment email sent successfully:', info.response);
          }
        });
      }
    }

    res.status(201).json({ complaint });
  })
];

// Function 2: getMyComplaints
export const getMyComplaints = asyncHandler(async (req, res) => {
  const { status, category, date } = req.query;
  let filter = { submittedBy: req.user.id };

  if (status) filter.status = status;
  if (category) filter.category = category;
  if (date) {
    const startDate = new Date(date);
    const endDate = new Date(date);
    endDate.setDate(endDate.getDate() + 1);
    filter.createdAt = { $gte: startDate, $lt: endDate };
  }

  const complaints = await Complaint.find(filter).populate(
    'assignedTo',
    'name email'
  ).sort({ createdAt: -1 });
  res.json({ complaints });
});

// 🔑 Function 3: getProfile (THE MISSING FUNCTION)
export const getProfile = asyncHandler(async (req, res) => {
    // Retrieve user data using the ID from the token, excluding the password field
    const user = await User.findById(req.user.id).select('-password');

    if (!user) {
        throw new CustomError("User not found.", 404);
    }

    res.status(200).json({
        user: {
            id: user._id,
            name: user.name,
            email: user.email,
            role: user.role,
            studentID: user.studentID,
            phoneNumber: user.phoneNumber,
            category: user.category,
        }
    });
});

// Function 4: updateProfile
export const updateProfile = asyncHandler(async (req, res) => {
    const { name, email, phoneNumber, category } = req.body;

    const updateData = {};
    if (name) updateData.name = name;
    if (email) updateData.email = email;
    if (phoneNumber) updateData.phoneNumber = phoneNumber;

    // Only allow category updates for servicemen
    if (category && req.user.role === 'service') {
        updateData.category = category;
    }

    const user = await User.findByIdAndUpdate(req.user.id, updateData, { new: true }).select('-password');

    if (!user) {
        throw new CustomError("User not found.", 404);
    }

    res.status(200).json({
        message: "Profile updated successfully",
        user: {
            id: user._id,
            name: user.name,
            email: user.email,
            role: user.role,
            studentID: user.studentID,
            phoneNumber: user.phoneNumber,
            category: user.category,
        }
    });
});