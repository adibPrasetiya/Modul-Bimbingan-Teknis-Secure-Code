// Validator Wrapper
// Generic validation helper untuk semua validators

import { ValidationError } from '../errors/validation-error.js';

/**
 * Validate input data menggunakan Joi schema
 * @param {Object} schema - Joi schema
 * @param {Object} request - Data to validate
 * @returns {Object} Validated data
 * @throws {ValidationError} Jika validation gagal
 */
export const validate = (schema, request) => {
  const result = schema.validate(request, {
    abortEarly: false,   // Return all errors
    allowUnknown: false  // Reject unknown fields
  });

  if (result.error) {
    // Format error details menjadi array of {path, message}
    const details = result.error.details.map(detail => ({
      path: detail.path.join('.'),
      message: detail.message
    }));

    // Throw ValidationError dengan details
    throw new ValidationError('Validation failed', details);
  }

  return result.value;
};
