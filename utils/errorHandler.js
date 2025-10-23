// This file extends the native JavaScript Error object
export class CustomError extends Error {
    constructor(message, statusCode) {
      super(message);
      this.statusCode = statusCode;
      // Set a default status for errors
      this.status = `${statusCode}`.startsWith('4') ? 'fail' : 'error';
      this.isOperational = true; // Identify errors we want to send to client

      Error.captureStackTrace(this, this.constructor);
    }
  }
  // Function to handle Mongoose Validation errors
const handleValidationErrorDB = err => {
  // Extracts all validation error messages (e.g., 'email required', 'name required')
  const errors = Object.values(err.errors).map(el => el.message);
  const message = `Invalid input data: ${errors.join('. ')}`;
  return new CustomError(message, 400); // Returns a 400 client error
};
  
  // // Global error handling middleware (must take 4 arguments)
  // const globalErrorHandler = (err, req, res, next) => {
  //   err.statusCode = err.statusCode || 500;
  //   err.status = err.status || 'error';
  
  //   // In development, show detailed error
  //   if (process.env.NODE_ENV === 'development') {
  //     res.status(err.statusCode).json({
  //       status: err.status,
  //       error: err,
  //       message: err.message,
  //       stack: err.stack,
  //     });
  //   } else {
  //     // In production, send a generic error for security
  //     let error = { ...err };
  //     error.message = err.message;
      
  //     // Handle specific MongoDB/Mongoose errors here if needed (e.g., CastError, validation errors)
      
  //     res.status(error.statusCode).json({
  //       status: error.status,
  //       message: error.isOperational ? error.message : 'Something went very wrong!',
  //     });
  //   }
  // };
  
  // export default globalErrorHandler;


// utils/errorHandler.js (Updated handleDuplicateFieldsDB)

// 3. MongoDB Duplicate Key (E11000) Error Handler
const handleDuplicateFieldsDB = err => {
  // 🔑 Fix: Use err.message which is more reliable in modern Mongoose/Node.js
  // Also, added an optional chaining check (?.match) for safety.
  
  // err.message contains a string like: "E11000 duplicate key error collection: quickfix.users index: email_1 dup key: { email: \"test@example.com\" }"
  
  // Safely extract the duplicated value using regex on the message
  const match = err.message.match(/(["'])(?:(?=(\\?))\2.)*?\1/);
  
  // Check if regex matched successfully
  if (match && match[0]) {
      const value = match[0];
      const message = `Duplicate field value: ${value}. Please use another value!`;
      return new CustomError(message, 400); // 400 Bad Request
  }
  
  // Fallback if regex fails (e.g., if the error format is unexpected)
  return new CustomError('Duplicate field error. Please use unique data for all required fields.', 400);
};

// 4.Global error handling middleware
const globalErrorHandler = (err, req, res, next) => {
  err.statusCode = err.statusCode || 500;
  err.status = err.status || 'error';

  if (process.env.NODE_ENV === 'development') {
      // ... (development logic is fine)
      res.status(err.statusCode).json({
          status: err.status,
          error: err,
          message: err.message,
          stack: err.stack,
      });
  } else {
      // PRODUCTION LOGIC
      let error = { ...err };
      error.message = err.message;

      // 🔑 Handle Mongoose Validation Error
      if (error.name === 'ValidationError') {
          error = handleValidationErrorDB(error);
      }
      // Add more handlers here for CastError, Duplicate Key (11000), etc.

      // B. MongoDB Duplicate Key Error (e.code === 11000)
      if (error.code === 11000) {
        error = handleDuplicateFieldsDB(error);
    }
    // C. Mongoose Cast Error (e.g., passing bad ID format)
    if (error.name === 'CastError') {
        const message = `Invalid ${error.path}: ${error.value}.`;
        error = new CustomError(message, 400);
    }

      res.status(error.statusCode).json({
          status: error.status,
          // Send only operational errors, fallback to generic message otherwise
          message: error.isOperational ? error.message : 'Something went very wrong!',
      });
  }
};

export default globalErrorHandler;