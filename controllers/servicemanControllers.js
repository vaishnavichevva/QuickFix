import asyncHandler from 'express-async-handler';
import Complaint from "../models/complaint.js";
import User from "../models/user.js"; // 🔑 REQUIRED: Must import User model for getProfile
import { CustomError } from '../utils/errorHandler.js';
import nodemailer from 'nodemailer';
import multer from 'multer';
import path from 'path';

// Configure multer for proof image uploads
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, 'uploads/');
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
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

/**
 * @desc    Get all complaints assigned to the logged-in service man
 * @route   GET /api/servicemen/assigned
 * @access  Private/Service
 */
export const getAssignedComplaints = asyncHandler(async (req, res) => {
  const { status, category, date } = req.query;
  let filter = { assignedTo: req.user.id };

  if (status) filter.status = status;
  if (category) filter.category = category;
  if (date) {
    const startDate = new Date(date);
    const endDate = new Date(date);
    endDate.setDate(endDate.getDate() + 1);
    filter.createdAt = { $gte: startDate, $lt: endDate };
  }

  const complaints = await Complaint.find(filter)
    .populate('submittedBy', 'name email studentID phoneNumber')
    .sort({ createdAt: -1 });

  res.status(200).json({
    count: complaints.length,
    complaints,
  });
});

/**
 * @desc    Update complaint status
 * @route   PUT /api/servicemen/complaints/:id/status
 * @access  Private/Service
 */
export const updateComplaintStatus = [
  upload.array('proofImages', 5), // Allow up to 5 proof images
  asyncHandler(async (req, res) => {
    const { status, notes } = req.body;
    const allowedStatuses = ['New', 'In Progress', 'Resolved', 'Closed'];

    if (!allowedStatuses.includes(status)) {
      throw new CustomError('Invalid status provided.', 400);
    }

    const complaint = await Complaint.findById(req.params.id).populate('submittedBy', 'email name');

    if (!complaint) {
      throw new CustomError("Complaint not found.", 404);
    }

    if (complaint.assignedTo.toString() !== req.user.id.toString()) {
      throw new CustomError("Not authorized to update this complaint.", 403);
    }

    const oldStatus = complaint.status;
    complaint.status = status;
    complaint.notes = notes;

    // Handle proof images
    const proofImagePaths = req.files ? req.files.map(file => file.path) : [];
    if (proofImagePaths.length > 0) {
      complaint.proofImages = proofImagePaths;
    }

    const updatedComplaint = await complaint.save();

    // Send email notification if status changed
    if (oldStatus !== status && complaint.submittedBy.email) {
      let imageText = '';
      if (proofImagePaths.length > 0) {
        const imageUrls = proofImagePaths.map(path => `http://localhost:5003/${path}`).join('\n');
        imageText = `\n\nProof images uploaded by serviceman:\n${imageUrls}`;
      }

      const mailOptions = {
        from: process.env.EMAIL_USER,
        to: complaint.submittedBy.email,
        subject: `Complaint Status Update - ${complaint.title}`,
        text: `Dear ${complaint.submittedBy.name},\n\nYour complaint "${complaint.title}" status has been updated from "${oldStatus}" to "${status}".\n\nServiceman Notes: ${notes || 'No additional notes.'}${imageText}\n\nThank you for using our service.\n\nBest regards,\nQuickFix Team`
      };

      try {
        const info = await transporter.sendMail(mailOptions);
        console.log('Status update email sent successfully:', info.response);
      } catch (error) {
        console.error('Email send error:', error.message);
      }
    }

    res.status(200).json({
      message: `Complaint status updated to ${status}.`,
      complaint: updatedComplaint,
    });
  })
];

/**
 * @desc    Get the logged-in service man's own profile data
 * @route   GET /api/servicemen/profile
 * @access  Private/Service
 */
export const getProfile = asyncHandler(async (req, res) => {
    // 🔑 THE MISSING FUNCTION: Retrieves the user's data from the database
    const user = await User.findById(req.user.id).select('-password');
    
    if (!user) {
        throw new CustomError("Service Man profile not found.", 404);
    }

    res.status(200).json({
        user: {
            id: user._id,
            name: user.name,
            email: user.email,
            role: user.role,
        }
    });
});