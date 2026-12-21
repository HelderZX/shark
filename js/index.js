const IUCN = {
    LC: "Pouco preocupante",
    NT: "Quase ameaçado",
    VU: "Vulnerável",
    EN: "Em perigo",
    CR: "Criticamente em perigo",
};
const PERSON = 1.7; // metros, para a comparação de tamanho
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

const $ = (id) => document.getElementById(id);
const byId = Object.fromEntries(SHARKS.map((s) => [s.id, s]));
const metres = (n) => n.toLocaleString("pt-PT") + " m";
const length = (m) => (m < 1 ? Math.round(m * 100) + " cm" : metres(m));
// Endereço completo: um endereço relativo numa variável de CSS seria lido a partir da pasta css/.
const maskUrl = (src) => 'url("' + new URL(src, location.href).href + '")';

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

// Números que contam até ao valor, como num mostrador.
function countUp(el, to, format, from = 0) {
    if (reduceMotion.matches) {
        el.textContent = format(to);
        return;
    }
    const start = performance.now();
    const duration = 900;
    const step = (now) => {
        const t = Math.min(1, (now - start) / duration);
        const eased = 1 - (1 - t) ** 3;
        el.textContent = format(from + (to - from) * eased, t === 1);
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

    const pills = [];
    if (shark.portugal) pills.push(["pt", "Visto em Portugal"]);
    if (shark.uicn) pills.push(["iucn-" + shark.uicn, "UICN: " + IUCN[shark.uicn]]);
    pills.push(["", shark.habitat]);
    $("shark-pills").replaceChildren(
        ...pills.map(([cls, text], i) => {
            const li = document.createElement("li");
            if (cls) li.className = cls;
            li.style.setProperty("--i", i);
            li.textContent = text;
            return li;
        })
    );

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

    $("track").replaceChildren(
        ...shark.curiosidades.map((text) => {
            const p = document.createElement("p");
            p.textContent = text;
            return p;
        })
    );
    $("track").scrollLeft = 0;
    updateCounter(false);

    for (const a of document.querySelectorAll(".all-list a")) {
        a.setAttribute("aria-current", a.dataset.id === shark.id ? "true" : "false");
    }
}

// Troca de tubarão: o atual sai a nadar, o novo entra (sem animação se o sistema pedir menos movimento).
function show(shark, animate) {
    const card = $("card");
    if (!animate || !current || reduceMotion.matches) {
        render(shark);
        return;
    }
    if (window.scrollY > 0) window.scrollTo({ top: 0, behavior: "smooth" });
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

// Cada tubarão tem endereço próprio (…/#tintureira); sem endereço, abre um ao acaso.
function fromHash(animate) {
    let id = decodeURIComponent(location.hash.slice(1));
    if (!byId[id]) {
        id = nextRandom();
        history.replaceState(null, "", "#" + id);
    }
    show(byId[id], animate);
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
    return Math.round(track.scrollLeft / track.clientWidth);
}

let shown = -1;
function updateCounter(tick = true) {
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

// Onda que sai do ponto onde se carrega, em todos os botões.
document.addEventListener("pointerdown", (e) => {
    const button = e.target.closest(".btn");
    if (!button || button.disabled || reduceMotion.matches) return;
    const rect = button.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height) * 2;
    const ripple = document.createElement("span");
    ripple.className = "ripple";
    ripple.style.width = ripple.style.height = size + "px";
    ripple.style.left = e.clientX - rect.left - size / 2 + "px";
    ripple.style.top = e.clientY - rect.top - size / 2 + "px";
    button.append(ripple);
    ripple.addEventListener("animationend", () => ripple.remove());
});

// Bolhas a subir no fundo.
{
    const bubbles = $("bubbles");
    for (let i = 0; i < 14; i++) {
        const b = document.createElement("span");
        const size = 4 + Math.random() * 12;
        b.style.width = b.style.height = size + "px";
        b.style.left = Math.random() * 100 + "%";
        b.style.animationDuration = 10 + Math.random() * 14 + "s";
        b.style.animationDelay = -Math.random() * 24 + "s";
        bubbles.append(b);
    }
}

// Lista de todos os tubarões
$("all-list").replaceChildren(
    ...SHARKS.map((s, n) => {
        const li = document.createElement("li");
        li.style.setProperty("--i", n);
        const a = document.createElement("a");
        a.href = "#" + s.id;
        a.dataset.id = s.id;
        const icon = document.createElement("i");
        icon.style.setProperty("--src", maskUrl(s.desenho));
        const span = document.createElement("span");
        span.textContent = s.nome;
        a.append(icon, span);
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

$("btn-all").addEventListener("click", () => $("all").showModal());
$("btn-close").addEventListener("click", closeList);
$("all").addEventListener("click", (e) => {
    if (e.target === $("all")) closeList();
});
$("all").addEventListener("cancel", (e) => {
    e.preventDefault();
    closeList();
});

$("btn-random").addEventListener("click", goRandom);
$("btn-random-m").addEventListener("click", goRandom);
$("btn-photo").addEventListener("click", () => showPhoto(!$("frame").classList.contains("photo")));
$("btn-prev").addEventListener("click", () => goTo(index() - 1));
$("btn-next").addEventListener("click", () => goTo(index() + 1));

let scrollTimer;
$("track").addEventListener("scroll", () => {
    clearTimeout(scrollTimer);
    scrollTimer = setTimeout(updateCounter, 60);
});
window.addEventListener("resize", () => goTo(index()));

document.addEventListener("keydown", (e) => {
    if ($("all").open || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === "ArrowRight") {
        e.preventDefault();
        goTo(index() + 1);
    } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        goTo(index() - 1);
    }
});

window.addEventListener("hashchange", () => fromHash(true));
fromHash(false);
