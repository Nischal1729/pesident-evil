import { drawSigns52, type Signs52 } from './signs52';
import { drawTimberSigns, type SignsTimber } from './signsTimber';
import { drawFoodSigns, type FoodSigns } from './signsFood';
import { drawWestSigns, type WestSign } from './signsWest';
import { rng } from './geom';
import type { SignAtlas } from './kit';

type UV = [number, number, number, number];
const KN = '"Noto Sans Kannada", "Kannada Sangam MN", "Tunga", "Nirmala UI", sans-serif';
const SANS = '"Helvetica Neue", "Segoe UI", Arial, sans-serif';

/** PES emblem: orange-red disc, white 8-point compass star, navy ring, small globe centre. */
export function drawPesLogo(g: CanvasRenderingContext2D, cx: number, cy: number, r: number, ring = '#1f2b45'): void {
  g.save();
  g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fillStyle = ring; g.fill();
  g.beginPath(); g.arc(cx, cy, r * 0.86, 0, Math.PI * 2); g.fillStyle = '#e8622a'; g.fill();
  g.fillStyle = '#fff7ee';
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2, len = i % 2 ? r * 0.5 : r * 0.78, w = r * (i % 2 ? 0.1 : 0.14);
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * len, cy + Math.sin(a) * len);
    g.lineTo(cx + Math.cos(a + Math.PI / 2) * w, cy + Math.sin(a + Math.PI / 2) * w);
    g.lineTo(cx - Math.cos(a) * r * 0.1, cy - Math.sin(a) * r * 0.1);
    g.lineTo(cx + Math.cos(a - Math.PI / 2) * w, cy + Math.sin(a - Math.PI / 2) * w);
    g.closePath(); g.fill();
  }
  g.beginPath(); g.arc(cx, cy, r * 0.2, 0, Math.PI * 2); g.fillStyle = '#2d59a8'; g.fill();
  g.restore();
}

function fitText(g: CanvasRenderingContext2D, text: string, maxW: number, size: number, weight: string, family: string): number {
  g.font = `${weight} ${size}px ${family}`;
  while (g.measureText(text).width > maxW && size > 8) { size -= 2; g.font = `${weight} ${size}px ${family}`; }
  return size;
}

export interface SignUVs {
  gateLogo: UV; gateKannada: UV; gatePesu: UV; gateEntry: UV; studentEntry: UV; bikeParking: UV; gateExit: UV; gatePillarText: UV; /** hump, 15 km/h, keep left, speed board */ roadSigns: UV[];
  pesPanel: UV; festBanner: UV; hallPlate: UV; mcaSign: UV; wheel: UV; bblockCrest: UV; pesSociety: UV; porteBanner: UV;
  gjbSide: UV;
  quadBanner: UV[]; /** the event backdrop on the Quad's covered stage; the stair sign beside it */ quadStage: UV; stairSign: UV; /** LED speed displays over the drive-through */ speedLed: UV[]; /** plates over the eight admission counters; GJB room plates by number */ counters: UV[]; gjbRooms: Record<string, UV>; /** over the corridor from the lobby */ gjbWay: UV; /** gold letters beside the compass in the GJB's entrance lobby */ lobbyName: UV; /** on the glass front of the admissions office */ officeName: UV; lawSign: UV; guardBooth: UV;
  building: Map<string, UV>;
  /** MRD/BE agent: BE-block glass logo, PES food point plate, Open Air Theatre stage mural. */
  beLogo: UV; pinkGranite: UV; oatMural: UV; generalStores: UV; acFan: UV;
  /** GJB Assessment Centre: the plan panel in the foyer, door plate, outside sign, numbers 01–19. */
  /** plates over the admission counters; banners in the sports hall */ admission: UV[]; sportBanner: UV[]; acPanel: UV; acPlate: UV; acSign: UV; acNum: UV[]; acBoard: UV; /** footpath, lift, no entry: over the library's parking mouth */ parkIcon: UV[];
  /** West half of the campus (signsWest.ts). */
  west: Record<WestSign, UV>;
  /** GJB food hall (signsFood.ts). */
  food: FoodSigns;
  s52: Signs52; timber: SignsTimber;
}

