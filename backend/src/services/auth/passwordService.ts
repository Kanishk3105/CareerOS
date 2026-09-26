import bcrypt from "bcryptjs";

/**
 * SRS-001-FR-004: minimum 12 characters, at least one uppercase,
 * lowercase, digit, and special character.
 */
export function validatePasswordPolicy(password: string): string[] {
  const problems: string[] = [];
  if (password.length < 12) problems.push("Password must be at least 12 characters long");
  if (!/[A-Z]/.test(password)) problems.push("Password must contain at least one uppercase letter");
  if (!/[a-z]/.test(password)) problems.push("Password must contain at least one lowercase letter");
  if (!/[0-9]/.test(password)) problems.push("Password must contain at least one number");
  if (!/[^A-Za-z0-9]/.test(password)) problems.push("Password must contain at least one special character");
  return problems;
}

export class PasswordService {
  constructor(private readonly costFactor: number) {}

  async hash(password: string): Promise<string> {
    return bcrypt.hash(password, this.costFactor);
  }

  async verify(password: string, hash: string): Promise<boolean> {
    return bcrypt.compare(password, hash);
  }
}
