import { bitbucketWrite, bitbucketFetch } from "../config.js";

export const bitbucketWriteTools = [
  {
    name: "createBitbucketPullRequest",
    description: "Create a pull request in a Bitbucket repository",
    inputSchema: {
      type: "object",
      properties: {
        projectKey: { type: "string" },
        repoSlug: { type: "string" },
        title: { type: "string" },
        description: { type: "string" },
        fromBranch: { type: "string", description: "Source branch name (e.g. feature/x)" },
        toBranch: { type: "string", description: "Target branch name (e.g. master)" },
        reviewers: {
          type: "array",
          description: "List of reviewer usernames (slugs)",
          items: { type: "string" },
        },
      },
      required: ["projectKey", "repoSlug", "title", "fromBranch", "toBranch"],
      additionalProperties: false,
    },
  },
  {
    name: "addBitbucketPullRequestComment",
    description: "Add a comment to a Bitbucket pull request",
    inputSchema: {
      type: "object",
      properties: {
        projectKey: { type: "string" },
        repoSlug: { type: "string" },
        pullRequestId: { type: "number" },
        text: { type: "string" },
      },
      required: ["projectKey", "repoSlug", "pullRequestId", "text"],
      additionalProperties: false,
    },
  },
  {
    name: "updateBitbucketPullRequest",
    description:
      "Update an existing Bitbucket pull request (title, description, target branch, or reviewers)",
    inputSchema: {
      type: "object",
      properties: {
        projectKey: { type: "string" },
        repoSlug: { type: "string" },
        pullRequestId: { type: "number" },
        title: { type: "string", description: "New PR title" },
        description: { type: "string", description: "New PR description" },
        toBranch: {
          type: "string",
          description: "New target branch name (e.g. master). Only pass to change the target.",
        },
        reviewers: {
          type: "array",
          description:
            "Full list of reviewer usernames (slugs). This REPLACES the existing reviewers.",
          items: { type: "string" },
        },
        version: {
          type: "number",
          description: "Current PR version. If omitted, will be fetched automatically.",
        },
      },
      required: ["projectKey", "repoSlug", "pullRequestId"],
      additionalProperties: false,
    },
  },
  {
    name: "mergeBitbucketPullRequest",
    description: "Merge a Bitbucket pull request",
    inputSchema: {
      type: "object",
      properties: {
        projectKey: { type: "string" },
        repoSlug: { type: "string" },
        pullRequestId: { type: "number" },
        version: {
          type: "number",
          description: "Current PR version. If omitted, will be fetched automatically.",
        },
        message: { type: "string", description: "Optional merge commit message" },
      },
      required: ["projectKey", "repoSlug", "pullRequestId"],
      additionalProperties: false,
    },
  },
  {
    name: "declineBitbucketPullRequest",
    description: "Decline a Bitbucket pull request",
    inputSchema: {
      type: "object",
      properties: {
        projectKey: { type: "string" },
        repoSlug: { type: "string" },
        pullRequestId: { type: "number" },
        version: {
          type: "number",
          description: "Current PR version. If omitted, will be fetched automatically.",
        },
      },
      required: ["projectKey", "repoSlug", "pullRequestId"],
      additionalProperties: false,
    },
  },
  {
    name: "approveBitbucketPullRequest",
    description: "Approve a Bitbucket pull request as the current user",
    inputSchema: {
      type: "object",
      properties: {
        projectKey: { type: "string" },
        repoSlug: { type: "string" },
        pullRequestId: { type: "number" },
      },
      required: ["projectKey", "repoSlug", "pullRequestId"],
      additionalProperties: false,
    },
  },
  {
    name: "createBitbucketBranch",
    description: "Create a new branch in a Bitbucket repository",
    inputSchema: {
      type: "object",
      properties: {
        projectKey: { type: "string" },
        repoSlug: { type: "string" },
        name: { type: "string", description: "New branch name" },
        startPoint: {
          type: "string",
          description: "Commit hash or branch ref to branch from (e.g. master)",
        },
        message: { type: "string" },
      },
      required: ["projectKey", "repoSlug", "name", "startPoint"],
      additionalProperties: false,
    },
  },
];

function asContent(data) {
  return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
}

