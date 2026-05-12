import { jiraFetch, jiraWrite } from "../config.js";

export const jiraWriteTools = [
  {
    name: "getJiraFields",
    description: "List all Jira fields (system and custom) to discover field IDs like RCA",
    inputSchema: {
      type: "object",
      properties: {
        filter: { type: "string", description: "Optional text to filter field names (case-insensitive)" },
      },
      additionalProperties: false,
    },
  },
  {
    name: "getJiraEditMeta",
    description: "Get editable fields metadata for a Jira issue (discover custom field IDs, allowed values, and supported operations)",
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
    name: "addJiraComment",
    description: "Add a comment to a Jira issue",
    inputSchema: {
      type: "object",
      properties: {
        issueKey: { type: "string", description: "Issue key, e.g. KP-123" },
        body: { type: "string", description: "Comment text" },
        visibilityType: { type: "string", enum: ["role", "group"], description: "Optional visibility restriction type" },
        visibilityValue: { type: "string", description: "Optional visibility value, e.g. Developers" },
      },
      required: ["issueKey", "body"],
      additionalProperties: false,
    },
  },
  {
    name: "updateJiraIssue",
    description: "Update fields on a Jira issue (including custom fields like RCA). Use getJiraEditMeta first to discover field IDs.",
    inputSchema: {
      type: "object",
      properties: {
        issueKey: { type: "string", description: "Issue key, e.g. KP-123" },
        fields: { type: "object", description: "Fields to set directly (key-value pairs)" },
        update: { type: "object", description: "Fields to update with operations (set/add/remove)" },
      },
      required: ["issueKey"],
      additionalProperties: false,
    },
  },
  {
    name: "getJiraTransitions",
    description: "Get available status transitions for a Jira issue",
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
    name: "transitionJiraIssue",
    description: "Transition a Jira issue to a new status. Use getJiraTransitions first to get valid transition IDs.",
    inputSchema: {
      type: "object",
      properties: {
        issueKey: { type: "string" },
        transitionId: { type: "string", description: "Transition ID (from getJiraTransitions)" },
        fields: { type: "object", description: "Optional fields to set during transition" },
        comment: { type: "string", description: "Optional comment to add during transition" },
      },
      required: ["issueKey", "transitionId"],
      additionalProperties: false,
    },
  },
  {
    name: "assignJiraIssue",
    description: "Assign a Jira issue to a user (use null to unassign)",
    inputSchema: {
      type: "object",
      properties: {
        issueKey: { type: "string" },
        assignee: { type: "string", description: "Username to assign, or null to unassign" },
      },
      required: ["issueKey", "assignee"],
      additionalProperties: false,
    },
  },
  {
    name: "createJiraIssue",
    description: "Create a new Jira issue",
    inputSchema: {
      type: "object",
      properties: {
        projectKey: { type: "string", description: "Project key, e.g. KP" },
        summary: { type: "string" },
        issueType: { type: "string", description: "Issue type, e.g. Bug, Task, Story" },
        description: { type: "string" },
        priority: { type: "string", description: "Priority name, e.g. High, Medium, Low" },
        assignee: { type: "string", description: "Username to assign" },
        labels: { type: "array", items: { type: "string" } },
        customFields: { type: "object", description: "Custom fields as key-value pairs" },
      },
      required: ["projectKey", "summary", "issueType"],
      additionalProperties: false,
    },
  },
  {
    name: "linkJiraIssues",
    description: "Create a link between two Jira issues",
    inputSchema: {
      type: "object",
      properties: {
        linkType: { type: "string", description: "Link type name, e.g. Blocks, Duplicate, Relates, Causes" },
        inwardIssueKey: { type: "string" },
        outwardIssueKey: { type: "string" },
        comment: { type: "string", description: "Optional comment" },
      },
      required: ["linkType", "inwardIssueKey", "outwardIssueKey"],
      additionalProperties: false,
    },
  },
  {
    name: "addJiraWorklog",
    description: "Add a worklog entry to a Jira issue",
    inputSchema: {
      type: "object",
      properties: {
        issueKey: { type: "string" },
        timeSpent: { type: "string", description: "Time spent, e.g. 2h 30m" },
        started: { type: "string", description: "Start datetime in ISO 8601, e.g. 2026-05-11T09:00:00.000+0700" },
        comment: { type: "string", description: "Optional worklog comment" },
      },
      required: ["issueKey", "timeSpent", "started"],
      additionalProperties: false,
    },
  },
];

export async function getJiraFields(filter) {
  const data = await jiraFetch("/field");

  let fields = data.map((f) => ({
    id: f.id,
    name: f.name,
    custom: f.custom,
    schema: f.schema,
  }));

  if (filter) {
    const lowerFilter = filter.toLowerCase();
    fields = fields.filter((f) => f.name.toLowerCase().includes(lowerFilter));
  }

  return {
    content: [{ type: "text", text: JSON.stringify(fields, null, 2) }],
  };
}

