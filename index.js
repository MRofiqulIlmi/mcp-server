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
  },

  // Bitbucket tools
  {
    name: "getBitbucketRepos",
    description: "List repositories in a Bitbucket project",
    inputSchema: {
      type: "object",
      properties: {
        projectKey: { type: "string" },
        limit: { type: "number" }
      },
      required: ["projectKey"],
      additionalProperties: false
    }
  },
  {
    name: "getBitbucketPullRequests",
    description: "List pull requests for a Bitbucket repository",
    inputSchema: {
      type: "object",
      properties: {
        projectKey: { type: "string" },
        repoSlug: { type: "string" },
        state: {
          type: "string",
          enum: ["OPEN", "MERGED", "DECLINED", "ALL"]
        },
        limit: { type: "number" }
      },
      required: ["projectKey", "repoSlug"],
      additionalProperties: false
    }
  },
  {
    name: "getBitbucketPullRequest",
    description: "Get a specific Bitbucket pull request by ID",
    inputSchema: {
      type: "object",
      properties: {
        projectKey: { type: "string" },
        repoSlug: { type: "string" },
        pullRequestId: { type: "number" }
      },
      required: ["projectKey", "repoSlug", "pullRequestId"],
      additionalProperties: false
    }
  },
  {
    name: "getBitbucketBranches",
    description: "List branches for a Bitbucket repository",
    inputSchema: {
      type: "object",
      properties: {
        projectKey: { type: "string" },
        repoSlug: { type: "string" },
        filterText: { type: "string" },
        limit: { type: "number" }
      },
      required: ["projectKey", "repoSlug"],
      additionalProperties: false
    }
  },
  {
    name: "getBitbucketCommits",
    description: "Get recent commits for a Bitbucket repository, optionally filtered by branch",
    inputSchema: {
      type: "object",
      properties: {
        projectKey: { type: "string" },
        repoSlug: { type: "string" },
        branch: { type: "string" },
        limit: { type: "number" }
      },
      required: ["projectKey", "repoSlug"],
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

      case "getBitbucketRepos":
        return await getBitbucketRepos(args.projectKey, args.limit);

      case "getBitbucketPullRequests":
        return await getBitbucketPullRequests(args.projectKey, args.repoSlug, args.state, args.limit);

      case "getBitbucketPullRequest":
        return await getBitbucketPullRequest(args.projectKey, args.repoSlug, args.pullRequestId);

      case "getBitbucketBranches":
        return await getBitbucketBranches(args.projectKey, args.repoSlug, args.filterText, args.limit);

      case "getBitbucketCommits":
        return await getBitbucketCommits(args.projectKey, args.repoSlug, args.branch, args.limit);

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
   BITBUCKET FUNCTIONS
=========================== */

const BITBUCKET_BASE_URL = process.env.BITBUCKET_BASE_URL;
const BITBUCKET_PAT = process.env.BITBUCKET_PAT;

async function bitbucketFetch(endpoint) {
  if (!BITBUCKET_BASE_URL || !BITBUCKET_PAT) {
    throw new Error("Missing BITBUCKET_BASE_URL or BITBUCKET_PAT in environment variables");
  }

  const res = await fetch(`${BITBUCKET_BASE_URL}/rest/api/1.0${endpoint}`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${BITBUCKET_PAT}`,
      "Content-Type": "application/json",
    },
    agent: httpsAgent,
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Bitbucket error ${res.status}: ${text}`);
  }

  return await res.json();
}

async function getBitbucketRepos(projectKey, limit = 25) {
  const data = await bitbucketFetch(`/projects/${projectKey}/repos?limit=${limit}`);

  const repos = (data.values ?? []).map(repo => ({
    slug: repo.slug,
    name: repo.name,
    description: repo.description ?? "",
    cloneUrl: repo.links?.clone?.find(l => l.name === "http")?.href ?? "",
    state: repo.state,
  }));

  return {
    content: [{ type: "text", text: JSON.stringify(repos, null, 2) }],
  };
}

async function getBitbucketPullRequests(projectKey, repoSlug, state = "OPEN", limit = 25) {
  const data = await bitbucketFetch(
    `/projects/${projectKey}/repos/${repoSlug}/pull-requests?state=${state}&limit=${limit}`
  );

  const prs = (data.values ?? []).map(pr => ({
    id: pr.id,
    title: pr.title,
    state: pr.state,
    author: pr.author?.user?.displayName ?? "Unknown",
    fromBranch: pr.fromRef?.displayId,
    toBranch: pr.toRef?.displayId,
    createdDate: new Date(pr.createdDate).toISOString(),
    updatedDate: new Date(pr.updatedDate).toISOString(),
    reviewers: (pr.reviewers ?? []).map(r => ({
      name: r.user?.displayName,
      status: r.status,
    })),
    link: pr.links?.self?.[0]?.href ?? "",
  }));

  return {
    content: [{ type: "text", text: JSON.stringify(prs, null, 2) }],
  };
}

async function getBitbucketPullRequest(projectKey, repoSlug, pullRequestId) {
  const data = await bitbucketFetch(
    `/projects/${projectKey}/repos/${repoSlug}/pull-requests/${pullRequestId}`
  );

  const pr = {
    id: data.id,
    title: data.title,
    description: data.description ?? "",
    state: data.state,
    author: data.author?.user?.displayName ?? "Unknown",
    fromBranch: data.fromRef?.displayId,
    toBranch: data.toRef?.displayId,
    createdDate: new Date(data.createdDate).toISOString(),
    updatedDate: new Date(data.updatedDate).toISOString(),
    reviewers: (data.reviewers ?? []).map(r => ({
      name: r.user?.displayName,
      status: r.status,
    })),
    link: data.links?.self?.[0]?.href ?? "",
  };

  return {
    content: [{ type: "text", text: JSON.stringify(pr, null, 2) }],
  };
}

async function getBitbucketBranches(projectKey, repoSlug, filterText, limit = 25) {
  let endpoint = `/projects/${projectKey}/repos/${repoSlug}/branches?limit=${limit}`;
  if (filterText) {
    endpoint += `&filterText=${encodeURIComponent(filterText)}`;
  }

  const data = await bitbucketFetch(endpoint);

  const branches = (data.values ?? []).map(branch => ({
    id: branch.id,
    displayId: branch.displayId,
    latestCommit: branch.latestCommit,
    isDefault: branch.isDefault ?? false,
  }));

  return {
    content: [{ type: "text", text: JSON.stringify(branches, null, 2) }],
  };
}

async function getBitbucketCommits(projectKey, repoSlug, branch, limit = 25) {
  let endpoint = `/projects/${projectKey}/repos/${repoSlug}/commits?limit=${limit}`;
  if (branch) {
    endpoint += `&until=${encodeURIComponent(branch)}`;
  }

  const data = await bitbucketFetch(endpoint);

  const commits = (data.values ?? []).map(commit => ({
    id: commit.id,
    displayId: commit.displayId,
    message: commit.message,
    author: commit.author?.name ?? "Unknown",
    authorTimestamp: new Date(commit.authorTimestamp).toISOString(),
  }));

  return {
    content: [{ type: "text", text: JSON.stringify(commits, null, 2) }],
  };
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