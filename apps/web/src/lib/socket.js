import { io } from "socket.io-client";

export const socket = io({ autoConnect: false });

// Opens the shared socket, unless it is already open or on its way.
// socket.connect() sends a new connection request each time the socket is not
// connected yet, even while the first one is still on its way: the server then
// sees two requests for the same connection and closes it. That happened when
// the nav and a board page asked at the same moment. socket.active is true
// from the first connect() until disconnect() or a refused connection.
export function connectSocket() {
  if (!socket.active) socket.connect();
}
