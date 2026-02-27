import { promises as fs } from "node:fs";
import path from "node:path";
import { buildStructured, buildError } from "../utils/response.js";

export async function readFileTool(args = {}) {
  try {
    const { path: filePath } = args ?? {};
    if (typeof filePath !== "string") {
      throw new Error("Invalid arguments: 'path' must be a string");
    }
    const absolutePath = path.resolve(process.cwd(), filePath);
    const content = await fs.readFile(absolutePath, { encoding: "utf8" });
    return buildStructured({ success: true, path: absolutePath, content });
  } catch (err) {
    return buildError(err);
  }
}

