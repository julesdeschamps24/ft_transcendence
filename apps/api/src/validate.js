import { z } from "zod";

// Checks req.body against a Zod schema. Invalid: 400 with the problems of
// each field. Valid: req.body becomes the parsed value (trimmed, converted...).
// Usage: router.post("/", validateBody(schema), (req, res) => ...)
export function validateBody(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      return res.status(400).json({
        error: "VALIDATION_ERROR",
        fields: z.flattenError(result.error).fieldErrors,
      });
    }
    req.body = result.data;
    next();
  };
}
