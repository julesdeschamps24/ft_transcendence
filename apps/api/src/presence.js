// Who is online: someone with at least one open socket, in any tab. Kept in
// memory: there is one API process, and a restart closes every socket anyway.

// userId -> number of open sockets
const openSockets = new Map();

export function isOnline(userId) {
  return openSockets.has(userId);
}

// Returns true when this is the user's first socket: they just came online
export function socketOpened(userId) {
  const count = openSockets.get(userId) ?? 0;
  openSockets.set(userId, count + 1);
  return count === 0;
}

// Returns true when this was the user's last socket: they just went offline
export function socketClosed(userId) {
  const count = openSockets.get(userId) ?? 0;
  if (count <= 1) {
    openSockets.delete(userId);
    return count === 1;
  }
  openSockets.set(userId, count - 1);
  return false;
}
