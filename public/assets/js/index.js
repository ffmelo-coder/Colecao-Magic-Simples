let cartas = [];

async function carregarCartasDaAPI() {
  try {
    mostrarLoading();

    const response = await fetch("/cartas");
    if (!response.ok) throw new Error(`Erro HTTP: ${response.status}`);
    const todas = await response.json();

    let usuario = null;
    try {
      let raw = sessionStorage.getItem("usuarioCorrente");
      if (!raw) {
        raw = localStorage.getItem("usuarioCorrente");
        if (raw) {
          sessionStorage.setItem("usuarioCorrente", raw);
        }
      }
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && (parsed.id || parsed.login)) usuario = parsed;
      }
    } catch (e) {
      usuario = null;
    }

    if (!usuario) {
      try {
        const respPublic = await fetch("/colecaoPublica");
        if (respPublic.ok) {
          const ids = await respPublic.json();
          if (Array.isArray(ids) && ids.length > 0) {
            cartas = todas.filter((c) => ids.indexOf(c.id) !== -1);
          } else {
            cartas = todas;
          }
        } else {
          cartas = todas;
        }
      } catch (e) {
        cartas = todas;
      }
    } else {
      try {
        const respPriv = await fetch(
          `/colecoesPrivadas?usuarioId=${encodeURIComponent(usuario.id)}`
        );
        if (respPriv.ok) {
          const arr = await respPriv.json();
          if (Array.isArray(arr) && arr.length > 0) {
            const entrada = arr[0];
            const cartasInfo = Array.isArray(entrada.cartas)
              ? entrada.cartas
              : [];
            const ids = cartasInfo.map((item) =>
              typeof item === "object" ? item.id : item
            );
            const idsStr = ids.map(String);

            const destaquesUsuario = Array.isArray(entrada.destaques)
              ? entrada.destaques.map(String)
              : [];

            cartas = todas.filter((c) => idsStr.indexOf(String(c.id)) !== -1);

            const cartasComData = {};
            cartasInfo.forEach((item) => {
              if (typeof item === "object" && item.id) {
                cartasComData[item.id] = item.adicionadoEm;
              }
            });

            cartas.forEach((c) => {
              c._destaqueUsuario =
                destaquesUsuario.indexOf(String(c.id)) !== -1;

              c._adicionadoEmUsuario = cartasComData[c.id];

              if (c._destaqueUsuario) {
                c._categoria = "Destaque";
              } else if (
                ids.length > 0 &&
                ids.indexOf(c.id) >= ids.length - 20
              ) {
                c._categoria = "Novas";
              } else {
                c._categoria = "Import";
              }
            });
          } else {
            cartas = [];
          }
        } else {
          cartas = [];
        }
      } catch (e) {
        cartas = [];
      }
    }
    console.log("Cartas carregadas (filtradas):", cartas);

    cartasOrdemOriginal = [...cartas];

    esconderLoading();

    return cartas;
  } catch (error) {
    console.error("Erro ao carregar cartas da API:", error);

    cartas = [];
    esconderLoading();
    mostrarErro(
      "Erro ao carregar cartas. Verifique se o servidor está rodando."
    );
    return cartas;
  }
}

async function fetchSetIcon(setCode) {
  if (!setCode) return null;
  window._setIconCache = window._setIconCache || {};
  if (window._setIconCache[setCode]) return window._setIconCache[setCode];
  try {
    const res = await fetch(
      "https://api.scryfall.com/sets/" + encodeURIComponent(setCode)
    );
    if (!res.ok) return null;
    const data = await res.json();
    const icon =
      data.icon_svg_uri || data.icon_svg || data.icon_uri || data.icon;
    if (icon) window._setIconCache[setCode] = icon;
    return icon || null;
  } catch (e) {
    return null;
  }
}

async function updateSetIcons() {
  const imgs = Array.from(document.querySelectorAll("img[data-set-code]"));
  for (const img of imgs) {
    const code = img.getAttribute("data-set-code");
    if (!code) continue;
    try {
      const icon = await fetchSetIcon(code);
      if (icon) img.src = icon;
    } catch (e) {}
  }
}

function getSymbolUrl(token) {
  if (token === null || token === undefined) return null;
  let s = String(token).trim();

  s = s.replace(/^[\{]+|[\}]+$/g, "");

  if (s === "") return null;

  if (/^t$/i.test(s)) return "https://svgs.scryfall.io/card-symbols/T.svg";

  s = s.replace(/\s+/g, "");

  if (/^\d+\/?[A-Za-z]$/i.test(s)) {
    const normalized = s.replace("/", "").toUpperCase();
    return `https://svgs.scryfall.io/card-symbols/${encodeURIComponent(
      normalized
    )}.svg`;
  }

  if (/^[A-Za-z]\/[A-Za-z]$/.test(s)) {
    const name = s.replace("/", "").toUpperCase();
    return `https://svgs.scryfall.io/card-symbols/${encodeURIComponent(
      name
    )}.svg`;
  }

  const name = s.toUpperCase();
  return `https://svgs.scryfall.io/card-symbols/${encodeURIComponent(
    name
  )}.svg`;
}

