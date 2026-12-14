import fs from "node:fs";
import path from "node:path";

const USERNAME = process.env.GITHUB_USERNAME || "MuhammadFakhirAndito";
const TOKEN = process.env.METRICS_TOKEN || process.env.GITHUB_TOKEN || "";
const OUT_PATH = process.env.OUT_PATH || "dist/analytics.svg";
const DEMO_MODE = process.argv.includes("--demo");

const LEVEL_COLORS = {
  NONE: "#0B2128",
  FIRST_QUARTILE: "#115E59",
  SECOND_QUARTILE: "#14B8A6",
  THIRD_QUARTILE: "#2EE59D",
  FOURTH_QUARTILE: "#5EEAD4",
};

const QUERY = `
query($login: String!) {
  user(login: $login) {
    contributionsCollection {
      totalCommitContributions
      restrictedContributionsCount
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
    pullRequests(first: 1) {
      totalCount
    }
    issues(first: 1) {
      totalCount
    }
    repositories(first: 100, ownerAffiliations: OWNER, isFork: false, orderBy: {field: UPDATED_AT, direction: DESC}) {
      totalCount
      nodes {
        stargazerCount
        languages(first: 10, orderBy: {field: SIZE, direction: DESC}) {
          edges {
            size
            node {
              name
              color
            }
          }
        }
      }
    }
  }
}
`;

function escapeXml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function formatNumber(n) {
  if (n >= 1000) return `${(n / 1000).toFixed(1).replace(/\.0$/, "")}k`;
  return String(n);
}

function computeStreaks(weeks) {
  const days = weeks.flatMap((w) => w.contributionDays);
  let longest = 0;
  let running = 0;
  for (const d of days) {
    if (d.contributionCount > 0) {
      running++;
      if (running > longest) longest = running;
    } else {
      running = 0;
    }
  }

  let current = 0;
  for (let i = days.length - 1; i >= 0; i--) {
    if (days[i].contributionCount > 0) {
      current++;
    } else if (i === days.length - 1) {
      // Allow today to still have 0 commits without breaking yesterday's streak
      continue;
    } else {
      break;
    }
  }
  return { current, longest };
}

function computeTopLanguages(repoNodes) {
  const map = new Map();
  let totalSize = 0;

  for (const repo of repoNodes) {
    for (const edge of repo.languages?.edges || []) {
      const name = edge.node.name;
      const color = edge.node.color || "#2EE59D";
      const prev = map.get(name) || { name, color, size: 0 };
      prev.size += edge.size;
      map.set(name, prev);
      totalSize += edge.size;
    }
  }

  if (totalSize === 0) {
    return [{ name: "No data yet", color: "#2EE59D", pct: 100 }];
  }

  const sorted = [...map.values()].sort((a, b) => b.size - a.size).slice(0, 5);
  const topTotal = sorted.reduce((acc, item) => acc + item.size, 0);
  return sorted.map((item) => ({
    name: item.name,
    color: item.color,
    pct: Number(((item.size / topTotal) * 100).toFixed(1)),
  }));
}

