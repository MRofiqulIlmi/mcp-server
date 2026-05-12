# Jira Write Operations - MCP Server Enhancement Guide

## Current State

All Atlassian tools in this MCP server are **read-only**. The `jiraFetch()` helper (index.js:371) only supports `GET` requests. To add write operations, we need a new helper and new tool definitions.

---

## New Helper Function: `jiraWrite()`

The existing `jiraFetch()` is GET-only. Add this alongside it:

```js
async function jiraWrite(endpoint, method = "POST", body = null) {
  if (!JIRA_BASE_URL || !JIRA_PAT) {
    throw new Error("Missing JIRA_BASE_URL or JIRA_PAT");
  }

  const options = {
    method,
    headers: {
      Authorization: `Bearer ${JIRA_PAT}`,
      "Content-Type": "application/json",
    },
    agent: httpsAgent,
  };

  if (body) {
    options.body = JSON.stringify(body);
  }

  const res = await fetch(`${JIRA_BASE_URL}/rest/api/2${endpoint}`, options);

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Jira error ${res.status}: ${text}`);
  }

  // Some write endpoints return 204 No Content
  if (res.status === 204) {
    return { success: true };
  }

  return await res.json();
}
```

---

## Tools to Implement

### 1. Add Comment to Issue

**Tool Name**: `addJiraComment`

| Property | Value |
|---|---|
| Method | `POST /rest/api/2/issue/{issueKey}/comment` |
| Auth | Bearer token (same PAT) |
| Response | `201 Created` with comment JSON |

**Parameters**:
- `issueKey` (string, required) - e.g. `"KP-525577"`
- `body` (string, required) - comment text
- `visibilityType` (string, optional) - `"role"` or `"group"`
- `visibilityValue` (string, optional) - e.g. `"Developers"`

**Request Body**:
```json
{
  "body": "This is a comment added via MCP.",
  "visibility": {
    "type": "role",
    "value": "Developers"
  }
}
```

**Implementation**:
```js
// Tool definition
{
  name: "addJiraComment",
  description: "Add a comment to a Jira issue",
  inputSchema: {
    type: "object",
    properties: {
      issueKey: { type: "string", description: "Issue key, e.g. KP-123" },
      body: { type: "string", description: "Comment text" },
      visibilityType: { type: "string", enum: ["role", "group"], description: "Optional visibility type" },
      visibilityValue: { type: "string", description: "Optional visibility value, e.g. Developers" }
    },
    required: ["issueKey", "body"]
  }
}

// Handler
const payload = { body: args.body };
if (args.visibilityType && args.visibilityValue) {
  payload.visibility = { type: args.visibilityType, value: args.visibilityValue };
}
const result = await jiraWrite(`/issue/${args.issueKey}/comment`, "POST", payload);
```

---

### 2. Update Issue Fields (Including Custom Fields / RCA)

**Tool Name**: `updateJiraIssue`

| Property | Value |
|---|---|
| Method | `PUT /rest/api/2/issue/{issueKey}` |
| Auth | Bearer token |
| Response | `204 No Content` on success |

**Parameters**:
- `issueKey` (string, required)
- `fields` (object, optional) - fields to set directly
- `update` (object, optional) - fields to update with operations (set/add/remove)

**Request Body Examples**:

Set a text custom field (e.g. RCA):
```json
{
  "fields": {
    "customfield_10201": "Root cause was a misconfigured timeout parameter"
  }
}
```

Set a select-list custom field (e.g. RCA dropdown):
```json
{
  "fields": {
    "customfield_10201": { "value": "Configuration Error" }
  }
}
```

Combine field update + comment:
```json
{
  "fields": {
    "customfield_10201": { "value": "Code Defect" }
  },
  "update": {
    "comment": [{ "add": { "body": "RCA updated via MCP" } }]
  }
}
```

**Implementation**:
```js
// Tool definition
{
  name: "updateJiraIssue",
  description: "Update fields on a Jira issue (including custom fields like RCA)",
  inputSchema: {
    type: "object",
    properties: {
      issueKey: { type: "string", description: "Issue key, e.g. KP-123" },
      fields: { type: "object", description: "Fields to set (key-value pairs)" },
      update: { type: "object", description: "Fields to update with operations (set/add/remove)" }
    },
    required: ["issueKey"]
  }
}