function makeManaImgHtml(token, cls = "simbolo-mana") {
  if (token === null || token === undefined) return "";
  const raw = String(token).trim();
  if (raw === "") return "";

  const normalizedRaw = raw.replace(/^[\{]+|[\}]+$/g, "");

  const numHybridMatch = normalizedRaw.match(/^(\d+)\/?([A-Za-z])$/i);
  if (numHybridMatch) {
    const numero = numHybridMatch[1];
    const letra = numHybridMatch[2].toUpperCase();
    const imgSrc = getSymbolUrl(letra);
    const local = `/assets/img/mana/${letra}.svg`;
    return `<span class="mana-num-hybrid"><span class="mana-num">${numero}</span><img src="${imgSrc}" alt="${letra}" class="${cls}" onerror="this.onerror=null; this.src='${local}'"></span>`;
  }

  const slashHybridMatch = normalizedRaw.match(/^([A-Za-z])\/([A-Za-z])$/i);
  if (slashHybridMatch) {
    const name = (slashHybridMatch[1] + slashHybridMatch[2]).toUpperCase();
    const imgSrc = getSymbolUrl(name);
    const local = `/assets/img/mana/${name}.svg`;
    return `<img src="${imgSrc}" alt="${normalizedRaw}" class="${cls}" onerror="this.onerror=null; this.src='${local}'">`;
  }

  const genericName = normalizedRaw.toUpperCase();
  const imgSrc = getSymbolUrl(genericName);
  const localName = genericName
    .replace(/\//g, "_")
    .replace(/\s+/g, "")
    .toUpperCase();
  const local = `/assets/img/mana/${localName}.svg`;
  return `<img src="${imgSrc}" alt="${genericName}" class="${cls}" onerror="this.onerror=null; this.src='${local}'">`;
}

function splitToken(el, token, cls) {
  try {
    el.onerror = null;
    const raw = String(token || "").trim();
    let parts = [];

    if (raw.indexOf("/") !== -1) {
      parts = raw
        .split("/")
        .map((p) => p.trim())
        .filter(Boolean);
    } else {
      const m = raw.match(/^(\d+)([A-Za-z].*)$/);
      if (m) {
        parts = [m[1]].concat(m[2].split(""));
      } else if (raw.length > 1) {
        parts = raw.split("");
      } else {
        parts = [raw];
      }
    }

    const doc = el.ownerDocument || document;
    const frag = doc.createDocumentFragment();

    if (
      parts.length === 2 &&
      /^\d+$/.test(parts[0]) &&
      /^[A-Za-z]$/.test(parts[1])
    ) {
      const wrapper = doc.createElement("span");
      wrapper.className = "mana-num-hybrid";
      const numSpan = doc.createElement("span");
      numSpan.className = "mana-num";
      numSpan.textContent = parts[0];

      const img = doc.createElement("img");
      img.className = cls || el.className || "";
      img.alt = parts[1];
      const src = getSymbolUrl(parts[1]);
      const local = `/assets/img/mana/${String(parts[1]).toUpperCase()}.svg`;
      img.onerror = function () {
        this.onerror = null;
        this.src = local;
      };
      img.src = src;
      wrapper.appendChild(numSpan);
      wrapper.appendChild(img);
      frag.appendChild(wrapper);
    } else {
      for (const p of parts) {
        if (/^\d+$/.test(p)) {
          const span = doc.createElement("span");
          span.className = "mana-num";
          span.style.marginRight = "0.15rem";
          span.textContent = p;
          frag.appendChild(span);
          continue;
        }
        const img = doc.createElement("img");
        const src = getSymbolUrl(p);
        img.className = cls || el.className || "";
        img.alt = p;
        const local =
          "/assets/img/mana/" +
          String(p).replace(/\//g, "_").replace(/\s+/g, "").toUpperCase() +
          ".svg";
        img.onerror = function () {
          this.onerror = null;
          this.src = local;
        };
        img.src = src;
        frag.appendChild(img);
      }
    }

    el.parentNode.replaceChild(frag, el);
  } catch (e) {
    try {
      el.onerror = null;
      el.src = "/assets/img/mana/unknown.svg";
    } catch (_) {}
  }
}

function mostrarLoading() {
  const containerCards = document.getElementById("container-cards");
  const carrosselInner = document.querySelector(
    "#carrosselDestaque .carousel-inner"
  );

  if (containerCards) {
    containerCards.innerHTML =
      '<div class="col-12 text-center"><div class="spinner-border text-warning" role="status"><span class="visually-hidden">Carregando...</span></div><p class="mt-2">Carregando cartas...</p></div>';
  }

  if (carrosselInner) {
    carrosselInner.innerHTML =
      '<div class="carousel-item active d-flex justify-content-center align-items-center"><div class="spinner-border text-warning" role="status"><span class="visually-hidden">Carregando...</span></div></div>';
  }
}

function esconderLoading() {
  //
}

function mostrarErro(mensagem) {
  const containerCards = document.getElementById("container-cards");
  const carrosselInner = document.querySelector(
    "#carrosselDestaque .carousel-inner"
  );

  if (containerCards) {
    containerCards.innerHTML = `<div class="col-12 text-center"><div class="alert alert-danger" role="alert"><i class="fas fa-exclamation-triangle"></i> ${mensagem}</div></div>`;
  }

  if (carrosselInner) {
    carrosselInner.innerHTML = `<div class="carousel-item active d-flex justify-content-center align-items-center"><div class="alert alert-danger" role="alert">${mensagem}</div></div>`;
  }
}

function normalizeFormatos(raw) {
  const ALLOWED = [
    "Commander",
    "Standard",
    "Modern",
    "Pauper",
    "Vintage",
    "Legacy",
    "Pioneer",
  ];
  if (!raw) return "";
  const parts = String(raw)
    .split(/[,;|\\/]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const found = [];
  for (const p of parts) {
    const words = p
      .split(/[^A-Za-z]+/)
      .map((w) => w.trim().toLowerCase())
      .filter(Boolean);
    const MAP = { premodern: "vintage", restricted: "vintage" };
    for (const a of ALLOWED) {
      const aNorm = a.toLowerCase();

      if (words.includes(aNorm)) {
        if (!found.includes(a)) found.push(a);
      }
    }

    for (const w of words) {
      if (MAP[w]) {
        const mappedProper = MAP[w].charAt(0).toUpperCase() + MAP[w].slice(1);
        if (!found.includes(mappedProper)) found.push(mappedProper);
      }
    }
  }
  return found.join(", ");
}

function obterClasseRaridade(raridade) {
  const classesRaridade = {
    "Mythic Rare": "raridade-mythic",
    Rare: "raridade-rare",
    Uncommon: "raridade-uncommon",
    Common: "raridade-common",
  };
  return classesRaridade[raridade] || "raridade-common";
}

function obterSimboloSet(nomeSet) {
  const simbolosSet = {
    "Double Masters": "/assets/img/set-symbols/double-masters.png",
    "War of the Spark": "/assets/img/set-symbols/war-of-the-spark.png",
    "Edge of Eternities: Commander":
      "/assets/img/set-symbols/EOE-commander.png",
    "Duskmourn: House of Horror Commander":
      "/assets/img/set-symbols/duskmourn-commander.png",
    "Edge of Eternities": "/assets/img/set-symbols/EOE_expsym_m_3in.png",
    "Duskmourn: House of Horror": "/assets/img/set-symbols/duskmourn.png",
    "The Big Score": "/assets/img/set-symbols/big-score.png",
    Alpha: "/assets/img/set-symbols/double-masters.png",
  };
  return simbolosSet[nomeSet] || "/assets/img/set-symbols/double-masters.png";
}

function gerarCarrossel() {
  const cartasDestaque = cartas.filter(
    (carta) =>
      carta._categoria === "Destaque" ||
      carta.categoria === "Destaque" ||
      carta._destaqueUsuario
  );
  const carrosselInner = document.querySelector(
    "#carrosselDestaque .carousel-inner"
  );
  const carrosselIndicadores = document.querySelector(
    "#carrosselDestaque .carousel-indicators"
  );

  if (!carrosselInner || !carrosselIndicadores) return;

  carrosselInner.innerHTML = "";
  carrosselIndicadores.innerHTML = "";

  if (cartasDestaque.length === 0) {
    carrosselInner.innerHTML = `
      <div class="carousel-item active">
        <div class="d-flex justify-content-center align-items-center h-100">
          <div class="text-center py-5">
            <h4 class="text-white mb-3">Parece que você ainda não tem cartas em destaque</h4>
            <a href="/html/gerenciar_colecao.html" class="btn btn-warning fw-bold">
              <i class="fa fa-plus me-2"></i>Deseja adicionar?
            </a>
          </div>
        </div>
      </div>
    `;
    const indicador = document.createElement("button");
    indicador.type = "button";
    indicador.setAttribute("data-bs-target", "#carrosselDestaque");
    indicador.setAttribute("data-bs-slide-to", "0");
    indicador.className = "active";
    indicador.setAttribute("aria-current", "true");
    indicador.setAttribute("aria-label", "Slide 1");
    carrosselIndicadores.appendChild(indicador);
    return;
  }

  cartasDestaque.forEach((carta, index) => {
    const slide = document.createElement("div");
    slide.className = `carousel-item${index === 0 ? " active" : ""}`;

    slide.innerHTML = `
        <div class="d-flex justify-content-center align-items-center h-100">
        <div class="card border-warning shadow-lg" data-id="${
          carta.id
        }" style="max-width: 900px; width: 100%; cursor: pointer; position: relative;">
          <span class="carousel-rarity-badge badge ${obterClasseRaridade(
            carta.raridade
          )} text-dark">${carta.raridade}</span>
          <button class="favorite-btn" data-id="${
            carta.id
          }"><i class="fa fa-star"></i></button>
          <div class="row g-0 h-100">
            <div class="col-md-4 d-flex align-items-center justify-content-center" style="max-height:420px;">
              <img src="${
                carta.imagem || ""
              }" class="img-fluid rounded-start" alt="${
      carta.nome
    }" style="max-height:380px; width:auto; object-fit:contain;">
            </div>
            <div class="col-md-8">
              <div class="card-body h-100 d-flex flex-column justify-content-between p-4">
                <h4 class="card-title text-warning fs-3 mb-3">${carta.nome}</h4>
                <p class="card-text fs-6 mb-3 text-justify">${carta.resumo}</p>
                
                <div class="row mb-3">
                  <div class="col-6">
                    <small class="text-muted">Tipo:</small><br>
                    <span class="fw-bold">${carta.descricao}</span>
                  </div>
                  <div class="col-6">
                    <small class="text-muted">Preço:</small><br>
                    <span class="text-success fs-5 fw-bold">${
                      carta.preco
                    }</span>
                  </div>
                </div>
                
                <div class="row mb-3">
                  <div class="col-6">
                    <small class="text-muted">Set:</small><br>
                    <div class="d-flex align-items-center mt-1">
                      <img src="${obterSimboloSet(
                        carta.detalhes.set
                      )}" data-set-code="${carta.set_code || ""}" alt="${
      carta.detalhes.set
    }" class="set-symbol-small me-2">
                      <span class="fw-bold">${carta.detalhes.set}</span>
                    </div>
                  </div>
                  <div class="col-6">
                    <small class="text-muted">Artista:</small><br>
                    <span class="fw-bold">${carta.detalhes.artista}</span>
                  </div>
                </div>
                
                <div class="row mb-3">
                  <div class="col-6">
                    <small class="text-muted">Cores:</small><br>
                    <div class="d-flex align-items-center mt-1">
                      ${carta.cores
                        .map((cor) => {
                          const mapCor = {
                            branco: "W",
                            azul: "U",
                            preto: "B",
                            vermelho: "R",
                            verde: "G",
                            incolor: "C",
                          };
                          const token = mapCor[cor] || "C";
                          return makeManaImgHtml(token, "simbolo-mana") || "";
                        })
                        .join("")}
                    </div>
                  </div>
                  <div class="col-6">
                    <small class="text-muted">Formatos Legais:</small><br>
                    <div class="fw-bold formato-list" style="white-space:normal; word-break:break-word; max-height:7.5rem; overflow:auto;">${normalizeFormatos(
                      carta.detalhes.formato
                    )}</div>
                  </div>
                </div>
                
                <div class="d-flex justify-content-end align-items-center mt-auto">
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;

    carrosselInner.appendChild(slide);

    const indicador = document.createElement("button");
    indicador.type = "button";
    indicador.setAttribute("data-bs-target", "#carrosselDestaque");
    indicador.setAttribute("data-bs-slide-to", index.toString());
    indicador.className = index === 0 ? "active" : "";
    indicador.setAttribute("aria-current", index === 0 ? "true" : "false");
    indicador.setAttribute("aria-label", `Slide ${index + 1}`);

    carrosselIndicadores.appendChild(indicador);
  });

  try {
    attachFavoriteHandlers();
    updateAllFavoriteButtons();
  } catch (e) {}

  try {
    updateSetIcons();
  } catch (e) {}

  const carrosselElement = document.getElementById("carrosselDestaque");
  if (carrosselElement) {
    carrosselElement.classList.add("carousel-fade");

    const carousel = new bootstrap.Carousel(carrosselElement, {
      interval: 5000,
      wrap: true,
      touch: true,
      pause: "hover",
    });

    carrosselElement.addEventListener("slide.bs.carousel", function (e) {
      const activeItem = carrosselElement.querySelector(
        ".carousel-item.active"
      );
      const nextItem = e.relatedTarget;

      if (activeItem && nextItem) {
        activeItem.style.zIndex = "1";
        nextItem.style.zIndex = "2";
      }
    });

    carrosselElement.addEventListener("slid.bs.carousel", function (e) {
      const items = carrosselElement.querySelectorAll(".carousel-item");
      items.forEach((item) => {
        item.style.zIndex = "";
      });
    });
  }
}

let cartasOrdemOriginal = [];

function ordenarCartas(cartasArray, tipo) {
  const copia = [...cartasArray];

  const compararPorData = (a, b) => {
    const dataA = new Date(
      a._adicionadoEmUsuario || a.importedAt || 0
    ).getTime();
    const dataB = new Date(
      b._adicionadoEmUsuario || b.importedAt || 0
    ).getTime();
    return dataB - dataA;
  };

  switch (tipo) {
    case "data":
      return copia.sort((a, b) => {
        const dataA = new Date(
          a._adicionadoEmUsuario || a.importedAt || 0
        ).getTime();
        const dataB = new Date(
          b._adicionadoEmUsuario || b.importedAt || 0
        ).getTime();
        return dataB - dataA;
      });

    case "nome":
      return copia.sort((a, b) => {
        const cmp = a.nome.localeCompare(b.nome, "pt-BR");
        return cmp !== 0 ? cmp : compararPorData(a, b);
      });

    case "mana-asc":
      return copia.sort((a, b) => {
        const manaA = computeCMC(a.custoMana);
        const manaB = computeCMC(b.custoMana);
        const cmp = manaA - manaB;
        return cmp !== 0 ? cmp : compararPorData(a, b);
      });

    case "mana-desc":
      return copia.sort((a, b) => {
        const manaA = computeCMC(a.custoMana);
        const manaB = computeCMC(b.custoMana);
        const cmp = manaB - manaA;
        return cmp !== 0 ? cmp : compararPorData(a, b);
      });

    case "tipo":
      return copia.sort((a, b) => {
        const tipoA = extrairTipoPrincipal(a.descricao);
        const tipoB = extrairTipoPrincipal(b.descricao);
        const cmp = tipoA.localeCompare(tipoB, "pt-BR");
        return cmp !== 0 ? cmp : compararPorData(a, b);
      });

    case "raridade":
      const raridades = { "Mythic Rare": 4, Rare: 3, Uncommon: 2, Common: 1 };
      return copia.sort((a, b) => {
        const rarA = raridades[a.raridade] || 0;
        const rarB = raridades[b.raridade] || 0;
        const cmp = rarB - rarA;
        return cmp !== 0 ? cmp : compararPorData(a, b);
      });

    default:
      return compararPorData(copia, copia) === 0
        ? copia
        : copia.sort(compararPorData);
  }
}

function extrairTipoPrincipal(descricao) {
  if (!descricao) return "Unknown";
  const tipos = [
    "Creature",
    "Enchantment",
    "Artifact",
    "Instant",
    "Sorcery",
    "Planeswalker",
    "Land",
  ];
  for (const tipo of tipos) {
    if (descricao.includes(tipo)) {
      return tipo;
    }
  }
  return "Other";
}

function atualizarOrdenacao(tipo) {
  const labels = {
    data: "Data Adicionada",
    nome: "Ordem Alfabética",
    "mana-asc": "Custo de Mana (Crescente)",
    "mana-desc": "Custo de Mana (Decrescente)",
    tipo: "Tipo da Carta",
    raridade: "Raridade",
  };

  const btn = document.getElementById("dropdownOrdenacao");
  if (btn) {
    btn.textContent = "Ordenar por: " + (labels[tipo] || tipo);
  }

  cartas = ordenarCartas(cartas, tipo);

  gerarCardsBootstrap();
}

function gerarCardsBootstrap() {
  const containerCards = document.getElementById("container-cards");
  if (!containerCards) return;

  containerCards.innerHTML = "";

  if (cartas.length === 0) {
    containerCards.innerHTML = `
      <div class="col-12">
        <div class="text-center py-5">
          <h4 class="text-muted mb-3">Sua coleção está vazia</h4>
          <p class="text-muted mb-4">Comece a adicionar suas primeiras cartas agora!</p>
          <a href="/html/gerenciar_colecao.html" class="btn btn-warning fw-bold">
            <i class="fa fa-plus me-2"></i>Adicionar suas primeiras cartas
          </a>
        </div>
      </div>
    `;
    return;
  }

  try {
    renderCardsList("container-cards", cartas);
  } catch (e) {
    cartas.forEach((carta) => {
      const cardCol = document.createElement("div");
      cardCol.className = "col-lg-3 col-md-4 col-sm-6 mb-4";

      cardCol.innerHTML = `
          <div class="card h-100 shadow border-warning card-hover" data-id="${
            carta.id
          }" style="cursor: pointer;">
          <div class="card-img-container" style="position: relative; height: 300px; overflow: hidden; display: flex; align-items: center; justify-content: center; background-color: #f8f9fa;">
            <button class="favorite-btn" data-id="${
              carta.id
            }"><i class="fa fa-star"></i></button>
            <img src="${carta.imagem}" class="card-img-top" alt="${
        carta.nome
      }" style="max-height: 100%; max-width: 100%; object-fit: contain;">
          </div>
          <div class="card-body d-flex flex-column">
            <h5 class="card-title text-primary">${carta.nome}</h5>
            <p class="card-text text-muted small flex-grow-1">${
              carta.resumo
            }</p>
            <div class="d-flex justify-content-between align-items-center mt-auto">
              <span class="text-success fw-bold fs-6">${carta.preco}</span>
              <span class="badge ${obterClasseRaridade(
                carta.raridade
              )} text-dark">${carta.raridade}</span>
            </div>
          </div>
        </div>
      `;

      containerCards.appendChild(cardCol);
    });
  }
  try {
    attachFavoriteHandlers();
    updateAllFavoriteButtons();
  } catch (e) {}
  try {
    updateSetIcons();
  } catch (e) {}
}

function renderCardsList(containerId, cartasList) {
  const PAGE_SIZE = 40;
  const container = document.getElementById(containerId);
  if (!container) return;

  window._cardsLastList = cartasList || [];
  window._cardsPageSize = PAGE_SIZE;
  window._cardsCurrentPage = 1;

  function renderPage(page) {
    const list = window._cardsLastList || [];
    const total = list.length;
    const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
    if (page < 1) page = 1;
    if (page > totalPages) page = totalPages;
    window._cardsCurrentPage = page;

    container.innerHTML = "";
    const start = (page - 1) * PAGE_SIZE;
    const slice = list.slice(start, start + PAGE_SIZE);

    slice.forEach((carta) => {
      const cardCol = document.createElement("div");
      cardCol.className = "col-lg-3 col-md-4 col-sm-6 mb-4";

      cardCol.innerHTML = `
          <div class="card h-100 shadow border-warning card-hover" data-id="${
            carta.id
          }" style="cursor: pointer;">
          <div class="card-img-container" style="position: relative; height: 300px; overflow: hidden; display: flex; align-items: center; justify-content: center; background-color: #f8f9fa;">
            <button class="favorite-btn" data-id="${
              carta.id
            }"><i class="fa fa-star"></i></button>
            <img src="${carta.imagem}" class="card-img-top" alt="${
        carta.nome
      }" style="max-height: 100%; max-width: 100%; object-fit: contain;">
          </div>
          <div class="card-body d-flex flex-column">
            <h5 class="card-title text-primary">${carta.nome}</h5>
            <p class="card-text text-muted small flex-grow-1">${
              carta.resumo
            }</p>
            <div class="d-flex justify-content-between align-items-center mt-auto">
              <span class="text-success fw-bold fs-6">${carta.preco}</span>
              <span class="badge ${obterClasseRaridade(
                carta.raridade
              )} text-dark">${carta.raridade}</span>
            </div>
          </div>
        </div>
      `;

      container.appendChild(cardCol);
    });

    try {
      attachFavoriteHandlers();
      attachCardNavHandlers();
      updateAllFavoriteButtons();
    } catch (e) {}
    try {
      updateSetIcons();
    } catch (e) {}

    renderPaginationControls(containerId, totalPages, page);
  }

  renderPage(1);

  window._cardsRenderPage = renderPage;
}

function renderPaginationControls(containerId, totalPages, currentPage) {
  const container = document.getElementById(containerId);
  if (!container) return;
  let pager = document.getElementById(containerId + "-pager");
  if (!pager) {
    pager = document.createElement("div");
    pager.id = containerId + "-pager";
    pager.className =
      "d-flex justify-content-center align-items-center my-3 gap-2";
    container.parentNode.insertBefore(pager, container.nextSibling);
  }
  pager.innerHTML = "";

  const prev = document.createElement("button");
  prev.className = "btn btn-outline-secondary";
  prev.textContent = "Anterior";
  prev.disabled = currentPage <= 1;
  prev.addEventListener("click", () => {
    if (window._cardsRenderPage) window._cardsRenderPage(currentPage - 1);
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  const next = document.createElement("button");
  next.className = "btn btn-outline-secondary";
  next.textContent = "Próximo";
  next.disabled = currentPage >= totalPages;
  next.addEventListener("click", () => {
    if (window._cardsRenderPage) window._cardsRenderPage(currentPage + 1);
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  const info = document.createElement("div");
  info.className = "px-3 text-muted";
  info.textContent = `Página ${currentPage} de ${totalPages}`;

  pager.appendChild(prev);
  pager.appendChild(info);
  pager.appendChild(next);
}

function getFavoritesKey() {
  try {
    let json = sessionStorage.getItem("usuarioCorrente");
    if (!json) json = localStorage.getItem("usuarioCorrente");
    if (json) {
      const u = JSON.parse(json);
      if (u && (u.id || u.login)) return "favoritos_" + (u.id || u.login);
    }

    const ultimo = localStorage.getItem("ultimo_usuario_favoritos");
    if (ultimo) return "favoritos_" + ultimo;
  } catch (e) {}
  return "favoritos_anon";
}

function getFavoritesForUser() {
  try {
    if (Array.isArray(window._userFavoritesCache))
      return window._userFavoritesCache;

    const key = getFavoritesKey();
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    return JSON.parse(raw) || [];
  } catch (e) {
    return [];
  }
}

async function loadFavoritesFromDB() {
  window._userFavoritesCache = null;
  window._userFavoritesColecaoId = null;
  try {
    let raw = sessionStorage.getItem("usuarioCorrente");
    if (!raw) raw = localStorage.getItem("usuarioCorrente");

    if (!raw) raw = localStorage.getItem("ultimo_usuario_favoritos");

    let ident = null;
    let isObject = false;
    if (raw) {
      try {
        const parsed = JSON.parse(raw);
        if (parsed && (parsed.id || parsed.login)) {
          ident = parsed.id || parsed.login;
          isObject = true;
        } else {
          ident = String(raw);
        }
      } catch (e) {
        ident = String(raw);
      }
    }
    if (!ident) return;

    const resp = await fetch(
      `/colecoesPrivadas?usuarioId=${encodeURIComponent(ident)}`
    );
    if (!resp.ok) return;
    const arr = await resp.json();
    if (Array.isArray(arr) && arr.length > 0) {
      const entrada = arr[0];
      window._userFavoritesColecaoId = entrada.id;
      window._userFavoritesCache = (entrada.favoritos || []).map(String);
    } else {
      if (isObject) {
        const user = JSON.parse(
          sessionStorage.getItem("usuarioCorrente") ||
            localStorage.getItem("usuarioCorrente")
        );
        if (user && user.id) {
          const newColecao = {
            usuarioId: user.id,
            cartas: [],
            destaques: [],
            favoritos: [],
          };
          try {
            const created = await fetch("/colecoesPrivadas", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(newColecao),
            });
            if (created.ok) {
              const createdJson = await created.json();
              window._userFavoritesColecaoId = createdJson.id;
              window._userFavoritesCache = [];
            }
          } catch (e) {}
        }
      }
    }
  } catch (e) {
    console.warn("Erro ao carregar favoritos do DB:", e);
  }
}

async function saveFavoritesForUser(list) {
  try {
    if (window._userFavoritesColecaoId) {
      window._userFavoritesCache = Array.isArray(list) ? list.map(String) : [];
      fetch(`/colecoesPrivadas/${window._userFavoritesColecaoId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ favoritos: window._userFavoritesCache }),
      }).catch((e) => console.warn("Falha ao gravar favoritos no servidor", e));
      return;
    }

    const key = getFavoritesKey();
    localStorage.setItem(key, JSON.stringify(list));
  } catch (e) {
    console.warn("saveFavoritesForUser error", e);
  }
}

