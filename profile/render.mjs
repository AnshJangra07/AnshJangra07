import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as simpleIcons from "simple-icons";
import subsetFont from "subset-font";

const profileDirectory = path.dirname(fileURLToPath(import.meta.url));
const rootDirectory = path.resolve(profileDirectory, "..");
const cardsDirectory = path.join(profileDirectory, "cards");
const config = JSON.parse(await readFile(path.join(profileDirectory, "config.json"), "utf8"));
const fontPath = path.join(
  rootDirectory,
  "node_modules",
  "@fontsource",
  "jetbrains-mono",
  "files",
  "jetbrains-mono-latin-400-normal.woff2",
);
const sourceFont = await readFile(fontPath);

if (config.stack.length > 16 || config.projects.length !== 4) {
  throw new Error("config.stack supports at most 16 tools and config.projects must contain four projects.");
}

const themes = {
  light: {
    background: "#FBF3EC",
    border: "#EAD3CC",
    text: "#1E0B0C",
    secondary: "#7A5E5A",
    squares: ["#F1E2DD", "#F7C6BF", "#F08A80", "#E1141A", "#9A0B10"],
    accent: "#E1141A",
  },
  dark: {
    background: "#140A0B",
    border: "#2E1A1C",
    text: "#FBF3EC",
    secondary: "#A98F8B",
    squares: ["#24100F", "#5A0D12", "#9A1218", "#E1141A", "#FF5A5E"],
    accent: "#FF5A5E",
  },
};

const iconNames = {
  Python: "siPython",
  "C++": "siCplusplus",
  PyTorch: "siPytorch",
  "Scikit-learn": "siScikitlearn",
  FastAPI: "siFastapi",
  LangChain: "siLangchain",
  LangGraph: "siLanggraph",
  "Hugging Face": "siHuggingface",
  MongoDB: "siMongodb",
  Qdrant: "siQdrant",
  Docker: "siDocker",
  AWS: "siAmazonaws",
  "GitHub Actions": "siGithubactions",
  github: "siGithub",
  linkedin: "siLinkedin",
};

const sampleData = makeSampleData();
let githubData = sampleData;
let usingSampleData = true;
try {
  githubData = JSON.parse(await readFile(path.join(profileDirectory, "data", "github.json"), "utf8"));
  usingSampleData = false;
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}

await mkdir(cardsDirectory, { recursive: true });
await Promise.all(
  ["header-light.svg", "header-dark.svg", "about-light.svg", "about-dark.svg"]
    .map((file) => rm(path.join(cardsDirectory, file), { force: true })),
);

function makeSampleData() {
  const end = new Date();
  const start = new Date(end.getTime() - 364 * 24 * 60 * 60 * 1000);
  const contributions = Array.from({ length: 365 }, (_, index) => {
    const date = new Date(start.getTime() + index * 24 * 60 * 60 * 1000);
    const weekday = date.getUTCDay();
    let contributionCount = weekday === 0 || weekday === 6 ? 0 : ((index * 17 + 3) % 7 === 0 ? 2 : 0);
    if ((index >= 126 && index <= 138) || index >= 360) contributionCount = 1;
    return {
      date: date.toISOString().slice(0, 10),
      contributionCount,
      contributionLevel: contributionCount === 0 ? "NONE" : "FIRST_QUARTILE",
    };
  });
  const totalContributions = contributions.reduce((sum, day) => sum + day.contributionCount, 0);
  return {
    range: { from: contributions[0].date, to: contributions.at(-1).date },
    profile: { followers: 38 },
    totals: {
      contributions: totalContributions,
      commits: 214,
      pullRequests: 12,
      issues: 7,
      stars: 24,
      repos: 15,
    },
    contributions,
    languages: [
      { name: "Python", color: "#3572A5", percentage: 67 },
      { name: "Jupyter Notebook", color: "#DA5B0B", percentage: 18 },
      { name: "HTML", color: "#E34C26", percentage: 9 },
      { name: "JavaScript", color: "#F1E05A", percentage: 6 },
    ],
  };
}

