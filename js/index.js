const IUCN = {
    LC: "Pouco preocupante",
    NT: "Quase ameaçado",
    VU: "Vulnerável",
    EN: "Em perigo",
    CR: "Criticamente em perigo",
};
const PERSON = 1.7; // metros, para a comparação de tamanho
const PERSON_RATIO = 0.8; // largura / altura de img/pessoa.svg
const GLOW = ["tubarao-lanterna-anao", "tubarao-charuto", "lixinha-da-fundura"]; // tubarões que produzem luz própria
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
};
const byId = Object.fromEntries(SHARKS.map((s) => [s.id, s]));
const DIVE = [...SHARKS].sort((a, b) => a.mergulho - b.mergulho);
const metres = (n) => n.toLocaleString("pt-PT") + " m";
const length = (m) => (m < 1 ? Math.round(m * 100) + " cm" : metres(m));
// Endereço completo: um endereço relativo numa variável de CSS seria lido a partir da pasta css/.
const maskUrl = (src) => 'url("' + new URL(src, location.href).href + '")';
// Nas listas o contorno é fino demais para se ver: usa-se a silhueta cheia.
const solid = (shark) => maskUrl(shark.desenho.replace("img/sharks/", "img/sharks/cheios/"));
const TITLE = document.title;
// Sem o prefixo comum ("Tubarão-", "Tubarão-de-"), para o nome caber numa linha na régua e nos botões da ficha.
const shortName = (shark) => {
    const short = shark.nome.replace(/^Tubarão-(d[ae]-)?/, "").replace(/-/g, " ");
    return short[0].toUpperCase() + short.slice(1);
};
const plain = (text) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/-/g, " ").toLowerCase();
const roundDepth = (d) => (d < 50 ? Math.round(d) : d < 300 ? Math.round(d / 5) * 5 : Math.round(d / 10) * 10);

let current = null;
let deck = [];
let swapping = false;

// Baralho para "Surpreende-me": percorre todos os tubarões ao acaso antes de repetir.
function nextRandom() {
    if (!deck.length) {
        deck = SHARKS.map((s) => s.id).filter((id) => id !== current?.id);
        for (let i = deck.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [deck[i], deck[j]] = [deck[j], deck[i]];
        }
    }
    return deck.pop();
}

const creditText = (c) => "Foto: " + c.autor + " · " + c.licenca;

function pillsFor(shark, inSheet) {
    const pills = [];
    if (shark.portugal) pills.push(["pt", "Visto em Portugal"]);
    // Na ficha o risco tem um quadro próprio, com a explicação de quem o avalia.
    if (shark.uicn && !inSheet) pills.push(["iucn-" + shark.uicn, "Risco de extinção: " + IUCN[shark.uicn].toLowerCase()]);
    if (inSheet) pills.push(["", shark.habitat]);
    return pills.map(([cls, text], i) => {
        const li = el("li", cls, text);
        li.style.setProperty("--i", i);
        return li;
    });
}

/* ---------- Comparador de tamanhos ---------- */

// Todos à mesma escala: o maior ocupa a largura toda, uma pessoa entra na fila como referência.
function buildSizes() {
    const max = Math.max(...SHARKS.map((s) => s.tamanho));
    const rows = [...SHARKS, { pessoa: true, tamanho: PERSON, nome: "Uma pessoa" }].sort((a, b) => a.tamanho - b.tamanho);
    $("sizes").replaceChildren(
        ...rows.map((s, i) => {
            const li = el("li", s.pessoa ? "person" : "");
            li.style.setProperty("--w", (((s.pessoa ? PERSON * PERSON_RATIO : s.tamanho) / max) * 100).toFixed(2) + "%");
            li.style.setProperty("--i", i);
            const label = s.pessoa ? el("span", "size-name", s.nome) : el("a", "size-name", s.nome);
            if (!s.pessoa) label.href = "#" + s.id;
            const lane = el("span", "size-lane");
            const fig = el("i", "size-fig");
            fig.style.setProperty("--src", s.pessoa ? maskUrl("img/pessoa.svg") : solid(s));
            lane.append(fig, el("b", "", length(s.tamanho).replace(".", ",")));
            li.append(label, lane);
            return li;
        })
    );
    const list = $("sizes");
    if (reduceMotion.matches || !("IntersectionObserver" in window)) return list.classList.add("in");
    new IntersectionObserver((entries, obs) => {
        if (entries[0].isIntersecting) {
            list.classList.add("in");
            obs.disconnect();
        }
    }, { threshold: 0.15 }).observe(list);
}

/* ---------- Quiz ---------- */