function isFavorited(id) {
  const list = getFavoritesForUser();
  return list.indexOf(String(id)) !== -1;
}

function toggleFavorite(btn, id) {
  try {
    if (btn && btn.tagName) btn.disabled = true;
  } catch (e) {}
  const list = getFavoritesForUser();
  const sid = String(id);
  const idx = list.indexOf(sid);
  if (idx === -1) {
    list.push(sid);
  } else {
    list.splice(idx, 1);
  }
  saveFavoritesForUser(list);

  if (btn) {
    if (list.indexOf(sid) !== -1) btn.classList.add("favorited");
    else btn.classList.remove("favorited");
    try {
      btn.disabled = false;
    } catch (e) {}
  }

  if (location.pathname.endsWith("favoritos.html")) {
    renderFavoritosPage();
  }
}

function updateAllFavoriteButtons() {
  const buttons = document.querySelectorAll(".favorite-btn");
  buttons.forEach((b) => {
    const onclick = b.getAttribute("onclick");

    const m = onclick && onclick.match(/toggleFavorite\(this,\s*'?(\w+)'?\)/);
    let id = null;
    if (m && m[1]) id = m[1];
    if (!id) id = b.getAttribute("data-id");
    if (id && isFavorited(id)) b.classList.add("favorited");
    else b.classList.remove("favorited");
  });
}