function escapeXml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function text(x, y, value, options = {}) {
  const size = options.size ?? 16;
  const fill = options.fill ?? "var(--text)";
  const weight = options.weight ?? 400;
  const anchor = options.anchor ? ` text-anchor="${options.anchor}"` : "";
  const className = options.className ? ` class="${options.className}"` : "";
  const letterSpacing = options.letterSpacing ? ` letter-spacing="${options.letterSpacing}"` : "";
  return `<text x="${x}" y="${y}" fill="${fill}" font-size="${size}" font-weight="${weight}"${anchor}${letterSpacing}${className}>${escapeXml(value)}</text>`;
}

function cardStart(width, height, theme, title) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img">
<title>${escapeXml(title)}</title>
<defs>
  <style>
    :root { --background:${theme.background}; --border:${theme.border}; --text:${theme.text}; --secondary:${theme.secondary}; --accent:${theme.accent}; }
    @font-face { font-family:"JetBrains Mono"; src:url(data:font/woff2;base64,FACE_DATA) format("woff2"); font-style:normal; font-weight:100 900; }
    text { font-family:"JetBrains Mono",monospace; }
    .card-bg { fill:var(--background); stroke:var(--border); stroke-width:2; }
    .pop { transform-box:fill-box; transform-origin:center; animation:pop 12s ease-in-out infinite; }
    .sweep { animation:sweep 12s ease-in-out infinite; }
    .streak-pop { animation:streakGlow 12s ease-in-out infinite; }
    @keyframes pop { 0%,72% { opacity:1; transform:scale(1); } 82%,91% { opacity:.15; transform:scale(.62); } 100% { opacity:1; transform:scale(1); } }
    @keyframes sweep { 0%,28% { opacity:0; transform:translateX(-700px); } 36% { opacity:.3; } 65% { opacity:0; transform:translateX(700px); } 100% { opacity:0; transform:translateX(700px); } }
    @keyframes streakGlow { 0%,70% { opacity:.18; } 84%,94% { opacity:1; } 100% { opacity:.18; } }
    @media (prefers-reduced-motion: reduce) { .pop,.sweep,.streak-pop { animation:none!important; } }
  </style>
</defs>
<rect class="card-bg" x="1" y="1" width="${width - 2}" height="${height - 2}" rx="14"/>
<g>`;
}

function finishSvg(content) {
  return `${content}</g></svg>`;
}

function delayStyle(index, count, seconds = 3.2) {
  const delay = count <= 1 ? 0 : (index / (count - 1)) * seconds;
  return ` style="animation-delay:${delay.toFixed(3)}s"`;
}

function makeSquare(x, y, size, fill, className = "pop", index = 0, count = 1, radius = 2, extra = "") {
  return `<rect class="${className}" x="${x}" y="${y}" width="${size}" height="${size}" rx="${radius}" fill="${fill}"${delayStyle(index, count)}${extra}/>`;
}

function heading(theme, label, subtitle = "") {
  return `${text(38, 43, label.toUpperCase(), { size: 18, fill: theme.accent, weight: 700, letterSpacing: 1.4 })}${subtitle ? text(38, 67, subtitle, { size: 14, fill: theme.secondary }) : ""}`;
}

function sampleBadge(theme, x, y) {
  return `<rect x="${x}" y="${y - 14}" width="112" height="24" rx="4" fill="${theme.squares[1]}" stroke="${theme.border}"/>${text(x + 9, y + 2, "SAMPLE DATA", { size: 12, fill: theme.text, weight: 600 })}`;
}

function getIcon(name) {
  const icon = simpleIcons[iconNames[name]];
  return icon?.path ? icon : null;
}

function getIconColor(name, fallback) {
  const icon = getIcon(name);
  return icon?.hex ? `#${icon.hex}` : fallback;
}

function iconMarkup(name, x, y, size, color) {
  const icon = getIcon(name);
  if (icon) {
    return `<svg x="${x}" y="${y}" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true"><path fill="${color}" d="${icon.path}"/></svg>`;
  }
  return `<g transform="translate(${x} ${y})" fill="none" stroke="${color}" stroke-width="1.7" stroke-linecap="square" stroke-linejoin="miter" aria-hidden="true">
    <rect x="3" y="3" width="${size - 6}" height="${size - 6}"/>
    <path d="M7 9h2M13 9h2M7 15h2M13 15h2M9 12h4"/>
  </g>`;
}

