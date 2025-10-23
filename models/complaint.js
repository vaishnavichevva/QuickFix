// models/complaint.js (UPDATED)
import mongoose from 'mongoose';

const complaintSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true,
  },
  description: {
    type: String,
    required: true,
  },
  // 🔑 ADDED: The category field from the frontend form
  category: {
    type: String,
    required: true, // You defined it as required in the HTML
    enum: ['Electrical', 'Plumbing', 'Civil', 'Carpentry', 'Cleaning', 'Pest Control', 'Internet', 'Water Problem', 'IT Support/Device Repair', 'Other'], // Updated categories
  },
  status: {
    type: String,
    enum: ['New', 'In Progress', 'Resolved', 'Closed'],
    default: 'New',
  },
  
  // ... Relationships (submittedBy and assignedTo remain the same) ...
  submittedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User', 
    required: true,
  },
  assignedTo: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: false,
  },
  images: [{
    type: String, // Array of paths to uploaded images
    required: false,
  }],

}, { timestamps: true });

const Complaint = mongoose.model('Complaint', complaintSchema);
export default Complaint;