// Not Found Middleware

export const notFoundMiddleware = (req, res) => {
  res.status(404).json({
    success: false,
    message: "Endpoint not found",
  });
};
