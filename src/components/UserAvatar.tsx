import {Avatar, type AvatarSize} from '@astryxdesign/core/Avatar';
import {AVATARS} from '../../shared/avatars.js';

export {AVATARS};

/** A picked avatar as an image: the emoji on a soft colour, drawn as SVG. */
export function avatarSrc(id: string | null | undefined) {
  const a = AVATARS.find(x => x.id === id);
  if (!a) return undefined;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="${a.bg}"/><text x="32" y="34" font-size="36" text-anchor="middle" dominant-baseline="middle">${a.emoji}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/** The person's picture, or their initials when they haven't picked one. */
export function UserAvatar({name, avatar, size}: {name: string; avatar?: string | null; size?: AvatarSize}) {
  return <Avatar name={name} src={avatarSrc(avatar)} size={size} />;
}
