import crypto from "node:crypto";
import { cookies } from "next/headers";
import {
  ADMIN_ROLES,
  MANAGER_ROLES,
  type AuthSessionUser,
  type UserRole,
} from "@/types/domain";
import { getSqliteDb } from "@/lib/db/sqlite";
import {
  hashPassword,
  signSessionToken,
  verifyPassword,
  verifySessionToken,
} from "@/lib/security/crypto";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export const LOCAL_SESSION_COOKIE = "rajpoot_session";

const ROLE_PRIORITY: UserRole[] = [
  "super_admin",
  "admin",
  "booking_manager",
  "staff",
  "customer",
];

function pickPrimaryRole(roles: UserRole[]): UserRole {
  for (const r of ROLE_PRIORITY) {
    if (roles.includes(r)) return r;
  }
  return "customer";
}

export async function getCurrentUser(): Promise<AuthSessionUser | null> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const adminClient = createSupabaseAdminClient();
    if (!supabase || !adminClient) return null;

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return null;

    const { data: profile } = await adminClient
      .from("profiles")
      .select("full_name, email, phone, is_active")
      .eq("id", user.id)
      .single();

    if (profile && profile.is_active === false) return null;

    const { data: roleRows } = await adminClient
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id);

    const roles: UserRole[] = (roleRows ?? []).map((r) => r.role as UserRole);
    if (roles.length === 0) roles.push("customer");

    return {
      id: user.id,
      email: profile?.email ?? user.email ?? "",
      fullName:
        profile?.full_name ??
        (user.user_metadata?.full_name as string | undefined) ??
        "Guest",
      phone: profile?.phone ?? null,
      roles,
      primaryRole: pickPrimaryRole(roles),
      authMode: "supabase",
    };
  }

  const cookieStore = await cookies();
  const token = cookieStore.get(LOCAL_SESSION_COOKIE)?.value;
  if (!token) return null;
  return getUserFromLocalToken(token);
}

export function getUserFromLocalToken(token: string): AuthSessionUser | null {
  const payload = verifySessionToken(token);
  if (!payload) return null;

  const db = getSqliteDb();
  const profile = db
    .prepare(
      "SELECT id, full_name, email, phone, is_active FROM profiles WHERE id = ?"
    )
    .get(payload.sub) as
    | {
        id: string;
        full_name: string;
        email: string;
        phone: string | null;
        is_active: number;
      }
    | undefined;

  if (!profile || profile.is_active !== 1) return null;

  const roleRows = db
    .prepare("SELECT role FROM user_roles WHERE user_id = ?")
    .all(profile.id) as Array<{ role: string }>;

  const roles: UserRole[] = roleRows.map((r) => r.role as UserRole);
  if (roles.length === 0) roles.push("customer");

  return {
    id: profile.id,
    email: profile.email,
    fullName: profile.full_name,
    phone: profile.phone,
    roles,
    primaryRole: pickPrimaryRole(roles),
    authMode: "local_sqlite",
  };
}

export function userHasAnyRole(
  user: AuthSessionUser | null,
  allowed: UserRole[]
): boolean {
  if (!user) return false;
  return user.roles.some((r) => allowed.includes(r));
}

export function isAdminUser(user: AuthSessionUser | null): boolean {
  return userHasAnyRole(user, ADMIN_ROLES);
}

export function isManagerUser(user: AuthSessionUser | null): boolean {
  return userHasAnyRole(user, MANAGER_ROLES);
}

export async function hasAnyAdminAccount(): Promise<boolean> {
  if (isSupabaseConfigured()) {
    const adminClient = createSupabaseAdminClient();
    if (!adminClient) return false;
    const { count } = await adminClient
      .from("user_roles")
      .select("id", { count: "exact", head: true })
      .in("role", ["super_admin", "admin"]);
    return (count ?? 0) > 0;
  }

  const db = getSqliteDb();
  const row = db
    .prepare(
      "SELECT COUNT(*) as c FROM user_roles WHERE role IN ('super_admin', 'admin')"
    )
    .get() as { c: number };
  return row.c > 0;
}