function attachFavoriteHandlers() {
  const buttons = document.querySelectorAll(".favorite-btn");
  buttons.forEach((btn) => {
    if (btn.__favHandlerAttached) return;
    const handler = function (e) {
      e.stopPropagation();
      const id = btn.getAttribute("data-id") || btn.dataset.id;
      try {
        toggleFavorite(btn, id);
      } catch (err) {
        console.warn("toggleFavorite missing", err);
      }
    };
    btn.addEventListener("click", handler);
    btn.__favHandlerAttached = true;
  });
}

function attachCardNavHandlers() {
  const cards = document.querySelectorAll(".card[data-id]");
  cards.forEach((card) => {
    if (document.body && document.body.classList.contains("no-card-nav")) {
      if (card.__navHandlerAttached && card.__navHandler) {
        try {
          card.removeEventListener("click", card.__navHandler);
        } catch (e) {}
      }
      card.__navHandlerAttached = false;
      delete card.__navHandler;
      return;
    }

    if (card.__navHandlerAttached) return;
    const handler = function (e) {
      if (e.target && e.target.closest) {
        if (
          e.target.closest(".favorite-btn") ||
          e.target.closest(".btn-remove") ||
          e.target.closest(".feature-toggle")
        )
          return;
      }
      const id = card.getAttribute("data-id");
      const origem = card.closest(".carousel-item") ? "destaque" : "todas";
      window.location.href = `html/detalhes.html?id=${id}&origem=${origem}`;
    };
    card.addEventListener("click", handler);
    card.__navHandler = handler;
    card.__navHandlerAttached = true;
  });
}

