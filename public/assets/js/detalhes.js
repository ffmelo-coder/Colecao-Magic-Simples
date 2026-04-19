async function carregarCartasDaAPI() {
  try {
    const response = await fetch("/cartas");
    if (!response.ok) {
      throw new Error(`Erro HTTP: ${response.status}`);
    }
    const todasAsCartas = await response.json();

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

    if (usuario) {
      const respPriv = await fetch(
        `/colecoesPrivadas?usuarioId=${encodeURIComponent(usuario.id)}`
      );
      if (respPriv.ok) {
        const arr = await respPriv.json();
        if (Array.isArray(arr) && arr.length > 0) {
          const colecao = arr[0];
          const cartasInfo = Array.isArray(colecao.cartas)
            ? colecao.cartas
            : [];
          const ids = cartasInfo.map((item) =>
            typeof item === "object" ? item.id : item
          );
          const idsStr = ids.map(String);

          const destaquesUsuario = Array.isArray(colecao.destaques)
            ? colecao.destaques.map(String)
            : [];

          const cartasComData = {};
          cartasInfo.forEach((item) => {
            if (typeof item === "object" && item.id) {
              cartasComData[item.id] = item.adicionadoEm;
            }
          });

          const cartasUsuario = todasAsCartas.filter(
            (c) => idsStr.indexOf(String(c.id)) !== -1
          );
          cartasUsuario.forEach((c) => {
            c._adicionadoEmUsuario = cartasComData[c.id];
            if (destaquesUsuario.indexOf(String(c.id)) !== -1) {
              c._categoria = "Destaque";
            } else if (ids.length > 0 && ids.indexOf(c.id) >= ids.length - 20) {
              c._categoria = "Novas";
            } else {
              c._categoria = "Import";
            }
          });
          window.cartas = cartasUsuario;
        } else {
          window.cartas = [];
        }
      } else {
        window.cartas = [];
      }
    } else {
      const respPublic = await fetch("/colecaoPublica");
      const idsPublic = await respPublic.json();
      if (Array.isArray(idsPublic) && idsPublic.length > 0) {
        const idsPublicStr = idsPublic.map(String);
        window.cartas = todasAsCartas.filter(
          (c) => idsPublicStr.indexOf(String(c.id)) !== -1
        );
      } else {
        window.cartas = todasAsCartas;
      }
    }

    console.log("Cartas carregadas da API para detalhes:", window.cartas);
    return window.cartas;
  } catch (error) {
    console.error("Erro ao carregar cartas da API:", error);
    window.cartas = [];
    return window.cartas;
  }
}

async function carregarCartaPorId(id) {
  try {
    const response = await fetch(`/cartas/${id}`);
    if (!response.ok) {
      throw new Error(`Erro HTTP: ${response.status}`);
    }
    const carta = await response.json();
    console.log("Carta específica carregada da API:", carta);
    return carta;
  } catch (error) {
    console.error("Erro ao carregar carta específica da API:", error);
    return null;
  }
}

