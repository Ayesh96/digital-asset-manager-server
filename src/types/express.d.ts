import { User as UserType } from '../core/db/schema';

declare global {
  namespace Express {
    interface User extends UserType {}
  }
}
