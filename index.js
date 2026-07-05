import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";

import { pingTool } from "./src/tools/ping.js";
import { createFileTool } from "./src/tools/createFile.js";
import { readFileTool } from "./src/tools/readFile.js";

import { confluenceTools, getSpace, searchPages, getPageById } from "./src/tools/confluence.js";
import { jiraTools, searchJiraByJQL, getJiraIssue, getMyIssues } from "./src/tools/jira.js";
import {
  jiraWriteTools,
  getJiraFields,
  getJiraEditMeta,
  addJiraComment,
  updateJiraIssue,
  getJiraTransitions,
  transitionJiraIssue,
  assignJiraIssue,
  createJiraIssue,
  linkJiraIssues,
  addJiraWorklog,
} from "./src/tools/jiraWrite.js";
import {
  bitbucketTools,
  getBitbucketRepos,
  getBitbucketPullRequests,
  getBitbucketPullRequest,
  getBitbucketBranches,
  getBitbucketCommits,
} from "./src/tools/bitbucket.js";
import {
  bitbucketWriteTools,
  createBitbucketPullRequest,
  updateBitbucketPullRequest,
  addBitbucketPullRequestComment,
  mergeBitbucketPullRequest,
  declineBitbucketPullRequest,
  approveBitbucketPullRequest,
  createBitbucketBranch,
} from "./src/tools/bitbucketWrite.js";
import {
  sonarTools,
  getSonarProjects,
  getSonarProjectMeasures,
  getSonarQualityGate,
  getSonarIssues,
  getSonarHotspots,
  getSonarIssue,
} from "./src/tools/sonar.js";

const server = new Server(
  {
    name: "local-mcp-server",
    version: "1.2.0",
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

const utilityTools = [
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
];

const tools = [
  ...utilityTools,
  ...confluenceTools,
  ...jiraTools,
  ...jiraWriteTools,
  ...bitbucketTools,
  ...bitbucketWriteTools,
  ...sonarTools,
];

server.setRequestHandler(ListToolsRequestSchema, async () => {
  return { tools };
});

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  try {
    switch (name) {
      // Utility
      case "ping":
        return await pingTool();
      case "createFile":
        return await createFileTool(args);
      case "readFile":
        return await readFileTool(args);

      // Confluence
      case "getSpace":
        return await getSpace(args.spaceKey);
      case "searchPages":
        return await searchPages(args.cql);
      case "getPageById":
        return await getPageById(args.pageId);

      // Jira (read)
      case "searchJiraByJQL":
        return await searchJiraByJQL(args.jql, args.maxResults);
      case "getJiraIssue":
        return await getJiraIssue(args.issueKey);
      case "getMyIssues":
        return await getMyIssues(args.maxResults);

      // Jira (write)
      case "getJiraFields":
        return await getJiraFields(args.filter);
      case "getJiraEditMeta":
        return await getJiraEditMeta(args.issueKey);
      case "addJiraComment":
        return await addJiraComment(args.issueKey, args.body, args.visibilityType, args.visibilityValue);
      case "updateJiraIssue":
        return await updateJiraIssue(args.issueKey, args.fields, args.update);
      case "getJiraTransitions":
        return await getJiraTransitions(args.issueKey);
      case "transitionJiraIssue":
        return await transitionJiraIssue(args.issueKey, args.transitionId, args.fields, args.comment);
      case "assignJiraIssue":
        return await assignJiraIssue(args.issueKey, args.assignee);
      case "createJiraIssue":
        return await createJiraIssue(args);
      case "linkJiraIssues":
        return await linkJiraIssues(args.linkType, args.inwardIssueKey, args.outwardIssueKey, args.comment);
      case "addJiraWorklog":
        return await addJiraWorklog(args.issueKey, args.timeSpent, args.started, args.comment);

      // Bitbucket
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

      // Bitbucket (write)
      case "createBitbucketPullRequest":
        return await createBitbucketPullRequest(
          args.projectKey,
          args.repoSlug,
          args.title,
          args.description,
          args.fromBranch,
          args.toBranch,
          args.reviewers
        );
      case "updateBitbucketPullRequest":
        return await updateBitbucketPullRequest(
          args.projectKey,
          args.repoSlug,
          args.pullRequestId,
          {
            title: args.title,
            description: args.description,
            toBranch: args.toBranch,
            reviewers: args.reviewers,
            version: args.version,
          }
        );
      case "addBitbucketPullRequestComment":
        return await addBitbucketPullRequestComment(
          args.projectKey,
          args.repoSlug,
          args.pullRequestId,
          args.text
        );
      case "mergeBitbucketPullRequest":
        return await mergeBitbucketPullRequest(
          args.projectKey,
          args.repoSlug,
          args.pullRequestId,
          args.version,
          args.message
        );
      case "declineBitbucketPullRequest":
        return await declineBitbucketPullRequest(
          args.projectKey,
          args.repoSlug,
          args.pullRequestId,
          args.version
        );
      case "approveBitbucketPullRequest":
        return await approveBitbucketPullRequest(
          args.projectKey,
          args.repoSlug,
          args.pullRequestId
        );
      case "createBitbucketBranch":
        return await createBitbucketBranch(
          args.projectKey,
          args.repoSlug,
          args.name,
          args.startPoint,
          args.message
        );

      // SonarQube
      case "getSonarProjects":
        return await getSonarProjects(args.query, args.pageSize, args.page);
      case "getSonarProjectMeasures":
        return await getSonarProjectMeasures(args.projectKey, args.metricKeys);
      case "getSonarQualityGate":
        return await getSonarQualityGate(args.projectKey);
      case "getSonarIssues":
        return await getSonarIssues(
          args.projectKey,
          args.severities,
          args.types,
          args.statuses,
          args.resolved,
          args.pageSize,
          args.page,
          args.issueStatuses,
          args.pullRequest,
          args.branch
        );
      case "getSonarHotspots":
        return await getSonarHotspots(args.projectKey, args.status, args.pageSize, args.page);
      case "getSonarIssue":
        return await getSonarIssue(args.issueKey);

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

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("Local MCP server running on stdio");
}

main().catch((err) => {
  console.error(JSON.stringify({ error: err.message }));
  process.exit(1);
});