const QUIZ = [
    { q: "O tubarão-baleia caça focas.", v: false, e: "Filtra plâncton, ovas e peixes pequenos. O maior peixe do mundo come das coisas mais pequenas do mar.", id: "tubarao-baleia" },
    { q: "Há tubarões nos oceanos há mais tempo do que há árvores em terra.", v: true, e: "Os primeiros tubarões surgiram há mais de 420 milhões de anos; as primeiras árvores, só há uns 385 milhões." },
    { q: "A maioria dos tubarões põe ovos.", v: false, e: "Cerca de 60% dão à luz crias vivas. Os que põem ovos, como a pata-roxa, deixam-nos numa cápsula presa às algas.", id: "pata-roxa" },
    { q: "Alguns tubarões produzem a sua própria luz.", v: true, e: "O tubarão-lanterna-anão, a lixinha-da-fundura e o tubarão-charuto brilham na barriga para não fazerem sombra vistos de baixo.", id: "tubarao-lanterna-anao" },
    { q: "O tubarão-da-gronelândia pode viver mais de 300 anos.", v: true, e: "A datação do cristalino dos olhos deu ao maior exemplar uns 392 anos (entre 272 e 512): o vertebrado mais longevo que se conhece.", id: "tubarao-da-gronelandia" },
    { q: "O tubarão-touro só vive no mar.", v: false, e: "Aguenta água doce: já foi apanhado a uns 4000 km do mar no Amazonas e a mais de 1000 km no Mississípi.", id: "tubarao-touro" },
    { q: "Já se mediu um anequim a nadar a 70 km/h.", v: false, e: "É o número que mais se repete, mas nunca foi medido. Com sensores, o recorde ronda os 18 km/h em arranques curtos. Mesmo assim, salta vários metros fora de água.", id: "tubarao-anequim" },
    { q: "Os tubarões têm ossos.", v: false, e: "O esqueleto é todo de cartilagem, mais leve e flexível do que o osso." },
    { q: "Ao largo dos Açores há uma maternidade de tintureiras.", v: true, e: "Os juvenis passam ali os primeiros anos, e os adultos voltam, provavelmente para acasalar e parir: é uma maternidade no meio do Atlântico Norte.", id: "tintureira" },
    { q: "O tubarão-charuto alimenta-se sobretudo de carcaças.", v: false, e: "Morde animais vivos muito maiores do que ele, de atuns a golfinhos, e arranca-lhes um pedaço redondo de carne.", id: "tubarao-charuto" },
    { q: "Há um tubarão que come ervas marinhas.", v: true, e: "O tubarão-cabeça-de-pá digere ervas marinhas, que chegam a ser mais de metade do que come.", id: "tubarao-cabeca-de-pa" },
    { q: "O tubarão-anjo é uma raia.", v: false, e: "Parece achatado como uma raia, mas é um tubarão: as fendas das guelras ficam nos lados da cabeça, não por baixo.", id: "tubarao-anjo" },
    { q: "O tubarão-lixa tem de nadar sempre para respirar.", v: false, e: "Bombeia água pelas guelras e passa o dia parado no fundo, muitas vezes em grupo.", id: "tubarao-lixa" },
    { q: "No útero da mangona, as crias comem os irmãos.", v: true, e: "O primeiro embrião a crescer come os outros: de cada lado do útero nasce só um.", id: "mangona" },
    { q: "O tubarão-boca-grande é conhecido desde a Antiguidade.", v: false, e: "Só foi descoberto em 1976, enrolado na âncora flutuante de um navio da Marinha americana ao largo do Havai.", id: "tubarao-boca-grande" },
    { q: "Nas tintureiras, a pele das fêmeas é mais fina do que a dos machos.", v: false, e: "É mais grossa, no dorso até três vezes mais: os machos mordem-nas durante o acasalamento.", id: "tintureira" },
].filter((item) => !item.id || byId[item.id]);
const QUIZ_LEN = 5;
const quiz = { items: [], at: 0, score: 0 };

function startQuiz() {
    quiz.items = [...QUIZ].sort(() => Math.random() - 0.5).slice(0, QUIZ_LEN);
    quiz.at = 0;
    quiz.score = 0;
    $("quiz-dots").replaceChildren(...quiz.items.map(() => el("i")));
    $("quiz").classList.remove("done");
    showQuestion();
}

function showQuestion() {
    const item = quiz.items[quiz.at];
    const box = $("quiz");
    box.classList.remove("right", "wrong");
    $("quiz-count").textContent = quiz.at + 1 + " de " + quiz.items.length;
    $("quiz-q").textContent = item.q;
    $("quiz-answers").hidden = false;
    for (const b of $("quiz-answers").children) {
        b.disabled = false;
        b.classList.remove("picked");
    }
    $("quiz-result").hidden = true;
    $("quiz-dots").children[quiz.at].classList.add("now");
    box.classList.remove("swap");
    void box.offsetWidth;
    box.classList.add("swap");
}

