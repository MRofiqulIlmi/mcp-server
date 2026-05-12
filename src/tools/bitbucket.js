import { bitbucketFetch } from "../config.js";

export const bitbucketTools = [
  {
    name: "getBitbucketRepos",
    description: "List repositories in a Bitbucket project",
    inputSchema: {
      type: "object",
      properties: {
        projectKey: { type: "string" },
        limit: { type: "number" },
      },
      required: ["projectKey"],
      additionalProperties: false,
    },
  },
  {
    name: "getBitbucketPullRequests",
    description: "List pull requests for a Bitbucket repository",
    inputSchema: {
      type: "object",
      properties: {
        projectKey: { type: "string" },
        repoSlug: { type: "string" },
        state: { type: "string", enum: ["OPEN", "MERGED", "DECLINED", "ALL"] },
        limit: { type: "number" },
      },
      required: ["projectKey", "repoSlug"],
      additionalProperties: false,
    },
  },
  {
    name: "getBitbucketPullRequest",
    description: "Get a specific Bitbucket pull request by ID",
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
    name: "getBitbucketBranches",
    description: "List branches for a Bitbucket repository",
    inputSchema: {
      type: "object",
      properties: {
        projectKey: { type: "string" },
        repoSlug: { type: "string" },
        filterText: { type: "string" },
        limit: { type: "number" },
      },
      required: ["projectKey", "repoSlug"],
      additionalProperties: false,
    },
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
        limit: { type: "number" },
      },
      required: ["projectKey", "repoSlug"],
      additionalProperties: false,
    },
  },
];

export async function getBitbucketRepos(projectKey, limit = 25) {
  const data = await bitbucketFetch(`/projects/${projectKey}/repos?limit=${limit}`);

  const repos = (data.values ?? []).map((repo) => ({
    slug: repo.slug,
    name: repo.name,
    description: repo.description ?? "",
    cloneUrl: repo.links?.clone?.find((l) => l.name === "http")?.href ?? "",
    state: repo.state,
  }));

  return {
    content: [{ type: "text", text: JSON.stringify(repos, null, 2) }],
  };
}

export async function getBitbucketPullRequests(projectKey, repoSlug, state = "OPEN", limit = 25) {
  const data = await bitbucketFetch(
    `/projects/${projectKey}/repos/${repoSlug}/pull-requests?state=${state}&limit=${limit}`
  );

  const prs = (data.values ?? []).map((pr) => ({
    id: pr.id,
    title: pr.title,
    state: pr.state,
    author: pr.author?.user?.displayName ?? "Unknown",
    fromBranch: pr.fromRef?.displayId,
    toBranch: pr.toRef?.displayId,
    createdDate: new Date(pr.createdDate).toISOString(),
    updatedDate: new Date(pr.updatedDate).toISOString(),
    reviewers: (pr.reviewers ?? []).map((r) => ({
      name: r.user?.displayName,
      status: r.status,
    })),
    link: pr.links?.self?.[0]?.href ?? "",
  }));

  return {
    content: [{ type: "text", text: JSON.stringify(prs, null, 2) }],
  };
}

export async function getBitbucketPullRequest(projectKey, repoSlug, pullRequestId) {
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
    reviewers: (data.reviewers ?? []).map((r) => ({
      name: r.user?.displayName,
      status: r.status,
    })),
    link: data.links?.self?.[0]?.href ?? "",
  };

  return {
    content: [{ type: "text", text: JSON.stringify(pr, null, 2) }],
  };
}

export async function getBitbucketBranches(projectKey, repoSlug, filterText, limit = 25) {
  let endpoint = `/projects/${projectKey}/repos/${repoSlug}/branches?limit=${limit}`;
  if (filterText) {
    endpoint += `&filterText=${encodeURIComponent(filterText)}`;
  }

  const data = await bitbucketFetch(endpoint);

  const branches = (data.values ?? []).map((branch) => ({
    id: branch.id,
    displayId: branch.displayId,
    latestCommit: branch.latestCommit,
    isDefault: branch.isDefault ?? false,
  }));

  return {
    content: [{ type: "text", text: JSON.stringify(branches, null, 2) }],
  };
}

export async function getBitbucketCommits(projectKey, repoSlug, branch, limit = 25) {
  let endpoint = `/projects/${projectKey}/repos/${repoSlug}/commits?limit=${limit}`;
  if (branch) {
    endpoint += `&until=${encodeURIComponent(branch)}`;
  }

  const data = await bitbucketFetch(endpoint);

  const commits = (data.values ?? []).map((commit) => ({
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
