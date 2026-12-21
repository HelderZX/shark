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

let current = null;
let deck = [];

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
        ...pills.map(([cls, text]) => {
            const li = document.createElement("li");
            if (cls) li.className = cls;
            li.textContent = text;
            return li;
        })
    );

    $("shark-size").textContent = length(shark.tamanho);
    const [min, max] = shark.profundidade;
    $("shark-depth").textContent = min.toLocaleString("pt-PT") + "–" + metres(max);

    const top = Math.max(shark.tamanho, PERSON);
    $("scale-name").textContent = shark.nome;
    $("scale-shark").style.width = (shark.tamanho / top) * 100 + "%";
    $("scale-person").style.width = (PERSON / top) * 100 + "%";

    const drawing = $("shark-drawing");
    drawing.src = shark.desenho;
    drawing.alt = "Desenho do contorno: " + shark.nome;
    const photo = $("shark-photo");
    photo.removeAttribute("src");
    photo.alt = "Fotografia: " + shark.nome;
    showPhoto(false);

    $("track").replaceChildren(
        ...shark.curiosidades.map((text) => {
            const p = document.createElement("p");
            p.textContent = text;
            return p;
        })
    );
    $("track").scrollLeft = 0;
    updateCounter();

    for (const a of document.querySelectorAll(".all-list a")) {
        a.setAttribute("aria-current", a.dataset.id === shark.id ? "true" : "false");
    }
}

// Troca de tubarão com uma saída e entrada curtas (sem animação se o sistema pedir menos movimento).
function show(shark, animate) {
    const card = $("card");
    if (!animate || !current || reduceMotion.matches) {
        render(shark);
        return;
    }
    card.classList.add("leaving");
    setTimeout(() => {
        render(shark);
        card.classList.remove("leaving");
        card.classList.add("entering");
        card.addEventListener("animationend", () => card.classList.remove("entering"), { once: true });
    }, 180);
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
    location.hash = nextRandom();
}

// Fotografia: só é carregada quando se pede para a ver.
function showPhoto(on) {
    const photo = $("shark-photo");
    const button = $("btn-photo");
    if (on && !photo.getAttribute("src")) photo.src = current.foto;
    photo.hidden = !on;
    $("shark-drawing").style.visibility = on ? "hidden" : "visible";
    button.textContent = on ? "Ver desenho" : "Ver foto";
    button.setAttribute("aria-pressed", String(on));
}

// Curiosidades
function index() {
    const track = $("track");
    return Math.round(track.scrollLeft / track.clientWidth);
}

function updateCounter() {
    const i = index();
    const total = current.curiosidades.length;
    $("counter").textContent = "Curiosidade " + (i + 1) + " de " + total;
    $("btn-prev").disabled = i === 0;
    $("btn-next").disabled = i === total - 1;
}

function goTo(i) {
    const track = $("track");
    const total = current.curiosidades.length;
    i = Math.max(0, Math.min(total - 1, i));
    track.scrollTo({ left: i * track.clientWidth, behavior: reduceMotion.matches ? "auto" : "smooth" });
}

// Lista de todos os tubarões
$("all-list").replaceChildren(
    ...SHARKS.map((s) => {
        const li = document.createElement("li");
        const a = document.createElement("a");
        a.href = "#" + s.id;
        a.dataset.id = s.id;
        const img = document.createElement("img");
        img.src = s.desenho;
        img.alt = "";
        img.loading = "lazy";
        const span = document.createElement("span");
        span.textContent = s.nome;
        a.append(img, span);
        a.addEventListener("click", () => $("all").close());
        li.append(a);
        return li;
    })
);

$("btn-all").addEventListener("click", () => $("all").showModal());
$("btn-close").addEventListener("click", () => $("all").close());
$("all").addEventListener("click", (e) => {
    if (e.target === $("all")) $("all").close();
});

$("btn-random").addEventListener("click", goRandom);
$("btn-random-m").addEventListener("click", goRandom);
$("btn-photo").addEventListener("click", () => showPhoto($("shark-photo").hidden));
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
