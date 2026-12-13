// A user's round picture, used everywhere a user is shown (nav, profile,
// friends, chat, home, lobby).
// user: { username, displayUsername, image }
// size: width and height in pixels
// online: true (green dot), false (grey dot), undefined (no dot)
// className: extra classes for the circle, a border for example
export default function Avatar({ user, size = 40, online, className = "" }) {
  const name = user.displayUsername ?? user.username;
  // The dot grows with the avatar, but stays visible on small ones
  const dot = Math.max(10, Math.round(size / 4));

  return (
    <span
      className="relative inline-block shrink-0 align-middle"
      style={{ width: size, height: size }}
    >
      {user.image ? (
        <img
          src={user.image}
          alt=""
          className={`block h-full w-full rounded-full object-cover ${className}`}
        />
      ) : (
        // Default avatar: the first letter of the name, for users who have
        // not sent a picture
        <span
          aria-hidden="true"
          className={`flex h-full w-full items-center justify-center rounded-full bg-blue-100 font-bold text-blue-700 ${className}`}
          style={{ fontSize: Math.round(size * 0.45) }}
        >
          {name.slice(0, 1).toUpperCase()}
        </span>
      )}
      {online !== undefined && (
        <>
          <span
            className={`absolute right-0 bottom-0 rounded-full ring-2 ring-white ${online ? "bg-green-500" : "bg-gray-400"}`}
            style={{ width: dot, height: dot }}
          />
          <span className="sr-only">{online ? "En ligne" : "Hors ligne"}</span>
        </>
      )}
    </span>
  );
}