const pixelGlyphs = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  G: ["01111", "10000", "10000", "10111", "10001", "10001", "01111"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  J: ["00111", "00010", "00010", "00010", "00010", "10010", "01100"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
};

function renderHeader(theme) {
  const width = 1280;
  const height = 420;
  const name = config.name.toUpperCase();
  const rows = 7;
  const cell = 13;
  const gap = 4;
  const columns = [...name].reduce((count, character) => count + (character === " " ? 3 : 6), 0) - 1;
  const gridWidth = columns * (cell + gap) - gap;
  if (gridWidth > width - 80 || [...name].some((character) => character !== " " && !pixelGlyphs[character])) {
    throw new Error("config.name does not fit the supported header pixel font.");
  }
  const nameX = (width - gridWidth) / 2;
  const nameY = 111;
  const noise = [];
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < 76; col += 1) {
      const value = (row * 19 + col * 31 + row * col * 7) % 17;
      const fill = value < 3 ? theme.squares[2] : value < 7 ? theme.squares[1] : theme.squares[0];
      noise.push(makeSquare(70 + col * 15, nameY + row * 17, 11, fill, "pop", row * 76 + col, 532, 2));
    }
  }
  let colOffset = 0;
  const letters = [];
  for (const character of name) {
    if (character === " ") {
      colOffset += 3;
      continue;
    }
    const glyph = pixelGlyphs[character];
    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < 5; col += 1) {
        if (glyph[row][col] !== "1") continue;
        const x = nameX + (colOffset + col) * (cell + gap);
        const y = nameY + row * (cell + gap);
        letters.push(`<rect class="pop" x="${x}" y="${y}" width="${cell}" height="${cell}" rx="2" fill="${theme.accent}" style="animation-delay:${((colOffset + col) / columns * 3.4).toFixed(3)}s"/>`);
      }
    }
    colOffset += 6;
  }
  const content = `${noise.join("")}
    <rect class="sweep" x="64" y="${nameY - 5}" width="6" height="140" fill="${theme.accent}"/>
    ${letters.join("")}
    ${text(nameX, 298, config.role, { size: 20, fill: theme.text, weight: 600 })}
    ${text(nameX, 336, config.location, { size: 16, fill: theme.secondary })}
    ${text(nameX, 377, `@${config.username}`, { size: 14, fill: theme.secondary })}`;
  return finishSvg(cardStart(width, height, theme, `${config.name} - ${config.role}`) + content);
}

function renderStack(theme) {
  const width = 1280;
  const height = 282;
  const label = heading(theme, "toolbox", "Eight square tiles per row.");
  const tileWidth = 140;
  const tileHeight = 72;
  const gapX = 8;
  const gapY = 13;
  const startX = (width - (8 * tileWidth + 7 * gapX)) / 2;
  const startY = 89;
  const tiles = config.stack.map((name, index) => {
    const column = index % 8;
    const row = Math.floor(index / 8);
    const x = startX + column * (tileWidth + gapX);
    const y = startY + row * (tileHeight + gapY);
    const iconColor = getIconColor(name, theme.accent);
    const label = name === "GitHub Actions"
      ? `${text(x + 48, y + 35, "GitHub", { size: 13, fill: theme.text, weight: 600 })}${text(x + 48, y + 52, "Actions", { size: 13, fill: theme.text, weight: 600 })}`
      : text(x + 42, y + 43, name, { size: 14, fill: theme.text, weight: 600 });
    return `<g class="pop" style="animation-delay:${(index * 0.18).toFixed(2)}s">
      <rect x="${x}" y="${y}" width="${tileWidth}" height="${tileHeight}" rx="5" fill="${theme.background}" stroke="${theme.border}"/>
      ${iconMarkup(name, x + 10, y + 22, 26, iconColor)}
      ${label}
    </g>`;
  }).join("");
  return finishSvg(cardStart(width, height, theme, "Technology stack") + label + tiles);
}

