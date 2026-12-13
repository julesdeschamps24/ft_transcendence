import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Uploaded files live in apps/api/uploads, a Docker volume in production:
// gallery drawings and board files. One file per row, named after the row's
// id (a uuid), without extension: its type is in the database. Created at
// startup: the API stops right away if it cannot write there.
const uploadDir = fileURLToPath(new URL("../uploads/", import.meta.url));
await mkdir(uploadDir, { recursive: true });

// A 1600 × 1200 drawing in PNG weighs far less
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
// Board files: room for a PDF brief with pictures
export const MAX_FILE_BYTES = 10 * 1024 * 1024;

export const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"];
export const FILE_TYPES = [...IMAGE_TYPES, "application/pdf"];

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const JPEG = Buffer.from([0xff, 0xd8, 0xff]);

// The first bytes of each accepted format. The file name and the type the
// browser announces are chosen by the client: only the content counts.
const FORMATS = [
  { mimeType: "image/png", matches: (b) => b.subarray(0, 8).equals(PNG) },
  { mimeType: "image/jpeg", matches: (b) => b.subarray(0, 3).equals(JPEG) },
  {
    mimeType: "image/webp",
    matches: (b) =>
      b.toString("latin1", 0, 4) === "RIFF" &&
      b.toString("latin1", 8, 12) === "WEBP",
  },
  {
    mimeType: "application/pdf",
    matches: (b) => b.toString("latin1", 0, 5) === "%PDF-",
  },
];

// One of FILE_TYPES, or null for anything else
export function detectFileType(buffer) {
  return FORMATS.find((f) => f.matches(buffer))?.mimeType ?? null;
}

const ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

// Absolute path of a stored file. Only a uuid is accepted: no id can point
// outside the folder, like "../../.env".
export function filePath(id) {
  if (!ID_PATTERN.test(id)) {
    throw new Error(`Not a file id: ${id}`);
  }
  return path.join(uploadDir, id);
}

export async function saveFile(id, buffer) {
  // "wx": fails rather than overwrite an existing file
  await writeFile(filePath(id), buffer, { flag: "wx" });
}

// A file already gone is not an error
export async function deleteFile(id) {
  await rm(filePath(id), { force: true });
}
