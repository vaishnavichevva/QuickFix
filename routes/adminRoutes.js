import express from 'express';
// Import all controller functions as a single object 'adminCtrl'
import * as adminCtrl from '../controllers/adminControllers.js';
// Import middleware functions
import { protect, authorizeRoles } from '../middleware/auth.js'; 

const router = express.Router();

// Middleware applied to ALL admin routes: 
// 1. Must be authenticated (protect)
// 2. Must have the 'admin' role (authorizeRoles('admin'))
router.use(protect, authorizeRoles('admin'));

// GET /api/admin/complaints - Get all complaints (Admin only)
router.get('/complaints', adminCtrl.getAllComplaints);

// PUT /api/admin/complaints/:id/assign - Assign a complaint to a serviceman
router.put('/complaints/:id/assign', adminCtrl.assignComplaint);

// PUT /api/admin/complaints/:id/status - Update a complaint's status
router.put('/complaints/:id/status', adminCtrl.updateComplaintStatus);

// GET /api/admin/servicemen - Get all servicemen (optionally filtered by category)
router.get('/servicemen', adminCtrl.getServicemen);

export default router;