function renderStats(theme) {
  const width = 630;
  const height = 390;
  const values = [
    ["COMMITS", githubData.totals.commits],
    ["PULL REQUESTS", githubData.totals.pullRequests],
    ["ISSUES", githubData.totals.issues],
    ["STARS", githubData.totals.stars],
    ["REPOS", githubData.totals.repos],
  ];
  const max = Math.max(1, ...values.map(([, value]) => Number(value) || 0));
  const columns = values.map(([label, rawValue], index) => {
    const value = Number(rawValue) || 0;
    const logRatio = Math.log1p(value) / Math.log1p(max);
    const blockCount = Math.max(2, Math.round(2 + logRatio * 6));
    const x = 48 + index * 111;
    const brick = 18;
    const blockGap = 3;
    const bottom = 315;
    const blocks = Array.from({ length: blockCount }, (_, block) => {
      const y = bottom - (block + 1) * (brick + blockGap);
      const fill = theme.squares[Math.min(4, 1 + Math.floor((block / Math.max(1, blockCount - 1)) * 3))];
      return makeSquare(x + 8, y, brick, fill, "pop", index * 8 + block, values.length * 8, 2);
    }).join("");
    const labelText = label === "PULL REQUESTS" ? "PULLS" : label;
    return `${text(x + 17, 123, value.toLocaleString("en-US"), { size: 21, fill: theme.text, weight: 700, anchor: "middle" })}
      ${blocks}
      ${text(x + 17, 351, labelText, { size: 12, fill: theme.secondary, anchor: "middle", weight: 600 })}`;
  }).join("");
  const subtitle = usingSampleData ? "Recent activity | illustrative values" : "Last 365 days; stars and repo totals are public.";
  const badge = usingSampleData ? sampleBadge(theme, 478, 36) : "";
  return finishSvg(cardStart(width, height, theme, "GitHub statistics") + heading(theme, "github stats", subtitle) + badge + columns);
}

function languageBuckets() {
  const languages = [...(githubData.languages ?? [])].sort((a, b) => (b.bytes ?? b.percentage ?? 0) - (a.bytes ?? a.percentage ?? 0));
  if (languages.length === 0) return [];
  const top = languages.slice(0, 5);
  const rest = languages.slice(5);
  const totalBytes = languages.reduce((sum, language) => sum + (language.bytes ?? 0), 0);
  const buckets = top.map((language) => ({
    name: language.name,
    color: language.color || "#8A7774",
    percentage: totalBytes
      ? (language.bytes / totalBytes) * 100
      : Number(language.percentage) || 0,
  }));
  if (rest.length) {
    const percentage = totalBytes
      ? rest.reduce((sum, language) => sum + (language.bytes ?? 0), 0) / totalBytes * 100
      : rest.reduce((sum, language) => sum + (Number(language.percentage) || 0), 0);
    buckets.push({ name: "Other", color: "#8A7774", percentage });
  }
  const total = buckets.reduce((sum, bucket) => sum + bucket.percentage, 0);
  if (total > 0) {
    for (const bucket of buckets) bucket.percentage = bucket.percentage / total * 100;
  }
  return buckets;
}