document.addEventListener("click", function (e) {
  const btn = e.target.closest && e.target.closest(".btn-sidebar-search");
  if (!btn) return;
  e.preventDefault();
  const s = document.querySelector(".pesquisa");
  if (s) {
    s.scrollIntoView({ behavior: "smooth" });
    return;
  }

  window.location.href = "/index.html#pesquisa";
});

async function gerarCards() {
  await carregarCartasDaAPI();

  cartas = ordenarCartas(cartas, "data");
  gerarCarrossel();
  gerarCardsBootstrap();
}

function configurarBotoesMana() {
  const botoesMana = document.querySelectorAll(".filtro-mana");
  const containerCards = document.getElementById("container-cards");

  if (!containerCards) return;

  botoesMana.forEach((botao) => {
    botao.addEventListener("click", () => {
      const corSelecionada = botao.getAttribute("data-cor");

      botoesMana.forEach((b) => b.classList.remove("ativo"));
      botao.classList.add("ativo");

      let cartasFiltradas;
      if (corSelecionada === "todas") {
        cartasFiltradas = cartas;
      } else {
        cartasFiltradas = cartas.filter((carta) =>
          carta.cores.includes(corSelecionada)
        );
      }

      containerCards.innerHTML = "";
      cartasFiltradas.forEach((carta) => {
        const cardCol = document.createElement("div");
        cardCol.className = "col-lg-3 col-md-4 col-sm-6 mb-4";

        let usuario = null;
        try {
          const raw = sessionStorage.getItem("usuarioCorrente");
          if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && (parsed.id || parsed.login)) usuario = parsed;
          }
        } catch (e) {
          usuario = null;
        }
        const origem = usuario ? "usuario" : "todas";

        cardCol.innerHTML = `
            <div class="card h-100 shadow border-warning card-hover" style="cursor: pointer;" onclick="if(event && event.target && event.target.closest && event.target.closest('.favorite-btn')) return; window.location.href='html/detalhes.html?id=${carta.id}&origem=${origem}'">
            <div class="card-img-container" style="height: 300px; overflow: hidden; display: flex; align-items: center; justify-content: center; background-color: #f8f9fa; position: relative;">
              <button class="favorite-btn" data-id="${carta.id}"><i class="fa fa-star"></i></button>
              <img src="${carta.imagem}" class="card-img-top" alt="${carta.nome}" style="max-height: 100%; max-width: 100%; object-fit: contain;">
            </div>
            <div class="card-body d-flex flex-column">
              <h5 class="card-title text-primary">${carta.nome}</h5>
              <p class="card-text text-muted small flex-grow-1">${carta.resumo}</p>
              <div class="d-flex justify-content-between align-items-center mt-auto">
                <span class="text-success fw-bold fs-6">${carta.preco}</span>
                <span class="badge bg-secondary">${carta.raridade}</span>
              </div>
            </div>
          </div>
        `;

        containerCards.appendChild(cardCol);
      });
      try {
        attachFavoriteHandlers();
        updateAllFavoriteButtons();
      } catch (e) {}
    });
  });
}

