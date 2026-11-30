// DEAD SUMMER wordmark, drawn on a canvas (own lettering treatment on the open-licence Bebas Neue)
export function drawLogo(cv, W = 1600) {
  const H = Math.round(W * 0.56); cv.width = W; cv.height = H; const g = cv.getContext('2d'), u = W / 1600; let s = 9;
  const R = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; const F = (px) => `${px * u}px "Bebas Neue", "Black Han Sans", Impact, sans-serif`;
  g.clearRect(0, 0, W, H); g.textBaseline = 'alphabetic';
  // thin moon disc behind the right side
  g.strokeStyle = 'rgba(233,228,214,.55)'; g.lineWidth = 5 * u; g.beginPath(); g.arc(1235 * u, 330 * u, 250 * u, 0, 6.2832); g.stroke();
  g.fillStyle = 'rgba(233,228,214,.07)'; g.beginPath(); g.arc(1235 * u, 330 * u, 250 * u, 0, 6.2832); g.fill();
  // DEAD: off-white stencil, wide tracking, sits on the upper left
  const spaced = (t, x, y, px, tr) => { g.font = F(px); for (const ch of t) { g.fillText(ch, x, y); x += g.measureText(ch).width + tr * u; } return x; };
  g.fillStyle = '#e9e4d6'; const x1 = spaced('DEAD', 70 * u, 250 * u, 250, 46);
  g.globalCompositeOperation = 'destination-out'; // stencil bridges + wear
  for (const bx of [128, 187, 318, 372, 505, 566, 690, 742]) g.fillRect(bx * u, 40 * u, 9 * u, 230 * u);
  g.fillRect(60 * u, 150 * u, 860 * u, 7 * u);
  for (let i = 0; i < 900; i++) { g.globalAlpha = 0.5 + R() * 0.5; g.beginPath(); g.ellipse(R() * W, (40 + R() * 430) * u, (1 + R() * 5) * u, (1 + R() * 3) * u, R() * 3, 0, 6.3); g.fill(); }
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  // wheat ear + rule between the words
  g.strokeStyle = '#d9b650'; g.fillStyle = '#d9b650'; g.lineWidth = 4 * u; g.beginPath(); g.moveTo(905 * u, 215 * u); g.lineTo(1500 * u, 215 * u); g.stroke();
  for (let i = 0; i < 9; i++) for (const sd of [-1, 1]) { g.save(); g.translate((930 + i * 26) * u, 215 * u); g.rotate(sd * 0.75 - 0.2 * sd); g.beginPath(); g.ellipse(9 * u, 0, 15 * u, 5.5 * u, 0, 0, 6.3); g.fill(); g.restore(); }
  // SUMMER: red, heavy, with drips and grunge
  g.fillStyle = '#d6352b'; g.font = F(318); const sw = g.measureText('SUMMER').width; g.save(); g.translate(64 * u, 505 * u); g.scale((1470 * u) / sw, 1); g.fillText('SUMMER', 0, 0); g.restore();
  for (let i = 0; i < 26; i++) { const x = (90 + R() * 1420) * u, w = (5 + R() * 9) * u, h = (18 + R() * R() * 150) * u; g.fillRect(x, 498 * u, w, h); g.beginPath(); g.arc(x + w / 2, 498 * u + h, w * 0.62, 0, 6.3); g.fill(); }
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 1500; i++) { g.globalAlpha = 0.35 + R() * 0.65; const x = R() * W, y = (270 + R() * 250) * u; g.fillRect(x, y, (1 + R() * 7) * u, (1 + R() * 2.5) * u); }
  for (let i = 0; i < 16; i++) { g.globalAlpha = 0.8; g.save(); g.translate(R() * W, (290 + R() * 200) * u); g.rotate(-0.3 + R() * 0.6); g.fillRect(0, 0, (60 + R() * 200) * u, (1.5 + R() * 2.5) * u); g.restore(); }
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  // subtitle + credit
  g.fillStyle = '#e9e4d6'; g.textAlign = 'center'; const cx = 800 * u; g.font = F(54); spacedC(g, '브라우저에서 펼쳐지는 오픈월드 좀비 게임', cx, 760 * u, 9 * u);
  g.globalAlpha = 0.7; g.font = `500 ${27 * u}px Oswald, "Noto Sans KR", sans-serif`; spacedC(g, 'made with Claude Fable 5.2', cx, 830 * u, 6 * u); g.globalAlpha = 1; g.textAlign = 'left';
}
function spacedC(g, t, cx, y, tr) { let w = 0; for (const ch of t) w += g.measureText(ch).width + tr; let x = cx - w / 2; g.textAlign = 'left'; for (const ch of t) { g.fillText(ch, x, y); x += g.measureText(ch).width + tr; } }