function renderLanguages(theme) {
  const width = 630;
  const height = 390;
  const buckets = languageBuckets();
  const allocations = buckets.map((bucket) => ({
    bucket,
    count: Math.floor(bucket.percentage),
    fraction: bucket.percentage - Math.floor(bucket.percentage),
  }));
  let remaining = 100 - allocations.reduce((sum, item) => sum + item.count, 0);
  for (const item of [...allocations].sort((a, b) => b.fraction - a.fraction).slice(0, remaining)) {
    item.count += 1;
  }
  const cells = allocations.flatMap((item) => Array.from({ length: item.count }, () => item.bucket));
  const gridX = 42;
  const gridY = 105;
  const cell = 15;
  const gap = 5;
  const grid = Array.from({ length: 100 }, (_, index) => {
    const bucket = cells[index];
    const fill = bucket?.color ?? theme.squares[0];
    const x = gridX + (index % 10) * (cell + gap);
    const y = gridY + Math.floor(index / 10) * (cell + gap);
    return makeSquare(x, y, cell, fill, "pop", index, 100, 2);
  }).join("");
  const legend = buckets.map((bucket, index) => {
    const y = 119 + index * 42;
    return `${makeSquare(330, y - 13, 14, bucket.color, "pop", index, buckets.length, 2)}
      ${text(355, y, bucket.name, { size: 15, fill: theme.text, weight: 600 })}
      ${text(585, y, `${bucket.percentage.toFixed(1)}%`, { size: 13, fill: theme.secondary, anchor: "end" })}`;
  }).join("");
  const noData = buckets.length ? "" : text(330, 125, "No public language data.", { size: 15, fill: theme.secondary });
  const source = usingSampleData ? "Repository language size share | illustrative values" : "100 squares = 100% of detected language bytes.";
  const badge = usingSampleData ? sampleBadge(theme, 478, 36) : "";
  return finishSvg(cardStart(width, height, theme, "Programming languages") + heading(theme, "languages", source) + badge + grid + legend + noData);
}

function streakInfo(days) {
  let longest = { length: 0, start: null, end: null };
  let runStart = null;
  let runLength = 0;
  for (const day of days) {
    if (day.contributionCount > 0) {
      if (runLength === 0) runStart = day.date;
      runLength += 1;
      if (runLength > longest.length) longest = { length: runLength, start: runStart, end: day.date };
    } else {
      runLength = 0;
      runStart = null;
    }
  }
  let current = 0;
  let currentStart = null;
  const today = days.at(-1);
  const yesterday = days.at(-2);
  let index = today?.contributionCount > 0 ? days.length - 1 : yesterday?.contributionCount > 0 ? days.length - 2 : -1;
  while (index >= 0 && days[index].contributionCount > 0) {
    current += 1;
    currentStart = days[index].date;
    index -= 1;
  }
  return { longest, current, currentStart, currentEnd: today?.contributionCount ? today.date : yesterday?.date };
}

function renderStreak(theme) {
  const width = 1280;
  const height = 290;
  const days = [...(githubData.contributions ?? [])].sort((a, b) => a.date.localeCompare(b.date));
  const counts = days.map((day) => day.contributionCount);
  const maxCount = Math.max(1, ...counts);
  const firstDate = days[0] ? new Date(`${days[0].date}T00:00:00Z`) : new Date();
  firstDate.setUTCDate(firstDate.getUTCDate() - firstDate.getUTCDay());
  const palette = theme.squares;
  const positions = new Map();
  const cells = days.map((day, index) => {
    const date = new Date(`${day.date}T00:00:00Z`);
    const week = Math.floor((date.getTime() - firstDate.getTime()) / (7 * 24 * 60 * 60 * 1000));
    const weekday = date.getUTCDay();
    const x = 45 + week * 12;
    const y = 103 + weekday * 12;
    const level = Math.min(4, day.contributionCount === 0 ? 0 : Math.max(1, Math.ceil(day.contributionCount / maxCount * 4)));
    positions.set(day.date, { x, y });
    const title = `${day.date}: ${day.contributionCount} contributions`;
    return `<g><title>${escapeXml(title)}</title>${makeSquare(x, y, 8, palette[level], "pop", index, days.length, 1)}</g>`;
  }).join("");
  const { longest, current, currentStart, currentEnd } = streakInfo(days);
  const streakDays = longest.length ? days.filter((day) => day.date >= longest.start && day.date <= longest.end) : [];
  const streak = streakDays.map((day, index) => {
    const point = positions.get(day.date);
    return `<rect class="streak-pop" x="${point.x - 1}" y="${point.y - 1}" width="10" height="10" rx="2" fill="none" stroke="${theme.accent}" stroke-width="1.5" style="animation-delay:${(index * 0.055).toFixed(3)}s"/>`;
  }).join("");
  const total = Number(githubData.totals.contributions) || 0;
  const currentDates = current ? `${currentStart} - ${currentEnd}` : "No active streak";
  const longestDates = longest.length ? `${longest.start} - ${longest.end}` : "No streak recorded";
  const labels = `${text(830, 118, "TOTAL CONTRIBUTIONS", { size: 13, fill: theme.secondary, weight: 600 })}
    ${text(830, 145, total.toLocaleString("en-US"), { size: 24, fill: theme.text, weight: 700 })}
    ${text(830, 184, `CURRENT STREAK  ${current} days`, { size: 15, fill: theme.text, weight: 600 })}
    ${text(830, 205, currentDates, { size: 13, fill: theme.secondary })}
    ${text(830, 246, `LONGEST STREAK  ${longest.length} days`, { size: 15, fill: theme.text, weight: 600 })}
    ${text(830, 267, longestDates, { size: 13, fill: theme.secondary })}`;
  const subtitle = usingSampleData ? "Last 365 days | illustrative contribution calendar" : `${githubData.range.from} through ${githubData.range.to}`;
  const badge = usingSampleData ? sampleBadge(theme, 1118, 38) : "";
  return finishSvg(cardStart(width, height, theme, "GitHub contribution streak") + heading(theme, "contribution streak", subtitle) + badge + cells + streak + labels);
}