function computeCMC(custoMana) {
  if (!custoMana) return 0;

  function parseManaTokensLocal(manaRaw) {
    if (!manaRaw) return [];
    const s = manaRaw.toString();
    const tokens = [];
    const braceMatch = s.match(/\{([^}]+)\}/g);
    if (braceMatch && braceMatch.length > 0) {
      for (const m of braceMatch) {
        const inner = m.replace(/^\{/, "").replace(/\}$/, "");
        tokens.push(inner);
      }
      return tokens;
    }

    let i = 0;
    while (i < s.length) {
      const ch = s[i];
      if (/\d/.test(ch)) {
        let j = i + 1;
        let num = ch;
        while (j < s.length && /\d/.test(s[j])) {
          num += s[j];
          j++;
        }

        if (
          j < s.length &&
          s[j] === "/" &&
          j + 1 < s.length &&
          /[A-Za-z]/.test(s[j + 1])
        ) {
          tokens.push(num + s[j + 1]);
          i = j + 2;
          continue;
        }
        tokens.push(num);
        i = j;
        continue;
      }

      if (
        i + 2 < s.length &&
        /[A-Za-z]/.test(s[i]) &&
        s[i + 1] === "/" &&
        /[A-Za-z]/.test(s[i + 2])
      ) {
        tokens.push(s.substring(i, i + 3));
        i += 3;
        continue;
      }
      if (/[A-Za-z]/.test(ch)) {
        tokens.push(ch);
        i++;
        continue;
      }
      i++;
    }
    return tokens;
  }

  const tokens = parseManaTokensLocal(custoMana);
  let total = 0;
  for (const t of tokens) {
    const token = String(t).replace(/[\{\}\s]/g, "");

    if (/^\d+$/.test(token)) {
      total += parseInt(token, 10);
      continue;
    }

    const m = token.match(/^(\d+)([A-Za-z].*)$/);
    if (m) {
      total += parseInt(m[1], 10);
      continue;
    }

    if (/^x$/i.test(token)) continue;

    total += 1;
  }
  return total;
}

