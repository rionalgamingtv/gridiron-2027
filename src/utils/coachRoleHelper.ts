import { CoachRole } from '../types/nfl';
import { COACH_ROLE_META } from './franchiseEngine';

export function getCoachRoleTitle(role: CoachRole, isNcaa = false): string {
  if (role === 'GM') {
    return isNcaa ? 'Athletic Director' : 'General Manager';
  }
  return COACH_ROLE_META[role].title;
}

export function getCoachRoleShort(role: CoachRole, isNcaa = false): string {
  if (role === 'GM') {
    return isNcaa ? 'AD' : 'GM';
  }
  return COACH_ROLE_META[role].shortLabel;
}
