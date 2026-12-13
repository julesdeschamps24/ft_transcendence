// Online friends first, then by username. Used by the friends page and the
// chat's friend list.
export function sortFriends(list) {
  return [...list].sort(
    (a, b) => Number(b.isOnline) - Number(a.isOnline) || a.username.localeCompare(b.username),
  );
}
