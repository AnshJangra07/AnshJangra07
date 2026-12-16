import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const directory = path.dirname(fileURLToPath(import.meta.url));
const config = JSON.parse(await readFile(path.join(directory, "config.json"), "utf8"));
const token = process.env.GITHUB_TOKEN;

if (!token) {
  console.log("GITHUB_TOKEN is not set; skipping GitHub data fetch.");
  process.exit(0);
}

const endpoint = "https://api.github.com/graphql";
const dateTo = new Date();
const dateFrom = new Date(dateTo.getTime() - 364 * 24 * 60 * 60 * 1000);
const from = dateFrom.toISOString();
const to = dateTo.toISOString();

const repositoryFields = `
  totalCount
  pageInfo { hasNextPage endCursor }
  nodes {
    name
    url
    description
    stargazerCount
    primaryLanguage { name color }
    languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
      edges { size node { name color } }
    }
  }
`;

const profileQuery = `
  query ProfileData(
    $login: String!,
    $from: DateTime!,
    $to: DateTime!,
    $pullRequestSearch: String!,
    $issueSearch: String!
  ) {
    user(login: $login) {
      id
      login
      name
      avatarUrl
      followers { totalCount }
      contributionsCollection(from: $from, to: $to) {
        totalCommitContributions
        totalPullRequestContributions
        totalIssueContributions
        contributionCalendar {
          totalContributions
          weeks {
            contributionDays {
              date
              contributionCount
              contributionLevel
            }
          }
        }
      }
      repositories(ownerAffiliations: OWNER, privacy: PUBLIC, first: 100, orderBy: { field: UPDATED_AT, direction: DESC }) {
        ${repositoryFields}
      }
    }
    pullRequests: search(query: $pullRequestSearch, type: ISSUE, first: 10) {
      nodes {
        ... on PullRequest {
          number
          title
          url
          createdAt
          state
          repository { name }
        }
      }
    }
    issues: search(query: $issueSearch, type: ISSUE, first: 10) {
      nodes {
        ... on Issue {
          number
          title
          url
          createdAt
          state
          repository { name }
        }
      }
    }
  }
`;

const nextRepositoriesQuery = `
  query MoreRepositories($login: String!, $cursor: String) {
    user(login: $login) {
      repositories(ownerAffiliations: OWNER, privacy: PUBLIC, first: 100, after: $cursor, orderBy: { field: UPDATED_AT, direction: DESC }) {
        ${repositoryFields}
      }
    }
  }
`;

const recentCommitsQuery = `
  query RecentCommits($login: String!, $authorId: ID!, $cursor: String) {
    user(login: $login) {
      repositories(ownerAffiliations: OWNER, privacy: PUBLIC, first: 100, after: $cursor, orderBy: { field: UPDATED_AT, direction: DESC }) {
        pageInfo { hasNextPage endCursor }
        nodes {
          name
          defaultBranchRef {
            target {
              ... on Commit {
                history(first: 5, author: { id: $authorId }) {
                  nodes {
                    oid
                    messageHeadline
                    committedDate
                    url
                  }
                }
              }
            }
          }
        }
      }
    }
  }
`;

async function graphql(query, variables) {
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
      "user-agent": "profile-card-generator",
    },
    body: JSON.stringify({ query, variables }),
  });

  if (!response.ok) {
    throw new Error(`GitHub GraphQL request failed (${response.status} ${response.statusText}).`);
  }

  const result = await response.json();
  if (result.errors?.length) {
    throw new Error(`GitHub GraphQL error: ${result.errors.map((error) => error.message).join("; ")}`);
  }
  return result.data;
}

const data = await graphql(profileQuery, {
  login: config.username,
  from,
  to,
  pullRequestSearch: `author:${config.username} type:pr sort:created-desc`,
  issueSearch: `author:${config.username} type:issue sort:created-desc`,
});

const user = data.user;
if (!user) {
  throw new Error(`GitHub user "${config.username}" was not found.`);
}

const repositories = [...user.repositories.nodes];
let pageInfo = user.repositories.pageInfo;
while (pageInfo.hasNextPage) {
  const next = await graphql(nextRepositoriesQuery, {
    login: config.username,
    cursor: pageInfo.endCursor,
  });
  const connection = next.user.repositories;
  repositories.push(...connection.nodes);
  pageInfo = connection.pageInfo;
}

const recentCommits = [];
let commitCursor = null;
let hasMoreCommitRepositories = true;
while (hasMoreCommitRepositories) {
  const commitsPage = await graphql(recentCommitsQuery, {
    login: config.username,
    authorId: user.id,
    cursor: commitCursor,
  });
  const connection = commitsPage.user.repositories;
  for (const repository of connection.nodes) {
    const history = repository.defaultBranchRef?.target?.history?.nodes ?? [];
    for (const commit of history) {
      recentCommits.push({ ...commit, repository: { name: repository.name } });
    }
  }
  hasMoreCommitRepositories = connection.pageInfo.hasNextPage;
  commitCursor = connection.pageInfo.endCursor;
}
recentCommits.sort((a, b) => Date.parse(b.committedDate) - Date.parse(a.committedDate));

const languageSizes = new Map();
for (const repository of repositories) {
  for (const { size, node } of repository.languages.edges) {
    const current = languageSizes.get(node.name) ?? { name: node.name, color: node.color, bytes: 0 };
    current.bytes += size;
    if (!current.color && node.color) current.color = node.color;
    languageSizes.set(node.name, current);
  }
}

const languages = [...languageSizes.values()]
  .sort((a, b) => b.bytes - a.bytes)
  .map((language) => ({
    ...language,
    percentage: 0,
  }));
const languageBytes = languages.reduce((sum, language) => sum + language.bytes, 0);
for (const language of languages) {
  language.percentage = languageBytes ? (language.bytes / languageBytes) * 100 : 0;
}

const calendar = user.contributionsCollection.contributionCalendar;
const contributionDays = calendar.weeks
  .flatMap((week) => week.contributionDays)
  .filter((day) => day.date >= from.slice(0, 10) && day.date <= to.slice(0, 10));

const output = {
  fetchedAt: new Date().toISOString(),
  range: { from: from.slice(0, 10), to: to.slice(0, 10) },
  profile: {
    login: user.login,
    name: user.name,
    avatarUrl: user.avatarUrl,
    followers: user.followers.totalCount,
    publicRepos: user.repositories.totalCount,
  },
  totals: {
    contributions: calendar.totalContributions,
    commits: user.contributionsCollection.totalCommitContributions,
    pullRequests: user.contributionsCollection.totalPullRequestContributions,
    issues: user.contributionsCollection.totalIssueContributions,
    stars: repositories.reduce((sum, repository) => sum + repository.stargazerCount, 0),
    repos: user.repositories.totalCount,
  },
  contributions: contributionDays,
  languages,
  repositories: repositories.map((repository) => ({
    name: repository.name,
    url: repository.url,
    description: repository.description,
    stars: repository.stargazerCount,
    language: repository.primaryLanguage,
  })),
  recent: {
    commits: recentCommits.slice(0, 10),
    pullRequests: data.pullRequests.nodes,
    issues: data.issues.nodes,
  },
};

const outputDirectory = path.join(directory, "data");
await mkdir(outputDirectory, { recursive: true });
await writeFile(path.join(outputDirectory, "github.json"), `${JSON.stringify(output, null, 2)}\n`);
console.log(`Saved public GitHub data to ${path.join(outputDirectory, "github.json")}.`);
