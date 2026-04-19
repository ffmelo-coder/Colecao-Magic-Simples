let cartasColecao = [];

let cartasOrdemOriginal = [];

async function fetchJson(url, opts = {}) {
  const res = await fetch(url, opts);
  if (!res.ok) throw new Error("HTTP " + res.status);
  return res.json();
}

function computeCMC(custoMana) {
  if (!custoMana) return 0;

  function parseManaTokens(manaRaw) {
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
          tokens.push(num + s[j]);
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

  const tokens = parseManaTokens(custoMana);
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

function gerarCarrossel(cartasEmDestaque) {
  const carrosselInner = document.querySelector(
    "#carrosselDestaque .carousel-inner"
  );
  const carrosselIndicadores = document.querySelector(
    "#carrosselDestaque .carousel-indicators"
  );

  if (!carrosselInner || !carrosselIndicadores) return;

  carrosselInner.innerHTML = "";
  carrosselIndicadores.innerHTML = "";

  cartasEmDestaque.forEach((carta, index) => {
    const slide = document.createElement("div");
    slide.className = `carousel-item${index === 0 ? " active" : ""}`;

    const indicador = document.createElement("button");
    indicador.className = index === 0 ? "active" : "";
    indicador.setAttribute("data-bs-target", "#carrosselDestaque");
    indicador.setAttribute("data-bs-slide-to", index);
    indicador.setAttribute("aria-label", `Slide ${index + 1}`);
    carrosselIndicadores.appendChild(indicador);

    slide.innerHTML = `
      <div class="d-flex justify-content-center align-items-center h-100">
        <div class="card border-warning shadow-lg" style="max-width: 900px; width: 100%; cursor: pointer; position: relative;">
          <span class="carousel-rarity-badge badge ${obterClasseRaridade(
            carta.raridade
          )} text-dark">${carta.raridade}</span>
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
                      <img src="${obterSimboloSet(carta.detalhes.set)}" alt="${
      carta.detalhes.set
    }" class="set-symbol-small me-2" style="width: 30px; height: 30px;">
                      <span class="fw-bold">${carta.detalhes.set}</span>
                    </div>
                  </div>
                  <div class="col-6">
                    <small class="text-muted">Artista:</small><br>
                    <span class="fw-bold">${carta.detalhes.artista}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
    carrosselInner.appendChild(slide);
  });

  try {
    const carrosselElement = document.getElementById("carrosselDestaque");
    if (carrosselElement) {
      carrosselElement.classList.add("carousel-fade");
      const carousel = new bootstrap.Carousel(carrosselElement, {
        interval: 5000,
        wrap: true,
        touch: true,
        pause: "hover",
      });
    }
  } catch (e) {
    console.warn("Erro ao inicializar carrossel:", e);
  }
}

function gerarCards(cartas) {
  const container = document.getElementById("container-cards");
  container.innerHTML = "";

  if (cartas.length === 0) {
    container.innerHTML =
      '<div class="col-12"><p class="text-muted">Nenhuma carta encontrada.</p></div>';
    return;
  }

  cartas.forEach((carta) => {
    const col = document.createElement("div");
    col.className = "col-lg-3 col-md-4 col-sm-6 mb-3";
    col.innerHTML = `
      <div class="card h-100 shadow">
        <div style="height:200px; display:flex; align-items:center; justify-content:center; background:#f8f9fa;">
          <img src="${carta.imagem || ""}" alt="${
      carta.nome
    }" style="max-height:100%; max-width:100%; object-fit:contain;">
        </div>
        <div class="card-body d-flex flex-column">
          <h6 class="card-title mb-1">${carta.nome}</h6>
          <p class="small text-muted mb-2" style="flex:1">${
            carta.resumo || ""
          }</p>
          <div class="small">
            <p class="mb-1"><strong>Set:</strong> ${
              carta.detalhes?.set || "N/A"
            }</p>
            <p class="mb-0"><strong>Raridade:</strong> ${
              carta.raridade || "N/A"
            }</p>
          </div>
        </div>
      </div>
    `;
    container.appendChild(col);
  });
}

async function initColecaoPublica() {
  const status =
    document.getElementById("status-msg") ||
    document.querySelector(".todas-cartas h2");
  const usuarioSpan = document.getElementById("usuario-compartilhado");

  try {
    let usuarioId = null;

    const params = new URLSearchParams(window.location.search);
    usuarioId = params.get("usuarioId");

    if (!usuarioId) {
      const match = window.location.search.match(/[?&]usuarioId=([^&]+)/);
      if (match) {
        usuarioId = decodeURIComponent(match[1]);
      }
    }

    if (!usuarioId && window.location.hash) {
      const hashMatch = window.location.hash.match(/[?&]usuarioId=([^&]+)/);
      if (hashMatch) {
        usuarioId = decodeURIComponent(hashMatch[1]);
      }
    }

    if (usuarioId) {
      usuarioId = usuarioId.trim();
    }

    console.log("UsuarioId extraído:", usuarioId);
    console.log("URL completa:", window.location.href);
    console.log("Search string:", window.location.search);

    if (!usuarioId) {
      console.error("Não foi possível extrair o usuarioId da URL");
      if (status)
        status.textContent =
          "Erro: ID de usuário não fornecido. Verifique o link.";
      return;
    }

    let colecaoData = null;
    try {
      const resp = await fetch(
        `/colecoesPrivadas?usuarioId=${encodeURIComponent(usuarioId)}`
      );
      if (resp.ok) {
        const arr = await resp.json();
        if (Array.isArray(arr) && arr.length > 0) {
          colecaoData = arr[0];
        }
      }
    } catch (e) {
      console.error("Erro ao buscar coleção:", e);
    }

    if (!colecaoData) {
      if (status) status.textContent = "Coleção não encontrada ou está vazia.";
      return;
    }

    let usuarioInfo = null;
    try {
      const respUsers = await fetch("/usuarios");
      if (respUsers.ok) {
        const users = await respUsers.json();
        usuarioInfo = users.find((u) => u.id === usuarioId);
      }
    } catch (e) {
      console.error("Erro ao buscar dados do usuário:", e);
    }

    if (usuarioInfo) {
      usuarioSpan.textContent = `Coleção de ${
        usuarioInfo.nome || usuarioInfo.login
      }`;
    } else {
      usuarioSpan.textContent = "Coleção Compartilhada";
    }

    const todas = await fetchJson("/cartas");

    const cartasInfo = Array.isArray(colecaoData.cartas)
      ? colecaoData.cartas
      : [];
    const ids = cartasInfo.map((item) =>
      typeof item === "object" ? item.id : item
    );
    const idsStr = ids.map(String);

    const destaquesUsuario = Array.isArray(colecaoData.destaques)
      ? colecaoData.destaques.map(String)
      : [];

    cartasColecao = todas.filter((c) => idsStr.indexOf(String(c.id)) !== -1);
    cartasOrdemOriginal = [...cartasColecao];

    const cartasEmDestaque = cartasColecao.filter(
      (c) => destaquesUsuario.indexOf(String(c.id)) !== -1
    );

    gerarCarrossel(cartasEmDestaque);

    gerarCards(cartasColecao);

    const navHome = document.getElementById("nav-home");
    const navFavoritos = document.getElementById("nav-favoritos");
    const navEstatisticas = document.getElementById("nav-estatisticas");

    if (navHome) {
      navHome.href = `/html/colecao_publica.html?usuarioId=${encodeURIComponent(
        usuarioId
      )}`;
    }
    if (navFavoritos) {
      navFavoritos.href = `/html/colecao_publica_favoritos.html?usuarioId=${encodeURIComponent(
        usuarioId
      )}`;
    }
    if (navEstatisticas) {
      navEstatisticas.href = `/html/colecao_publica_estatisticas.html?usuarioId=${encodeURIComponent(
        usuarioId
      )}`;
    }

    if (status) {
      status.textContent = `${cartasEmDestaque.length} carta(s) em destaque | ${cartasColecao.length} carta(s) na coleção`;
    }

    attachSearchHandlers(usuarioId);

    attachOrdenacaoHandlers();
  } catch (error) {
    console.error("Erro ao carregar coleção pública:", error);
    if (status) {
      status.textContent =
        "Erro ao carregar a coleção. Verifique o link fornecido.";
    }
  }
}

function attachOrdenacaoHandlers() {
  const items = document.querySelectorAll(".dropdown-menu .dropdown-item");
  items.forEach((item) => {
    item.addEventListener("click", (e) => {
      e.preventDefault();
      const ordenacao = item.getAttribute("data-ordenacao");
      const button = document.getElementById("dropdownOrdenacao");

      if (button) {
        button.textContent = `Ordenar por: ${item.textContent}`;
      }

      const cartasOrdenadas = ordenarCartas(cartasColecao, ordenacao);
      gerarCards(cartasOrdenadas);
    });
  });
}

function ordenarCartas(cartasArray, tipo) {
  const copia = [...cartasArray];

  const compararPorData = (a, b) => {
    const dataA = new Date(a.importedAt || 0).getTime();
    const dataB = new Date(b.importedAt || 0).getTime();
    return dataB - dataA;
  };

  switch (tipo) {
    case "data":
      return copia.sort((a, b) => {
        const dataA = new Date(a.importedAt || 0).getTime();
        const dataB = new Date(b.importedAt || 0).getTime();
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

    case "raridade":
      const raridadeOrder = {
        "Mythic Rare": 4,
        Rare: 3,
        Uncommon: 2,
        Common: 1,
      };
      return copia.sort((a, b) => {
        const rarA = raridadeOrder[a.raridade] || 0;
        const rarB = raridadeOrder[b.raridade] || 0;
        const cmp = rarB - rarA;
        return cmp !== 0 ? cmp : compararPorData(a, b);
      });

    default:
      return copia;
  }
}

function attachSearchHandlers(usuarioId) {
  const pesquisaForms = Array.from(document.querySelectorAll(".pesquisa form"));

  pesquisaForms.forEach((form) => {
    const inputs = form.querySelectorAll("input");
    const btnBuscar = form.querySelector(".buscar");

    if (!btnBuscar) return;

    btnBuscar.addEventListener("click", async (e) => {
      e.preventDefault();

      const nome = inputs[0]?.value.toLowerCase() || "";
      const custoMana = inputs[1]?.value || "";

      let result = [...cartasColecao];

      if (nome) {
        result = result.filter((c) => c.nome.toLowerCase().includes(nome));
      }

      if (custoMana) {
        const targetCMC = parseInt(custoMana, 10);
        result = result.filter((c) => {
          const cmc = computeCMC(c.custoMana);
          return cmc === targetCMC;
        });
      }

      gerarCards(result);
    });
  });

  const botoesCores = Array.from(
    document.querySelectorAll(".botoes-cores button")
  );
  let coresAtivas = new Set();

  botoesCores.forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      btn.classList.toggle("selected");

      const corMap = {
        branca: "branco",
        azul: "azul",
        preta: "preto",
        vermelha: "vermelho",
        verde: "verde",
        incolor: "incolor",
      };

      const classeBtn = Array.from(btn.classList).find((c) => c in corMap);

      if (classeBtn) {
        const cor = corMap[classeBtn];
        if (btn.classList.contains("selected")) {
          coresAtivas.add(cor);
        } else {
          coresAtivas.delete(cor);
        }
      }

      let result = [...cartasColecao];
      if (coresAtivas.size > 0) {
        result = result.filter((c) => {
          const cores = c.cores || [];

          return Array.from(coresAtivas).every((corSelecionada) =>
            cores.includes(corSelecionada)
          );
        });
      }

      gerarCards(result);
    });
  });
}

document.addEventListener("DOMContentLoaded", initColecaoPublica);
