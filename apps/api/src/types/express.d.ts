import type { UserRole, AccountStatus } from '@prisma/client';

declare global {
  namespace Express {
    interface Request {
      auth?: {
        userId: string;
        role: UserRole;
        status: AccountStatus;
      };
    }
  }
}

export {};
