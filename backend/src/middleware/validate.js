import fs from 'fs';
import { validationResult } from 'express-validator';
import { ApiError } from '../utils/ApiError.js';

export const validate = (req, res, next) => {
  const result = validationResult(req);
  if (result.isEmpty()) return next();
  if (req.file?.path) fs.unlink(req.file.path, () => {}); // don't leave orphan uploads behind
  const errors = result.array().map((e) => ({ field: e.path, message: e.msg }));
  next(new ApiError(400, errors[0].message, errors));
};
