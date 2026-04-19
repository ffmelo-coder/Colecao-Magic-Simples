async function fetchJson(url, opts = {}) {
  const res = await fetch(url, opts);
  if (!res.ok) throw new Error("HTTP " + res.status);
  return res.json();
}

function createMiniCard(carta, options = {}) {
  const col = document.createElement("div");
  col.className = "col-lg-3 col-md-4 col-sm-6 mb-3";
  const img = carta.imagem || "";
  col.innerHTML = `
    <div class="card h-100 shadow" style="min-height:320px;">
      <div style="height:180px; display:flex; align-items:center; justify-content:center; background:#f8f9fa;">
        <img src="${img}" alt="${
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
  return col;
}

async function initFavoritosPublicos() {
  const status = document.getElementById("status-msg");
  const container = document.getElementById("cards-list");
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
      status.textContent = "Coleção não encontrada ou está vazia.";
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

    const destaquesUsuario = Array.isArray(colecaoData.destaques)
      ? colecaoData.destaques.map(String)
      : [];

    const cartasEmDestaque = todas.filter(
      (c) => destaquesUsuario.indexOf(String(c.id)) !== -1
    );

    if (cartasEmDestaque.length > 0) {
      cartasEmDestaque.forEach((c) => {
        const node = createMiniCard(c);
        container.appendChild(node);
      });
      status.textContent = `${cartasEmDestaque.length} carta(s) em destaque`;
    } else {
      container.innerHTML =
        '<div class="col-12"><small class="text-muted">Nenhuma carta em destaque.</small></div>';
      status.textContent = "Este usuário não tem cartas em destaque.";
    }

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

    attachSearchHandlers(cartasEmDestaque, container);
  } catch (error) {
    console.error("Erro ao carregar favoritos públicos:", error);
    status.textContent = "Erro ao carregar os favoritos.";
  }
}

function attachSearchHandlers(cartasEmDestaque, container) {
  const pesquisaForms = Array.from(document.querySelectorAll(".pesquisa form"));

  pesquisaForms.forEach((form) => {
    const inputs = form.querySelectorAll("input");
    const btnBuscar = form.querySelector(".buscar");

    if (!btnBuscar) return;

    btnBuscar.addEventListener("click", async (e) => {
      e.preventDefault();

      const nome = inputs[0]?.value.toLowerCase() || "";
      const custoMana = inputs[1]?.value || "";

      let result = [...cartasEmDestaque];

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

      renderSearchResults(result, container);
    });
  });

  const botoesCores = Array.from(
    document.querySelectorAll(".botoes-cores button")
  );
  let coresAtivas = new Set();

  botoesCores.forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      btn.classList.toggle("ativo");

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
        if (btn.classList.contains("ativo")) {
          coresAtivas.add(cor);
        } else {
          coresAtivas.delete(cor);
        }
      }

      let result = [...cartasEmDestaque];
      if (coresAtivas.size > 0) {
        result = result.filter((c) => {
          const cores = c.cores || [];

          return Array.from(coresAtivas).every((corSelecionada) =>
            cores.includes(corSelecionada)
          );
        });
      }

      renderSearchResults(result, container);
    });
  });
}

function renderSearchResults(cartas, container) {
  container.innerHTML = "";

  if (cartas.length === 0) {
    container.innerHTML =
      '<div class="col-12"><small class="text-muted">Nenhuma carta encontrada.</small></div>';
    return;
  }

  cartas.forEach((c) => {
    const node = createMiniCard(c);
    container.appendChild(node);
  });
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

document.addEventListener("DOMContentLoaded", initFavoritosPublicos);