function answer(value, button) {
    const item = quiz.items[quiz.at];
    const right = value === item.v;
    if (right) quiz.score++;
    for (const b of $("quiz-answers").children) b.disabled = true;
    button.classList.add("picked");
    const box = $("quiz");
    box.classList.add(right ? "right" : "wrong");
    const dot = $("quiz-dots").children[quiz.at];
    dot.classList.remove("now");
    dot.classList.add(right ? "ok" : "no");
    $("quiz-explain").replaceChildren(
        el("b", "", (right ? "Certo. " : "Não. ") + (item.v ? "É verdade." : "É falso.")),
        " " + item.e
    );
    const link = $("quiz-link");
    link.hidden = !item.id;
    if (item.id) {
        link.href = "#" + item.id;
        link.textContent = "Ver a ficha: " + byId[item.id].nome;
    }
    $("quiz-next").textContent = quiz.at + 1 < quiz.items.length ? "Próxima" : "Ver resultado";
    $("quiz-result").hidden = false;
}

function nextQuestion() {
    if (quiz.at + 1 < quiz.items.length) {
        quiz.at++;
        return showQuestion();
    }
    const box = $("quiz");
    box.classList.remove("right", "wrong");
    box.classList.add("done");
    const n = quiz.items.length;
    $("quiz-count").textContent = "Resultado";
    $("quiz-q").textContent = quiz.score + " em " + n + (quiz.score === n ? ". Sabes tudo de tubarões." : quiz.score >= n - 2 ? ". Nada mal." : ". O mar ainda tem segredos para ti.");
    $("quiz-answers").hidden = true;
    $("quiz-explain").textContent = "Há " + QUIZ.length + " perguntas ao todo: cada jogo tira " + n + " ao acaso.";
    $("quiz-link").hidden = true;
    $("quiz-next").textContent = "Jogar outra vez";
    box.classList.remove("swap");
    void box.offsetWidth;
    box.classList.add("swap");
}

/* ---------- Mergulho ---------- */

const stationEls = [];
const anchors = []; // elementos com profundidade conhecida, para o medidor

function buildDive() {
    const box = $("stations");
    let prev = 0;
    let side = 0;
    for (const shark of DIVE) {
        for (const zone of ZONES) {
            if (zone.profundidade > prev && zone.profundidade <= shark.mergulho) {
                const band = el("div", "band zone hidden");
                band.append(el("div", "line", metres(zone.profundidade)), el("h2", "", zone.nome), el("p", "", zone.texto));
                band.dataset.depth = zone.profundidade;
                box.append(band);
                anchors.push(band);
            }
        }

        const station = el("section", "station hidden" + (GLOW.includes(shark.id) ? " glow" : ""));
        station.dataset.depth = shark.mergulho;
        station.dataset.id = shark.id;
        station.id = "no-" + shark.id;

        const art = el("a", "st-art");
        art.href = "#" + shark.id;
        art.setAttribute("aria-label", "Abrir a ficha: " + shark.nome);
        const drawing = el("div", "drawing");
        drawing.style.setProperty("--src", maskUrl(shark.desenho));
        // Desenho maior para os tubarões maiores (escala logarítmica, do lanterna ao tubarão-baleia).
        const w = 34 + 62 * (Math.log(shark.tamanho / 0.2) / Math.log(18 / 0.2));
        drawing.style.setProperty("--w", w.toFixed(1) + "%");
        drawing.style.animationDelay = -side * 1.7 + "s";
        art.append(drawing);

        const text = el("div", "st-text");
        const [min, max] = shark.profundidade;
        text.append(el("span", "st-depth", "Cerca de " + metres(shark.mergulho) + " · vive entre " + min.toLocaleString("pt-PT") + " e " + metres(max)));
        const h2 = el("h2");
        const link = el("a", "", shark.nome);
        link.href = "#" + shark.id;
        h2.append(link);
        text.append(h2, el("p", "", shark.curiosidades[0]));
        const pills = el("ul", "pills");
        pills.append(...pillsFor(shark, false));
        if (pills.children.length) text.append(pills);
        const open = el("a", "btn ghost", "Abrir a ficha");
        open.href = "#" + shark.id;
        text.append(open);

        // Fotografia no próprio mergulho, sem abrir a ficha
        const media = el("div", "st-media");
        media.append(art);
        if (shark.foto) {
            const photo = el("img", "st-photo");
            photo.src = shark.foto;
            photo.alt = "Fotografia: " + shark.nome;
            photo.loading = "lazy";
            photo.decoding = "async";
            const btn = el("button", "btn st-photo-btn", "Ver foto");
            btn.type = "button";
            btn.setAttribute("aria-pressed", "false");
            btn.addEventListener("click", () => {
                const on = media.classList.toggle("photo");
                btn.textContent = on ? "Ver desenho" : "Ver foto";
                btn.setAttribute("aria-pressed", String(on));
            });
            media.append(photo, btn);
            if (shark.credito) {
                const credit = el("a", "st-credit", creditText(shark.credito));
                credit.href = shark.credito.fonte;
                credit.target = "_blank";
                credit.rel = "noopener";
                media.append(credit);
            }
        }

        station.append(media, text);
        box.append(station);
        stationEls.push(station);
        anchors.push(station);

        for (const fact of FACTS.filter((f) => f.depois === shark.id)) {
            const band = el("div", "band fact hidden");
            band.append(el("span", "", "Sabias que"), el("b", "", fact.numero), el("p", "", fact.texto));
            box.append(band);
        }
        prev = shark.mergulho;
        side++;
    }

    // Lista no fundo e régua de profundidade
    $("floor-list").replaceChildren(
        ...DIVE.map((s) => {
            const li = el("li");
            const a = el("a");
            a.href = "#" + s.id;
            const icon = el("i");
            icon.style.setProperty("--src", solid(s));
            const span = el("span", "", s.nome);
            span.append(el("small", "", "cerca de " + metres(s.mergulho)));
            a.append(icon, span);
            li.append(a);
            return li;
        })
    );
    $("rail-list").replaceChildren(
        ...DIVE.map((s, i) => {
            const li = el("li");
            const b = el("button");
            b.type = "button";
            b.title = s.nome;
            b.append(el("span", "", shortName(s)), el("small", "", metres(s.mergulho)));
            b.addEventListener("click", () => scrollToStation(stationEls[i]));
            li.append(b);
            return li;
        })
    );

    // Cada tubarão, faixa e marco entra ao aparecer no ecrã.
    const reveal = new IntersectionObserver(
        (entries) => {
            for (const entry of entries) {
                if (entry.isIntersecting) {
                    entry.target.classList.remove("hidden");
                    reveal.unobserve(entry.target);
                }
            }
        },
        { threshold: 0.2 }
    );
    for (const node of box.querySelectorAll(".hidden")) {
        if (reduceMotion.matches) node.classList.remove("hidden");
        else reveal.observe(node);
    }
}

