// Custom Error untuk Business Logic Errors
// Digunakan untuk error seperti: User not found, Unauthorized, Forbidden, dll.

export class ResponseError extends Error {
  constructor(status, message) {
    super(message);
    this.name = 'ResponseError';
    this.status = status;
  }
}
