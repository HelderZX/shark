/*
  Imagens para a ficha de loja (como as dos outros projetos): capturas do telemóvel (1080 × 1920) e a imagem
  larga (1024 × 500), a partir do site a correr aqui. Nunca contra produção.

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
const browser = await chromium.launch();
try {
  await mkdir(out, { recursive: true });
  const ctx = await browser.newContext({ viewport: { width: 432, height: 768 }, deviceScaleFactor: 2.5, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  const shot = (name) => page.screenshot({ path: path.join(out, `${name}.png`) });
  const open = async (hash = '') => { await page.goto(origin + '/' + hash, { waitUntil: 'networkidle' }); await wait(600); };
  // Põe um elemento no ecrã e espera que as imagens à vista acabem de carregar.
  const show = async (loc, block = 'center') => {
    await loc.evaluate((e, b) => e.scrollIntoView({ block: b }), block);
    await wait(900);
    // Só as imagens à vista: uma imagem preguiçosa fora do ecrã nunca carrega.
    await page.evaluate(() => {
      const shown = (i) => { const r = i.getBoundingClientRect(); return r.width > 0 && r.top < innerHeight && r.bottom > 0; };
      const loaded = Promise.all([...document.images].filter((i) => !i.complete && shown(i)).map((i) => new Promise((d) => { i.onload = i.onerror = d; })));
      return Promise.race([loaded, new Promise((d) => setTimeout(d, 8000))]);
    });
    await wait(300);
  };
  // Põe o topo de um elemento logo abaixo da barra de cima.
  const below = async (loc, gap = 110) => {
    await loc.evaluate((e, g) => scrollTo(0, e.getBoundingClientRect().top + scrollY - g), gap);
    await show(loc, 'nearest');
  };
  const station = (id) => page.locator(`.station:has(a[href="#${id}"])`).first();

  await open();
  await shot('1-inicio');

  await show(station('tubarao-baleia'));
  await shot('2-mergulho');

  const tigre = station('tubarao-tigre');
  await show(tigre);
  await tigre.locator('.st-photo-btn').click();
  await wait(900);
  await shot('3-foto');

  await open('#tubarao-branco');
  await page.locator('#btn-photo').click();
  await wait(1200);
  await shot('4-ficha');

  await open();
  await show(page.locator('#quiz'), 'start');
  // Responde certo, para a captura mostrar a explicação de uma resposta acertada.
  const right = await page.evaluate(() => QUIZ.find((x) => x.q === document.getElementById('quiz-q').textContent).v);
  await page.locator(right ? '#quiz-true' : '#quiz-false').click();
  await wait(500);
  await below(page.locator('.floor h2').first());
  await shot('5-quiz');

  await below(page.locator('h2:has-text("Do mais pequeno")'));
  await shot('6-tamanhos');
  await ctx.close();

  const b64 = async (f) => (await readFile(new URL('../' + f, import.meta.url))).toString('base64');
  const photos = ['Great_White_Shark', 'Great_Hammerhead_Shark', 'Whale_Shark'];
  const imgs = await Promise.all(photos.map(async (p) => `data:image/webp;base64,${await b64(`img/photos/${p}.webp`)}`));
  const p2 = await browser.newPage({ viewport: { width: 1024, height: 500 } });
  await p2.setContent(`<style>
    body{margin:0;height:500px;overflow:hidden;background:linear-gradient(180deg,#1aa3cf 0%,#0a5a80 50%,#073650 100%);font-family:Avenir,Helvetica,Arial,sans-serif;color:#fff;position:relative}
    .t{position:absolute;left:64px;top:50%;transform:translateY(-50%);max-width:430px}
    b{display:block;font-size:84px;line-height:1;letter-spacing:-2px}
    span{display:block;margin-top:16px;font-size:31px;font-weight:700;line-height:1.15}
    small{display:block;margin-top:12px;font-size:22px;color:#cdeaf4}
    img{position:absolute;object-fit:cover;border-radius:28px;box-shadow:0 30px 60px -20px rgba(0,0,0,.55)}
    .a{width:330px;height:240px;right:150px;top:40px}
    .b{width:250px;height:180px;right:40px;top:255px}
    .c{width:190px;height:140px;right:300px;top:315px}
  </style><div class="t"><b>Tutubarões</b><span>Mergulha com 30 tubarões.</span><small>Da superfície até ao fundo do mar, com fotos, curiosidades e um quiz.</small></div>
  <img class="a" src="${imgs[0]}"><img class="c" src="${imgs[1]}"><img class="b" src="${imgs[2]}">`);
  await wait(300);
  await p2.screenshot({ path: path.join(out, 'imagem-larga.png') });
  await p2.close();
} finally {
  await browser.close();
}