function scrollToStation(node, instant) {
    if (!node) return;
    const top = node.getBoundingClientRect().top + window.scrollY - (innerHeight - node.offsetHeight) / 2;
    window.scrollTo({ top: Math.max(0, top), behavior: instant || reduceMotion.matches ? "auto" : "smooth" });
}

// Profundidade no centro do ecrã: interpolada entre os elementos com profundidade conhecida.
function depthAtCenter() {
    const center = innerHeight / 2;
    let prevY = $("dive").getBoundingClientRect().top + innerHeight * 0.4;
    let prevD = 0;
    for (const node of anchors) {
        const r = node.getBoundingClientRect();
        const y = r.top + r.height / 2;
        const d = Number(node.dataset.depth);
        if (y >= center) {
            if (y === prevY) return d;
            const t = Math.max(0, Math.min(1, (center - prevY) / (y - prevY)));
            return prevD + (d - prevD) * t;
        }
        prevY = y;
        prevD = d;
    }
    return prevD;
}

let lastDepthText = "";
let activeIndex = -1;
function onScroll() {
    const depth = depthAtCenter();
    const text = metres(roundDepth(depth));
    if (text !== lastDepthText) {
        $("depth-now").textContent = text;
        $("rail-depth").textContent = text;
        lastDepthText = text;
    }
    // Mais escuro e sem raios de sol à medida que se desce.
    const p = Math.log10(1 + depth) / Math.log10(1001);
    $("night").style.opacity = Math.min(0.92, p * 0.95).toFixed(3);
    $("rays").style.opacity = Math.max(0, 1 - p * 1.6).toFixed(3);
    $("bottom-bar").classList.toggle("away-from-top", window.scrollY > innerHeight * 0.8);
    $("bottom-bar").classList.toggle("at-floor", document.querySelector(".floor").getBoundingClientRect().top < innerHeight / 2);

    // Tubarão atual na régua.
    const center = innerHeight / 2;
    let index = -1;
    stationEls.forEach((s, i) => {
        if (s.getBoundingClientRect().top < center) index = i;
    });
    if (index !== activeIndex) {
        const list = $("rail-list");
        [...list.children].forEach((li, i) => li.classList.toggle("on", i === index));
        activeIndex = index;
        // A régua não cabe toda no ecrã: desliza para manter o tubarão atual à vista.
        const on = list.children[Math.max(0, index)];
        if (on && list.scrollHeight > list.clientHeight) {
            list.scrollTo({ top: on.offsetTop - list.clientHeight / 2, behavior: reduceMotion.matches ? "auto" : "smooth" });
        }
    }
}

