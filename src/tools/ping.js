import { buildStructured } from "../utils/response.js";

export async function pingTool() {
  const structured = { message: "pong" };
  return buildStructured(structured);
}

