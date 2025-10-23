import express from 'express';
// We'll use the user controller's logic to submit a complaint
import { createComplaint } from '../controllers/userControllers.js'; 
import { protect, authorizeRoles } from '../middleware/auth.js'; 

const router = express.Router();

// This endpoint is hit by the form submission.
// Only authenticated Students should be able to submit a new complaint.
// POST /api/complaints (or /api/users/complaints, depending on your server.js setup)
router.post('/', protect, authorizeRoles('student'), createComplaint);

export default router;