import asyncHandler from 'express-async-handler';
import User from "../models/user.js"; // Assume this is your Mongoose model
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { CustomError } from '../utils/errorHandler.js'; // Assume CustomError exists

// IMPORTANT: Replace this with a secure method (e.g., environment variables, config files)
const ADMIN_SECRET_KEY = "SUPER_ADMIN_KEY_123"; 
const SERVICE_SECRET_KEY = "QUICKFIX_SERVICE_KEY_456"; 

export const register = asyncHandler(async (req, res) => {
  // Extract common fields
  const { name, email, password, role } = req.body;

  console.log("📩 Received registration data:", req.body);

  // 1. Basic Validation
  if (!name || !email || !password || !role) {
    throw new CustomError("Name, Email, Password, and Role are required.", 400);
  }

  const existingUser = await User.findOne({ email });
  if (existingUser) {
    throw new CustomError("User with this email already exists.", 400);
  }
  
  // Prepare data object to be saved to DB
  const userData = { name, email, role };
  
  // 2. Role-Specific Validation and Data Extraction
  switch (role) {
    case "student":
      const { id, phone } = req.body; // Student ID and Phone from the form
      if (!id || !phone) {
        throw new CustomError("Student ID and Phone Number are required for the Student role.", 400);
      }
      userData.studentID = id;       // Mongoose field name for student ID
      userData.phoneNumber = phone;  // Mongoose field name for phone number
      break;

    case "admin":
      const { adminsecretkey } = req.body;
      if (!adminsecretkey) {
        throw new CustomError("Admin Secret Key is required for Admin role.", 400);
      }
      if (adminsecretkey !== ADMIN_SECRET_KEY) {
        throw new CustomError("Invalid Admin Secret Key.", 400);
      }
      // Check if an admin already exists
      const existingAdmin = await User.findOne({ role: 'admin' });
      if (existingAdmin) {
        throw new CustomError("An Admin already exists in the system.", 400);
      }
      break;

    case "service":
      const { category } = req.body;
      if (!category) {
        throw new CustomError("Category is required for Service Man role.", 400);
      }

      // Allow multiple multiskilled servicemen, but only one per specific category
      if (category !== 'multiskilled') {
        const existingServiceman = await User.findOne({ role: 'service', category });
        if (existingServiceman) {
          throw new CustomError(`A Service Man already exists for the ${category} category.`, 400);
        }
      }

      userData.category = category;
      break;

    default:
      throw new CustomError("Invalid role specified.", 400);
  }
  
  // 3. Hash Password and Create User
  const hashedPassword = await bcrypt.hash(password, 10);
  userData.password = hashedPassword;

  console.log("📝 Attempting to create user with data:", userData);
  try {
    const user = await User.create(userData);
    console.log("✅ User created successfully:", user.id);
  } catch (createError) {
    console.error("❌ User creation failed:", createError.message);
    throw createError;
  }

  // 4. Generate JWT
  console.log("🔑 Generating JWT token...");
  const token = jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, { expiresIn: "7d" });
  console.log("✅ JWT token generated successfully");

  // 5. Send Response
  console.log("📤 Sending success response...");
  res.status(201).json({
    message: "User registered successfully",
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      studentID: user.studentID, // Include optional fields in response
      phoneNumber: user.phoneNumber
    },
    token,
  });
  console.log("✅ Response sent successfully");
});


// ----------------------------------------------------------------------
// LOGIN CONTROLLER REMAINS THE SAME (authentication doesn't change)
// ----------------------------------------------------------------------

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    throw new CustomError("All fields are required.", 400);
  }

  const user = await User.findOne({ email });
  if (!user) {
    throw new CustomError("Invalid credentials (User not found).", 401);
  }

  const isMatch = await bcrypt.compare(password, user.password);
  if (!isMatch) {
    throw new CustomError("Invalid credentials (Password mismatch).", 401);
  }

  // JWT payload includes user ID and role
  const token = jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: "7d",
  });

  res.status(200).json({
    message: "Login successful",
    user: { id: user._id, name: user.name, email: user.email, role: user.role },
    token,
  });
});