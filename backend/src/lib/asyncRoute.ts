import { Request, Response, NextFunction, RequestHandler } from 'express';

export function asyncRoute(handler: (req: any, res: Response, next: NextFunction) => any): RequestHandler {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve().then(() => handler(req, res, next)).catch(next);
  };
}
