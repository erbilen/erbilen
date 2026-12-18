// Draws the last 30 days of contributions as an SVG line chart:
// profile-3d-contrib/activity-graph.svg (no outside service needed).
import { mkdir, writeFile } from 'node:fs/promises';

const token = process.env.GITHUB_TOKEN;
const login = process.env.USERNAME;
if (!token || !login) throw new Error('GITHUB_TOKEN ve USERNAME gerekli');

const to = new Date();
const from = new Date(to.getTime() - 29 * 864e5);
const res = await fetch('https://api.github.com/graphql', {
  method: 'POST',
  headers: { Authorization: `bearer ${token}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({
    query: `query($login:String!,$from:DateTime!,$to:DateTime!){ user(login:$login){
      contributionsCollection(from:$from,to:$to){ contributionCalendar{ weeks{ contributionDays{ date contributionCount } } } } } }`,
    variables: { login, from: from.toISOString(), to: to.toISOString() },
  }),
});
const json = await res.json();
if (!res.ok || json.errors) throw new Error(JSON.stringify(json.errors || json));

const days = json.data.user.contributionsCollection.contributionCalendar.weeks
  .flatMap((w) => w.contributionDays)
  .slice(-30);

const W = 1200, H = 420, L = 70, R = 30, T = 80, B = 70;
const cw = W - L - R, ch = H - T - B;
const max = Math.max(4, ...days.map((d) => d.contributionCount));
const step = Math.ceil(max / 4);
const top = step * 4;
const x = (i) => L + (cw * i) / (days.length - 1);
const y = (v) => T + ch - (ch * v) / top;
const pts = days.map((d, i) => [x(i), y(d.contributionCount)]);
const line = pts.map(([px, py], i) => `${i ? 'L' : 'M'}${px.toFixed(1)},${py.toFixed(1)}`).join(' ');
const area = `${line} L${x(days.length - 1).toFixed(1)},${T + ch} L${L},${T + ch} Z`;
const months = ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
const label = (s) => { const [, m, d] = s.split('-'); return `${+d} ${months[+m - 1]}`; };
const total = days.reduce((s, d) => s + d.contributionCount, 0);

let grid = '';
for (let i = 0; i <= 4; i++) {
  const v = step * i;
  grid += `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="#1f2933"/>`;
  grid += `<text x="${L - 14}" y="${y(v) + 5}" text-anchor="end">${v}</text>`;
}
let xl = '';
days.forEach((d, i) => {
  if (i % 5 === 0 || i === days.length - 1) xl += `<text x="${x(i)}" y="${H - B + 30}" text-anchor="${i === days.length - 1 ? 'end' : i === 0 ? 'start' : 'middle'}">${label(d.date)}</text>`;
});
const dots = pts.map(([px, py], i) =>
  `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="4.5" fill="#FFFFFF" stroke="#006CFF" stroke-width="2" style="animation-delay:${(0.6 + i * 0.04).toFixed(2)}s"/>`).join('');

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Son 30 gün katkı grafiği">
<style>
text{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif;font-size:15px;fill:#6b7686}
.t{font-size:24px;font-weight:600;fill:#c9d1d9}.s{fill:#006CFF;font-weight:600}
.ln{stroke-dasharray:1;stroke-dashoffset:1;animation:draw 1.6s ease-out .2s forwards}
.ar{opacity:0;animation:fade 1s ease-out .9s forwards}
circle{opacity:0;animation:fade .4s ease-out forwards}
@keyframes draw{to{stroke-dashoffset:0}}@keyframes fade{to{opacity:1}}
@media (prefers-reduced-motion:reduce){.ln,.ar,circle{animation:none;opacity:1;stroke-dashoffset:0}}
</style>
<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#006CFF" stop-opacity=".45"/><stop offset="1" stop-color="#006CFF" stop-opacity="0"/></linearGradient></defs>
<rect width="${W}" height="${H}" rx="12" fill="#000000"/>
<text class="t" x="${W / 2}" y="44" text-anchor="middle">Son 30 gün</text>
<text class="s" x="${W - R}" y="44" text-anchor="end">${total} katkı</text>
${grid}${xl}
<path class="ar" d="${area}" fill="url(#g)"/>
<path class="ln" d="${line}" pathLength="1" fill="none" stroke="#006CFF" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>
${dots}
</svg>
`;

await mkdir('profile-3d-contrib', { recursive: true });
await writeFile('profile-3d-contrib/activity-graph.svg', svg);
console.log(`activity-graph.svg yazıldı (${days.length} gün, ${total} katkı)`);
