import fetch from "node-fetch";
import https from "https";

export const CONFLUENCE_BASE_URL = process.env.CONFLUENCE_BASE_URL;
export const CONFLUENCE_PAT = process.env.CONFLUENCE_PAT;
export const JIRA_BASE_URL = process.env.JIRA_BASE_URL;
export const JIRA_PAT = process.env.JIRA_PAT;
export const BITBUCKET_BASE_URL = process.env.BITBUCKET_BASE_URL;
export const BITBUCKET_PAT = process.env.BITBUCKET_PAT;
export const SONAR_BASE_URL = process.env.SONAR_BASE_URL;
export const SONAR_TOKEN = process.env.SONAR_TOKEN;

export const httpsAgent = new https.Agent({
  rejectUnauthorized: false,
});

export async function confluenceFetch(endpoint) {
  if (!CONFLUENCE_BASE_URL || !CONFLUENCE_PAT) {
    throw new Error("Missing CONFLUENCE_BASE_URL or CONFLUENCE_PAT in environment variables");
  }

  const res = await fetch(`${CONFLUENCE_BASE_URL}/rest/api${endpoint}`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${CONFLUENCE_PAT}`,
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

export async function jiraFetch(endpoint) {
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

export async function jiraWrite(endpoint, method = "POST", body = null) {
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

  if (res.status === 204) {
    return { success: true };
  }

  return await res.json();
}

export async function sonarFetch(endpoint) {
  if (!SONAR_BASE_URL || !SONAR_TOKEN) {
    throw new Error("Missing SONAR_BASE_URL or SONAR_TOKEN in environment variables");
  }

  const auth = Buffer.from(`${SONAR_TOKEN}:`).toString("base64");
  const url = `${SONAR_BASE_URL}/api${endpoint}`;

  const res = await fetch(url, {
    method: "GET",
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/json",
    },
    agent: url.startsWith("https:") ? httpsAgent : undefined,
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Sonar error ${res.status}: ${text}`);
  }

  return await res.json();
}

export async function bitbucketFetch(endpoint) {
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

export async function bitbucketWrite(endpoint, method = "POST", body = null, apiPrefix = "/rest/api/1.0") {
  if (!BITBUCKET_BASE_URL || !BITBUCKET_PAT) {
    throw new Error("Missing BITBUCKET_BASE_URL or BITBUCKET_PAT in environment variables");
  }

  const options = {
    method,
    headers: {
      Authorization: `Bearer ${BITBUCKET_PAT}`,
      "Content-Type": "application/json",
    },
    agent: httpsAgent,
  };

  if (body) {
    options.body = JSON.stringify(body);
  }

  const res = await fetch(`${BITBUCKET_BASE_URL}${apiPrefix}${endpoint}`, options);

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Bitbucket error ${res.status}: ${text}`);
  }

  if (res.status === 204) {
    return { success: true };
  }

  const text = await res.text();
  if (!text) return { success: true };
  try {
    return JSON.parse(text);
  } catch {
    return { success: true, raw: text };
  }
}