export async function createBitbucketPullRequest(
  projectKey,
  repoSlug,
  title,
  description,
  fromBranch,
  toBranch,
  reviewers
) {
  const body = {
    title,
    description: description ?? "",
    state: "OPEN",
    open: true,
    closed: false,
    fromRef: {
      id: fromBranch.startsWith("refs/heads/") ? fromBranch : `refs/heads/${fromBranch}`,
      repository: { slug: repoSlug, project: { key: projectKey } },
    },
    toRef: {
      id: toBranch.startsWith("refs/heads/") ? toBranch : `refs/heads/${toBranch}`,
      repository: { slug: repoSlug, project: { key: projectKey } },
    },
    reviewers: (reviewers ?? []).map((name) => ({ user: { name } })),
  };

  const data = await bitbucketWrite(
    `/projects/${projectKey}/repos/${repoSlug}/pull-requests`,
    "POST",
    body
  );

  return asContent({
    id: data.id,
    title: data.title,
    state: data.state,
    link: data.links?.self?.[0]?.href ?? "",
  });
}

export async function addBitbucketPullRequestComment(projectKey, repoSlug, pullRequestId, text) {
  const data = await bitbucketWrite(
    `/projects/${projectKey}/repos/${repoSlug}/pull-requests/${pullRequestId}/comments`,
    "POST",
    { text }
  );

  return asContent({
    id: data.id,
    text: data.text,
    author: data.author?.displayName ?? "Unknown",
  });
}

async function getPrVersion(projectKey, repoSlug, pullRequestId) {
  const pr = await bitbucketFetch(
    `/projects/${projectKey}/repos/${repoSlug}/pull-requests/${pullRequestId}`
  );
  return pr.version;
}

export async function updateBitbucketPullRequest(
  projectKey,
  repoSlug,
  pullRequestId,
  { title, description, toBranch, reviewers, version } = {}
) {
  const v = version ?? (await getPrVersion(projectKey, repoSlug, pullRequestId));

  const body = { version: v };
  if (title !== undefined) body.title = title;
  if (description !== undefined) body.description = description;
  if (toBranch !== undefined) {
    body.toRef = {
      id: toBranch.startsWith("refs/heads/") ? toBranch : `refs/heads/${toBranch}`,
    };
  }
  if (reviewers !== undefined) {
    body.reviewers = reviewers.map((name) => ({ user: { name } }));
  }

  const data = await bitbucketWrite(
    `/projects/${projectKey}/repos/${repoSlug}/pull-requests/${pullRequestId}`,
    "PUT",
    body
  );

  return asContent({
    id: data.id,
    title: data.title,
    description: data.description,
    state: data.state,
    version: data.version,
    toRef: data.toRef?.displayId,
    reviewers: (data.reviewers ?? []).map((r) => r.user?.name),
    link: data.links?.self?.[0]?.href ?? "",
  });
}

export async function mergeBitbucketPullRequest(projectKey, repoSlug, pullRequestId, version, message) {
  const v = version ?? (await getPrVersion(projectKey, repoSlug, pullRequestId));
  const body = { version: v };
  if (message) body.message = message;

  const data = await bitbucketWrite(
    `/projects/${projectKey}/repos/${repoSlug}/pull-requests/${pullRequestId}/merge`,
    "POST",
    body
  );

  return asContent({
    id: data.id,
    state: data.state,
    closed: data.closed,
    closedDate: data.closedDate ? new Date(data.closedDate).toISOString() : null,
  });
}

export async function declineBitbucketPullRequest(projectKey, repoSlug, pullRequestId, version) {
  const v = version ?? (await getPrVersion(projectKey, repoSlug, pullRequestId));

  const data = await bitbucketWrite(
    `/projects/${projectKey}/repos/${repoSlug}/pull-requests/${pullRequestId}/decline`,
    "POST",
    { version: v }
  );

  return asContent({
    id: data.id,
    state: data.state,
    closed: data.closed,
  });
}

export async function approveBitbucketPullRequest(projectKey, repoSlug, pullRequestId) {
  const data = await bitbucketWrite(
    `/projects/${projectKey}/repos/${repoSlug}/pull-requests/${pullRequestId}/approve`,
    "POST"
  );

  return asContent({
    user: data.user?.displayName,
    approved: data.approved,
    status: data.status,
  });
}

export async function createBitbucketBranch(projectKey, repoSlug, name, startPoint, message) {
  const body = { name, startPoint };
  if (message) body.message = message;

  const data = await bitbucketWrite(
    `/projects/${projectKey}/repos/${repoSlug}/branches`,
    "POST",
    body,
    "/rest/branch-utils/1.0"
  );

  return asContent({
    id: data.id,
    displayId: data.displayId,
    latestCommit: data.latestCommit,
  });
}
