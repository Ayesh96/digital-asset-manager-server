import { hash as bcryptHash, compare as bcryptCompare } from 'bcryptjs';

export async function hash(password: string): Promise<string> {
  const saltRounds = 10;
  return bcryptHash(password, saltRounds);
}

export async function compare(password: string, hash: string): Promise<boolean> {
  return bcryptCompare(password, hash);
}
