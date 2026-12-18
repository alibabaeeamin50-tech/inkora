export interface Env {
  DB: D1Database;
  FILES?: R2Bucket;
  APP_ORIGINS: string;
  MAX_UPLOAD_BYTES: string;
  MAX_USER_FILES: string;
  SUPABASE_URL?: string;
  SUPABASE_PUBLISHABLE_KEY?: string;
}

export interface SessionUser {
  id: string;
  email: string;
  role: "user" | "admin";
  communityRole: "student" | "advisor";
  communityRoleChangeUsed: boolean;
  communityCode: string;
  displayName: string;
  isActive: boolean;
  createdAt: string;
}

export type AppEnv = {
  Bindings: Env;
  Variables: { user: SessionUser };
};
