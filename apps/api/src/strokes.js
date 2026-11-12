import { randomUUID } from "node:crypto";
import { z } from "zod";
import { prisma } from "./db.js";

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

// Every change is written to the database first (table Stroke), then here.
// boardId -> { strokes, points }: a copy of the strokes of the boards
// someone has open, in drawing order. Read from the database when the first
// person arrives, dropped when the last one leaves.
const boards = new Map();

// boardId -> the last task queued for this board
const queues = new Map();

// Runs task once every task already queued for this board is done: one
// write at a time per board. Two strokes sent at the same moment are then
// stored in the order they arrived, which is the order the others saw.
function serial(boardId, task) {
  const previous = queues.get(boardId) ?? Promise.resolve();
  // Runs whether the previous task worked or not: its caller got its error
  const run = previous.then(task, task);
  queues.set(boardId, run);
  // Forgets the queue once its last task is done, failed or not
  const forget = () => {
    if (queues.get(boardId) === run) {
      queues.delete(boardId);
    }
  };
  run.then(forget, forget);
  return run;
}

// A row of the Stroke table, as the front gets it: the eraser has no color
// nor opacity, rather than null ones
function fromRow({ id, authorId, tool, color, size, opacity, points }) {
  if (tool === "eraser") {
    return { id, authorId, tool, size, points };
  }
  return { id, authorId, tool, color, size, opacity, points };
}

// The board's copy in memory, read from the database if there is none.
// Only called inside serial(): no write can happen during the read.
async function loaded(boardId) {
  let board = boards.get(boardId);
  if (!board) {
    const rows = await prisma.stroke.findMany({
      where: { boardId },
      orderBy: { seq: "asc" },
    });
    const strokes = rows.map(fromRow);
    const points = strokes.reduce((sum, s) => sum + s.points.length, 0);
    board = { strokes, points };
    boards.set(boardId, board);
  }
  return board;
}

// For someone arriving on the board: loads its strokes if needed, calls
// join(), and resolves with the strokes. Both happen in one go, between two
// writes: each stroke reaches the newcomer once, in this list or as an event.
export function openStrokes(boardId, join) {
  return serial(boardId, async () => {
    const board = await loaded(boardId);
    join();
    return [...board.strokes];
  });
}

// The last person left the board: drops its copy in memory, unless
// stillOpen() says someone came back in the meantime
export function releaseStrokes(boardId, stillOpen) {
  return serial(boardId, async () => {
    if (!(await stillOpen())) {
      boards.delete(boardId);
    }
  });
}

// Stores the stroke and resolves with it and its id, or with null if the
// board is full
export function addStroke(boardId, fields) {
  return serial(boardId, async () => {
    const board = await loaded(boardId);
    if (
      board.strokes.length >= LIMITS.strokesPerBoard ||
      board.points + fields.points.length > LIMITS.pointsPerBoard
    ) {
      return null;
    }
    const stroke = { id: randomUUID(), ...fields };
    await prisma.stroke.create({ data: { ...stroke, boardId } });
    board.strokes.push(stroke);
    board.points += stroke.points.length;
    return stroke;
  });
}

// Removes the author's last stroke on the board and resolves with its id,
// or with null if they have none. Never touches the others' strokes.
export function undoStroke(boardId, authorId) {
  return serial(boardId, async () => {
    const board = await loaded(boardId);
    const stroke = board.strokes.findLast((s) => s.authorId === authorId);
    if (!stroke) {
      return null;
    }
    // deleteMany does not fail if the row is already gone
    await prisma.stroke.deleteMany({ where: { id: stroke.id } });
    board.strokes.splice(board.strokes.indexOf(stroke), 1);
    board.points -= stroke.points.length;
    return stroke.id;
  });
}

// Empties the board, in the database and here
export function clearStrokes(boardId) {
  return serial(boardId, async () => {
    await prisma.stroke.deleteMany({ where: { boardId } });
    const board = boards.get(boardId);
    if (board) {
      board.strokes = [];
      board.points = 0;
    }
  });
}

// The board was deleted: the database already removed its strokes
// (onDelete: Cascade), only the copy here is left
export function forgetStrokes(boardId) {
  boards.delete(boardId);
}
