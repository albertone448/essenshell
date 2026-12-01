import { type SupabaseClient } from 'npm:@supabase/supabase-js@2';

export const USERNAME_REGEX = /^[a-z0-9_]{3,20}$/;

export function normalizeUsername(raw: unknown): string {
  return typeof raw === 'string' ? raw.trim().toLowerCase() : '';
}

export function maskEmail(email: string): string {
  const [localPart, domainPart] = email.split('@');
  if (!localPart || !domainPart) {
    return '•••';
  }
  const firstChar = localPart.slice(0, 1);
  return `${firstChar}•••@${domainPart}`;
}

export function getClientIp(req: Request): string {
  const forwardedFor = req.headers.get('x-forwarded-for');
  if (forwardedFor) {
    const firstIp = forwardedFor.split(',')[0]?.trim();
    if (firstIp) {
      return firstIp;
    }
  }
  return req.headers.get('cf-connecting-ip')?.trim() || 'unknown';
}

export async function isWithinRateLimit(
  admin: SupabaseClient,
  prefix: string,
  username: string,
  ip: string,
  maxByUser: number,
  maxByIp: number,
  windowSeconds: number,
): Promise<boolean> {
  const [userRes, ipRes] = await Promise.all([
    admin.rpc('check_and_increment_auth_rate_limit', {
      p_key: `${prefix}:user:${username}`,
      p_max_attempts: maxByUser,
      p_window_seconds: windowSeconds,
    }),
    admin.rpc('check_and_increment_auth_rate_limit', {
      p_key: `${prefix}:ip:${ip}`,
      p_max_attempts: maxByIp,
      p_window_seconds: windowSeconds,
    }),
  ]);

  if (userRes.error || ipRes.error) {
    // Fail open only if rate-limit RPC fails unexpectedly? No: fail closed to protect auth.
    return false;
  }

  return Boolean(userRes.data) && Boolean(ipRes.data);
}

/** Resolves a username to its auth email strictly on the server. */
export async function resolveEmailByUsername(
  admin: SupabaseClient,
  username: string,
): Promise<string | null> {
  const { data: profile, error: profileError } = await admin
    .from('profiles')
    .select('id')
    .eq('username', username)
    .maybeSingle();

  if (profileError || !profile?.id) {
    return null;
  }

  const { data: userData, error: userError } = await admin.auth.admin.getUserById(profile.id);
  if (userError || !userData.user?.email) {
    return null;
  }

  return userData.user.email;
}
