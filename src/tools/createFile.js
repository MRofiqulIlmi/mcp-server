import { promises as fs } from "node:fs";
import path from "node:path";
import { buildStructured, buildError } from "../utils/response.js";

export async function createFileTool(args = {}) {
  try {
    const { path: filePath, content } = args ?? {};
    if (typeof filePath !== "string" || typeof content !== "string") {
      throw new Error("Invalid arguments: 'path' and 'content' must be strings");
    }
    const absolutePath = path.resolve(process.cwd(), filePath);
    const dir = path.dirname(absolutePath);
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(absolutePath, content, { encoding: "utf8" });
    return buildStructured({ success: true, path: absolutePath });
  } catch (err) {
    return buildError(err);
  }
}

