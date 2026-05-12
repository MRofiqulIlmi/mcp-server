import { jiraFetch } from "../config.js";

export const jiraTools = [
  {
    name: "searchJiraByJQL",
    description: "Search Jira issues using JQL query",
    inputSchema: {
      type: "object",
      properties: {
        jql: { type: "string" },
        maxResults: { type: "number" },
      },
      required: ["jql"],
      additionalProperties: false,
    },
  },
  {
    name: "getJiraIssue",
    description: "Get Jira issue by issue key (example: KP-525577)",
    inputSchema: {
      type: "object",
      properties: {
        issueKey: { type: "string" },
      },
      required: ["issueKey"],
      additionalProperties: false,
    },
  },
  {
    name: "getMyIssues",
    description: "Get issues assigned to current user",
    inputSchema: {
      type: "object",
      properties: {
        maxResults: { type: "number" },
      },
      additionalProperties: false,
    },
  },
];

export async function searchJiraByJQL(jql, maxResults = 20) {
  const encoded = encodeURIComponent(jql);
  const data = await jiraFetch(`/search?jql=${encoded}&maxResults=${maxResults}`);

  const simplified = data.issues.map((issue) => ({
    key: issue.key,
    summary: issue.fields.summary,
    status: issue.fields.status.name,
    assignee: issue.fields.assignee?.displayName ?? "Unassigned",
    updated: issue.fields.updated,
  }));

  return {
    content: [{ type: "text", text: JSON.stringify(simplified, null, 2) }],
  };
}

export async function getJiraIssue(issueKey) {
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
    updated: data.fields.updated,
  };

  return {
    content: [{ type: "text", text: JSON.stringify(issue, null, 2) }],
  };
}

export async function getMyIssues(maxResults = 20) {
  return await searchJiraByJQL(
    "assignee = currentUser() ORDER BY updated DESC",
    maxResults
  );
}
