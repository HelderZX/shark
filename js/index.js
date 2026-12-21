const IUCN = {
    LC: "Pouco preocupante",
    NT: "Quase ameaçado",
    VU: "Vulnerável",
    EN: "Em perigo",
    CR: "Criticamente em perigo",
};
const PERSON = 1.7; // metros, para a comparação de tamanho
const GLOW = ["tubarao-lanterna-anao", "tubarao-charuto"]; // tubarões que produzem luz própria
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

function pillsFor(shark, withHabitat) {
    const pills = [];
    if (shark.portugal) pills.push(["pt", "Visto em Portugal"]);
    if (shark.uicn) pills.push(["iucn-" + shark.uicn, "UICN: " + IUCN[shark.uicn]]);
    if (withHabitat) pills.push(["", shark.habitat]);
    return pills.map(([cls, text], i) => {
        const li = el("li", cls, text);
        li.style.setProperty("--i", i);
        return li;
    });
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

        station.append(art, text);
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
            icon.style.setProperty("--src", maskUrl(s.desenho));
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
            // Na régua sai o prefixo comum ("Tubarão-", "Tubarão-de-"), para os nomes caberem numa linha.
            const short = s.nome.replace(/^Tubarão-(de-)?/, "").replace(/-/g, " ");
            b.append(el("span", "", short[0].toUpperCase() + short.slice(1)), el("small", "", metres(s.mergulho)));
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

function scrollToStation(node) {
    if (!node) return;
    const top = node.getBoundingClientRect().top + window.scrollY - (innerHeight - node.offsetHeight) / 2;
    window.scrollTo({ top: Math.max(0, top), behavior: reduceMotion.matches ? "auto" : "smooth" });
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

    // Tubarão atual na régua.
    const center = innerHeight / 2;
    let index = -1;
    stationEls.forEach((s, i) => {
        if (s.getBoundingClientRect().top < center) index = i;
    });
    if (index !== activeIndex) {
        [...$("rail-list").children].forEach((li, i) => li.classList.toggle("on", i === index));
        activeIndex = index;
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

function render(shark) {
    current = shark;
    deck = deck.filter((id) => id !== shark.id);
    document.title = shark.nome + " · Tutubarões";

    $("shark-name").textContent = shark.nome;
    $("shark-sci").textContent = shark.cientifico;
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

    // Barras de tamanho crescem a partir de zero.
    const top = Math.max(size, PERSON);
    $("scale-name").textContent = shark.nome;
    const bars = [
        [$("scale-shark"), (size / top) * 100],
        [$("scale-person"), (PERSON / top) * 100],
    ];
    for (const [bar] of bars) bar.style.width = "0";
    requestAnimationFrame(() =>
        requestAnimationFrame(() => {
            for (const [bar, w] of bars) bar.style.width = w + "%";
        })
    );

    const drawing = $("shark-drawing");
    drawing.style.setProperty("--src", maskUrl(shark.desenho));
    drawing.setAttribute("aria-label", "Desenho do contorno: " + shark.nome);
    const photo = $("shark-photo");
    photo.removeAttribute("src");
    photo.alt = "Fotografia: " + shark.nome;
    showPhoto(false, true);

    $("track").replaceChildren(...shark.curiosidades.map((text) => el("p", "", text)));
    $("track").scrollLeft = 0;
    updateCounter(false);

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
function openSheet(shark) {
    const sheet = $("sheet");
    if (!sheet.hidden && !sheet.classList.contains("closing")) {
        if (shark !== current) show(shark);
        return;
    }
    returnFocus = document.activeElement;
    sheet.classList.remove("closing");
    document.querySelector(".scrim")?.remove();
    render(shark);
    sheet.hidden = false;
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
    document.title = "Tutubarões · Mergulha com 18 tubarões";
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
    location.hash = nextRandom();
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
        icon.style.setProperty("--src", maskUrl(s.desenho));
        a.append(icon, el("span", "", s.nome));
        a.addEventListener("click", () => closeList());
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

const openList = () => $("all").showModal();
$("btn-all").addEventListener("click", openList);
$("btn-depth").addEventListener("click", openList);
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
$("btn-start").addEventListener("click", () => scrollToStation(stationEls[0]));
$("btn-deeper").addEventListener("click", goDeeper);
$("btn-top").addEventListener("click", () => window.scrollTo({ top: 0, behavior: reduceMotion.matches ? "auto" : "smooth" }));
$("brand").addEventListener("click", (e) => {
    e.preventDefault();
    if (!$("sheet").hidden) backToDive();
    window.scrollTo({ top: 0, behavior: reduceMotion.matches ? "auto" : "smooth" });
});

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
buildDive();
route();
onScroll();
