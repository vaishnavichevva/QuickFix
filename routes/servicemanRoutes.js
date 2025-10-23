import express from 'express';
import * as servicemanCtrl from '../controllers/servicemanControllers.js';
import { protect, authorizeRoles } from '../middleware/auth.js'; 

const router = express.Router();

// Middleware applied to ALL Service Man routes: 
// 1. Must be authenticated (protect)
// 2. Must have the 'service' role (authorizeRoles('service'))
router.use(protect, authorizeRoles('service'));

// GET /api/servicemen/assigned - Get complaints assigned to this specific service man
router.get('/assigned', servicemanCtrl.getAssignedComplaints);

// PUT /api/servicemen/complaints/:id/status - Update complaint status
router.put('/complaints/:id/status', servicemanCtrl.updateComplaintStatus);

// GET /api/servicemen/profile - Get service man's own profile details
router.get('/profile', servicemanCtrl.getProfile);


export default router;