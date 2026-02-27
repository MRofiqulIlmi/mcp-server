import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";

import fetch from "node-fetch";
import https from "https";

import { pingTool } from "./src/tools/ping.js";
import { createFileTool } from "./src/tools/createFile.js";
import { readFileTool } from "./src/tools/readFile.js";

/* ===========================
   ENV CONFIG
=========================== */

const BASE_URL = process.env.CONFLUENCE_BASE_URL;
const PAT = process.env.CONFLUENCE_PAT;

// Allow self-signed certificate (internal network only)
const httpsAgent = new https.Agent({
  rejectUnauthorized: false,
});

/* ===========================
   SERVER INIT
=========================== */

const server = new Server(
  {
    name: "local-mcp-server",
    version: "1.1.0",
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

/* ===========================
   TOOL DEFINITIONS
=========================== */

const tools = [
  {
    name: "ping",
    description: "Ping the server",
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
  },
  {
    name: "createFile",
    description: "Create a file on local filesystem",
    inputSchema: {
      type: "object",
      properties: {
        path: { type: "string" },
        content: { type: "string" },
      },
      required: ["path", "content"],
      additionalProperties: false,
    },
  },
  {
    name: "readFile",
    description: "Read a file from local filesystem",
    inputSchema: {
      type: "object",
      properties: {
        path: { type: "string" },
      },
      required: ["path"],
      additionalProperties: false,
    },
  },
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
        pageId: { type: "string" }
      },
      required: ["pageId"],
      additionalProperties: false
    }
  },
  {
    name: "searchJiraByJQL",
    description: "Search Jira issues using JQL query",
    inputSchema: {
      type: "object",
      properties: {
        jql: { type: "string" },
        maxResults: { type: "number" }
      },
      required: ["jql"],
      additionalProperties: false
    }
  },
  {
    name: "getJiraIssue",
    description: "Get Jira issue by issue key (example: KP-525577)",
    inputSchema: {
      type: "object",
      properties: {
        issueKey: { type: "string" }
      },
      required: ["issueKey"],
      additionalProperties: false
    }
  },
  {
    name: "getMyIssues",
    description: "Get issues assigned to current user",
    inputSchema: {
      type: "object",
      properties: {
        maxResults: { type: "number" }
      },
      additionalProperties: false
    }
  }
];

/* ===========================
   LIST TOOLS
=========================== */

server.setRequestHandler(ListToolsRequestSchema, async () => {
  return { tools };
});

/* ===========================
   CALL TOOL HANDLER
=========================== */

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  try {
    switch (name) {
      case "ping":
        return await pingTool();

      case "createFile":
        return await createFileTool(args);

      case "readFile":
        return await readFileTool(args);

      case "getSpace":
        return await getSpace(args.spaceKey);

      case "searchPages":
        return await searchPages(args.cql);

      case "getPageById":
        return await getPageById(args.pageId);

      case "searchJiraByJQL":
        return await searchJiraByJQL(args.jql, args.maxResults);

      case "getJiraIssue":
        return await getJiraIssue(args.issueKey);

      case "getMyIssues":
        return await getMyIssues(args.maxResults);

      default:
        throw new Error(`Unknown tool: ${name}`);
    }
  } catch (err) {
    const error = { error: err?.message ?? String(err) };
    return {
      content: [{ type: "text", text: JSON.stringify(error, null, 2) }],
      structuredContent: error,
    };
  }
});

/* ===========================
   CONFLUENCE FUNCTIONS
=========================== */

async function confluenceFetch(endpoint) {
  if (!BASE_URL || !PAT) {
    throw new Error(
      "Missing CONFLUENCE_BASE_URL or CONFLUENCE_PAT in environment variables"
    );
  }

  const res = await fetch(`${BASE_URL}/rest/api${endpoint}`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${PAT}`,
      "Content-Type": "application/json",
    },
    agent: httpsAgent,
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Confluence error ${res.status}: ${text}`);
  }

  return await res.json();
}

async function getSpace(spaceKey) {
  const data = await confluenceFetch(`/space/${spaceKey}`);
  return {
    content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
  };
}

async function searchPages(cql) {
  const encoded = encodeURIComponent(cql);
  const data = await confluenceFetch(`/content/search?cql=${encoded}`);
  return {
    content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
  };
}

async function getPageById(pageId) {
  const data = await confluenceFetch(
    `/content/${pageId}?expand=body.storage`
  );

  const html = data?.body?.storage?.value || "No content";

  return {
    content: [
      {
        type: "text",
        text: html
      }
    ]
  };
}

/* ===========================
   JIRA FUNCTION
=========================== */

const JIRA_BASE_URL = process.env.JIRA_BASE_URL;
const JIRA_PAT = process.env.JIRA_PAT;

async function jiraFetch(endpoint) {
  if (!JIRA_BASE_URL || !JIRA_PAT) {
    throw new Error("Missing JIRA_BASE_URL or JIRA_PAT");
  }

  const res = await fetch(`${JIRA_BASE_URL}/rest/api/2${endpoint}`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${JIRA_PAT}`,
      "Content-Type": "application/json",
    },
    agent: httpsAgent,
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Jira error ${res.status}: ${text}`);
  }

  return await res.json();
}

async function searchJiraByJQL(jql, maxResults = 20) {
  const encoded = encodeURIComponent(jql);

  const data = await jiraFetch(
    `/search?jql=${encoded}&maxResults=${maxResults}`
  );

  const simplified = data.issues.map(issue => ({
    key: issue.key,
    summary: issue.fields.summary,
    status: issue.fields.status.name,
    assignee: issue.fields.assignee?.displayName ?? "Unassigned",
    updated: issue.fields.updated
  }));

  return {
    content: [
      { type: "text", text: JSON.stringify(simplified, null, 2) }
    ]
  };
}

async function getJiraIssue(issueKey) {
  const data = await jiraFetch(`/issue/${issueKey}`);

  const issue = {
    key: data.key,
    summary: data.fields.summary,
    description: data.fields.description,
    status: data.fields.status.name,
    priority: data.fields.priority?.name,
    assignee: data.fields.assignee?.displayName ?? "Unassigned",
    reporter: data.fields.reporter?.displayName,
    created: data.fields.created,
    updated: data.fields.updated
  };

  return {
    content: [
      { type: "text", text: JSON.stringify(issue, null, 2) }
    ]
  };
}

async function getMyIssues(maxResults = 20) {
  const jql = `assignee = currentUser() ORDER BY updated DESC`;

  return await searchJiraByJQL(jql, maxResults);
}

/* ===========================
   START SERVER
=========================== */

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("Local MCP server running on stdio");
}

main().catch((err) => {
  console.error(JSON.stringify({ error: err.message }));
  process.exit(1);
});