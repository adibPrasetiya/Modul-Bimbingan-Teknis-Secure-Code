// Validation Error Class
// Custom error untuk validation failures dari Joi

export class ValidationError extends Error {
  constructor(message, details = [], status = 400) {
    super(message);
    this.name = 'ValidationError';
    this.status = status;
    this.details = details; // Array of {path, message}
  }
}
