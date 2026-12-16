// The colours this visitor picked, set before anything is drawn, and the landscape behind every page
try { document.documentElement.dataset.theme = localStorage.getItem('drsn-theme') || 'sunset'; } catch { /* storage is off */ }
document.addEventListener('DOMContentLoaded', () => {
  const pine = (x, y, s) => `<path d="M${x} ${y - 46 * s}l${11 * s} ${20 * s}h${-5 * s}l${10 * s} ${20 * s}h${-13 * s}v${8 * s}h${-6 * s}v${-8 * s}h${-13 * s}l${10 * s} ${-20 * s}h${-5 * s}z"/>`;
  const stars = [[90,120],[210,60],[330,190],[420,90],[560,150],[640,50],[800,110],[900,200],[985,70],[1240,90],[1340,210],[1400,60],[150,260],[1290,300],[470,270]]
    .map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i % 3 ? 1.5 : 2.4}"/>`).join('');

  document.body.insertAdjacentHTML('afterbegin', `
<svg class="sky" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
  <g class="stars">${stars}</g>
  <g class="orb"><circle class="glow" cx="1190" cy="455" r="120"/><circle cx="1190" cy="455" r="58"/></g>
  <path class="h1" d="M0 590C150 520 260 480 400 540S640 640 800 560s260-110 400-40 180 50 240 20V900H0z"/>
  <path class="h2" d="M0 660c120 10 220-70 380-50s260 110 440 80 240-100 380-70 170 50 240 40V900H0z"/>
  <g class="h3"><path d="M0 720c160-50 300-30 460 20s330 50 500 0 320-60 480-10V900H0z"/>
    ${pine(96, 705, 1)}${pine(136, 702, 1.3)}${pine(182, 702, .9)}${pine(1340, 715, 1.2)}${pine(1382, 722, .9)}</g>
  <g class="house"><path class="wall" d="M1150 702v-34l25-20 25 20v34z"/><path class="lamp" d="M1167 674h16v16h-16z"/></g>
  <g class="h4"><path d="M0 830c200-70 380-50 560-10s420 40 600-10 220-30 280-20V900H0z"/>
    ${pine(300, 790, 1.7)}${pine(356, 794, 1.25)}${pine(1262, 800, 1.8)}</g>
</svg>`);
});