function setupSearch() {
  const pesquisaSection = document.querySelector(".pesquisa");
  if (!pesquisaSection) return;
  const form = pesquisaSection.querySelector("form");
  const nameInput = form.querySelector('input[type="text"]');
  const cmcInput = form.querySelector('input[type="number"]');
  const btnBuscar = form.querySelector('button[type="submit"]');

  const botoesCores = document.querySelectorAll(".mana");
  botoesCores.forEach((b) => {
    b.style.cursor = "pointer";
    b.addEventListener("click", (e) => {
      e.preventDefault();
      b.classList.toggle("checked");
    });
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();

    const nomeQuery =
      nameInput && nameInput.value ? nameInput.value.trim().toLowerCase() : "";
    const cmcQueryRaw = cmcInput && cmcInput.value ? cmcInput.value.trim() : "";
    const cmcQuery = cmcQueryRaw === "" ? null : parseInt(cmcQueryRaw, 10);

    const selected = Array.from(document.querySelectorAll(".mana.checked"))
      .map((btn) => {
        const cls = Array.from(btn.classList).find((c) =>
          ["branca", "azul", "preta", "vermelha", "verde", "incolor"].includes(
            c
          )
        );
        if (!cls) return null;
        const map = {
          branca: "branco",
          preta: "preto",
          vermelha: "vermelho",
          azul: "azul",
          verde: "verde",
          incolor: "incolor",
        };
        return map[cls] || null;
      })
      .filter(Boolean);

    let resultado = (cartas || []).filter((c) => {
      if (nomeQuery) {
        if (!c.nome || c.nome.toLowerCase().indexOf(nomeQuery) === -1)
          return false;
      }

      if (cmcQuery !== null && cmcQuery !== undefined) {
        const cmc = computeCMC(c.custoMana || "");
        if (cmc !== cmcQuery) return false;
      }

      if (selected && selected.length > 0) {
        if (!c.cores || !selected.every((col) => c.cores.includes(col)))
          return false;
      }
      return true;
    });

    const container = document.getElementById("container-cards");
    if (!container) return;
    container.innerHTML = "";

    if (!resultado || resultado.length === 0) {
      container.innerHTML =
        '<div class="col-12"><div class="alert alert-info">Nenhuma carta encontrada com os parâmetros informados.</div></div>';
      return;
    }

    if (typeof renderCardsList === "function") {
      renderCardsList("container-cards", resultado);
    } else {
      resultado.forEach((carta) => {
        const col = document.createElement("div");
        col.className = "col-lg-3 col-md-4 col-sm-6 mb-4";
        col.innerHTML = `
          <div class="card h-100 shadow border-warning card-hover" data-id="${
            carta.id
          }">
            <div class="card-img-container" style="position: relative; height: 300px; overflow: hidden; display: flex; align-items: center; justify-content: center; background-color: #f8f9fa;">
              <button class="favorite-btn" data-id="${
                carta.id
              }"><i class="fa fa-star"></i></button>
              <img src="${
                carta.imagem
              }" class="card-img-top" style="max-height:100%; max-width:100%; object-fit:contain;">
            </div>
            <div class="card-body d-flex flex-column">
              <h5 class="card-title text-primary">${carta.nome}</h5>
              <p class="card-text text-muted small flex-grow-1">${
                carta.resumo
              }</p>
              <div class="d-flex justify-content-between align-items-center mt-auto">
                <span class="text-success fw-bold fs-6">${carta.preco}</span>
                <span class="badge ${obterClasseRaridade(
                  carta.raridade
                )} text-dark">${carta.raridade}</span>
              </div>
            </div>
          </div>`;
        container.appendChild(col);
      });
      try {
        attachFavoriteHandlers();
        attachCardNavHandlers();
        updateAllFavoriteButtons();
      } catch (e) {}
    }
  });
}

