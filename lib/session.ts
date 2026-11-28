import type { User } from '@/types/delabel';

export type DelabelRole = 'contributor' | 'enterprise';

export const SESSION_CHANGE_EVENT = 'delabel-session-updated';

export function getDelabelRole(): DelabelRole | null {
  if (typeof window === 'undefined') return null;
  const role = localStorage.getItem('delabel_role');
  return role === 'contributor' || role === 'enterprise' ? role : null;
}

export function saveContributorSession(user: User) {
  localStorage.setItem('delabel_role', 'contributor');
  localStorage.setItem('delabel_user_id', String(user.id));
  localStorage.setItem('user_id', String(user.id));
  localStorage.setItem('delabel_user', JSON.stringify(user));
  localStorage.removeItem('delabel_company_id');
  window.dispatchEvent(new Event(SESSION_CHANGE_EVENT));
}

export function saveEnterpriseSession(companyId: number) {
  localStorage.setItem('delabel_role', 'enterprise');
  localStorage.setItem('delabel_company_id', String(companyId));
  localStorage.removeItem('delabel_user_id');
  localStorage.removeItem('user_id');
  localStorage.removeItem('delabel_user');
  window.dispatchEvent(new Event(SESSION_CHANGE_EVENT));
}

export function clearDelabelSession() {
  localStorage.removeItem('delabel_role');
  localStorage.removeItem('delabel_user_id');
  localStorage.removeItem('user_id');
  localStorage.removeItem('delabel_user');
  localStorage.removeItem('delabel_company_id');
  window.dispatchEvent(new Event(SESSION_CHANGE_EVENT));
}
