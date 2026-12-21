/*
  Imagens para a ficha de loja, no estilo das outras apps (artifact "Imagens da Play Store"): uma frase grande no
  topo, a cor da marca e um pedaço do site em grande. Cinco imagens de 1080 × 1920, cada uma mais funda que a
  anterior, e a imagem larga de 1024 × 500. A partir do site a correr aqui, nunca contra produção.

    python3 -m http.server 8767 &
    node loja/shots.mjs http://localhost:8767 loja
*/
import { createRequire } from 'node:module';
import { mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const [origin, out] = process.argv.slice(2);
if (!origin || !out || /helderzx\.com/.test(origin)) throw new Error('uso: shots.mjs <origem local> <pasta>');

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const FONT = '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wght@800&family=Inter:wght@500&display=swap">';

const browser = await chromium.launch();
try {
  await mkdir(out, { recursive: true });

  // 1. Pedaços do site, fotografados num telemóvel com o triplo da densidade.
  const ctx = await browser.newContext({ viewport: { width: 400, height: 1300 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  const open = async (hash = '') => { await page.goto(origin + '/' + hash, { waitUntil: 'networkidle' }); await wait(600); };
  const ready = async (loc) => {
    await loc.evaluate((e) => e.scrollIntoView({ block: 'center' }));
    await wait(900);
    await page.evaluate(() => {
      const shown = (i) => { const r = i.getBoundingClientRect(); return r.width > 0 && r.top < innerHeight && r.bottom > 0; };
      const loaded = Promise.all([...document.images].filter((i) => !i.complete && shown(i)).map((i) => new Promise((d) => { i.onload = i.onerror = d; })));
      return Promise.race([loaded, new Promise((d) => setTimeout(d, 8000))]);
    });
    await wait(300);
  };
  // Esconde a barra de cima e a de baixo, que não fazem parte dos pedaços.
  const bare = () => page.addStyleTag({ content: '.top,header,.bottom-bar,.rail,.sheet-head{visibility:hidden!important}' });
  // Com uma margem à volta, para o texto não encostar à borda.
  const png = async (loc, m = 20) => {
    const b = await loc.boundingBox();
    const clip = { x: Math.max(0, b.x - m), y: b.y - m, width: Math.min(400, b.width + 2 * m), height: b.height + 2 * m };
    return `data:image/png;base64,${(await page.screenshot({ clip })).toString('base64')}`;
  };

  await open();
  await bare();
  const tigre = page.locator('#no-tubarao-tigre');
  await ready(tigre);
  await tigre.locator('.st-photo-btn').click();
  await wait(1000);
  const shotTigre = await png(tigre);

  const duende = page.locator('#no-tubarao-duende');
  await ready(duende);
  const shotDuende = await png(duende);

  const quiz = page.locator('#quiz');
  await ready(quiz);
  const right = await page.evaluate(() => QUIZ.find((x) => x.q === document.getElementById('quiz-q').textContent).v);
  await page.locator(right ? '#quiz-true' : '#quiz-false').click();
  await wait(700);
  const shotQuiz = await png(quiz);

  const sizes = page.locator('#sizes');
  await ready(sizes);
  const box = await sizes.boundingBox();
  const last = await page.locator('#sizes li').nth(-7).boundingBox();
  await page.evaluate((y) => scrollTo(0, y), last.y + (await page.evaluate(() => scrollY)) - 40);
  await wait(500);
  const b2 = await sizes.boundingBox();
  const l2 = await page.locator('#sizes li').nth(-7).boundingBox();
  const shotSizes = `data:image/png;base64,${(await page.screenshot({ clip: { x: b2.x - 8, y: l2.y - 8, width: b2.width + 16, height: b2.y + b2.height - l2.y + 16 } })).toString('base64')}`;

  await open('#tubarao-branco');
  await bare();
  await page.locator('#btn-photo').click();
  await wait(1200);
  const shotCard = await png(page.locator('#card'));
  await ctx.close();
  void box;

  // 2. As imagens: cada uma um pouco mais funda, como no mergulho.
  const SLIDES = [
    { file: '1', bg: '#1597c2', depth: '0 m', title: 'Mergulha com 30 tubarões.', img: shotTigre },
    { file: '2', bg: '#0c6f96', depth: '200 m', title: 'Cada um com a sua ficha.', img: shotCard },
    { file: '3', bg: '#08486a', depth: '800 m', title: 'Quanto mais fundo, mais escuro.', img: shotDuende },
    { file: '4', bg: '#062f47', depth: '1000 m', title: 'Testa o que aprendeste.', img: shotQuiz },
    { file: '5', bg: '#041d2c', depth: 'Lado a lado', title: 'Do mais pequeno ao maior.', img: shotSizes },
  ];
  const p = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
  for (const s of SLIDES) {
    await p.setContent(`${FONT}<style>
      body{margin:0;width:1080px;height:1920px;overflow:hidden;background:${s.bg};color:#fff;font-family:Archivo,system-ui,sans-serif;position:relative}
      .d{position:absolute;left:80px;top:96px;font:500 34px Inter,system-ui,sans-serif;color:#bfe6f3;letter-spacing:.5px}
      h1{position:absolute;left:80px;right:80px;top:150px;margin:0;font-weight:800;font-size:112px;line-height:1;letter-spacing:-3px}
      .shot{position:absolute;left:50%;top:560px;width:1000px;transform:translateX(-50%);border-radius:44px;overflow:hidden;box-shadow:0 50px 120px -30px rgba(0,0,0,.55)}
      .shot img{display:block;width:100%}
    </style><div class="d">↓ ${s.depth}</div><h1>${s.title}</h1><div class="shot"><img src="${s.img}"></div>`, { waitUntil: 'networkidle' });
    await p.evaluate(() => document.fonts.load('800 112px Archivo'));
    await wait(400);
    await p.screenshot({ path: path.join(out, `${s.file}.png`) });
  }
  await p.close();

  // 3. A imagem larga: o nome e o contorno do tubarão-branco em grande, a sair pela direita.
  const svg = (await readFile(new URL('../img/sharks/Great_White_Shark.svg', import.meta.url), 'utf8')).replace(/#1d1d1b/g, '#ffffff').replace(/stroke-width:\s*3px/, 'stroke-width:2.4px');
  const w = await browser.newPage({ viewport: { width: 1024, height: 500 } });
  await w.setContent(`${FONT}<style>
    body{margin:0;width:1024px;height:500px;overflow:hidden;background:linear-gradient(180deg,#1597c2 0%,#0a5a80 55%,#062f47 100%);color:#fff;font-family:Archivo,system-ui,sans-serif;position:relative}
    .t{position:absolute;left:64px;top:50%;transform:translateY(-50%);width:440px}
    b{display:block;font-weight:800;font-size:76px;line-height:1;letter-spacing:-2px}
    span{display:block;margin-top:18px;font:500 27px/1.3 Inter,system-ui,sans-serif;color:#d6eef6}
    img{position:absolute;left:540px;top:90px;width:700px;opacity:.95}
  </style><div class="t"><b>Tutubarões</b><span>Mergulha com 30 tubarões, da superfície ao fundo do mar.</span></div>
  <img src="data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}">`, { waitUntil: 'networkidle' });
  await w.evaluate(() => Promise.all([document.fonts.load('800 76px Archivo'), document.fonts.load('500 27px Inter')]));
  await wait(400);
  await w.screenshot({ path: path.join(out, 'larga.png') });
  await w.close();
} finally {
  await browser.close();
}