async function fetchGitHubData() {
  if (DEMO_MODE) {
    const levels = [
      "NONE",
      "NONE",
      "FIRST_QUARTILE",
      "SECOND_QUARTILE",
      "THIRD_QUARTILE",
      "FOURTH_QUARTILE",
    ];
    const weeks = Array.from({ length: 52 }, (_, w) => ({
      contributionDays: Array.from({ length: 7 }, (_, d) => {
        const idx = (w * 7 + d * 3) % levels.length;
        return {
          date: "2026-01-01",
          contributionCount: idx > 1 ? idx * 2 : 0,
          contributionLevel: levels[idx],
        };
      }),
    }));
    return {
      totalContributions: 428,
      currentStreak: 12,
      longestStreak: 27,
      totalRepos: 18,
      totalStars: 24,
      totalPRs: 31,
      totalIssues: 14,
      languages: [
        { name: "TypeScript", color: "#3178C6", pct: 38.4 },
        { name: "JavaScript", color: "#F7DF1E", pct: 24.2 },
        { name: "PHP", color: "#777BB4", pct: 16.5 },
        { name: "Python", color: "#3776AB", pct: 12.1 },
        { name: "CSS", color: "#563D7C", pct: 8.8 },
      ],
      weeks,
    };
  }

  if (!TOKEN) {
    throw new Error("Missing GITHUB_TOKEN or METRICS_TOKEN environment variable.");
  }

  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      "Content-Type": "application/json",
      "User-Agent": "custom-analytics-svg-generator",
    },
    body: JSON.stringify({ query: QUERY, variables: { login: USERNAME } }),
  });

  if (!res.ok) {
    throw new Error(`GitHub API HTTP ${res.status}: ${await res.text()}`);
  }

  const json = await res.json();
  if (json.errors) {
    throw new Error(`GitHub GraphQL errors: ${JSON.stringify(json.errors)}`);
  }

  const user = json.data.user;
  const calendar = user.contributionsCollection.contributionCalendar;
  const weeks = calendar.weeks.slice(-52);
  const { current, longest } = computeStreaks(calendar.weeks);
  const repoNodes = user.repositories.nodes || [];
  const totalStars = repoNodes.reduce((sum, r) => sum + (r.stargazerCount || 0), 0);
  const languages = computeTopLanguages(repoNodes);

  return {
    totalContributions: calendar.totalContributions,
    currentStreak: current,
    longestStreak: longest,
    totalRepos: user.repositories.totalCount,
    totalStars,
    totalPRs: user.pullRequests.totalCount,
    totalIssues: user.issues.totalCount,
    languages,
    weeks,
  };
}