export async function registerCustomerAccount(input: {
  fullName: string;
  email: string;
  phone: string;
  password: string;
}): Promise<{ user: AuthSessionUser; sessionToken?: string }> {
  const email = input.email.trim().toLowerCase();

  if (isSupabaseConfigured()) {
    const adminClient = createSupabaseAdminClient();
    const supabase = await createSupabaseServerClient();
    if (!adminClient || !supabase) {
      throw new Error("Supabase configuration incomplete");
    }

    const { data, error } = await adminClient.auth.admin.createUser({
      email,
      password: input.password,
      email_confirm: true,
      user_metadata: { full_name: input.fullName, phone: input.phone },
    });
    if (error || !data.user) {
      throw new Error(error?.message ?? "Failed to create account");
    }

    // Link existing customer profile by email if any
    await adminClient.from("customers").upsert(
      {
        user_id: data.user.id,
        full_name: input.fullName,
        email,
        phone: input.phone,
      },
      { onConflict: "user_id" }
    );

    await supabase.auth.signInWithPassword({
      email,
      password: input.password,
    });

    return {
      user: {
        id: data.user.id,
        email,
        fullName: input.fullName,
        phone: input.phone,
        roles: ["customer"],
        primaryRole: "customer",
        authMode: "supabase",
      },
    };
  }

  const db = getSqliteDb();
  const existing = db
    .prepare("SELECT id FROM profiles WHERE lower(email) = ?")
    .get(email) as { id: string } | undefined;
  if (existing) {
    throw new Error("An account with this email address already exists");
  }

  const userId = crypto.randomUUID();
  const passwordHash = hashPassword(input.password);

  db.exec("BEGIN IMMEDIATE");
  try {
    db.prepare(
      "INSERT INTO profiles (id, full_name, email, phone, password_hash) VALUES (?, ?, ?, ?, ?)"
    ).run(userId, input.fullName.trim(), email, input.phone.trim(), passwordHash);

    // Strictly assign ONLY customer role on public registration
    db.prepare(
      "INSERT INTO user_roles (id, user_id, role) VALUES (?, ?, 'customer')"
    ).run(crypto.randomUUID(), userId);

    const existingCustomer = db
      .prepare(
        "SELECT id FROM customers WHERE lower(email) = ? AND user_id IS NULL LIMIT 1"
      )
      .get(email) as { id: string } | undefined;

    if (existingCustomer) {
      db.prepare(
        "UPDATE customers SET user_id = ?, full_name = ?, phone = ? WHERE id = ?"
      ).run(userId, input.fullName.trim(), input.phone.trim(), existingCustomer.id);
      db.prepare(
        "UPDATE bookings SET user_id = ? WHERE customer_id = ? AND user_id IS NULL"
      ).run(userId, existingCustomer.id);
    } else {
      db.prepare(
        "INSERT INTO customers (id, user_id, full_name, email, phone) VALUES (?, ?, ?, ?, ?)"
      ).run(
        crypto.randomUUID(),
        userId,
        input.fullName.trim(),
        email,
        input.phone.trim()
      );
    }

    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }

  const sessionToken = signSessionToken({
    sub: userId,
    email,
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
  });

  return {
    user: {
      id: userId,
      email,
      fullName: input.fullName.trim(),
      phone: input.phone.trim(),
      roles: ["customer"],
      primaryRole: "customer",
      authMode: "local_sqlite",
    },
    sessionToken,
  };
}

export async function loginWithEmailPassword(input: {
  email: string;
  password: string;
}): Promise<{ user: AuthSessionUser; sessionToken?: string }> {
  const email = input.email.trim().toLowerCase();

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const adminClient = createSupabaseAdminClient();
    if (!supabase || !adminClient) {
      throw new Error("Supabase configuration incomplete");
    }

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password: input.password,
    });
    if (error || !data.user) {
      throw new Error("Invalid email or password");
    }

    const { data: roleRows } = await adminClient
      .from("user_roles")
      .select("role")
      .eq("user_id", data.user.id);

    const roles: UserRole[] = (roleRows ?? []).map((r) => r.role as UserRole);
    if (roles.length === 0) roles.push("customer");

    return {
      user: {
        id: data.user.id,
        email: data.user.email ?? email,
        fullName:
          (data.user.user_metadata?.full_name as string | undefined) ?? "User",
        phone: (data.user.user_metadata?.phone as string | undefined) ?? null,
        roles,
        primaryRole: pickPrimaryRole(roles),
        authMode: "supabase",
      },
    };
  }

  const db = getSqliteDb();
  const profile = db
    .prepare(
      "SELECT id, full_name, email, phone, password_hash, is_active FROM profiles WHERE lower(email) = ?"
    )
    .get(email) as
    | {
        id: string;
        full_name: string;
        email: string;
        phone: string | null;
        password_hash: string | null;
        is_active: number;
      }
    | undefined;

  if (!profile || !profile.password_hash || profile.is_active !== 1) {
    throw new Error("Invalid email or password");
  }

  if (!verifyPassword(input.password, profile.password_hash)) {
    throw new Error("Invalid email or password");
  }

  const roleRows = db
    .prepare("SELECT role FROM user_roles WHERE user_id = ?")
    .all(profile.id) as Array<{ role: string }>;
  const roles: UserRole[] = roleRows.map((r) => r.role as UserRole);
  if (roles.length === 0) roles.push("customer");

  const sessionToken = signSessionToken({
    sub: profile.id,
    email: profile.email,
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
  });

  return {
    user: {
      id: profile.id,
      email: profile.email,
      fullName: profile.full_name,
      phone: profile.phone,
      roles,
      primaryRole: pickPrimaryRole(roles),
      authMode: "local_sqlite",
    },
    sessionToken,
  };
}

/**
 * One-time initial super_admin creation ONLY when zero admin accounts exist.
 * Permanently locks itself once an admin exists.
 */
