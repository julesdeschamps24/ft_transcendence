import { randomUUID } from "node:crypto";
import { z } from "zod";

// The drawing sheet, in sheet units. Every screen scales it to its own size,
// so a stroke lands at the same place for everyone. 4:3, like the first
// canvas of the front.
export const SHEET = { width: 1600, height: 1200 };

// Checked on every message: strokes are kept in the server's memory
export const LIMITS = {
  pointsPerStroke: 5000,
  pointsPerPreview: 200,
  strokesPerBoard: 10_000,
  // Bounds the memory one board takes, whatever its number of strokes
  pointsPerBoard: 200_000,
};

// A tenth of a unit is finer than any screen shows, and keeps messages short
const round = (digits) => (value) => {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
};

// The pen may leave the sheet while drawing: the part outside is just not
// shown. Anything farther away is garbage.
const x = z
  .number()
  .min(-SHEET.width)
  .max(2 * SHEET.width)
  .transform(round(1));
const y = z
  .number()
  .min(-SHEET.height)
  .max(2 * SHEET.height)
  .transform(round(1));
// 1 without a pressure-sensitive pen
const pressure = z.number().min(0).max(1).transform(round(2));
const point = z.tuple([x, y, pressure]);

const color = z
  .string()
  .regex(/^#[0-9a-f]{6}$/i)
  .transform((value) => value.toLowerCase());
const size = z.number().min(1).max(100);
const opacity = z.number().min(0.05).max(1);

// A pen stroke has a color and an opacity. The eraser removes what is under
// it, whatever it is: it has neither. Fields not listed here are dropped.
function byTool(fields) {
  return z.discriminatedUnion("tool", [
    z.object({ tool: z.literal("pen"), color, size, opacity, ...fields }),
    z.object({ tool: z.literal("eraser"), size, ...fields }),
  ]);
}

// A finished stroke. previewId names the preview it replaces, if any.
export const strokeInput = byTool({
  previewId: z.uuid().optional(),
  points: z.array(point).min(1).max(LIMITS.pointsPerStroke),
});

// The next points of a stroke being drawn. The client picks the previewId
// when the stroke starts and sends it with each packet.
export const previewInput = byTool({
  previewId: z.uuid(),
  points: z.array(point).min(1).max(LIMITS.pointsPerPreview),
});

// The stroke being drawn was dropped: the others erase its preview
export const cancelInput = z.object({ previewId: z.uuid() });

// boardId -> { strokes, points }. Strokes stay in drawing order: the eraser
// only gives the same picture if everyone replays them in the same order.
// Kept until the board is cleared or deleted, or the server stops.
const boards = new Map();

export function getStrokes(boardId) {
  return boards.get(boardId)?.strokes ?? [];
}

// Stores the stroke and returns it with its id, or null if the board is full
export function addStroke(boardId, fields) {
  let board = boards.get(boardId);
  if (!board) {
    board = { strokes: [], points: 0 };
    boards.set(boardId, board);
  }
  if (
    board.strokes.length >= LIMITS.strokesPerBoard ||
    board.points + fields.points.length > LIMITS.pointsPerBoard
  ) {
    return null;
  }
  const stroke = { id: randomUUID(), ...fields };
  board.strokes.push(stroke);
  board.points += stroke.points.length;
  return stroke;
}

// Removes the author's last stroke on the board and returns its id,
// or null if they have none. Never touches the others' strokes.
export function undoStroke(boardId, authorId) {
  const board = boards.get(boardId);
  if (!board) {
    return null;
  }
  const index = board.strokes.findLastIndex((s) => s.authorId === authorId);
  if (index === -1) {
    return null;
  }
  const [stroke] = board.strokes.splice(index, 1);
  board.points -= stroke.points.length;
  return stroke.id;
}

export function clearStrokes(boardId) {
  boards.delete(boardId);
}