document.addEventListener("DOMContentLoaded", async () => {
  try {
    await loadFavoritesFromDB();
  } catch (e) {}
  await gerarCards();

  document
    .querySelectorAll("#dropdownOrdenacao ~ .dropdown-menu a")
    .forEach((link) => {
      link.addEventListener("click", (e) => {
        e.preventDefault();
        const tipo = link.getAttribute("data-ordenacao");
        atualizarOrdenacao(tipo);
      });
    });

  configurarBotoesMana();
  try {
    setupSearch();
  } catch (e) {}
  try {
    updateHeaderLoginButton();
  } catch (e) {
    console.warn("Erro ao atualizar botão de login:", e);
  }
  try {
    attachFavoriteHandlers();
    attachCardNavHandlers();
    updateAllFavoriteButtons();
  } catch (e) {}
  try {
    function isLogged() {
      try {
        let raw = sessionStorage.getItem("usuarioCorrente");
        if (!raw) raw = localStorage.getItem("usuarioCorrente");
        if (!raw) return false;
        const u = JSON.parse(raw);
        return !!(u && (u.id || u.login));
      } catch (e) {
        return false;
      }
    }

    function protectLink(sel, predicate) {
      document.querySelectorAll(sel).forEach((a) => {
        if (a.__authAttached) return;
        a.__authAttached = true;
        a.addEventListener("click", (ev) => {
          if (!isLogged()) {
            ev.preventDefault();
            window.location = "/html/login.html";
          }
        });
      });
    }

    protectLink('a[href$="favoritos.html"]');

    document.querySelectorAll("a.nav-link").forEach((a) => {
      if ((a.textContent || "").trim() === "Cartas") {
        if (a.__authAttached) return;
        a.__authAttached = true;
        a.addEventListener("click", (ev) => {
          if (!isLogged()) {
            ev.preventDefault();
            window.location = "/html/login.html";
          }
        });
      }
    });
  } catch (e) {}
});

function updateHeaderLoginButton() {
  const btn = document.getElementById("btn_login_hdr");
  if (!btn) return;

  let usuarioCorrente = {};
  try {
    let json = sessionStorage.getItem("usuarioCorrente");
    if (!json) json = localStorage.getItem("usuarioCorrente");
    if (json) usuarioCorrente = JSON.parse(json);
  } catch (e) {
    usuarioCorrente = {};
  }

  if (usuarioCorrente && usuarioCorrente.login) {
    const nomeExibicao =
      usuarioCorrente.nome || usuarioCorrente.login || "Perfil";
    btn.textContent = nomeExibicao;
    btn.href = "/html/perfil.html";
    btn.classList.remove("btn-header-login");
    btn.classList.add("btn-header-login");
  } else {
    btn.textContent = "Login / Cadastro";
    btn.href = "/html/login.html";
    btn.classList.remove("btn-header-login");
    btn.classList.add("btn-header-login");
  }
}
