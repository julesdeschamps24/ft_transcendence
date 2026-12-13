import multer from "multer";

// Reads a multipart/form-data request holding one file in the field `field`
// and up to `fields` text fields. The file stays in memory (maxBytes at
// most) until its first bytes are checked: a refused file never reaches the
// disk. Then req.file is the file, req.body the text fields.
export function readUpload({ field, maxBytes, fields }) {
  const upload = multer({
    storage: multer.memoryStorage(),
    // Browsers send file names in UTF-8: "croquis-été.pdf" stays readable
    defParamCharset: "utf8",
    limits: {
      fileSize: maxBytes,
      files: 1,
      fields,
      parts: fields + 1,
    },
  }).single(field);

  // Turns multer's errors into answers. They all come from what was sent:
  // one of the limits above (MulterError), or a broken form found by busboy
  // ("Unexpected end of form"). With the file in memory, nothing on the
  // server's side can fail here.
  return (req, res, next) => {
    upload(req, res, (err) => {
      if (!err) {
        return next();
      }
      if (err.code === "LIMIT_FILE_SIZE") {
        return res.status(413).json({ error: "FILE_TOO_LARGE" });
      }
      req.log.warn({ err }, "Upload refused");
      res.status(400).json({ error: "VALIDATION_ERROR" });
    });
  };
}
