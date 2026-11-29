import type { Response } from "express";

type TResponse<T> = {
  statusCode: number;
  message: string;
  data: T;
};

// Every success response has the same shape: { success, message, data }
// (Module 9-11: SendResponse utility, Module 2-9: generics)
const sendResponse = <T>(res: Response, payload: TResponse<T>) => {
  res.status(payload.statusCode).json({
    success: true,
    message: payload.message,
    data: payload.data,
  });
};

export default sendResponse;
