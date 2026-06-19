import { sonarFetch } from "../config.js";

export const sonarTools = [
  {
    name: "getSonarProjects",
    description: "Search SonarQube projects, optionally filtered by a query string",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Search text matching project name or key" },
        pageSize: { type: "number" },
        page: { type: "number" },
      },
      additionalProperties: false,
    },
  },
  {
    name: "getSonarProjectMeasures",
    description: "Get quality measures for a SonarQube project (bugs, vulnerabilities, code smells, coverage, duplications, etc.)",
    inputSchema: {
      type: "object",
      properties: {
        projectKey: { type: "string" },
        metricKeys: {
          type: "string",
          description: "Comma-separated metric keys. Defaults to a common set if omitted.",
        },
      },
      required: ["projectKey"],
      additionalProperties: false,
    },
  },
  {
    name: "getSonarQualityGate",
    description: "Get the quality gate status for a SonarQube project",
    inputSchema: {
      type: "object",
      properties: {
        projectKey: { type: "string" },
      },
      required: ["projectKey"],
      additionalProperties: false,
    },
  },
  {
    name: "getSonarIssues",
    description: "List issues for a SonarQube project (bugs, vulnerabilities, code smells)",
    inputSchema: {
      type: "object",
      properties: {
        projectKey: { type: "string" },
        severities: {
          type: "string",
          description: "Comma-separated: INFO,MINOR,MAJOR,CRITICAL,BLOCKER",
        },
        types: {
          type: "string",
          description: "Comma-separated: CODE_SMELL,BUG,VULNERABILITY",
        },
        statuses: {
          type: "string",
          description: "Comma-separated: OPEN,CONFIRMED,REOPENED,RESOLVED,CLOSED",
        },
        issueStatuses: {
          type: "string",
          description: "Newer Sonar param. Comma-separated: OPEN,CONFIRMED,FIXED,ACCEPTED,FALSE_POSITIVE",
        },
        pullRequest: {
          type: "string",
          description: "Pull request key to scope issues to (e.g. \"20\")",
        },
        branch: { type: "string" },
        resolved: { type: "boolean" },
        pageSize: { type: "number" },
        page: { type: "number" },
      },
      required: ["projectKey"],
      additionalProperties: false,
    },
  },
  {
    name: "getSonarHotspots",
    description: "List security hotspots for a SonarQube project",
    inputSchema: {
      type: "object",
      properties: {
        projectKey: { type: "string" },
        status: { type: "string", enum: ["TO_REVIEW", "REVIEWED"] },
        pageSize: { type: "number" },
        page: { type: "number" },
      },
      required: ["projectKey"],
      additionalProperties: false,
    },
  },
  {
    name: "getSonarIssue",
    description: "Get detailed information about a single SonarQube issue by its key",
    inputSchema: {
      type: "object",
      properties: {
        issueKey: { type: "string" },
      },
      required: ["issueKey"],
      additionalProperties: false,
    },
  },
];

const DEFAULT_METRICS = [
  "alert_status",
  "bugs",
  "vulnerabilities",
  "code_smells",
  "security_hotspots",
  "coverage",
  "duplicated_lines_density",
  "ncloc",
  "sqale_rating",
  "reliability_rating",
  "security_rating",
  "sqale_index",
].join(",");

function qs(params) {
  const parts = [];
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === "") continue;
    parts.push(`${encodeURIComponent(k)}=${encodeURIComponent(v)}`);
  }
  return parts.length ? `?${parts.join("&")}` : "";
}

export async function getSonarProjects(query, pageSize = 50, page = 1) {
  const data = await sonarFetch(
    `/projects/search${qs({ q: query, ps: pageSize, p: page })}`
  );

  const projects = (data.components ?? []).map((p) => ({
    key: p.key,
    name: p.name,
    qualifier: p.qualifier,
    visibility: p.visibility,
    lastAnalysisDate: p.lastAnalysisDate,
    revision: p.revision,
  }));

  const result = {
    paging: data.paging,
    projects,
  };

  return {
    content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
  };
}

export async function getSonarProjectMeasures(projectKey, metricKeys) {
  const metrics = metricKeys && metricKeys.length ? metricKeys : DEFAULT_METRICS;
  const data = await sonarFetch(
    `/measures/component${qs({ component: projectKey, metricKeys: metrics })}`
  );

  const measures = (data.component?.measures ?? []).map((m) => ({
    metric: m.metric,
    value: m.value,
    bestValue: m.bestValue,
  }));

  const result = {
    projectKey: data.component?.key,
    name: data.component?.name,
    measures,
  };

  return {
    content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
  };
}

export async function getSonarQualityGate(projectKey) {
  const data = await sonarFetch(
    `/qualitygates/project_status${qs({ projectKey })}`
  );

  return {
    content: [{ type: "text", text: JSON.stringify(data.projectStatus ?? data, null, 2) }],
  };
}

export async function getSonarIssues(projectKey, severities, types, statuses, resolved, pageSize = 50, page = 1, issueStatuses, pullRequest, branch) {
  const params = {
    componentKeys: projectKey,
    severities,
    types,
    statuses,
    issueStatuses,
    pullRequest,
    branch,
    ps: pageSize,
    p: page,
  };
  if (resolved !== undefined) params.resolved = resolved;

  const data = await sonarFetch(`/issues/search${qs(params)}`);

  const issues = (data.issues ?? []).map((i) => ({
    key: i.key,
    rule: i.rule,
    severity: i.severity,
    type: i.type,
    status: i.status,
    resolution: i.resolution,
    component: i.component,
    line: i.line,
    message: i.message,
    effort: i.effort,
    debt: i.debt,
    tags: i.tags,
    creationDate: i.creationDate,
    updateDate: i.updateDate,
  }));

  const result = {
    total: data.total,
    paging: data.paging,
    issues,
  };

  return {
    content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
  };
}

export async function getSonarHotspots(projectKey, status, pageSize = 50, page = 1) {
  const data = await sonarFetch(
    `/hotspots/search${qs({ projectKey, status, ps: pageSize, p: page })}`
  );

  const hotspots = (data.hotspots ?? []).map((h) => ({
    key: h.key,
    component: h.component,
    securityCategory: h.securityCategory,
    vulnerabilityProbability: h.vulnerabilityProbability,
    status: h.status,
    resolution: h.resolution,
    line: h.line,
    message: h.message,
    creationDate: h.creationDate,
    updateDate: h.updateDate,
  }));

  const result = {
    paging: data.paging,
    hotspots,
  };

  return {
    content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
  };
}

export async function getSonarIssue(issueKey) {
  const data = await sonarFetch(`/issues/search${qs({ issues: issueKey })}`);
  const issue = (data.issues ?? [])[0] ?? null;

  return {
    content: [{ type: "text", text: JSON.stringify(issue, null, 2) }],
  };
}
