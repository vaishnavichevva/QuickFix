import asyncHandler from 'express-async-handler';
import Complaint from '../models/complaint.js';
import User from '../models/user.js';
import { CustomError } from '../utils/errorHandler.js';
import nodemailer from 'nodemailer';

// Email transporter
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  }
});

export const getAllComplaints = asyncHandler(async (req, res) => {
  const { status, category, date } = req.query;
  let filter = {};

  if (status) filter.status = status;
  if (category) filter.category = category;
  if (date) {
    const startDate = new Date(date);
    const endDate = new Date(date);
    endDate.setDate(endDate.getDate() + 1);
    filter.createdAt = { $gte: startDate, $lt: endDate };
  }

  const complaints = await Complaint.find(filter)
    .populate('submittedBy', 'name email studentID')
    .populate('assignedTo', 'name email')
    .sort({ createdAt: -1 });

  res.json({ complaints });
});

export const assignComplaint = asyncHandler(async (req, res) => {
  const complaintId = req.params.id;
  const { servicemanId } = req.body;

  const serviceman = await User.findById(servicemanId);

  // 🔑 FIX 1: Check against 'service' role defined in user model enum
  if (!serviceman || serviceman.role !== 'service') {
    throw new CustomError('Provided user is not a valid Service Man.', 400);
  }

  const complaint = await Complaint.findByIdAndUpdate(
    complaintId,
    // 🔑 FIX 2: Use consistent status naming ('In Progress')
    { assignedTo: servicemanId, status: 'In Progress' },
    { new: true }
  ).populate('submittedBy', 'name email');

  if (!complaint) {
    throw new CustomError('Complaint not found.', 404);
  }

  // Send assignment email to serviceman
  const imageText = complaint.images && complaint.images.length > 0
    ? `\n\nImages uploaded by student:\n${complaint.images.map(img => `http://localhost:5003/${img}`).join('\n')}`
    : '';

  const mailOptions = {
    from: process.env.EMAIL_USER,
    to: serviceman.email,
    subject: `New Complaint Assigned - ${complaint.title}`,
    text: `Dear ${serviceman.name},\n\nA new complaint has been assigned to you by the admin:\n\nTitle: ${complaint.title}\nCategory: ${complaint.category}\nDescription: ${complaint.description}\nSubmitted by: ${complaint.submittedBy?.name || 'Unknown'}${imageText}\n\nPlease check your dashboard and update the status accordingly.\n\nBest regards,\nQuickFix Admin Team`
  };

  try {
    const info = await transporter.sendMail(mailOptions);
    console.log('Admin assignment email sent successfully:', info.response);
  } catch (error) {
    console.error('Admin assignment email send error:', error.message);
  }

  res.json({ complaint });
});

export const updateComplaintStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;

  const allowedStatuses = ['New', 'In Progress', 'Resolved', 'Closed'];
  if (!allowedStatuses.includes(status)) {
    throw new CustomError('Invalid status provided. Must be one of: New, In Progress, Resolved, Closed.', 400);
  }

  const complaint = await Complaint.findById(req.params.id).populate('submittedBy', 'email name');

  if (!complaint) {
    throw new CustomError('Complaint not found.', 404);
  }

  const oldStatus = complaint.status;
  complaint.status = status;
  const updatedComplaint = await complaint.save();

  // Send email notification if status changed
  if (oldStatus !== status && complaint.submittedBy.email) {
    const mailOptions = {
      from: process.env.EMAIL_USER,
      to: complaint.submittedBy.email,
      subject: `Complaint Status Update - ${complaint.title}`,
      text: `Dear ${complaint.submittedBy.name},\n\nYour complaint "${complaint.title}" status has been updated from "${oldStatus}" to "${status}".\n\nThank you for using our service.\n\nBest regards,\nQuickFix Team`
    };

    try {
      const info = await transporter.sendMail(mailOptions);
      console.log('Admin status update email sent successfully:', info.response);
    } catch (error) {
      console.error('Email send error:', error.message);
    }
  }

  res.json({ complaint: updatedComplaint });
});

export const getServicemen = asyncHandler(async (req, res) => {
  const { category } = req.query;
  let filter = { role: 'service' };

  if (category && category !== 'multiskilled') {
    filter.category = category;
  } else if (category === 'multiskilled') {
    // Specifically filter for multiskilled servicemen
    filter.category = 'multiskilled';
  }

  const servicemen = await User.find(filter).select('name email category');
  res.json({ servicemen });
});