import jwt from "jsonwebtoken";
// Added dotenv to ensure process.env is loaded for JWT_SECRET
import 'dotenv/config'; 

export const protect = (req, res, next) => {
  // Use 'Bearer <token>' format
  const token = req.headers.authorization?.split(" ")[1];

  if (!token) {
    return res.status(401).json({ message: "Access denied. No token provided." });
  }

  try {
    // The decoded token (which contains the user ID) is attached to req.user
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded;
    next();
  } catch (error) {
    // Log error for debugging, send generic message to client
    console.error("❌ JWT Error:", error.message);
    return res.status(401).json({ message: "Invalid or expired token." });
  }
};

// --- CRITICAL FIX: Added Missing authorizeRoles Middleware ---
export const authorizeRoles = (...roles) => {
  return (req, res, next) => {
    // Check if the user's role (from the token's payload, attached by protect) 
    // is included in the list of allowed roles.
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        message: `Role (${req.user.role}) is not authorized to access this resource.`,
      });
    }
    next();
  };
};