function renderProjectHeading(theme) {
  const width = 1280;
  const height = 104;
  const deco = Array.from({ length: 16 }, (_, index) => {
    const fill = theme.squares[index % theme.squares.length];
    return makeSquare(1030 + (index % 8) * 22, 35 + Math.floor(index / 8) * 22, 14, fill, "pop", index, 16, 2);
  }).join("");
  return finishSvg(cardStart(width, height, theme, "Featured projects") + text(40, 51, "FEATURED PROJECTS", { size: 19, fill: theme.accent, weight: 700, letterSpacing: 1.4 }) + text(40, 76, "Four builds from applied AI, agentic systems and machine learning.", { size: 15, fill: theme.secondary }) + deco);
}

function renderProject(theme, project, index) {
  const width = 630;
  const height = 284;
  const label = heading(theme, `project 0${index + 1}`);
  const name = project.name.length > 23 ? `${project.name.slice(0, 21)}..` : project.name;
  const title = text(40, 105, name, { size: 26, fill: theme.text, weight: 700 });
  const color = project.language === "Python" ? "#3572A5" : project.language === "Jupyter Notebook" ? "#DA5B0B" : project.language === "HTML" ? "#E34C26" : "#8A7774";
  const language = `<circle cx="48" cy="135" r="5" fill="${color}"/>${text(62, 140, project.language, { size: 14, fill: theme.secondary })}`;
  const descriptionWords = project.description.split(/\s+/);
  const lines = [];
  let line = "";
  for (const word of descriptionWords) {
    if (`${line} ${word}`.trim().length > 58 && line) {
      lines.push(line);
      line = word;
    } else {
      line = `${line} ${word}`.trim();
    }
  }
  if (line) lines.push(line);
  const desc = lines.slice(0, 3).map((value, lineIndex) => text(40, 178 + lineIndex * 21, value, { size: 14, fill: theme.text })).join("");
  let tagX = 40;
  const tags = project.tags.slice(0, 3).map((tag) => {
    const tagWidth = Math.max(62, tag.length * 8 + 18);
    const markup = `<rect x="${tagX}" y="236" width="${tagWidth}" height="25" rx="3" fill="${theme.squares[1]}" stroke="${theme.border}"/>${text(tagX + 9, 253, tag, { size: 12, fill: theme.text })}`;
    tagX += tagWidth + 9;
    return markup;
  }).join("");
  const linkLabel = text(585, 266, "OPEN REPO ->", { size: 11, fill: theme.accent, anchor: "end", weight: 600 });
  return finishSvg(cardStart(width, height, theme, project.name) + label + title + language + desc + tags + linkLabel);
}

