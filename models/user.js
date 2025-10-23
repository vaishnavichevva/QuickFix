import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  role: {
    type: String,
    enum: ['student', 'admin', 'service'],
    required: true,
  },
  category: {
    type: String,
    enum: ['Electrical', 'Plumbing', 'Civil', 'Carpentry', 'Cleaning', 'Pest Control', 'Internet', 'Water Problem', 'IT Support/Device Repair', 'multiskilled', 'Other'],
    required: function() { return this.role === 'service'; },
  },
  
  // --- Role-Specific Fields ---
  
  // Student ID (required only for students)
  studentID: {
    type: String,
    required: function() { return this.role === 'student'; }, 
    sparse: true, 
  },
  
  // Phone Number (required only for students based on the user.js I provided earlier)
  phoneNumber: {
    type: String,
    required: function() { return this.role === 'student'; },
    sparse: true,
  },
  
  // You might want a Service ID field if 'Service Man' will be identified by something other than email/ID.
  // serviceID: { type: String, required: function() { return this.role === 'service'; }, sparse: true }

}, { timestamps: true });

const User = mongoose.model('User', userSchema);
export default User;