let ticking = false;
window.addEventListener(
    "scroll",
    () => {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(() => {
            onScroll();
            ticking = false;
        });
    },
    { passive: true }
);
window.addEventListener("resize", onScroll);

function goDeeper() {
    const center = innerHeight / 2 + 10;
    const next = stationEls.find((s) => s.getBoundingClientRect().top + s.offsetHeight / 2 > center + 40);
    if (next) scrollToStation(next);
    else document.querySelector(".floor").scrollIntoView({ behavior: reduceMotion.matches ? "auto" : "smooth" });
}

/* ---------- Ficha ---------- */

// Números que contam até ao valor, como num mostrador.
function countUp(node, to, format, from = 0) {
    if (reduceMotion.matches) {
        node.textContent = format(to, true);
        return;
    }
    const start = performance.now();
    const duration = 900;
    const step = (now) => {
        const t = Math.min(1, (now - start) / duration);
        const eased = 1 - (1 - t) ** 3;
        node.textContent = format(from + (to - from) * eased, t === 1);
        if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
}

// O comprimento dito em pessoas.
function inPeople(size) {
    const r = size / PERSON;
    if (r < 0.2) return "Cabe na palma da mão";
    if (r < 0.4) return "Cerca de um terço de uma pessoa";
    if (r < 0.55) return "Cerca de metade de uma pessoa";
    if (r < 0.85) return "Menor do que uma pessoa";
    if (r < 1.15) return "Do tamanho de uma pessoa";
    if (r < 1.3) return "Um pouco maior do que uma pessoa";
    if (r < 1.65) return "Vez e meia uma pessoa";
    const n = r > 5 ? Math.round(r) : Math.round(r * 2) / 2;
    return "O comprimento de " + Math.floor(n) + " pessoas" + (n % 1 ? " e meia" : "");
}

function render(shark) {
    current = shark;
    deck = deck.filter((id) => id !== shark.id);
    document.title = shark.nome + " · Tutubarões";

    $("shark-name").textContent = shark.nome;
    $("shark-sci").textContent = shark.cientifico;
    const names = [["No Brasil", shark.brasil.join(", ")], ["Em inglês", shark.ingles]].filter(([, text]) => text);
    $("shark-names").replaceChildren(...names.flatMap(([where, text]) => [el("dt", "", where), el("dd", "", text)]));
    $("shark-note").textContent = shark.avisoNome ?? "";
    $("shark-note").hidden = !shark.avisoNome;
    $("shark-pills").replaceChildren(...pillsFor(shark, true));
    $("sheet-depth").textContent = "Cerca de " + metres(shark.mergulho) + " de profundidade";

    // Tamanho e profundidade contam a partir de zero.
    const size = shark.tamanho;
    countUp($("shark-size"), size, (v, end) =>
        end ? length(size) : size < 1 ? Math.round(v * 100) + " cm" : metres(Math.round(v * 10) / 10)
    );
    const [min, max] = shark.profundidade;
    countUp($("shark-depth"), max, (v, end) =>
        min.toLocaleString("pt-PT") + "–" + metres(end ? max : Math.round(v / 10) * 10)
    );

    $("risk").hidden = !shark.uicn;
    $("shark-risk").textContent = IUCN[shark.uicn] ?? "";
    $("shark-risk").className = "iucn-" + shark.uicn;

    // Pessoa de pé e tubarão à mesma escala. A linha encolhe nos tubarões pequenos, para a pessoa não ficar enorme.
    const personWidth = PERSON * PERSON_RATIO;
    const total = (personWidth + size) * 1.05; // 5% de espaço entre os dois
    $("scale-text").textContent = inPeople(size);
    $("scale-row").style.maxWidth = total * 85 + "px";
    $("scale-shark").src = shark.desenho.replace("img/sharks/", "img/sharks/cheios/");
    $("scale-shark").style.width = (size / total) * 100 + "%";
    $("scale-person").style.width = (personWidth / total) * 100 + "%";

    const drawing = $("shark-drawing");
    drawing.style.setProperty("--src", maskUrl(shark.desenho));
    drawing.setAttribute("aria-label", "Desenho do contorno: " + shark.nome);
    const photo = $("shark-photo");
    photo.removeAttribute("src");
    photo.alt = "Fotografia: " + shark.nome;
    showPhoto(false, true);
    $("btn-photo").hidden = !shark.foto;

    $("track").replaceChildren(...shark.curiosidades.map((text) => el("p", "", text)));
    $("track").scrollLeft = 0;
    updateCounter(false);

    // Anterior e seguinte, pela ordem do mergulho.
    const at = DIVE.indexOf(shark);
    for (const [id, other] of [["go-prev", DIVE[at - 1]], ["go-next", DIVE[at + 1]]]) {
        const link = $(id);
        link.classList.toggle("none", !other);
        if (!other) continue;
        link.href = "#" + other.id;
        link.title = other.nome;
        link.querySelector("b").textContent = shortName(other);
    }

    for (const a of document.querySelectorAll(".all-list a")) {
        a.setAttribute("aria-current", a.dataset.id === shark.id ? "true" : "false");
    }
}

// Troca de tubarão dentro da ficha: o atual sai a nadar, o novo entra.
function show(shark) {
    const card = $("card");
    if (reduceMotion.matches) {
        render(shark);
        return;
    }
    const sheet = $("sheet");
    if (sheet.scrollTop > 0) sheet.scrollTo({ top: 0, behavior: "smooth" });
    swapping = true;
    card.classList.remove("in");
    card.classList.add("out");
    setTimeout(() => {
        render(shark);
        card.classList.remove("out");
        void card.offsetWidth; // recomeça as animações de entrada
        card.classList.add("in");
        setTimeout(() => {
            card.classList.remove("in");
            swapping = false;
        }, 800);
    }, 280);
}

let returnFocus = null;
// Tubarão aberto pela lista, ao acaso ou por endereço direto: ao fechar a ficha, o mergulho fica nele.
// Aberto a partir do quiz ou dos tamanhos, fica-se onde se estava.
let landing = null;
let byKeyboard = false;
document.addEventListener("keydown", () => (byKeyboard = true), true);
document.addEventListener("pointerdown", () => (byKeyboard = false), true);
function land() {
    const node = landing && $("no-" + landing);
    landing = null;
    if (!node) return;
    node.classList.remove("hidden");
    scrollToStation(node, true);
    returnFocus = byKeyboard ? node.querySelector("h2 a") : null;
}

function openSheet(shark) {
    const sheet = $("sheet");
    if (!sheet.hidden && !sheet.classList.contains("closing")) {
        if (shark !== current) show(shark);
        return;
    }
    returnFocus = document.activeElement;
    sheet.classList.remove("closing");
    document.querySelector(".scrim")?.remove();
    // Mostrar antes de preencher: com a ficha escondida, o browser ignora a volta à primeira curiosidade.
    sheet.hidden = false;
    render(shark);
    sheet.scrollTop = 0;
    document.body.classList.add("locked");
    $("rail").classList.add("away");
    const scrim = el("div", "scrim");
    scrim.addEventListener("click", backToDive);
    document.body.append(scrim);
    if (!reduceMotion.matches) {
        sheet.classList.add("opening");
        sheet.addEventListener("animationend", () => sheet.classList.remove("opening"), { once: true });
    }
    $("btn-back").focus({ preventScroll: true });
}

function closeSheet() {
    const sheet = $("sheet");
    if (sheet.hidden) return;
    document.title = TITLE;
    land();
    const done = () => {
        sheet.hidden = true;
        sheet.classList.remove("closing");
        document.querySelector(".scrim")?.remove();
        document.body.classList.remove("locked");
        $("rail").classList.remove("away");
        if (returnFocus && document.contains(returnFocus)) returnFocus.focus({ preventScroll: true });
        onScroll();
    };
    if (reduceMotion.matches) {
        done();
        return;
    }
    sheet.classList.add("closing");
    document.querySelector(".scrim")?.classList.add("closing");
    setTimeout(done, 280);
}

// "Voltar ao mergulho": tira o tubarão do endereço sem acrescentar um passo ao histórico.
function backToDive() {
    history.replaceState(null, "", location.pathname + location.search);
    route();
}

// Endereços: …/#tintureira abre a ficha por cima do mergulho; sem endereço, só o mergulho.
function route() {
    const id = decodeURIComponent(location.hash.slice(1));
    if (byId[id]) openSheet(byId[id]);
    else closeSheet();
}

function goRandom() {
    if (swapping) return;
    landing = nextRandom();
    location.hash = landing;
}

// Fotografia: abre num círculo a partir do botão; só é carregada quando se pede.
function showPhoto(on, instant) {
    const frame = $("frame");
    const photo = $("shark-photo");
    const button = $("btn-photo");
    if (on && !photo.getAttribute("src")) photo.src = current.foto;
    if (instant) {
        photo.style.transition = "none";
        frame.classList.toggle("photo", on);
        void photo.offsetWidth;
        photo.style.transition = "";
    } else {
        frame.classList.toggle("photo", on);
    }
    button.textContent = on ? "Ver desenho" : "Ver foto";
    button.setAttribute("aria-pressed", String(on));
    const credit = $("shark-credit");
    credit.hidden = !(on && current.credito);
    if (current.credito) {
        credit.textContent = creditText(current.credito);
        credit.href = current.credito.fonte;
    }
}

// Curiosidades
function index() {
    const track = $("track");
    return Math.round(track.scrollLeft / track.clientWidth) || 0;
}

let shown = -1;
function updateCounter(tick = true) {
    if (!current) return;
    const i = index();
    const total = current.curiosidades.length;
    [...$("track").children].forEach((p, n) => p.classList.toggle("on", n === i));
    $("btn-prev").disabled = i === 0;
    $("btn-next").disabled = i === total - 1;
    const counter = $("counter");
    counter.textContent = "Curiosidade " + (i + 1) + " de " + total;
    if (tick && i !== shown) {
        counter.classList.remove("tick");
        void counter.offsetWidth;
        counter.classList.add("tick");
    }
    shown = i;
}

function goTo(i) {
    const track = $("track");
    const total = current.curiosidades.length;
    i = Math.max(0, Math.min(total - 1, i));
    track.scrollTo({ left: i * track.clientWidth, behavior: reduceMotion.matches ? "auto" : "smooth" });
}

// Arrastar as curiosidades com o rato, como se faz com o dedo.
{
    const track = $("track");
    let startX = null;
    let startScroll = 0;
    track.addEventListener("pointerdown", (e) => {
        if (e.pointerType !== "mouse") return;
        startX = e.clientX;
        startScroll = track.scrollLeft;
        track.style.scrollSnapType = "none";
        track.style.cursor = "grabbing";
    });
    window.addEventListener("pointermove", (e) => {
        if (startX === null) return;
        track.scrollLeft = startScroll - (e.clientX - startX);
    });
    window.addEventListener("pointerup", (e) => {
        if (startX === null) return;
        const moved = e.clientX - startX;
        startX = null;
        track.style.scrollSnapType = "";
        track.style.cursor = "";
        const from = Math.round(startScroll / track.clientWidth);
        goTo(Math.abs(moved) > 40 ? from + (moved < 0 ? 1 : -1) : from);
    });
}

/* ---------- Comum ---------- */

// Onda que sai do ponto onde se carrega, em todos os botões.
document.addEventListener("pointerdown", (e) => {
    const button = e.target.closest(".btn");
    if (!button || button.disabled || reduceMotion.matches) return;
    const rect = button.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height) * 2;
    const ripple = el("span", "ripple");
    ripple.style.width = ripple.style.height = size + "px";
    ripple.style.left = e.clientX - rect.left - size / 2 + "px";
    ripple.style.top = e.clientY - rect.top - size / 2 + "px";
    button.append(ripple);
    ripple.addEventListener("animationend", () => ripple.remove());
});

