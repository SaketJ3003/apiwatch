import { join, resolve } from 'node:path';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { NextFunction, Request, Response } from 'express';

/** Lets the API also serve the built web app, so a small server needs only one web process. */
export function serveWebApp(app: NestExpressApplication, folder: string): void {
  const root = resolve(folder);
  // Files in /assets have a new name after every change, so browsers can keep them.
  app.useStaticAssets(join(root, 'assets'), { prefix: '/assets', maxAge: '1y', immutable: true });
  app.useStaticAssets(root);

  // Addresses such as /monitors exist only inside the web app, so they all get its one HTML page.
  app.use((request: Request, response: Response, next: NextFunction) => {
    const isPage = request.method === 'GET' && !/^\/(api|assets)(\/|$)/.test(request.path);
    if (isPage) response.sendFile(join(root, 'index.html'));
    else next();
  });
}