function buildSvg(data) {
  // Language bar segments (width 812, x starts at 44)
  const barWidth = 812;
  let currentX = 44;
  const langSegments = data.languages
    .map((lang, idx) => {
      const segW =
        idx === data.languages.length - 1
          ? Math.max(4, 44 + barWidth - currentX)
          : Math.max(4, (lang.pct / 100) * barWidth);
      const rect = `<rect x="${currentX.toFixed(1)}" y="220" width="${segW.toFixed(1)}" height="10" fill="${escapeXml(lang.color)}" />`;
      currentX += segW;
      return rect;
    })
    .join("\n      ");

  // Language legend items (up to 5 evenly spaced)
  const colStep = 812 / Math.max(1, data.languages.length);
  const langLegend = data.languages
    .map((lang, idx) => {
      const lx = 44 + idx * colStep;
      return `
    <g transform="translate(${lx.toFixed(1)}, 248)">
      <circle cx="5" cy="-4" r="4.5" fill="${escapeXml(lang.color)}" />
      <text x="16" y="0" class="sans" font-size="12.5" font-weight="600" fill="#E6F7F5">${escapeXml(lang.name)}</text>
      <text x="16" y="15" class="mono" font-size="11" fill="#7AA8B5">${lang.pct}%</text>
    </g>`;
    })
    .join("");

  // Contribution heatmap (up to 52 weeks x 7 days)
  const numWeeks = data.weeks.length;
  const cell = 11;
  const stepX = 14.8;
  const stepY = 13.8;
  const gridW = numWeeks * stepX - (stepX - cell);
  const startX = 28 + (844 - gridW) / 2;
  const startY = 326;

  const heatmapCells = [];
  for (let w = 0; w < numWeeks; w++) {
    const days = data.weeks[w].contributionDays;
    for (let d = 0; d < days.length; d++) {
      const day = days[d];
      const fill = LEVEL_COLORS[day.contributionLevel] || LEVEL_COLORS.NONE;
      const cx = (startX + w * stepX).toFixed(1);
      const cy = (startY + d * stepY).toFixed(1);
      heatmapCells.push(
        `<rect x="${cx}" y="${cy}" width="${cell}" height="${cell}" rx="2.5" fill="${fill}" />`
      );
    }
  }

  return `<svg width="900" height="456" viewBox="0 0 900 456" fill="none" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="bgGrad" x1="0" y1="0" x2="900" y2="456" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#061318" />
      <stop offset="55%" stop-color="#091E26" />
      <stop offset="100%" stop-color="#06151B" />
    </linearGradient>

    <linearGradient id="accentGrad" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#2EE59D" />
      <stop offset="100%" stop-color="#22D3EE" />
    </linearGradient>

    <linearGradient id="borderGrad" x1="0" y1="0" x2="900" y2="456" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#2EE59D" stop-opacity="0.55" />
      <stop offset="50%" stop-color="#143A47" stop-opacity="0.85" />
      <stop offset="100%" stop-color="#22D3EE" stop-opacity="0.55" />
    </linearGradient>

    <radialGradient id="glowMint" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(160 110) rotate(25) scale(360 220)">
      <stop offset="0%" stop-color="#2EE59D" stop-opacity="0.12" />
      <stop offset="100%" stop-color="#2EE59D" stop-opacity="0" />
    </radialGradient>

    <radialGradient id="glowCyan" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(760 360) rotate(-20) scale(360 220)">
      <stop offset="0%" stop-color="#22D3EE" stop-opacity="0.14" />
      <stop offset="100%" stop-color="#22D3EE" stop-opacity="0" />
    </radialGradient>

    <pattern id="grid" width="28" height="28" patternUnits="userSpaceOnUse">
      <path d="M 28 0 L 0 0 0 28" fill="none" stroke="#164E63" stroke-width="0.55" stroke-opacity="0.26" />
    </pattern>

    <clipPath id="panelClip">
      <rect x="1" y="1" width="898" height="454" rx="16" />
    </clipPath>

    <clipPath id="langBarClip">
      <rect x="44" y="220" width="812" height="10" rx="5" />
    </clipPath>
  </defs>

  <style>
    .mono { font-family: 'Cascadia Code', 'Fira Code', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; }
    .sans { font-family: 'Segoe UI', -apple-system, BlinkMacSystemFont, Roboto, Helvetica, Arial, sans-serif; }
    .sub-label { font-family: 'Cascadia Code', 'Fira Code', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; font-size: 11px; font-weight: 700; fill: #7AA8B5; letter-spacing: 0.9px; }
  </style>

  <!-- Main Panel Background -->
  <g clip-path="url(#panelClip)">
    <rect width="900" height="456" fill="url(#bgGrad)" />
    <rect width="900" height="456" fill="url(#grid)" />
    <rect width="900" height="456" fill="url(#glowMint)" />
    <rect width="900" height="456" fill="url(#glowCyan)" />
    <rect x="28" y="0" width="160" height="3" rx="1.5" fill="url(#accentGrad)" />
  </g>
  <rect x="1" y="1" width="898" height="454" rx="16" stroke="url(#borderGrad)" stroke-width="1.5" />

  <!-- Header Row -->
  <rect x="28" y="24" width="44" height="30" rx="7" fill="#0D2730" stroke="#164E63" />
  <text x="50" y="43.5" text-anchor="middle" class="mono" font-size="13" font-weight="700" fill="#2EE59D">02</text>
  <text x="86" y="37" class="sans" font-size="19" font-weight="700" fill="#E6F7F5" letter-spacing="0.4">GITHUB ANALYTICS</text>
  <text x="86" y="56" class="mono" font-size="12" fill="#7AA8B5">Live stats, top languages &amp; contribution graph</text>

  <!-- Decorative Header Bar Chart -->
  <rect x="802" y="42" width="8" height="14" rx="2" fill="#143A47" />
  <rect x="816" y="34" width="8" height="22" rx="2" fill="#115E59" />
  <rect x="830" y="24" width="8" height="32" rx="2" fill="#14B8A6" />
  <rect x="844" y="18" width="8" height="38" rx="2" fill="#2EE59D" />
  <rect x="858" y="28" width="8" height="28" rx="2" fill="#22D3EE" />

  <line x1="28" y1="76" x2="872" y2="76" stroke="#143A47" stroke-width="1" stroke-opacity="0.8" />

  <!-- ================= KPI CARDS ================= -->
  <!-- Card 1: Contributions -->
  <rect x="28" y="92" width="200" height="80" rx="12" fill="#07181E" fill-opacity="0.9" stroke="#143A47" />
  <text x="44" y="114" class="sub-label">CONTRIBUTIONS</text>
  <text x="44" y="146" class="sans" font-size="28" font-weight="800" fill="#2EE59D">${escapeXml(formatNumber(data.totalContributions))}</text>
  <text x="44" y="162" class="mono" font-size="11" fill="#527A87">Last 12 months</text>

  <!-- Card 2: Streak -->
  <rect x="243" y="92" width="200" height="80" rx="12" fill="#07181E" fill-opacity="0.9" stroke="#143A47" />
  <text x="259" y="114" class="sub-label">CURRENT STREAK</text>
  <text x="259" y="146" class="sans" font-size="28" font-weight="800" fill="#22D3EE">${data.currentStreak}d</text>
  <text x="259" y="162" class="mono" font-size="11" fill="#527A87">Longest: ${data.longestStreak} days</text>

  <!-- Card 3: Repositories -->
  <rect x="458" y="92" width="200" height="80" rx="12" fill="#07181E" fill-opacity="0.9" stroke="#143A47" />
  <text x="474" y="114" class="sub-label">REPOSITORIES</text>
  <text x="474" y="146" class="sans" font-size="28" font-weight="800" fill="#5EEAD4">${escapeXml(formatNumber(data.totalRepos))}</text>
  <text x="474" y="162" class="mono" font-size="11" fill="#527A87">Stars earned: ${escapeXml(formatNumber(data.totalStars))}</text>

  <!-- Card 4: Pull Requests -->
  <rect x="672" y="92" width="200" height="80" rx="12" fill="#07181E" fill-opacity="0.9" stroke="#143A47" />
  <text x="688" y="114" class="sub-label">PULL REQUESTS</text>
  <text x="688" y="146" class="sans" font-size="28" font-weight="800" fill="#E6F7F5">${escapeXml(formatNumber(data.totalPRs))}</text>
  <text x="688" y="162" class="mono" font-size="11" fill="#527A87">Issues opened: ${escapeXml(formatNumber(data.totalIssues))}</text>

  <!-- ================= TOP LANGUAGES ================= -->
  <rect x="28" y="186" width="844" height="90" rx="12" fill="#07181E" fill-opacity="0.9" stroke="#143A47" />
  <text x="44" y="208" class="sub-label" fill="#2EE59D">TOP LANGUAGES</text>
  <g clip-path="url(#langBarClip)">
    <rect x="44" y="220" width="812" height="10" fill="#0C252E" />
    ${langSegments}
  </g>
  ${langLegend}

  <!-- ================= CONTRIBUTION GRAPH ================= -->
  <rect x="28" y="290" width="844" height="142" rx="12" fill="#07181E" fill-opacity="0.9" stroke="#143A47" />
  <text x="44" y="313" class="sub-label" fill="#2EE59D">CONTRIBUTION GRAPH (52 WEEKS)</text>

  <!-- Heatmap Legend -->
  <g transform="translate(718, 303)">
    <text x="0" y="9" class="mono" font-size="10.5" fill="#7AA8B5">Less</text>
    <rect x="34" y="0" width="10" height="10" rx="2.5" fill="#0B2128" />
    <rect x="48" y="0" width="10" height="10" rx="2.5" fill="#115E59" />
    <rect x="62" y="0" width="10" height="10" rx="2.5" fill="#14B8A6" />
    <rect x="76" y="0" width="10" height="10" rx="2.5" fill="#2EE59D" />
    <rect x="90" y="0" width="10" height="10" rx="2.5" fill="#5EEAD4" />
    <text x="108" y="9" class="mono" font-size="10.5" fill="#7AA8B5">More</text>
  </g>

  <!-- 52-Week Heatmap Cells -->
  <g>
    ${heatmapCells.join("\n    ")}
  </g>
</svg>
`;
}

async function main() {
  const data = await fetchGitHubData();
  const svg = buildSvg(data);
  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  fs.writeFileSync(OUT_PATH, svg, "utf8");
  console.log(`Generated ${OUT_PATH} for ${USERNAME} (${data.totalContributions} contributions).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
