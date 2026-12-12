import { supabase } from './supabase';

export interface AccountUser {
  id: string;
  email: string;
}

const NOT_SET_UP = 'Login is not set up yet. Add the Supabase URL and key, then rebuild.';

function accountFrom(session: { user: { id: string; email?: string | null } } | null): AccountUser | null {
  if (!session?.user) return null;
  return { id: session.user.id, email: session.user.email || '' };
}

export async function getCurrentAccount(): Promise<AccountUser | null> {
  if (!supabase) return null;
  const { data: sessionData } = await supabase.auth.getSession();
  const saved = accountFrom(sessionData.session as any);
  if (!saved) return null;
  // A saved session can point to an account that no longer exists (deleted by
  // an admin, or revoked). Ask the server once, and drop it when it is dead.
  const { data, error } = await supabase.auth.getUser();
  if (error || !data?.user) {
    await supabase.auth.signOut().catch(() => {});
    return null;
  }
  return accountFrom({ user: data.user } as any);
}

/** Calls back with the account, or null after sign out. */
export function watchAccount(callback: (user: AccountUser | null) => void): () => void {
  if (!supabase) return () => {};
  const { data } = supabase.auth.onAuthStateChange((_event, session) => {
    callback(accountFrom(session as any));
  });
  return () => data.subscription.unsubscribe();
}

export async function signUpWithEmail(email: string, password: string): Promise<{ needsEmail: boolean }> {
  if (!supabase) throw new Error(NOT_SET_UP);
  const { data, error } = await supabase.auth.signUp({ email: email.trim(), password });
  if (error) throw new Error(error.message);
  // No session means the project wants the email confirmed first.
  return { needsEmail: !data.session };
}

export async function signInWithEmail(email: string, password: string): Promise<void> {
  if (!supabase) throw new Error(NOT_SET_UP);
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
  if (error) throw new Error(error.message);
}

export async function signOutAccount(): Promise<void> {
  if (!supabase) return;
  await supabase.auth.signOut();
}

export async function updatePassword(password: string): Promise<void> {
  if (!supabase) throw new Error(NOT_SET_UP);
  const { error } = await supabase.auth.updateUser({ password });
  if (error) throw new Error(error.message);
}

/** Fires when the person opens a password reset link. */
export function watchPasswordRecovery(callback: () => void): () => void {
  if (!supabase) return () => {};
  const { data } = supabase.auth.onAuthStateChange((event) => {
    if (event === 'PASSWORD_RECOVERY') callback();
  });
  return () => data.subscription.unsubscribe();
}

export async function sendPasswordReset(email: string): Promise<void> {
  if (!supabase) throw new Error(NOT_SET_UP);
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
    redirectTo: `${window.location.origin}${window.location.pathname}`,
  });
  if (error) throw new Error(error.message);
}