// Bolhas a subir no fundo.
for (let i = 0; i < 14; i++) {
    const b = el("span");
    const size = 4 + Math.random() * 12;
    b.style.width = b.style.height = size + "px";
    b.style.left = Math.random() * 100 + "%";
    b.style.animationDuration = 10 + Math.random() * 14 + "s";
    b.style.animationDelay = -Math.random() * 24 + "s";
    $("bubbles").append(b);
}

// Lista de todos os tubarões (por ordem de profundidade)
$("all-list").replaceChildren(
    ...DIVE.map((s, n) => {
        const li = el("li");
        li.style.setProperty("--i", n);
        const a = el("a");
        a.href = "#" + s.id;
        a.dataset.id = s.id;
        const icon = el("i");
        icon.style.setProperty("--src", solid(s));
        const span = el("span", "", s.nome);
        span.append(el("small", "", "cerca de " + metres(s.mergulho)));
        a.append(icon, span);
        a.addEventListener("click", () => {
            landing = s.id;
            closeList();
        });
        li.append(a);
        return li;
    })
);

function closeList() {
    const dialog = $("all");
    if (!dialog.open || dialog.classList.contains("closing")) return;
    if (reduceMotion.matches) {
        dialog.close();
        return;
    }
    dialog.classList.add("closing");
    setTimeout(() => {
        dialog.classList.remove("closing");
        dialog.close();
    }, 200);
}

