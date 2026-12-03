import { AvatarColorId } from '../types/chat';

export const UNIFORM_AVATAR_CLASS =
  'bg-purple-700 text-white dark:bg-purple-500 dark:text-white shadow-xs';

export function getAvatarColorClass(_color?: AvatarColorId): string {
  return UNIFORM_AVATAR_CLASS;
}

export function getFirstLetter(name?: string): string {
  const clean = (name || '').trim();
  return clean ? clean.charAt(0).toUpperCase() : 'M';
}
