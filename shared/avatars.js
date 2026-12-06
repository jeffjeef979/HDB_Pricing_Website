// Profile pictures people can pick from. Used by the site and by the server,
// which only accepts these ids. No uploads, so nothing to store or scan.
export const AVATARS = [
  {id: 'house', label: 'House', emoji: '🏠', bg: '#DCEBF7'},
  {id: 'city', label: 'City', emoji: '🏙️', bg: '#E4E1F5'},
  {id: 'key', label: 'Key', emoji: '🔑', bg: '#FCEBCF'},
  {id: 'tree', label: 'Tree', emoji: '🌳', bg: '#DDF0DF'},
  {id: 'cat', label: 'Cat', emoji: '🐱', bg: '#FBE3D6'},
  {id: 'dog', label: 'Dog', emoji: '🐶', bg: '#F3E6D3'},
  {id: 'panda', label: 'Panda', emoji: '🐼', bg: '#E6E9EC'},
  {id: 'fox', label: 'Fox', emoji: '🦊', bg: '#FDE2CF'},
  {id: 'bird', label: 'Bird', emoji: '🐦', bg: '#D8EEF5'},
  {id: 'flower', label: 'Flower', emoji: '🌺', bg: '#FADDE6'},
  {id: 'sun', label: 'Sun', emoji: '☀️', bg: '#FFF1C7'},
  {id: 'coffee', label: 'Coffee', emoji: '☕', bg: '#EFE3D9'},
];
export const AVATAR_IDS = AVATARS.map(a => a.id);