// Handler
const payload = {};
if (args.fields) payload.fields = args.fields;
if (args.update) payload.update = args.update;
const result = await jiraWrite(`/issue/${args.issueKey}`, "PUT", payload);
```

---

### 3. Transition Issue (Change Status)

**Tool Name**: `transitionJiraIssue`

| Property | Value |
|---|---|
| Method (GET) | `GET /rest/api/2/issue/{issueKey}/transitions` |
| Method (POST) | `POST /rest/api/2/issue/{issueKey}/transitions` |
| Auth | Bearer token |
| Response | `204 No Content` on success |

**Parameters**:
- `issueKey` (string, required)
- `transitionId` (string, required) - numeric ID as string
- `fields` (object, optional) - fields to set during transition
- `comment` (string, optional) - comment to add during transition

**Request Body**:
```json
{
  "transition": { "id": "31" },
  "fields": {
    "resolution": { "name": "Fixed" },
    "customfield_10201": { "value": "Code Defect" }
  },
  "update": {
    "comment": [{ "add": { "body": "Issue resolved - root cause identified" } }]
  }
}
```

You also need a tool to **list available transitions** first:

**Tool Name**: `getJiraTransitions`

```js
// Handler: uses existing jiraFetch (GET)
const data = await jiraFetch(`/issue/${args.issueKey}/transitions`);
```

---

### 4. Assign Issue

**Tool Name**: `assignJiraIssue`

| Property | Value |
|---|---|
| Method | `PUT /rest/api/2/issue/{issueKey}/assignee` |
| Auth | Bearer token |
| Response | `204 No Content` |

**Parameters**:
- `issueKey` (string, required)
- `assignee` (string, required) - username, or `null` to unassign

**Request Body**:
```json
{ "name": "jsmith" }
```

---

### 5. Create Issue

**Tool Name**: `createJiraIssue`

| Property | Value |
|---|---|
| Method | `POST /rest/api/2/issue` |
| Auth | Bearer token |
| Response | `201 Created` with `{ id, key, self }` |

**Parameters**:
- `projectKey` (string, required)
- `summary` (string, required)
- `issueType` (string, required) - e.g. `"Bug"`, `"Task"`, `"Story"`
- `description` (string, optional)
- `priority` (string, optional) - e.g. `"High"`
- `assignee` (string, optional) - username
- `labels` (array of strings, optional)
- `customFields` (object, optional) - custom field values

**Request Body**:
```json
{
  "fields": {
    "project": { "key": "KP" },
    "summary": "Login page returns 500 error",
    "issuetype": { "name": "Bug" },
    "description": "Detailed description...",
    "priority": { "name": "High" },
    "assignee": { "name": "jsmith" },
    "labels": ["backend", "critical"],
    "customfield_10201": { "value": "Configuration Error" }
  }
}
```

---

### 6. Link Issues

**Tool Name**: `linkJiraIssues`

| Property | Value |
|---|---|
| Method | `POST /rest/api/2/issueLink` |
| Auth | Bearer token |
| Response | `201 Created` |

**Parameters**:
- `linkType` (string, required) - e.g. `"Blocks"`, `"Duplicate"`, `"Relates"`, `"Causes"`
- `inwardIssueKey` (string, required)
- `outwardIssueKey` (string, required)
- `comment` (string, optional)

**Request Body**:
```json
{
  "type": { "name": "Blocks" },
  "inwardIssue": { "key": "KP-100" },
  "outwardIssue": { "key": "KP-200" },
  "comment": { "body": "Linking related issues" }
}
```

---

### 7. Add Worklog

**Tool Name**: `addJiraWorklog`

| Property | Value |
|---|---|
| Method | `POST /rest/api/2/issue/{issueKey}/worklog` |
| Auth | Bearer token |
| Response | `201 Created` |

**Parameters**:
- `issueKey` (string, required)
- `timeSpent` (string, required) - e.g. `"2h 30m"`
- `started` (string, required) - ISO 8601 datetime, e.g. `"2026-05-11T09:00:00.000+0700"`
- `comment` (string, optional)

**Request Body**:
```json
{
  "timeSpent": "2h 30m",
  "started": "2026-05-11T09:00:00.000+0700",
  "comment": "Investigated root cause"
}
```

---

## Discovery Tools (Read-Only Helpers)

These read-only tools help discover field IDs and available values before writing.

### 8. Get All Jira Fields

**Tool Name**: `getJiraFields`

| Property | Value |
|---|---|
| Method | `GET /rest/api/2/field` |
| Purpose | Discover custom field IDs (e.g. find the ID for "RCA") |

Returns array of all fields. Filter by `custom: true` and search `name` for your field.

```js
const data = await jiraFetch("/field");
// Find RCA field: data.filter(f => f.custom && f.name.toLowerCase().includes("rca"))
```

### 9. Get Issue Edit Metadata

**Tool Name**: `getJiraEditMeta`

| Property | Value |
|---|---|
| Method | `GET /rest/api/2/issue/{issueKey}/editmeta` |
| Purpose | Get editable fields, their IDs, types, and allowed values for a specific issue |

This is the **best way** to discover:
- The `customfield_XXXXX` ID for fields like "RCA"
- Allowed values for select/dropdown fields
- Which operations each field supports (`set`, `add`, `remove`)

### 10. Get Available Transitions

**Tool Name**: `getJiraTransitions`

| Property | Value |
|---|---|
| Method | `GET /rest/api/2/issue/{issueKey}/transitions` |
| Purpose | List available status transitions for an issue |

Always call this before `transitionJiraIssue` to get valid transition IDs.

---

## Custom Fields Reference

### How Custom Fields Work

Jira custom fields use the format `customfield_XXXXX`. The display name (e.g. "Root Cause Analysis") is NOT used in API calls.

### Value Formats by Field Type

| Field Type | JSON Format |
|---|---|
| Text (single-line) | `"customfield_10001": "plain string"` |
| Text (multi-line) | `"customfield_10002": "multi\nline\ntext"` |
| Select List (single) | `"customfield_10003": { "value": "Option A" }` |
| Select List (multi) | `"customfield_10004": [{ "value": "A" }, { "value": "B" }]` |
| Date Picker | `"customfield_10005": "2026-05-11"` |
| DateTime | `"customfield_10006": "2026-05-11T10:00:00.000+0700"` |
| User Picker | `"customfield_10007": { "name": "jsmith" }` |
| Number | `"customfield_10008": 42.5` |
| Labels | `"customfield_10009": ["label1", "label2"]` |
| Cascading Select | `"customfield_10010": { "value": "Parent", "child": { "value": "Child" } }` |
| Checkbox | `"customfield_10012": [{ "value": "Checked Option" }]` |
| Radio Button | `"customfield_10013": { "value": "Selected Option" }` |

### How to Find the RCA Field ID

**Step 1**: Use `getJiraFields` to list all fields and search for "RCA" or "Root Cause":
```
GET /rest/api/2/field
→ Filter: f.custom === true && f.name.match(/rca|root.cause/i)
```

**Step 2**: Or use `getJiraEditMeta` on a specific issue to see editable custom fields:
```
GET /rest/api/2/issue/KP-123/editmeta
→ Check response.fields for the field name matching "RCA"
```

**Step 3**: Once you have the ID (e.g. `customfield_10201`), update it:
```json
PUT /rest/api/2/issue/KP-123
{
  "fields": {
    "customfield_10201": "Root cause was X"
  }
}
```

---

## Implementation Priority

Recommended order for adding write tools to this MCP server:

| Priority | Tool | Reason |
|---|---|---|
| 1 | `getJiraFields` | Needed to discover custom field IDs (RCA, etc.) |
| 2 | `getJiraEditMeta` | Needed to know allowed values for fields |
| 3 | `addJiraComment` | Most common write operation |
| 4 | `updateJiraIssue` | Enables updating RCA and other fields |
| 5 | `getJiraTransitions` | Prerequisite for status changes |
| 6 | `transitionJiraIssue` | Change issue status |
| 7 | `assignJiraIssue` | Reassign issues |
| 8 | `createJiraIssue` | Create new issues |
| 9 | `linkJiraIssues` | Link related issues |
| 10 | `addJiraWorklog` | Log time spent |

---

## Authentication Note

This server uses **Bearer token** auth (PAT) via the `JIRA_PAT` environment variable. The same PAT used for read operations works for writes, provided the token owner has the necessary Jira permissions (e.g. Edit Issues, Add Comments, Transition Issues).

## API Reference

- Base: `{JIRA_BASE_URL}/rest/api/2/`
- Auth: `Authorization: Bearer {JIRA_PAT}`
- Content-Type: `application/json`
- SSL: self-signed certs accepted (`rejectUnauthorized: false`)
- Jira Server/Data Center REST API v2 docs: https://developer.atlassian.com/server/jira/platform/rest-apis/