// Procura sem acentos nem hífenes, somada aos filtros ligados.
const FILTERS = {
    portugal: (s) => s.portugal,
    perigo: (s) => s.uicn === "EN" || s.uicn === "CR",
    fundo: (s) => s.mergulho >= 200,
};
function filterList() {
    const words = plain($("all-search").value).split(" ").filter(Boolean);
    const active = [...$("all-filters").children].filter((b) => b.getAttribute("aria-pressed") === "true").map((b) => FILTERS[b.dataset.filter]);
    let count = 0;
    for (const a of $("all-list").querySelectorAll("a")) {
        const shark = byId[a.dataset.id];
        const matches = (name) => words.every((w) => plain(name).includes(w));
        const here = matches(shark.nome + " " + shark.cientifico);
        const brazil = shark.brasil.find(matches);
        const english = matches(shark.ingles);
        // Encontrado por outro nome: diz qual, senão o resultado parece um engano.
        const other = here ? "" : brazil ? "No Brasil: " + brazil : english ? "Em inglês: " + shark.ingles : "";
        a.querySelector("small").textContent = other || "cerca de " + metres(shark.mergulho);
        const ok = (here || other) && active.every((f) => f(shark));
        a.parentElement.hidden = !ok;
        if (ok) count++;
    }
    $("all-list").classList.add("still");
    $("all-empty").textContent = count ? "" : "Nenhum tubarão corresponde. Tenta outro nome ou tira um filtro.";
    $("all").scrollTop = 0;
}
$("all-search").addEventListener("input", filterList);
$("all-filters").addEventListener("click", (e) => {
    const chip = e.target.closest("[data-filter]");
    if (!chip) return;
    chip.setAttribute("aria-pressed", String(chip.getAttribute("aria-pressed") !== "true"));
    filterList();
});

