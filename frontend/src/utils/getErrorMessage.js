// Turns an Axios error into a readable message
export const getErrorMessage = (err) =>
  err?.response?.data?.message || (err?.request ? 'Cannot reach the server. Is the backend running?' : err?.message) || 'Something went wrong';