function renderLink(theme, name, url, key, index) {
  const width = 294;
  const height = 92;
  const iconName = key === "github" || key === "linkedin" ? key : "email";
  const displayUrl = url.startsWith("mailto:")
    ? url.slice("mailto:".length)
    : url.replace(/^https:\/\/(www\.)?/, "");
  const shortUrl = displayUrl.length > 28 ? `${displayUrl.slice(0, 25)}...` : displayUrl;
  const icon = key === "email"
    ? `<g transform="translate(22 29)" fill="none" stroke="${theme.accent}" stroke-width="1.8" stroke-linejoin="miter"><rect x="1" y="2" width="25" height="19" rx="2"/><path d="m2 4 11.5 9L25 4"/></g>`
    : iconMarkup(iconName, 22, 29, 27, theme.accent);
  const content = `<g class="pop" style="animation-delay:${(index * 0.22).toFixed(2)}s">
    <rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="7" fill="${theme.background}" stroke="${theme.border}" stroke-width="2"/>
    ${icon}
    ${text(64, 46, name, { size: 16, fill: theme.text, weight: 700 })}
    ${text(64, 66, shortUrl, { size: 12, fill: theme.secondary })}
  </g>`;
  return finishSvg(cardStart(width, height, theme, `${name} link`) + content);
}

function renderFooter(theme) {
  const width = 1280;
  const height = 132;
  const squares = Array.from({ length: 30 }, (_, index) => {
    const fill = index < 21 ? theme.squares[Math.min(4, 1 + Math.floor(index / 5))] : theme.squares[0];
    return makeSquare(44 + index * 19, 84, 13, fill, "pop", index, 30, 2);
  }).join("");
  return finishSvg(cardStart(width, height, theme, "Git push complete") + text(42, 48, "git push origin main", { size: 19, fill: theme.text, weight: 600 }) + text(1235, 48, "Everything up-to-date", { size: 15, fill: theme.secondary, anchor: "end" }) + squares);
}

function picture(name, alt, width = "100%", href = null) {
  const contents = `<picture><source media="(prefers-color-scheme: dark)" srcset="profile/cards/${name}-dark.svg"><img src="profile/cards/${name}-light.svg" alt="${escapeXml(alt)}" width="${width}"></picture>`;
  return href ? `<a href="${escapeXml(href)}">${contents}</a>` : contents;
}

function renderReadme(linkCards) {
  const projects = config.projects.map((project, index) => {
    const name = `project-${index + 1}`;
    return `<td width="49%" valign="top">${picture(name, `${project.name}: ${project.description}`, "100%", project.url)}</td>`;
  });
  const links = linkCards.map(([label, url], index) => {
    const name = `link-${index + 1}`;
    return `<td width="23%" valign="top">${picture(name, `${label} profile link`, "100%", url)}</td>`;
  });
  return [
    picture("header", `${config.name}, ${config.role}, ${config.location}`, "100%"),
    "",
    picture("stack", `Technology stack: ${config.stack.join(", ")}`, "100%"),
    "",
    "<table><tr>",
    `<td width="49%" valign="top">${picture("stats", "GitHub commits, pull requests, issues, stars and repositories", "100%")}</td>`,
    `<td width="49%" valign="top">${picture("languages", "Repository language proportions", "100%")}</td>`,
    "</tr></table>",
    "",
    picture("streak", "Full-year GitHub contribution graph, current streak and longest streak", "100%"),
    "",
    picture("projects-heading", "Featured projects", "100%"),
    "",
    "<table><tr>",
    projects.slice(0, 2).join("\n"),
    "</tr><tr>",
    projects.slice(2).join("\n"),
    "</tr></table>",
    "",
    "<table><tr>",
    links.join("\n"),
    "</tr></table>",
    "",
    picture("footer", "git push origin main — Everything up-to-date", "100%"),
    "",
  ].join("\n");
}