function normalizeFormatosDetalhes(raw) {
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

function getSymbolUrl(token) {
  if (!token && token !== 0) return null;
  let s = String(token).trim();
  s = s.replace(/^[\{]+|[\}]+$/g, "");
  if (/^t$/i.test(s)) return `https://svgs.scryfall.io/card-symbols/T.svg`;
  const name = s.replace(/\//g, "").replace(/\s+/g, "").toUpperCase();
  return `https://svgs.scryfall.io/card-symbols/${encodeURIComponent(
    name
  )}.svg`;
}

function makeManaImgHtml(token, cls = "simbolo-mana") {
  const s = String(token || "").trim();
  const url = getSymbolUrl(s);
  const localName = s.replace(/\//g, "_").replace(/\s+/g, "").toUpperCase();
  const localPath = `/assets/img/mana/${localName}.svg`;
  if (!url) return "";
  const esc = s.replace(/'/g, "\\'");
  return `<img src="${url}" alt="${s}" class="${cls}" onerror="splitToken(this,'${esc}','${cls}')">`;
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
        const num = m[1];
        const rest = m[2];
        parts = [num].concat(rest.split(""));
      } else if (raw.length > 1) {
        parts = raw.split("");
      } else {
        parts = [raw];
      }
    }

    const doc = el.ownerDocument || document;
    const frag = doc.createDocumentFragment();

    const nh = raw.match(/^(\d+)([A-Za-z])$/);
    if (nh) {
      const wrapper = doc.createElement("span");
      wrapper.className = "mana-num-hybrid";
      const numSpan = doc.createElement("span");
      numSpan.className = "mana-num";
      numSpan.textContent = nh[1];
      const img = doc.createElement("img");
      img.className = cls || el.className || "";
      img.alt = nh[2];
      const src = getSymbolUrl(nh[2]);
      const local =
        "/assets/img/mana/" +
        String(nh[2]).replace(/\//g, "_").replace(/\s+/g, "").toUpperCase() +
        ".svg";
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

async function carregarDetalhes() {
  const urlParams = new URLSearchParams(window.location.search);
  const cartaId = parseInt(urlParams.get("id"));

  const carta = await carregarCartaPorId(cartaId);

  if (!carta) {
    document.body.innerHTML =
      "<div class='container mt-5'><h1 class='text-danger'>Carta não encontrada</h1><a href='../index.html' class='btn btn-primary'>Voltar para a página inicial</a></div>";
    return;
  }

  if (
    carta.imagem &&
    !carta.imagem.startsWith("../") &&
    !/^https?:\/\//i.test(carta.imagem)
  ) {
    carta.imagem = "../" + carta.imagem;
  }

  if (carta.fotosVinculadas) {
    carta.fotosVinculadas.forEach((foto) => {
      if (
        foto.imagem &&
        !foto.imagem.startsWith("../") &&
        !/^https?:\/\//i.test(foto.imagem)
      ) {
        foto.imagem = "../" + foto.imagem;
      }
    });
  }

  const imagemElement = document.getElementById("carta-imagem");
  const nomeElement = document.getElementById("carta-nome");
  const precoElement = document.getElementById("carta-preco");
  const descricaoElement = document.getElementById("carta-descricao");
  const custoManaElement = document.getElementById("carta-custo-mana");
  const raridadeElement = document.getElementById("carta-raridade");
  const poderResistenciaElement = document.getElementById(
    "carta-poder-resistencia"
  );
  const lealdadeElement = document.getElementById("carta-lealdade");
  const formatoElement = document.getElementById("carta-formato");
  const idiomaElement = document.getElementById("carta-idioma");
  const coresElement = document.getElementById("carta-cores");
  const artistaElement = document.getElementById("carta-artista");
  const setElement = document.getElementById("carta-set");
  const numeroElement = document.getElementById("carta-numero");
  const textoElement = document.getElementById("carta-texto");

  if (imagemElement) {
    imagemElement.src = carta.imagem;
    imagemElement.alt = carta.nome;
  }
  try {
    const btnFav = document.getElementById("btn-fav-detalhe");
    if (btnFav) {
      btnFav.style.display = "";
      btnFav.innerHTML = '<i class="fa fa-star"></i>';
      btnFav.setAttribute("data-id", String(carta.id));
      try {
        attachFavoriteHandlers();
        updateAllFavoriteButtons();
      } catch (e) {}
      try {
        if (typeof isFavorited === "function" && isFavorited(carta.id))
          btnFav.classList.add("favorited");
        else btnFav.classList.remove("favorited");
      } catch (e) {}
    }
  } catch (e) {}
  if (nomeElement) nomeElement.textContent = carta.nome;
  if (precoElement) precoElement.textContent = carta.preco;
  if (descricaoElement) descricaoElement.textContent = carta.descricao;
  if (raridadeElement) raridadeElement.textContent = carta.raridade;

  if (custoManaElement) {
    if (carta.custoMana) {
      let custoHTML = "";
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
      const tokens = parseManaTokens(carta.custoMana);
      const manaStr = (carta.custoMana || "")
        .toString()
        .replace(/\{|\}/g, "")
        .replace(/\s+/g, "");
      for (let token of tokens) {
        custoHTML += makeManaImgHtml(token, "simbolo-mana");
      }
      custoManaElement.innerHTML = custoHTML || "—";
    } else {
      custoManaElement.textContent = "—";
    }
  }

  if (poderResistenciaElement) {
    if (carta.detalhes.poder && carta.detalhes.resistencia) {
      poderResistenciaElement.textContent = `${carta.detalhes.poder}/${carta.detalhes.resistencia}`;
    } else {
      poderResistenciaElement.textContent = "—";
    }
  }

  if (lealdadeElement) {
    lealdadeElement.textContent = carta.detalhes.lealdade || "—";
  }

  if (formatoElement)
    formatoElement.textContent = normalizeFormatosDetalhes(
      carta.detalhes.formato
    );
  if (idiomaElement) idiomaElement.textContent = "Inglês";
  if (artistaElement) artistaElement.textContent = carta.detalhes.artista;
  if (setElement) {
    setElement.textContent = carta.detalhes.set || "";
    if (carta.set_code) {
      (async () => {
        try {
          const res = await fetch(
            "https://api.scryfall.com/sets/" +
              encodeURIComponent(carta.set_code)
          );
          if (res.ok) {
            const sdata = await res.json();
            const icon =
              sdata.icon_svg_uri ||
              sdata.icon_svg ||
              sdata.icon_uri ||
              sdata.icon;
            if (icon) {
              setElement.innerHTML = `<img src="${icon}" style="height:20px; margin-right:8px; vertical-align:middle"> ${
                carta.detalhes.set || ""
              }`;
            }
          }
        } catch (e) {}
      })();
    }
  }
  if (numeroElement) numeroElement.textContent = carta.detalhes.numero;

  if (coresElement) {
    coresElement.innerHTML = "";
    const mapCor = {
      branco: "W",
      azul: "U",
      preto: "B",
      vermelho: "R",
      verde: "G",
      incolor: "C",
    };
    carta.cores.forEach((cor) => {
      const token = mapCor[cor] || "C";
      const wrapper = document.createElement("span");
      wrapper.innerHTML = makeManaImgHtml(token, "simbolo-mana");
      if (wrapper.firstChild) {
        wrapper.firstChild.alt = cor;
        coresElement.appendChild(wrapper.firstChild);
      }
    });
  }

  if (textoElement) {
    textoElement.textContent = carta.detalhes.texto;
  }

  carregarFotosVinculadas(carta);
}

function carregarFotosVinculadas(carta) {
  const containerFotos = document.getElementById("fotos-vinculadas");
  if (!containerFotos || !carta.fotosVinculadas) return;

  containerFotos.innerHTML = "";

  carta.fotosVinculadas.forEach((foto, index) => {
    const divFoto = document.createElement("div");
    divFoto.className = "col-md-4 mb-3";

    divFoto.innerHTML = `
      <div class="foto-vinculada">
        <div class="foto-container" onclick="abrirModalImagem('${foto.imagem}', '${foto.titulo}')">
          <img src="${foto.imagem}" alt="${foto.titulo}">
        </div>
        <h6 class="text-center mt-2 text-muted">${foto.titulo}</h6>
      </div>
    `;

    containerFotos.appendChild(divFoto);
  });

  criarModalImagem();
}

function criarModalImagem() {
  if (document.getElementById("modalImagem")) return;

  const modal = document.createElement("div");
  modal.className = "modal fade";
  modal.id = "modalImagem";
  modal.setAttribute("tabindex", "-1");
  modal.innerHTML = `
    <div class="modal-dialog modal-fullscreen">
      <div class="modal-content">
        <div class="modal-header">
          <h5 class="modal-title text-white" id="modalImagemTitulo">Visualizar Imagem</h5>
          <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal"></button>
        </div>
        <div class="modal-body d-flex justify-content-center align-items-center">
          <img id="modalImagemSrc" src="" alt="" style="max-width: 100%; max-height: 100%; object-fit: contain;">
        </div>
      </div>
    </div>
  `;

  document.body.appendChild(modal);
}

function abrirModalImagem(src, titulo) {
  const modalImagem = document.getElementById("modalImagem");
  const modalTitulo = document.getElementById("modalImagemTitulo");
  const modalSrc = document.getElementById("modalImagemSrc");

  if (modalTitulo) modalTitulo.textContent = titulo;
  if (modalSrc) modalSrc.src = src;

  const modal = new bootstrap.Modal(modalImagem);
  modal.show();
}

async function configurarNavegacaoCartas() {
  const btnAnterior = document.getElementById("carta-anterior");
  const btnProxima = document.getElementById("carta-proxima");

  if (!btnAnterior || !btnProxima) return;

  await carregarCartasDaAPI();

  const urlParams = new URLSearchParams(window.location.search);
  const cartaAtual = parseInt(urlParams.get("id"));
  const origem = urlParams.get("origem") || "todas";

  const carta = (window.cartas || []).find((c) => c.id === cartaAtual);
  if (!carta) return;

  let cartasParaNavegacao;
  if (origem === "destaque") {
    cartasParaNavegacao = (window.cartas || []).filter(
      (c) => c._categoria === "Destaque" || c.categoria === "Destaque"
    );
  } else {
    cartasParaNavegacao = window.cartas || [];
  }

  const indexAtual = cartasParaNavegacao.findIndex((c) => c.id === cartaAtual);

  if (indexAtual > 0) {
    const cartaAnterior = cartasParaNavegacao[indexAtual - 1];
    btnAnterior.addEventListener("click", () => {
      window.location.href = `../html/detalhes.html?id=${cartaAnterior.id}&origem=${origem}`;
    });
    btnAnterior.disabled = false;
    btnAnterior.title = `← ${cartaAnterior.nome}`;
  } else {
    btnAnterior.disabled = true;
    const contexto = origem === "destaque" ? "cartas em destaque" : "coleção";
    btnAnterior.title = `Primeira carta da ${contexto}`;
  }

  if (indexAtual < cartasParaNavegacao.length - 1) {
    const cartaProxima = cartasParaNavegacao[indexAtual + 1];
    btnProxima.addEventListener("click", () => {
      window.location.href = `../html/detalhes.html?id=${cartaProxima.id}&origem=${origem}`;
    });
    btnProxima.disabled = false;
    btnProxima.title = `${cartaProxima.nome} →`;
  } else {
    btnProxima.disabled = true;
    const contexto = origem === "destaque" ? "cartas em destaque" : "coleção";
    btnProxima.title = `Última carta da ${contexto}`;
  }
}

document.addEventListener("DOMContentLoaded", async () => {
  await carregarDetalhes();
  await configurarNavegacaoCartas();
});