// Abre sempre com a lista completa. O cursor vai logo para a procura no computador ou pela lupa; senão não, para não abrir o teclado do telemóvel.
function openList(search) {
    $("all-search").value = "";
    for (const chip of $("all-filters").children) chip.setAttribute("aria-pressed", "false");
    filterList();
    $("all-list").classList.remove("still");
    $("all").showModal();
    if (search || window.matchMedia("(hover: hover)").matches) $("all-search").focus();
}

// Atalhos para o quiz e para os tamanhos, sem atravessar o mergulho todo.
for (const b of document.querySelectorAll("[data-jump]")) {
    b.addEventListener("click", () => {
        closeList();
        // A lista também se abre por cima da ficha: o quiz e os tamanhos estão no mergulho, por baixo dela.
        if (!$("sheet").hidden) {
            landing = null;
            backToDive();
        }
        const node = $(b.dataset.jump);
        window.scrollTo({ top: node.getBoundingClientRect().top + window.scrollY - 100, behavior: "auto" });
    });
}

$("btn-all").addEventListener("click", () => openList(false));
$("btn-depth").addEventListener("click", () => openList(false));
for (const b of document.querySelectorAll("[data-search]")) b.addEventListener("click", () => openList(true));
$("btn-close").addEventListener("click", closeList);
$("all").addEventListener("click", (e) => {
    if (e.target === $("all")) closeList();
});
$("all").addEventListener("cancel", (e) => {
    e.preventDefault();
    closeList();
});

for (const id of ["btn-random", "btn-random-m", "btn-random-s"]) $(id).addEventListener("click", goRandom);
$("btn-back").addEventListener("click", backToDive);
// Ao fechar, o mergulho fica no tubarão a que se chegou.
for (const id of ["go-prev", "go-next"]) $(id).addEventListener("click", () => (landing = $(id).hash.slice(1)));
$("btn-start").addEventListener("click", () => scrollToStation(stationEls[0]));
$("btn-deeper").addEventListener("click", goDeeper);
for (const id of ["btn-top", "btn-up"]) $(id).addEventListener("click", () => window.scrollTo({ top: 0, behavior: reduceMotion.matches ? "auto" : "smooth" }));
$("brand").addEventListener("click", (e) => {
    e.preventDefault();
    if (!$("sheet").hidden) backToDive();
    window.scrollTo({ top: 0, behavior: reduceMotion.matches ? "auto" : "smooth" });
});

$("quiz-true").addEventListener("click", (e) => answer(true, e.currentTarget));
$("quiz-false").addEventListener("click", (e) => answer(false, e.currentTarget));
$("quiz-next").addEventListener("click", () => ($("quiz").classList.contains("done") ? startQuiz() : nextQuestion()));
$("btn-photo").addEventListener("click", () => showPhoto(!$("frame").classList.contains("photo")));
$("btn-prev").addEventListener("click", () => goTo(index() - 1));
$("btn-next").addEventListener("click", () => goTo(index() + 1));

let scrollTimer;
$("track").addEventListener("scroll", () => {
    clearTimeout(scrollTimer);
    scrollTimer = setTimeout(updateCounter, 60);
});
window.addEventListener("resize", () => current && !$("sheet").hidden && goTo(index()));

document.addEventListener("keydown", (e) => {
    if ($("all").open || $("sheet").hidden || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === "Escape") {
        backToDive();
    } else if (e.key === "ArrowRight") {
        e.preventDefault();
        goTo(index() + 1);
    } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        goTo(index() - 1);
    }
});

window.addEventListener("hashchange", route);
for (const node of document.querySelectorAll("[data-count]")) node.textContent = SHARKS.length;
buildDive();
buildSizes();
startQuiz();
landing = decodeURIComponent(location.hash.slice(1));
route();
onScroll();
