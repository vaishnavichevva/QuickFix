import express from 'express';
import * as userCtrl from '../controllers/userControllers.js';
import { protect, authorizeRoles } from '../middleware/auth.js'; 

const router = express.Router();

// Middleware applied to ALL Student (User) routes:
// 1. Must be authenticated (protect)
// 2. Must have the 'student' role (authorizeRoles('student'))
router.use(protect);

// POST /api/users/complaints - Submit a new complaint
router.post('/complaints', userCtrl.createComplaint);

// GET /api/users/complaints - Get all complaints submitted by the logged-in student
router.get('/complaints', userCtrl.getMyComplaints);

// GET /api/users/profile - Get user's own profile details
router.get('/profile', userCtrl.getProfile);

// PUT /api/users/profile - Update user's own profile
router.put('/profile', userCtrl.updateProfile);


export default router;