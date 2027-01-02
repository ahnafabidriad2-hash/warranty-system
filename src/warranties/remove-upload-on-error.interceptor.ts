import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import type { Request } from 'express';
import { promises as fs } from 'fs';
import { catchError, from, Observable, switchMap, throwError } from 'rxjs';

// Multer saves the file before the body is validated, so a request that fails
// for any reason (400, 404, 409) would leave its file behind.
@Injectable()
export class RemoveUploadOnErrorInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    return next.handle().pipe(
      catchError((error: unknown) => {
        const { file } = context.switchToHttp().getRequest<Request>();
        if (!file) return throwError(() => error);
        return from(fs.rm(file.path, { force: true })).pipe(
          switchMap(() => throwError(() => error)),
        );
      }),
    );
  }
}