/** Draw every sign / mural into the atlas. */
export function drawSigns(atlas: SignAtlas, buildingSigns: { id: string; text: string; sub?: string; color: string }[]): SignUVs {
  const A = atlas;

  // --- main gate: separate raised letters on the white portal (no background: the portal's own render shows) ---
  const gateLogo = A.add(128, 128, (g, w, h) => { drawPesLogo(g, w / 2, h / 2, 60, '#f3efe9'); g.strokeStyle = '#b6402f'; g.lineWidth = 5; g.beginPath(); g.arc(w / 2, h / 2, 56, 0, Math.PI * 2); g.stroke(); });
  const gateKannada = A.add(768, 96, (g, w, h) => {
    g.textBaseline = 'middle'; g.textAlign = 'left';
    const a = 'ಪಿಇಎಸ್', b = 'ವಿಶ್ವವಿದ್ಯಾಲಯ';
    const z = fitText(g, `${a} ${b}`, w - 8, 78, '700', KN);
    g.font = `700 ${z}px ${KN}`; g.fillStyle = '#4a3f7a'; g.fillText(a, 4, h / 2);
    g.fillStyle = '#a5283a'; g.fillText(b, 4 + g.measureText(`${a} `).width, h / 2);
  });
  const gatePesu = A.add(256, 64, (g, w, h) => { drawPesLogo(g, 34, h / 2, 26, '#b6402f'); g.fillStyle = '#39406f'; g.font = `800 50px ${SANS}`; g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillText('PES', 72, h / 2 + 2); g.fillStyle = '#b23a34'; g.fillText('U', 72 + g.measureText('PES').width, h / 2 + 2); });
  const gateEntry = A.add(384, 80, (g, w, h) => { g.fillStyle = '#232c52'; g.fillRect(0, 0, w, h); g.strokeStyle = '#c9cfe0'; g.lineWidth = 2; g.strokeRect(5, 5, w - 10, h - 10); g.fillStyle = '#f2f2f2'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 25px ${SANS}`; g.fillText('PEDESTRIAN ENTRY', w / 2, 28); g.font = `600 18px ${SANS}`; g.fillText('No ID card, no entry', w / 2, 56); });
  const studentEntry = A.add(384, 80, (g, w, h) => { g.fillStyle = '#232c52'; g.fillRect(0, 0, w, h); g.strokeStyle = '#c9cfe0'; g.lineWidth = 2; g.strokeRect(5, 5, w - 10, h - 10); g.fillStyle = '#f2f2f2'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 26px ${SANS}`; g.fillText('STUDENT ENTRY', w / 2, 27); g.font = `600 22px ${KN}`; g.fillText('ವಿದ್ಯಾರ್ಥಿಗಳ ಪ್ರವೇಶ', w / 2, 56); });
  const bikeParking = A.add(256, 150, (g, w, h) => { // blue board: P, arrow to the left, two languages
    g.fillStyle = '#1b4f9c'; g.fillRect(0, 0, w, h); g.strokeStyle = '#fff'; g.lineWidth = 3; g.strokeRect(6, 6, w - 12, h - 12);
    g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.textAlign = 'center'; g.font = `800 62px ${SANS}`; g.fillText('P', 196, 48);
    g.lineWidth = 11; g.lineJoin = 'round'; g.strokeStyle = '#fff'; g.beginPath(); g.moveTo(148, 47); g.lineTo(44, 47); g.moveTo(72, 22); g.lineTo(44, 47); g.lineTo(72, 72); g.stroke();
    g.font = `700 21px ${SANS}`; g.fillText('2-WHEELER PARKING', w / 2, 97); g.font = `600 20px ${KN}`; g.fillText('ದ್ವಿಚಕ್ರ ವಾಹನ ನಿಲುಗಡೆ', w / 2, 125);
  });
  const gateExit = A.add(128, 48, (g, w, h) => { g.fillStyle = '#1f3f86'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 30px ${SANS}`; g.fillText('EXIT', w / 2, h / 2 + 1); });
  // "PES UNIVERSITY" down the pillar's edge strip (drawn horizontally; the quad is rotated to read upward)
  const gatePillarText = A.add(1024, 128, (g, w, h) => {
    g.textAlign = 'left'; g.textBaseline = 'middle';
    const z = fitText(g, 'PES UNIVERSITY', w * 0.97, 118, '800', SANS);
    g.font = `800 ${z}px ${SANS}`; const x = (w - g.measureText('PES UNIVERSITY').width) / 2;
    g.fillStyle = '#39406f'; g.fillText('PES', x, h / 2 + 4);
    g.fillStyle = '#9c2434'; g.fillText('UNIVERSITY', x + g.measureText('PES ').width, h / 2 + 4);
  });
  // entry road (March 2026 walk 0:28): hump ahead, 15 km/h and keep left on one post; the speed board at the barrier
  const roadSigns = [0, 1, 2, 3].map((k) => A.add(k < 3 ? 128 : 256, 128, (g, w, h) => {
    const c = w / 2, blue = '#2a62ab'; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (k === 0) { const tri = (o: number, f: string) => { g.fillStyle = f; g.beginPath(); g.moveTo(c, 4 + o * 2); g.lineTo(w - 3 - o * 1.7, h - 8 - o); g.lineTo(3 + o * 1.7, h - 8 - o); g.closePath(); g.fill(); }; tri(0, '#f2f2ee'); tri(6, blue); tri(11, '#eceae4'); g.fillStyle = '#1b1d22'; g.beginPath(); g.moveTo(38, 100); g.quadraticCurveTo(c, 62, w - 38, 100); g.closePath(); g.fill(); return; }
    if (k < 3) { g.fillStyle = '#f2f2ee'; g.beginPath(); g.arc(c, h / 2, 62, 0, 7); g.fill(); g.fillStyle = blue; g.beginPath(); g.arc(c, h / 2, 57, 0, 7); g.fill(); g.fillStyle = g.strokeStyle = '#ffffff'; }
    if (k === 1) { g.font = `800 52px ${SANS}`; g.fillText('15', c, 54); g.font = `700 23px ${SANS}`; g.fillText('Kmph', c, 91); }
    if (k === 2) { g.font = `700 14px ${SANS}`; g.fillText('KEEP LEFT', c, 30); g.lineWidth = 15; g.lineCap = 'butt'; g.beginPath(); g.moveTo(90, 48); g.lineTo(52, 86); g.stroke(); g.beginPath(); g.moveTo(36, 102); g.lineTo(42, 62); g.lineTo(76, 96); g.closePath(); g.fill(); }
    if (k === 3) { g.fillStyle = '#23659f'; g.fillRect(0, 0, w, h); g.strokeStyle = '#f2f2ee'; g.lineWidth = 3; g.strokeRect(5, 5, w - 10, h - 10); g.fillStyle = '#ffffff'; g.font = `800 25px ${SANS}`; g.fillText('SPEED LIMIT', 98, 36); g.fillText('SPEED', 98, 72); g.font = `700 19px ${SANS}`; g.fillText('CAMERA AHEAD', 98, 100); g.beginPath(); g.arc(214, 38, 25, 0, 7); g.fill(); g.fillStyle = '#1d2433'; g.font = `800 26px ${SANS}`; g.fillText('15', 214, 40); g.fillStyle = '#fff'; g.fillRect(196, 82, 32, 20); g.fillRect(226, 87, 12, 10); }
  }));
  // PES signboard skybridge (east face)
  const pesPanel = A.add(420, 142, (g, w, h) => {
    g.fillStyle = '#eceae5'; g.fillRect(0, 0, w, h);
    drawPesLogo(g, 78, h / 2, 60);
    g.fillStyle = '#1f2b45'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.font = `800 118px ${SANS}`; g.fillText('PES', 156, h / 2 + 5);
  });
  // theatre side: plate over the ground-floor door
  const mcaSign = A.add(300, 122, (g, w, h) => {
    g.fillStyle = '#33262d'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#d9d3d0'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.font = `600 27px ${SANS}`;
    ['MASTER OF', 'COMPUTER', 'APPLICATIONS'].forEach((t, k) => g.fillText(t, 18, 28 + k * 33));
  });
  // twenty-four spoke wheel cut into the stone at the corner of the terraces
  const wheel = A.add(128, 128, (g, w, h) => {
    g.fillStyle = '#6f7576'; g.fillRect(0, 0, w, h); g.strokeStyle = '#aeb3b3'; g.translate(w / 2, h / 2);
    g.lineWidth = 5; g.beginPath(); g.arc(0, 0, 54, 0, Math.PI * 2); g.stroke(); g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 11, 0, Math.PI * 2); g.stroke();
    g.lineWidth = 2; for (let k = 0; k < 24; k++) { const a = (k / 24) * Math.PI * 2; g.beginPath(); g.moveTo(Math.cos(a) * 11, Math.sin(a) * 11); g.lineTo(Math.cos(a) * 52, Math.sin(a) * 52); g.stroke(); }
  });
  // B-Block crest-tower roof sign
  const bblockCrest = A.add(512, 170, (g, w, h) => {
    g.fillStyle = '#fbfbf8'; g.fillRect(0, 0, w, h);
    // (2026 tour 19:28: orange compass logo, the name in navy, a line of small letters under it)
    drawPesLogo(g, 92, h / 2, 62);
    g.fillStyle = '#1f2b45'; g.textAlign = 'left'; g.textBaseline = 'middle';
    fitText(g, 'ಪಿಇಎಸ್', 320, 100, '800', KN);
    g.fillText('ಪಿಇಎಸ್', 172, h / 2 - 12);
    fitText(g, 'ವಿಶ್ವವಿದ್ಯಾಲಯ', 300, 32, '700', KN); g.fillText('ವಿಶ್ವವಿದ್ಯಾಲಯ', 174, h / 2 + 56);
  });
  // MRD navy canopy fascia
  // covered plaza: PEOPLES EDUCATION SOCIETY (red letters on white fascia)
  const pesSociety = A.add(1024, 96, (g, w, h) => {
    g.fillStyle = '#f6f5f1'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#b3261e'; g.textAlign = 'center'; g.textBaseline = 'middle';
    fitText(g, 'PEOPLES EDUCATION SOCIETY', w * 0.92, 64, '700', SANS);
    g.fillText('PEOPLES EDUCATION SOCIETY', w / 2, h / 2 + 3);
  });
  // porte-cochère banner: orange | white with PES University
  const porteBanner = A.add(512, 128, (g, w, h) => {
    g.fillStyle = '#f08a24'; g.fillRect(0, 0, w * 0.38, h);
    g.fillStyle = '#f7f6f2'; g.fillRect(w * 0.38, 0, w * 0.62, h);
    g.fillStyle = '#ffffff'; g.font = `800 52px ${SANS}`; g.textBaseline = 'middle'; g.textAlign = 'right'; g.fillText('GS!', w * 0.36, h / 2);
    drawPesLogo(g, w * 0.52, h / 2, 34);
    g.fillStyle = '#1f2b45'; g.textAlign = 'left'; g.font = `800 44px ${SANS}`; g.fillText('PES', w * 0.6, h / 2 - 10);
    g.font = `600 18px ${SANS}`; g.fillText('UNIVERSITY', w * 0.6, h / 2 + 24);
  });
  // Quad column banners (blue, white graphics) – three variants
  const quadBanner: UV[] = [];
  for (let v = 0; v < 3; v++) {
    quadBanner.push(A.add(96, 320, (g, w, h) => {
      const r = rng(40 + v);
      g.fillStyle = '#2d59a8'; g.fillRect(0, 0, w, h);
      drawPesLogo(g, w / 2, 40, 16, '#ffffff');
      g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.font = `700 11px ${SANS}`;
      g.fillText(['BHARAT', 'PESU', 'CONVOCATION'][v], w / 2, 78);
      g.fillText(['INNOVATION', 'AT 50', '2026'][v], w / 2, 92);
      g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 2;
      for (let k = 0; k < 7; k++) { g.beginPath(); const y = 200 + k * 14; g.moveTo(0, y); for (let x = 0; x <= w; x += 8) g.lineTo(x, y + Math.sin(x * 0.12 + k + r() * 0.5) * 6); g.stroke(); }
    }));
  }
  const lawSign = A.add(256, 72, (g, w, h) => {
    g.fillStyle = '#1f2b45'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#f0f0ea'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `700 24px ${SANS}`; g.fillText('Faculty of Law', w / 2, 24);
    g.font = `600 18px ${KN}`; g.fillText('ಕಾನೂನು ವಿಭಾಗ', w / 2, 52);
  });
  const guardBooth = A.add(128, 48, (g, w, h) => {
    g.fillStyle = '#2d59a8'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff'; g.font = `700 20px ${SANS}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('SECURITY', w / 2, h / 2);
  });


  // BE block: white one-line "be" monogram with "BLOC" under it, on the entrance spider-glass (transparent background)
  const beLogo = A.add(256, 256, (g, w) => {
    g.strokeStyle = '#ffffff'; g.lineWidth = 11; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(38, 44); g.lineTo(62, 44); g.lineTo(62, 122); // stem of the b
    g.stroke(); g.beginPath(); g.arc(94, 122, 32, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.moveTo(134, 124); g.lineTo(204, 116); g.stroke(); // bar of the e, joined to the b
    g.beginPath(); g.arc(168, 122, 35, -0.15, Math.PI * 0.28, true); g.stroke();
    g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.font = `700 27px ${SANS}`; g.fillText('B L O C', w / 2, 214);
  });
  // veined pink granite of the BE portico columns (2026 walk 3:49): soft brown veins drifting upwards over a grey-pink ground
  const pinkGranite = A.add(192, 336, (g, w, h) => {
    let q = 77; const R = () => ((q = (q * 16807) % 2147483647) / 2147483647);
    g.fillStyle = '#b3a096'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 420; i++) { g.fillStyle = ['rgba(203,187,176,.3)', 'rgba(158,138,128,.26)', 'rgba(188,172,156,.3)'][i % 3]; g.beginPath(); g.ellipse(R() * w, R() * h, 2 + R() * 9, 5 + R() * 22, 0.25 + R() * 0.3, 0, 7); g.fill(); }
    // wandering veins, each a run of short faint strokes of changing width; most lean the same way
    for (let v = 0; v < 15; v++) {
      let x = R() * w * 1.3 - w * 0.25, y = h * (0.75 + R() * 0.4); const lean = 0.16 + R() * 0.24, dark = 0.16 + R() * 0.34, n = 26 + R() * 40;
      for (let k = 0; k < n; k++) {
        const nx = x + lean * 9 + (R() - 0.5) * 7, ny = y - 5 - R() * 5;
        g.strokeStyle = `rgba(${112 + R() * 22},${84 + R() * 16},${76 + R() * 16},${dark * (0.45 + R())})`; g.lineWidth = 0.7 + R() * R() * 6;
        g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke(); x = nx; y = ny;
      }
    }
    for (let i = 0; i < 900; i++) { g.fillStyle = i % 2 ? 'rgba(96,78,72,.22)' : 'rgba(226,214,204,.22)'; g.fillRect(R() * w, R() * h, 1, 1 + R() * 2); }
  });
  // PES food point plate (red with white text) in front of the BE block
  // Open Air Theatre stage mural: bold abstract fish / leaf shapes in hot colours on navy
  const oatMural = A.add(512, 256, (g, w, h) => {
    g.fillStyle = '#23305a'; g.fillRect(0, 0, w, h);
    const r = rng(636);
    const hot = ['#e94b3c', '#f2c200', '#2d9cdb', '#27ae60', '#f08a24', '#9b59b6', '#e84393', '#00b8a9'];
    for (let i = 0; i < 26; i++) {
      g.fillStyle = hot[Math.floor(r() * hot.length)];
      g.beginPath();
      const cx = r() * w, cy = r() * h, rx = 20 + r() * 70, ry = 10 + r() * 40, a = r() * Math.PI;
      g.ellipse(cx, cy, rx, ry, a, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#111b33'; g.lineWidth = 5; g.stroke();
    }
    g.strokeStyle = '#ffffff'; g.lineWidth = 4;
    for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(r() * w, r() * h); g.bezierCurveTo(r() * w, r() * h, r() * w, r() * h, r() * w, r() * h); g.stroke(); }
  });

  // kiosk on the theatre plaza (March 2026): white capitals on red
  const generalStores = A.add(256, 48, (g, w, h) => {
    g.fillStyle = '#a3201f'; g.fillRect(0, 0, w, h); g.strokeStyle = '#e9e2d6'; g.lineWidth = 3; g.strokeRect(4, 4, w - 8, h - 8);
    g.fillStyle = '#f4efe6'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 25px ${SANS}`; g.fillText('GENERAL STORES', w / 2, h / 2 + 1);
  });

  // fan of a large condenser: bright wire guard over a dark drum, on the casing's white
  const acFan = A.add(96, 96, (g, w, h) => {
    g.fillStyle = '#dcdedd'; g.fillRect(0, 0, w, h); g.save(); g.translate(w / 2, h / 2);
    g.fillStyle = '#5b6165'; g.beginPath(); g.arc(0, 0, 42, 0, 6.3); g.fill();
    for (let i = 0; i < 7; i++) { g.rotate(6.2832 / 7); g.fillStyle = i % 2 ? '#8d9498' : '#767d81'; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(12, -16, 26, -30, 34, -20); g.bezierCurveTo(36, -8, 22, -2, 0, 0); g.fill(); }
    g.strokeStyle = 'rgba(222,226,226,0.75)'; g.lineWidth = 1.2; for (let q = 8; q < 42; q += 5) { g.beginPath(); g.arc(0, 0, q, 0, 6.3); g.stroke(); }
    g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 42, 0, 6.3); g.stroke(); g.fillStyle = '#eceeee'; g.beginPath(); g.arc(0, 0, 7, 0, 6.3); g.fill();
    g.restore();
  });

  // GJB Assessment Centre (GJB tour 8:41–8:52): indigo glass panel with a white line plan of the floor, door plate
  const acPanel = A.add(1184, 384, (g, w, h) => {
    const bg = g.createLinearGradient(0, 0, w, h); bg.addColorStop(0, '#0d081b'); bg.addColorStop(1, '#170e2b');
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    drawPesLogo(g, 300, 62, 26, '#e9e6f2');
    g.fillStyle = '#f1eff7'; g.textAlign = 'left'; g.textBaseline = 'middle';
    g.font = `800 34px ${SANS}`; g.fillText('PES', 336, 54); g.font = `600 13px ${SANS}`; g.fillText('UNIVERSITY', 337, 80);
    g.font = `700 27px ${SANS}`; g.fillText('ASSESSMENT CENTRE', 268, h - 48);
    g.strokeStyle = '#f1eff7'; g.lineWidth = 2; g.textAlign = 'center'; g.font = `600 11px ${SANS}`;
    const room = (x: number, y: number, rw: number, rh: number, t = ''): void => { g.strokeRect(x, y, rw, rh); if (t) g.fillText(t, x + rw / 2, y + rh / 2); };
    // the floor as the board in the foyer shows it: up is west, right is north
    const X = 600, Y = 24, line = (pts: number[][]) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(X + x, Y + y) : g.moveTo(X + x, Y + y))); g.closePath(); g.stroke(); };
    const R = (x: number, y: number, rw: number, rh: number, t = ''): void => room(X + x, Y + y, rw, rh, t);
    const steps = (x: number, y: number, rw: number, rh: number) => { for (let i = 0; i < 6; i++) g.fillRect(X + x, Y + y + (i * rh) / 6, rw, rh / 12); };
    g.lineWidth = 3; line([[0, 0], [336, 0], [336, 336], [116, 336], [116, 88], [0, 88]]); g.lineWidth = 2;
    R(8, 8, 56, 64, 'N12'); R(64, 8, 56, 64, 'N11'); R(120, 8, 56, 80, 'N10'); steps(182, 26, 14, 34); R(202, 8, 62, 74, 'N09'); steps(269, 26, 14, 34); R(288, 8, 40, 68, 'N08');
    for (const [x, l] of [[124, ['', 'N14', 'N16', 'N18']], [284, ['', 'N06', 'N04', 'N02']]] as [number, string[]][]) { l.forEach((t, i) => R(x, i ? 78 + i * 42 : 96, 44, i ? 42 : 24, t)); for (let i = 0; i < 3; i++) R(x + i * 14, 268, 14, 16); steps(x + 12, 290, 18, 32); }
    for (let i = 0; i < 6; i++) R(180 + i * 15.3, 98, 15.3, 20);
    for (const [x, l] of [[180, ['N13', 'N15', 'N17']], [226, ['N07', 'N05', 'N03']]] as [number, string[]][]) l.forEach((t, i) => R(x, 122 + i * 42, 46, 42, t));
    R(180, 248, 46, 72, 'N19'); R(226, 248, 46, 72, 'N01'); g.beginPath(); g.arc(X + 278, Y + 276, 3, 0, Math.PI * 2); g.fill(); g.font = `600 8px ${SANS}`; g.fillText('YOU ARE HERE', X + 302, Y + 260);
    // the compass star in outline
    g.lineWidth = 4; g.beginPath(); g.arc(1072, 168, 44, 0, Math.PI * 2); g.stroke();
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, q = i % 2 ? 24 : 36; g.beginPath(); g.moveTo(1072 + Math.cos(a) * 8, 168 + Math.sin(a) * 8); g.lineTo(1072 + Math.cos(a) * q, 168 + Math.sin(a) * q); g.stroke(); }
    g.font = `700 17px ${SANS}`; g.fillText('TEST CENTRE', 1072, 236);
  });
  const acPlate = A.add(320, 56, (g, w, h) => {
    g.fillStyle = '#26348c'; g.fillRect(0, 0, w * 0.66, h); g.fillStyle = '#f6f5f1'; g.fillRect(w * 0.66, 0, w * 0.34, h);
    g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 25px ${SANS}`; g.fillText('TEST CENTRE', w * 0.33, h / 2 + 1);
    drawPesLogo(g, w * 0.76, h / 2, 18); g.fillStyle = '#1f2b45'; g.font = `800 22px ${SANS}`; g.fillText('PES', w * 0.9, h / 2 + 1);
  });
  const acSign = A.add(512, 64, (g, w, h) => {
    g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle';
    fitText(g, 'ASSESSMENT CENTRE', w * 0.94, 48, '700', SANS); g.fillText('ASSESSMENT CENTRE', w / 2, h / 2 + 2);
  });
  const acNum = Array.from({ length: 19 }, (_, i) => A.add(64, 64, (g, w, h) => {
    g.beginPath(); g.arc(w / 2, h / 2, 30, 0, Math.PI * 2); g.fillStyle = '#17181a'; g.fill();
    g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 30px ${SANS}`; g.fillText(String(i + 1).padStart(2, '0'), w / 2, h / 2 + 2);
  }));

  // the whiteboard of the exam hall, in marker: seats, times, rules
  const acBoard = A.add(832, 208, (g, w, h) => {
    const pen = '"Marker Felt", "Bradley Hand", "Segoe Print", "Comic Sans MS", cursive';
    g.fillStyle = '#f4f6f5'; g.fillRect(0, 0, w, h);
    g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = '#25346e';
    g.font = `600 27px ${pen}`; g.fillText('END SEM EXAM', 18, 26); g.fillText('HALL 05', 236, 26);
    g.font = `500 21px ${pen}`;
    ['Reporting  8:45', 'Start  9:00', 'No exit before  9:45', 'Warning bell  11:50', 'Pens down  12:00'].forEach((t, i) => g.fillText(t, 22, 66 + i * 29));
    g.strokeStyle = '#25346e'; g.lineWidth = 2; g.beginPath(); g.moveTo(262, 50); g.lineTo(262, 196); g.moveTo(648, 14); g.lineTo(648, 196); g.stroke();
    g.fillStyle = '#b3261e'; g.font = `600 22px ${pen}`; g.fillText('SEAT NOS', 392, 26);
    g.font = `500 17px ${pen}`; g.textAlign = 'center';
    for (let f = 0; f < 7; f++) for (let r = 0; r < 5; r++) { g.fillStyle = r ? '#25346e' : '#b3261e'; g.fillText(r ? `${f * 7 + r}${r === 4 ? ' ↓' : ''}` : 'ABCDEFG'[f], 292 + f * 54, 62 + r * 30); }
    g.fillStyle = '#1c6b43'; g.textAlign = 'left'; g.font = `600 20px ${pen}`; g.fillText('RULES', 664, 26); g.font = `500 17px ${pen}`;
    ['ID card on desk', 'Bags outside', 'No phones', 'No talking', 'Raise your hand'].forEach((t, i) => g.fillText(`${i + 1}. ${t}`, 664, 62 + i * 29));
  });

  // the long navy backdrop on the wall of the covered plaza (2025 tour 10:16, 10:36); the event on it is invented
  const quadStage = A.add(1024, 320, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#1d1b58'); gr.addColorStop(0.55, '#17184a'); gr.addColorStop(1, '#2a1a5e'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(120,130,255,0.16)'; g.lineWidth = 2; for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(w * 0.5 + i * 34, h); g.lineTo(w * 0.5 + i * 34 + 60, h * 0.55); g.lineTo(w * 0.5 + i * 34 + 60, 0); g.stroke(); }
    drawPesLogo(g, 46, 40, 25); g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = '#dfe3ff';
    g.font = `600 17px ${SANS}`; ['Department of Computer Science', 'and the student clubs', 'present', '', 'Team of four. One idea.', 'Mentors on the floor all night.', 'Chai at 2, breakfast at 6.'].forEach((t, i) => g.fillText(t, 24, 96 + i * 25));
    g.fillStyle = '#ffffff'; g.font = `800 92px ${SANS}`; g.fillText('24 HOURS', 356, 104); g.fillStyle = '#ffb43a'; g.font = `800 47px ${SANS}`; g.fillText('BUILD IT BY MORNING', 358, 178);
    g.fillStyle = '#cfd4ff'; g.font = `600 24px ${SANS}`; g.fillText('Campus hackathon  ·  GJB Quad', 360, 226); g.font = `600 24px ${KN}`; g.fillText('ಬೆಳಗಾಗುವ ಮುನ್ನ ಕಟ್ಟಿ', 360, 264);
    g.fillStyle = '#17b0a4'; g.fillRect(w - 158, 22, 136, 46); g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.font = `800 25px ${SANS}`; g.fillText('SMRITI+', w - 90, 46);
    g.fillStyle = '#aeb6ea'; g.font = `600 13px ${SANS}`; g.fillText('TITLE SPONSOR', w - 90, 82);
    for (let i = 0; i < 4; i++) { g.fillStyle = '#f1f1f4'; g.fillRect(w - 262 + i * 62, 246, 54, 38); g.fillStyle = ['#c43a52', '#1f6b3a', '#1f3f86', '#d98a1c'][i]; g.beginPath(); if (i % 2) g.arc(w - 235 + i * 62, 265, 11, 0, 7); else g.rect(w - 247 + i * 62, 255, 24, 20); g.fill(); }
  });
  // green safety sign: person on the stairs
  const stairSign = A.add(256, 142, (g, w, h) => {
    g.fillStyle = '#16763f'; g.fillRect(0, 0, w, h); g.strokeStyle = '#f2f5f0'; g.lineWidth = 4; g.strokeRect(6, 6, w - 12, h - 12);
    g.lineWidth = 8; g.lineJoin = 'miter'; g.beginPath(); g.moveTo(22, 120); g.lineTo(46, 120); g.lineTo(46, 100); g.lineTo(70, 100); g.lineTo(70, 80); g.lineTo(94, 80); g.lineTo(94, 60); g.lineTo(116, 60); g.stroke();
    g.fillStyle = '#f2f5f0'; g.beginPath(); g.arc(68, 24, 8, 0, 7); g.fill(); g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.moveTo(64, 38); g.lineTo(57, 62); g.lineTo(72, 72); g.moveTo(57, 62); g.lineTo(48, 86); g.stroke(); g.lineWidth = 6; g.beginPath(); g.moveTo(64, 40); g.lineTo(80, 52); g.moveTo(62, 40); g.lineTo(46, 50); g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 32px ${SANS}`; g.fillText('STAIRS', 186, 54); g.font = `700 29px ${KN}`; g.fillText('ಮೆಟ್ಟಿಲು', 186, 94);
  });

  const speedLed = [['15', 'DANGER', '#ff2a20'], ['11', 'SLOW DOWN', '#ffb020']].map(([n, t, c]) => A.add(100, 128, (g, w, h) => {
    g.fillStyle = '#0c0c0e'; g.fillRect(0, 0, w, h); g.fillStyle = c; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `800 78px ${SANS}`; g.fillText(n, w / 2, 48); fitText(g, t, w - 12, 25, '800', SANS); g.fillText(t, w / 2, 106);
    g.fillStyle = '#0c0c0e'; for (let i = 0; i < w; i += 5) g.fillRect(i, 0, 1.3, h); for (let j = 0; j < h; j += 5) g.fillRect(0, j, w, 1.3); // the dots of the matrix
  }));

  const counters = ['APPLICATIONS', 'DOCUMENTS', 'FEES', 'SCHOLARSHIPS', 'ID CARDS', 'HOSTEL', 'TRANSPORT', 'ENQUIRY'].map((t, i) => A.add(240, 64, (g, w, h) => {
    g.fillStyle = '#2a3f8f'; g.fillRect(0, 0, w, h); g.fillStyle = '#f2c230'; g.fillRect(8, 10, 44, 44);
    g.fillStyle = '#1d2a5c'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 36px ${SANS}`; g.fillText(`${i + 1}`, 30, 34);
    g.fillStyle = '#ffffff'; g.textAlign = 'left'; fitText(g, t, w - 74, 26, '700', SANS); g.fillText(t, 62, 34);
  }));
  const gjbRooms: Record<string, UV> = {};
  for (const [n, t] of [['G-01', 'Computer Lab'], ['G-02', 'Classroom'], ['G-03', 'Faculty'], ['G-04', 'Seminar Hall'], ['G-05', 'Electronics Lab'], ['201', 'Classroom'], ['202', 'Classroom']]) gjbRooms[n] = A.add(128, 88, (g, w, h) => {
    g.fillStyle = '#1f2b45'; g.fillRect(0, 0, w, h); g.fillStyle = '#f2f2ee'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `800 40px ${SANS}`; g.fillText(n, w / 2, 34); fitText(g, t, w - 14, 18, '600', SANS); g.fillText(t, w / 2, 68);
  });
  const lobbyName = A.add(320, 148, (g, w, h) => {
    g.fillStyle = '#d9b25c'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.font = `800 112px ${SANS}`; g.fillText('PES', 4, 54);
    fitText(g, 'UNIVERSITY', 226, 44, '600', SANS); g.fillText('UNIVERSITY', 6, h - 26);
  });
  const officeName = A.add(320, 40, (g, w, h) => {
    g.fillStyle = 'rgba(40,48,52,0.92)'; g.fillRect(0, 0, w, h); g.fillStyle = '#e7ecea'; g.textAlign = 'center'; g.textBaseline = 'middle'; fitText(g, 'OFFICE OF ADMISSIONS', w - 16, 27, '700', SANS); g.fillText('OFFICE OF ADMISSIONS', w / 2, h / 2 + 1);
  });
  // over the glass of GJB's side entrance on PES University Rd
  const gjbSide = A.add(900, 72, (g, w, h) => {
    g.fillStyle = '#e9ecec'; g.textAlign = 'left'; g.textBaseline = 'middle'; fitText(g, 'GOLDEN JUBILEE BLOCK', 560, 50, '700', SANS); g.fillText('GOLDEN JUBILEE BLOCK', 8, h / 2 + 2);
    g.fillRect(590, 12, 2, h - 24); g.font = `600 21px ${SANS}`; g.fillText('Admissions  ·  Exam Centre', 610, 23); g.fillText('Sports Hall', 610, 52);
  });
  const gjbWay = A.add(408, 72, (g, w, h) => {
    g.fillStyle = '#1f2b45'; g.fillRect(0, 0, w, h); g.fillStyle = '#f2f2ee'; g.textAlign = 'left'; g.textBaseline = 'middle';
    g.lineWidth = 7; g.strokeStyle = '#f2c230'; g.beginPath(); g.moveTo(36, 56); g.lineTo(36, 18); g.moveTo(20, 34); g.lineTo(36, 17); g.lineTo(52, 34); g.stroke();
    g.font = `800 30px ${SANS}`; g.fillText('Admission Hall', 74, 26); g.font = `600 17px ${SANS}`; g.fillText('Sports Hall  ·  Assessment Centre', 74, 54);
  });
  const admission = Array.from({ length: 8 }, (_, i) => A.add(196, 46, (g, w, h) => {
    g.fillStyle = '#1e2a52'; g.fillRect(0, 0, w, h); g.fillStyle = '#e2572b'; g.fillRect(12, 14, 22, 24);
    g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 30px ${SANS}`; g.fillText(String(i + 1), 22, 20);
    g.textAlign = 'left'; g.font = `700 21px ${SANS}`; g.fillText('ADMISSION', 54, h / 2 + 2);
  }));
  const sportBanner = ['#2b2350', '#d2552a'].map((c, i) => A.add(64, 300, (g, w, h) => {
    g.fillStyle = c; g.fillRect(0, 0, w, h); g.strokeStyle = i ? '#2b2350' : '#d2552a'; g.lineWidth = 5; g.strokeRect(4, 4, w - 8, h - 8);
    g.fillStyle = i ? '#f6efe4' : '#e9763f'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 30px ${SANS}`;
    [...'GAMES'].forEach((ch, k) => g.fillText(ch, w / 2, 122 + k * 36));
    g.fillStyle = '#f2efe8'; g.beginPath(); g.arc(w / 2, 56, 20, 0, 7); g.fill(); g.fillStyle = c; g.beginPath(); g.moveTo(w / 2 - 12, 62); g.lineTo(w / 2, 42); g.lineTo(w / 2 + 12, 62); g.fill();
  }));

  const building = new Map<string, UV>();
  for (const s of buildingSigns) {
    building.set(s.id, A.add(640, s.sub ? 160 : 110, (g, w, h) => {
      g.fillStyle = s.color; g.textAlign = 'center'; g.textBaseline = 'middle';
      fitText(g, s.text, w * 0.95, s.sub ? 74 : 84, '800', SANS);
      g.fillText(s.text, w / 2, s.sub ? h * 0.36 : h / 2);
      if (s.sub) { fitText(g, s.sub, w * 0.95, 40, '600', SANS); g.fillText(s.sub, w / 2, h * 0.78); }
    }));
  }
  // MRD auditorium: the flex banner over the stage (fictional fest) and the plate over its doors
  const festBanner = A.add(1000, 100, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#5b1e6b'); gr.addColorStop(0.5, '#c43a52'); gr.addColorStop(1, '#e98a1c'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.globalAlpha = 0.22; g.fillStyle = '#ffffff'; for (let i = 0; i < 26; i++) { g.beginPath(); g.arc((i * 83) % w, (i * 37) % h, 4 + (i % 5) * 3, 0, Math.PI * 2); g.fill(); } g.globalAlpha = 1;
    g.fillStyle = '#ffffff'; g.textBaseline = 'middle'; g.textAlign = 'left'; g.font = `800 58px ${SANS}`; g.fillText('COLLEGE FEST', 26, h / 2 + 3);
    g.fillStyle = '#ffe14d'; g.font = `800 34px ${SANS}`; g.fillText('DAY TWO', 474, 32); g.fillStyle = '#ffffff'; g.font = `700 27px ${SANS}`; g.fillText('PRIZE CEREMONY 5 PM', 474, 70);
    g.fillStyle = '#0f8f86'; g.fillRect(w - 196, 12, 184, h - 24); g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.font = `800 34px ${SANS}`; g.fillText('SMRITI+', w - 104, 44); g.font = `600 14px ${SANS}`; g.fillText('PROUD SPONSOR', w - 104, 72);
  });
  const hallPlate = A.add(200, 72, (g, w, h) => {
    g.fillStyle = '#1d1c1b'; g.fillRect(0, 0, w, h); g.fillStyle = '#f2f0ea'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `600 25px "Noto Sans Kannada", "Kannada Sangam MN", ${SANS}`; g.fillText('ಸಭಾಂಗಣ', w / 2, 22); g.font = `700 25px ${SANS}`; g.fillText('Auditorium', w / 2, 51);
  });
  const west = drawWestSigns(A), food = drawFoodSigns(A), s52 = drawSigns52(A), timber = drawTimberSigns(A);
  const parkIcon = [0, 1, 2].map((k) => A.add(96, 96, (g, w, h) => {
    g.fillStyle = k === 2 ? '#c4322c' : '#2355a8'; g.fillRect(0, 0, w, h);
    g.strokeStyle = g.fillStyle = '#ffffff'; g.lineWidth = 9; g.lineCap = 'round';
    if (k === 0) { g.beginPath(); g.arc(50, 18, 8, 0, Math.PI * 2); g.fill(); g.beginPath(); g.moveTo(50, 32); g.lineTo(46, 56); g.lineTo(32, 82); g.moveTo(46, 56); g.lineTo(62, 82); g.moveTo(49, 36); g.lineTo(30, 50); g.moveTo(49, 36); g.lineTo(66, 50); g.stroke(); }
    else if (k === 1) { g.lineWidth = 5; g.strokeRect(26, 20, 44, 56); g.beginPath(); g.moveTo(48, 28); g.lineTo(38, 42); g.lineTo(58, 42); g.closePath(); g.moveTo(48, 68); g.lineTo(38, 54); g.lineTo(58, 54); g.closePath(); g.fill(); }
    else { g.beginPath(); g.arc(48, 48, 32, 0, Math.PI * 2); g.fill(); g.fillStyle = '#c4322c'; g.fillRect(28, 42, 40, 12); }
  }));
  A.pack();
  return { s52, timber, gjbSide, acFan, gateLogo, gateKannada, gatePesu, gateEntry, studentEntry, bikeParking, food, admission, sportBanner, gateExit, gatePillarText, roadSigns, pesPanel, festBanner, hallPlate, mcaSign, wheel, bblockCrest, pesSociety, porteBanner, quadBanner, lawSign, guardBooth, building, beLogo, pinkGranite, oatMural, generalStores, acPanel, acPlate, acSign, acNum, acBoard,  parkIcon, quadStage, stairSign, counters, gjbRooms, gjbWay, lobbyName, officeName, speedLed, west };
}