export async function getJiraEditMeta(issueKey) {
  const data = await jiraFetch(`/issue/${issueKey}/editmeta`);

  const fields = {};
  for (const [key, value] of Object.entries(data.fields)) {
    fields[key] = {
      name: value.name,
      required: value.required,
      operations: value.operations,
      schema: value.schema,
      allowedValues: value.allowedValues?.map((v) => v.value ?? v.name ?? v) ?? undefined,
    };
  }

  return {
    content: [{ type: "text", text: JSON.stringify(fields, null, 2) }],
  };
}

export async function addJiraComment(issueKey, body, visibilityType, visibilityValue) {
  const payload = { body };
  if (visibilityType && visibilityValue) {
    payload.visibility = { type: visibilityType, value: visibilityValue };
  }

  const data = await jiraWrite(`/issue/${issueKey}/comment`, "POST", payload);

  return {
    content: [{ type: "text", text: JSON.stringify({
      success: true,
      commentId: data.id,
      issueKey,
      author: data.author?.displayName,
      created: data.created,
    }, null, 2) }],
  };
}

export async function updateJiraIssue(issueKey, fields, update) {
  const payload = {};
  if (fields) payload.fields = fields;
  if (update) payload.update = update;

  if (!fields && !update) {
    throw new Error("At least one of 'fields' or 'update' must be provided");
  }

  await jiraWrite(`/issue/${issueKey}`, "PUT", payload);

  return {
    content: [{ type: "text", text: JSON.stringify({
      success: true,
      issueKey,
      message: "Issue updated successfully",
    }, null, 2) }],
  };
}

export async function getJiraTransitions(issueKey) {
  const data = await jiraFetch(`/issue/${issueKey}/transitions`);

  const transitions = data.transitions.map((t) => ({
    id: t.id,
    name: t.name,
    to: t.to?.name,
  }));

  return {
    content: [{ type: "text", text: JSON.stringify(transitions, null, 2) }],
  };
}

export async function transitionJiraIssue(issueKey, transitionId, fields, comment) {
  const payload = {
    transition: { id: transitionId },
  };

  if (fields) {
    payload.fields = fields;
  }

  if (comment) {
    payload.update = {
      comment: [{ add: { body: comment } }],
    };
  }

  await jiraWrite(`/issue/${issueKey}/transitions`, "POST", payload);

  return {
    content: [{ type: "text", text: JSON.stringify({
      success: true,
      issueKey,
      transitionId,
      message: "Issue transitioned successfully",
    }, null, 2) }],
  };
}

export async function assignJiraIssue(issueKey, assignee) {
  const payload = { name: assignee === "null" ? null : assignee };

  await jiraWrite(`/issue/${issueKey}/assignee`, "PUT", payload);

  return {
    content: [{ type: "text", text: JSON.stringify({
      success: true,
      issueKey,
      assignee: assignee === "null" ? "Unassigned" : assignee,
    }, null, 2) }],
  };
}

export async function createJiraIssue(args) {
  const fields = {
    project: { key: args.projectKey },
    summary: args.summary,
    issuetype: { name: args.issueType },
  };

  if (args.description) fields.description = args.description;
  if (args.priority) fields.priority = { name: args.priority };
  if (args.assignee) fields.assignee = { name: args.assignee };
  if (args.labels) fields.labels = args.labels;

  if (args.customFields) {
    Object.assign(fields, args.customFields);
  }

  const data = await jiraWrite("/issue", "POST", { fields });

  return {
    content: [{ type: "text", text: JSON.stringify({
      success: true,
      id: data.id,
      key: data.key,
      self: data.self,
    }, null, 2) }],
  };
}

export async function linkJiraIssues(linkType, inwardIssueKey, outwardIssueKey, comment) {
  const payload = {
    type: { name: linkType },
    inwardIssue: { key: inwardIssueKey },
    outwardIssue: { key: outwardIssueKey },
  };

  if (comment) {
    payload.comment = { body: comment };
  }

  await jiraWrite("/issueLink", "POST", payload);

  return {
    content: [{ type: "text", text: JSON.stringify({
      success: true,
      linkType,
      inwardIssue: inwardIssueKey,
      outwardIssue: outwardIssueKey,
    }, null, 2) }],
  };
}

export async function addJiraWorklog(issueKey, timeSpent, started, comment) {
  const payload = { timeSpent, started };
  if (comment) payload.comment = comment;

  const data = await jiraWrite(`/issue/${issueKey}/worklog`, "POST", payload);

  return {
    content: [{ type: "text", text: JSON.stringify({
      success: true,
      issueKey,
      worklogId: data.id,
      timeSpent: data.timeSpent,
      started: data.started,
    }, null, 2) }],
  };
}
