import { confluenceFetch } from "../config.js";

export const confluenceTools = [
  {
    name: "getSpace",
    description: "Get Confluence space by space key",
    inputSchema: {
      type: "object",
      properties: {
        spaceKey: { type: "string" },
      },
      required: ["spaceKey"],
      additionalProperties: false,
    },
  },
  {
    name: "searchPages",
    description: "Search Confluence pages using CQL",
    inputSchema: {
      type: "object",
      properties: {
        cql: { type: "string" },
      },
      required: ["cql"],
      additionalProperties: false,
    },
  },
  {
    name: "getPageById",
    description: "Get Confluence page content by page ID",
    inputSchema: {
      type: "object",
      properties: {
        pageId: { type: "string" },
      },
      required: ["pageId"],
      additionalProperties: false,
    },
  },
];

export async function getSpace(spaceKey) {
  const data = await confluenceFetch(`/space/${spaceKey}`);
  return {
    content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
  };
}

export async function searchPages(cql) {
  const encoded = encodeURIComponent(cql);
  const data = await confluenceFetch(`/content/search?cql=${encoded}`);
  return {
    content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
  };
}

export async function getPageById(pageId) {
  const data = await confluenceFetch(`/content/${pageId}?expand=body.storage`);
  const html = data?.body?.storage?.value || "No content";
  return {
    content: [{ type: "text", text: html }],
  };
}