function renderPreview(linkCards) {
  const fullCards = [
    ["header", "Profile header"],
    ["stack", "Technology stack"],
  ];
  const pairCards = [
    ["stats", "GitHub statistics"],
    ["languages", "Programming languages"],
  ];
  const projectCards = [
    ["projects-heading", "Featured projects"],
    ...config.projects.map((project, index) => [`project-${index + 1}`, project.name]),
  ];
  const footerCard = ["footer", "Git push footer"];
  const links = linkCards.map(([name], index) => [`link-${index + 1}`, name]);
  const section = (mode) => {
    const pair = (name, label) => `<figure><img src="cards/${name}-${mode}.svg" alt="${escapeXml(label)}"><figcaption>${escapeXml(label)}</figcaption></figure>`;
    return `<section class="theme ${mode}"><h1>${mode === "light" ? "Light" : "Dark"} theme</h1>
      ${fullCards.map(([name, label]) => pair(name, label)).join("")}
      <div class="columns">${pairCards.map(([name, label]) => pair(name, label)).join("")}</div>
      ${pair("streak", "Contribution streak")}
      ${pair(...projectCards[0])}
      <div class="columns">${projectCards.slice(1).map(([name, label]) => pair(name, label)).join("")}</div>
      <div class="links">${links.map(([name, label]) => pair(name, label)).join("")}</div>
      ${pair(...footerCard)}
    </section>`;
  };
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeXml(config.name)} profile cards preview</title>
  <style>
    * { box-sizing:border-box; }
    body { margin:0; padding:24px; background:#ece7e2; color:#1e0b0c; font:14px/1.5 system-ui,sans-serif; }
    main { max-width:1280px; margin:0 auto; }
    section { padding:24px; margin:0 0 36px; border-radius:12px; }
    section.light { background:#fff; }
    section.dark { background:#080808; color:#fff; }
    h1 { margin:0 0 18px; font-size:20px; }
    figure { margin:0 0 14px; min-width:0; }
    img { display:block; width:100%; height:auto; }
    figcaption { margin-top:4px; font-size:13px; opacity:.65; }
    .columns { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:14px; align-items:start; }
    .links { display:flex; gap:1.5%; align-items:start; }
    .links figure { width:23%; }
    @media(max-width:700px) { body { padding:8px; } section { padding:10px; } .columns { grid-template-columns:1fr; } }
  </style>
</head>
<body><main>
  <p>Generated local preview at README width (1280px); light and dark variants shown separately.</p>
  ${section("light")}
  ${section("dark")}
</main></body>
</html>`;
}

function svgText(svg) {
  const blocks = [...svg.matchAll(/<(?:text|title)\b[^>]*>([\s\S]*?)<\/(?:text|title)>/g)]
    .map((match) => match[1].replace(/<[^>]+>/g, " "))
    .join(" ");
  return blocks
    .replaceAll("&amp;", "&")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&apos;", "'");
}

async function writeCard(name, renderer) {
  for (const [mode, theme] of Object.entries(themes)) {
    let svg = renderer(theme);
    const characters = [...new Set(svgText(svg))].join("");
    const embeddedFont = await subsetFont(sourceFont, characters, { targetFormat: "woff2" });
    svg = svg.replace("FACE_DATA", embeddedFont.toString("base64"));
    await writeFile(path.join(cardsDirectory, `${name}-${mode}.svg`), svg);
  }
}

const linkCards = [
  ["GitHub", config.links.github, "github"],
  ["LinkedIn", config.links.linkedin, "linkedin"],
  ["Email", config.links.email ? `mailto:${config.links.email}` : null, "email"],
].filter(([, url]) => Boolean(url));

await writeCard("header", renderHeader);
await writeCard("stack", renderStack);
await writeCard("stats", renderStats);
await writeCard("languages", renderLanguages);
await writeCard("streak", renderStreak);
await writeCard("projects-heading", renderProjectHeading);
for (let index = 0; index < config.projects.length; index += 1) {
  const project = config.projects[index];
  await writeCard(`project-${index + 1}`, (theme) => renderProject(theme, project, index));
}
for (let index = 0; index < linkCards.length; index += 1) {
  const [name, url, icon] = linkCards[index];
  await writeCard(`link-${index + 1}`, (theme) => renderLink(theme, name, url, icon, index));
}
await writeCard("footer", renderFooter);

await writeFile(path.join(rootDirectory, "README.md"), renderReadme(linkCards));
await writeFile(path.join(profileDirectory, "preview.html"), renderPreview(linkCards));
console.log(`Rendered ${11 + linkCards.length} cards in light and dark themes.`);
