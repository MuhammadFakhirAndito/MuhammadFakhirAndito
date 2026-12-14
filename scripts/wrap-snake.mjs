import fs from "node:fs";
import path from "node:path";

const inputPath = process.argv[2] || "dist/github-snake-dark.svg";
const outputPath = process.argv[3] || inputPath;

function wrapSnakeSvg(rawSvg) {
  // Remove any XML declaration
  let inner = rawSvg.replace(/<\?xml[\s\S]*?\?>/gi, "").trim();

  // Extract viewBox from the root <svg ...> tag
  const svgOpenMatch = inner.match(/<svg\b([^>]*)>/i);
  if (!svgOpenMatch) {
    throw new Error("Could not find <svg> root tag in snake SVG.");
  }

  const attrs = svgOpenMatch[1];
  const viewBoxMatch = attrs.match(/viewBox=["']([^"']+)["']/i);
  const viewBox = viewBoxMatch ? viewBoxMatch[1] : "-16 -32 880 192";

  // Extract inner content of the snake SVG (everything between <svg ...> and </svg>)
  const innerBody = inner
    .replace(/^<svg\b[^>]*>/i, "")
    .replace(/<\/svg>\s*$/i, "")
    .trim();

  return `<svg width="900" height="304" viewBox="0 0 900 304" fill="none" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="snkBgGrad" x1="0" y1="0" x2="900" y2="304" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#061318" />
      <stop offset="55%" stop-color="#091E26" />
      <stop offset="100%" stop-color="#06151B" />
    </linearGradient>

    <linearGradient id="snkAccentGrad" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#2EE59D" />
      <stop offset="100%" stop-color="#22D3EE" />
    </linearGradient>

    <linearGradient id="snkBorderGrad" x1="0" y1="0" x2="900" y2="304" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#2EE59D" stop-opacity="0.55" />
      <stop offset="50%" stop-color="#143A47" stop-opacity="0.85" />
      <stop offset="100%" stop-color="#22D3EE" stop-opacity="0.55" />
    </linearGradient>

    <radialGradient id="snkGlowMint" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(160 80) rotate(25) scale(340 180)">
      <stop offset="0%" stop-color="#2EE59D" stop-opacity="0.12" />
      <stop offset="100%" stop-color="#2EE59D" stop-opacity="0" />
    </radialGradient>

    <radialGradient id="snkGlowCyan" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(760 250) rotate(-20) scale(340 180)">
      <stop offset="0%" stop-color="#22D3EE" stop-opacity="0.14" />
      <stop offset="100%" stop-color="#22D3EE" stop-opacity="0" />
    </radialGradient>

    <pattern id="snkGrid" width="28" height="28" patternUnits="userSpaceOnUse">
      <path d="M 28 0 L 0 0 0 28" fill="none" stroke="#164E63" stroke-width="0.55" stroke-opacity="0.26" />
    </pattern>

    <clipPath id="snkPanelClip">
      <rect x="1" y="1" width="898" height="302" rx="16" />
    </clipPath>
  </defs>

  <style>
    .snk-mono { font-family: 'Cascadia Code', 'Fira Code', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace; }
    .snk-sans { font-family: 'Segoe UI', -apple-system, BlinkMacSystemFont, Roboto, Helvetica, Arial, sans-serif; }
  </style>

  <!-- Main Panel Background -->
  <g clip-path="url(#snkPanelClip)">
    <rect width="900" height="304" fill="url(#snkBgGrad)" />
    <rect width="900" height="304" fill="url(#snkGrid)" />
    <rect width="900" height="304" fill="url(#snkGlowMint)" />
    <rect width="900" height="304" fill="url(#snkGlowCyan)" />
    <rect x="28" y="0" width="160" height="3" rx="1.5" fill="url(#snkAccentGrad)" />
  </g>
  <rect x="1" y="1" width="898" height="302" rx="16" stroke="url(#snkBorderGrad)" stroke-width="1.5" />

  <!-- Header Row -->
  <rect x="28" y="24" width="44" height="30" rx="7" fill="#0D2730" stroke="#164E63" />
  <text x="50" y="43.5" text-anchor="middle" class="snk-mono" font-size="13" font-weight="700" fill="#2EE59D">03</text>
  <text x="86" y="37" class="snk-sans" font-size="19" font-weight="700" fill="#E6F7F5" letter-spacing="0.4">CONTRIBUTION ACTIVITY</text>
  <text x="86" y="56" class="snk-mono" font-size="12" fill="#7AA8B5">Daily commits &amp; snake contribution graph</text>

  <!-- Decorative Mini Grid -->
  <g transform="translate(794, 20)">
    <rect x="0" y="0" width="10" height="10" rx="2.5" fill="#0D2730" />
    <rect x="14" y="0" width="10" height="10" rx="2.5" fill="#115E59" />
    <rect x="28" y="0" width="10" height="10" rx="2.5" fill="#14B8A6" />
    <rect x="42" y="0" width="10" height="10" rx="2.5" fill="#2EE59D" />
    <rect x="56" y="0" width="10" height="10" rx="2.5" fill="#115E59" />

    <rect x="0" y="14" width="10" height="10" rx="2.5" fill="#115E59" />
    <rect x="14" y="14" width="10" height="10" rx="2.5" fill="#2EE59D" />
    <rect x="28" y="14" width="10" height="10" rx="2.5" fill="#5EEAD4" />
    <rect x="42" y="14" width="10" height="10" rx="2.5" fill="#14B8A6" />
    <rect x="56" y="14" width="10" height="10" rx="2.5" fill="#22D3EE" />

    <rect x="0" y="28" width="10" height="10" rx="2.5" fill="#0D2730" />
    <rect x="14" y="28" width="10" height="10" rx="2.5" fill="#14B8A6" />
    <rect x="28" y="28" width="10" height="10" rx="2.5" fill="#2EE59D" />
    <rect x="42" y="28" width="10" height="10" rx="2.5" fill="#115E59" />
    <rect x="56" y="28" width="10" height="10" rx="2.5" fill="#0D2730" />
  </g>

  <line x1="28" y1="76" x2="872" y2="76" stroke="#143A47" stroke-width="1" stroke-opacity="0.8" />

  <!-- Inner Container for Snake -->
  <rect x="28" y="92" width="844" height="188" rx="12" fill="#07181E" fill-opacity="0.9" stroke="#143A47" />

  <!-- Embedded Animated Snake SVG -->
  <svg x="36" y="96" width="828" height="180" viewBox="${viewBox}" preserveAspectRatio="xMidYMid meet">
    ${innerBody}
  </svg>
</svg>
`;
}

if (!fs.existsSync(inputPath)) {
  throw new Error(`Input snake SVG not found: ${inputPath}`);
}
const raw = fs.readFileSync(inputPath, "utf8");
const wrapped = wrapSnakeSvg(raw);
fs.mkdirSync(path.dirname(outputPath), { recursive: true });
fs.writeFileSync(outputPath, wrapped, "utf8");
console.log(`Wrapped ${inputPath} -> ${outputPath} inside cyber-teal panel.`);