export async function setupFirstSuperAdmin(input: {
  fullName: string;
  email: string;
  phone: string;
  password: string;
}): Promise<{ user: AuthSessionUser; sessionToken?: string }> {
  const exists = await hasAnyAdminAccount();
  if (exists) {
    throw new Error("Admin setup is already completed");
  }

  const email = input.email.trim().toLowerCase();

  if (isSupabaseConfigured()) {
    const adminClient = createSupabaseAdminClient();
    const supabase = await createSupabaseServerClient();
    if (!adminClient || !supabase) {
      throw new Error("Supabase configuration incomplete");
    }

    const { data, error } = await adminClient.auth.admin.createUser({
      email,
      password: input.password,
      email_confirm: true,
      user_metadata: { full_name: input.fullName, phone: input.phone },
    });
    if (error || !data.user) {
      throw new Error(error?.message ?? "Failed to create super admin");
    }

    await adminClient.from("user_roles").upsert(
      { user_id: data.user.id, role: "super_admin" },
      { onConflict: "user_id,role" }
    );

    await supabase.auth.signInWithPassword({
      email,
      password: input.password,
    });

    return {
      user: {
        id: data.user.id,
        email,
        fullName: input.fullName,
        phone: input.phone,
        roles: ["super_admin"],
        primaryRole: "super_admin",
        authMode: "supabase",
      },
    };
  }

  const db = getSqliteDb();
  const userId = crypto.randomUUID();
  const passwordHash = hashPassword(input.password);

  db.exec("BEGIN IMMEDIATE");
  try {
    const check = db
      .prepare(
        "SELECT COUNT(*) as c FROM user_roles WHERE role IN ('super_admin', 'admin')"
      )
      .get() as { c: number };
    if (check.c > 0) {
      throw new Error("Admin setup is already completed");
    }

    db.prepare(
      "INSERT INTO profiles (id, full_name, email, phone, password_hash) VALUES (?, ?, ?, ?, ?)"
    ).run(userId, input.fullName.trim(), email, input.phone.trim(), passwordHash);

    db.prepare(
      "INSERT INTO user_roles (id, user_id, role, assigned_by) VALUES (?, ?, 'super_admin', ?)"
    ).run(crypto.randomUUID(), userId, userId);

    db.prepare(
      "INSERT INTO audit_logs (id, actor_id, actor_role, action, entity_type, entity_id, details) VALUES (?, ?, 'super_admin', 'INITIAL_ADMIN_SETUP', 'profiles', ?, ?)"
    ).run(
      crypto.randomUUID(),
      userId,
      userId,
      JSON.stringify({ email })
    );

    db.exec("COMMIT");
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }

  const sessionToken = signSessionToken({
    sub: userId,
    email,
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
  });

  return {
    user: {
      id: userId,
      email,
      fullName: input.fullName.trim(),
      phone: input.phone.trim(),
      roles: ["super_admin"],
      primaryRole: "super_admin",
      authMode: "local_sqlite",
    },
    sessionToken,
  };
}

export async function createPasswordResetRequest(emailInput: string): Promise<{
  sent: boolean;
  previewResetToken?: string;
}> {
  const email = emailInput.trim().toLowerCase();

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return { sent: false };
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
    await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${siteUrl}/reset-password`,
    });
    return { sent: true };
  }

  const db = getSqliteDb();
  const user = db
    .prepare("SELECT id FROM profiles WHERE lower(email) = ?")
    .get(email) as { id: string } | undefined;

  if (!user) {
    // Do not leak whether email exists
    return { sent: true };
  }

  const rawToken = crypto.randomBytes(24).toString("hex");
  const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();

  db.prepare(
    "INSERT INTO password_reset_tokens (id, user_id, token_hash, expires_at) VALUES (?, ?, ?, ?)"
  ).run(crypto.randomUUID(), user.id, tokenHash, expiresAt);

  return {
    sent: true,
    previewResetToken:
      process.env.NODE_ENV !== "production" ? rawToken : undefined,
  };
}

export async function completePasswordReset(
  rawToken: string,
  newPassword: string
): Promise<boolean> {
  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase) return false;
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    return !error;
  }

  const db = getSqliteDb();
  const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
  const row = db
    .prepare(
      "SELECT id, user_id, expires_at, used_at FROM password_reset_tokens WHERE token_hash = ?"
    )
    .get(tokenHash) as
    | { id: string; user_id: string; expires_at: string; used_at: string | null }
    | undefined;

  if (!row || row.used_at || new Date(row.expires_at).getTime() < Date.now()) {
    return false;
  }

  const passwordHash = hashPassword(newPassword);
  db.exec("BEGIN IMMEDIATE");
  try {
    db.prepare("UPDATE profiles SET password_hash = ? WHERE id = ?").run(
      passwordHash,
      row.user_id
    );
    db.prepare(
      "UPDATE password_reset_tokens SET used_at = datetime('now') WHERE id = ?"
    ).run(row.id);
    db.exec("COMMIT");
    return true;
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}
