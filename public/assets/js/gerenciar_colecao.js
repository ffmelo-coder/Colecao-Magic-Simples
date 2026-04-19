async function fetchJson(url, opts = {}) {
  const res = await fetch(url, opts);
  if (!res.ok) throw new Error("HTTP " + res.status);
  return res.json();
}

function extrairIdsDoArray(cartasArray) {
  if (!Array.isArray(cartasArray)) return [];
  return cartasArray.map((item) =>
    typeof item === "object" && item.id ? item.id : item
  );
}

function criarCartaComTimestamp(cartaId) {
  return {
    id: cartaId,
    adicionadoEm: new Date().toISOString(),
  };
}

function makeCardRow(carta, isDestaque) {
  const col = document.createElement("div");
  col.className = "col-lg-3 col-md-4 col-sm-6 mb-3";
  col.innerHTML = `
    <div class="card h-100 shadow" data-id="${carta.id}">
      <div style="height:180px; display:flex; align-items:center; justify-content:center; background:#f8f9fa;">
        <img src="${carta.imagem || ""}" alt="${
    carta.nome || ""
  }" style="max-height:100%; max-width:100%; object-fit:contain;">
      </div>
      <div class="card-body d-flex flex-column">
        <h6 class="card-title mb-1">${carta.nome}</h6>
        <p class="small text-muted mb-2" style="flex:1">${
          carta.resumo || ""
        }</p>
        <div class="d-flex justify-content-between align-items-center mt-auto">
          <div>
            <button class="btn btn-sm btn-outline-danger btn-remove" data-id="${
              carta.id
            }">Remover</button>
          </div>
          <div class="form-check form-switch">
            <input class="form-check-input feature-toggle" type="checkbox" id="feat-${
              carta.id
            }" data-id="${carta.id}" ${isDestaque ? "checked" : ""}>
            <label class="form-check-label" for="feat-${
              carta.id
            }">Destaque</label>
          </div>
        </div>
      </div>
    </div>
  `;
  return col;
}

async function initGerenciar() {
  const status = document.getElementById("status-msg");
  try {
    const raw = sessionStorage.getItem("usuarioCorrente");
    if (!raw) {
      window.location = "/html/login.html";
      return;
    }
    const usuario = JSON.parse(raw);
    if (!usuario || !usuario.id) {
      window.location = "/html/login.html";
      return;
    }

    let entrada = null;
    try {
      const resp = await fetch(
        `/colecoesPrivadas?usuarioId=${encodeURIComponent(usuario.id)}`
      );
      if (!resp.ok) throw new Error("Erro ao buscar colecoesPrivadas");
      const arr = await resp.json();
      if (Array.isArray(arr) && arr.length > 0) {
        entrada = arr[0];
      } else {
        const post = await fetch("/colecoesPrivadas", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            usuarioId: usuario.id,
            cartas: [],
            destaques: [],
          }),
        });
        if (!post.ok) throw new Error("Erro ao criar colecaoPrivada");
        entrada = await post.json();
      }
    } catch (e) {
      console.error(e);
      status.textContent = "Erro ao carregar sua coleção.";
      return;
    }

    try {
      document.body.classList.add("no-card-nav");
    } catch (e) {}

    const todas = await fetchJson("/cartas");

    const idsNaColecao = new Set(extrairIdsDoArray(entrada.cartas));

    const container = document.getElementById("cards-list");

    function attachHandlers() {
      document.querySelectorAll(".btn-remove").forEach((btn) => {
        if (btn.__bound) return;
        btn.__bound = true;
        btn.addEventListener("click", async (e) => {
          try {
            e.stopPropagation();
          } catch (_) {}
          const idCarta = parseInt(btn.getAttribute("data-id"));
          try {
            const current = Array.isArray(entrada.cartas)
              ? entrada.cartas.slice()
              : [];

            const idx = current.findIndex(
              (item) => (typeof item === "object" ? item.id : item) === idCarta
            );
            if (idx !== -1) current.splice(idx, 1);

            const currentD = Array.isArray(entrada.destaques)
              ? entrada.destaques.slice()
              : [];
            const idxd = currentD.indexOf(idCarta);
            if (idxd !== -1) currentD.splice(idxd, 1);
            const patch = await fetch(`/colecoesPrivadas/${entrada.id}`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ cartas: current, destaques: currentD }),
            });
            if (!patch.ok) throw new Error("Erro ao atualizar coleção");
            entrada.cartas = current;
            entrada.destaques = currentD;
            renderAll();
          } catch (err) {
            console.error(err);
            alert("Erro ao remover carta da coleção. Tente novamente.");
          }
        });
      });

      document.querySelectorAll(".feature-toggle").forEach((chk) => {
        if (chk.__bound) return;
        chk.__bound = true;
        chk.addEventListener("change", async (e) => {
          const idCarta = parseInt(chk.getAttribute("data-id"));
          try {
            const currentD = Array.isArray(entrada.destaques)
              ? entrada.destaques.slice()
              : [];
            if (chk.checked) {
              if (currentD.indexOf(idCarta) === -1) currentD.push(idCarta);
            } else {
              const i = currentD.indexOf(idCarta);
              if (i !== -1) currentD.splice(i, 1);
            }
            const patch = await fetch(`/colecoesPrivadas/${entrada.id}`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ destaques: currentD }),
            });
            if (!patch.ok) throw new Error("Erro ao atualizar destaques");
            entrada.destaques = currentD;
          } catch (err) {
            console.error(err);
            alert("Erro ao atualizar destaque. Tente novamente.");

            chk.checked = !chk.checked;
          }
        });
      });
    }
    function renderAll() {
      container.innerHTML = "";
      const idsNow = new Set(extrairIdsDoArray(entrada.cartas));
      const destaquesNow = new Set(
        Array.isArray(entrada.destaques) ? entrada.destaques : []
      );

      const cartasDoUsuario = todas.filter((c) => idsNow.has(c.id));
      if (cartasDoUsuario.length === 0) {
        container.innerHTML =
          '<div class="col-12"><small class="text-muted">Sua coleção está vazia. Importe cartas ou adicione-as.</small></div>';
      } else {
        cartasDoUsuario.forEach((c) => {
          const node = makeCardRow(c, destaquesNow.has(c.id));
          container.appendChild(node);
        });
      }
      attachHandlers();
    }

    renderAll();

    try {
      if (typeof attachCardNavHandlers === "function") attachCardNavHandlers();
    } catch (e) {}

    status.textContent =
      "Gerencie apenas suas cartas: remover ou marcar em destaque.";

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

    const pesquisaForms = Array.from(
      document.querySelectorAll(".pesquisa form")
    );

    document
      .querySelectorAll(".pesquisa .botoes-cores button.mana")
      .forEach((b) => {
        if (b.__manaBound) return;
        b.__manaBound = true;
        b.addEventListener("click", (ev) => {
          ev.preventDefault();
          b.classList.toggle("selected");
        });
      });

    pesquisaForms.forEach((form) => {
      form.addEventListener("submit", (ev) => {
        ev.preventDefault();
        const containerPesquisa = form.closest(".pesquisa") || document;
        const nomeInput = form.querySelector('input[type="text"]');
        const custoInput = form.querySelector('input[type="number"]');
        const nome = (nomeInput && (nomeInput.value || ""))
          .trim()
          .toLowerCase();
        const custoVal = custoInput ? custoInput.value : "";

        const selectedColors = Array.from(
          containerPesquisa.querySelectorAll(
            ".botoes-cores button.mana.selected"
          )
        )
          .map((btn) => {
            const cls = Array.from(btn.classList).find((c) =>
              [
                "branca",
                "branco",
                "azul",
                "preta",
                "preto",
                "vermelha",
                "vermelho",
                "verde",
                "incolor",
              ].includes(c)
            );
            if (!cls) return null;

            const MAP = {
              branca: "branco",
              brancos: "branco",
              preta: "preto",
              pretaS: "preto",
              vermelha: "vermelho",
              vermelho: "vermelho",
              azul: "azul",
              verde: "verde",
              incolor: "incolor",
              branco: "branco",
              preto: "preto",
            };
            return MAP[cls] || cls;
          })
          .filter(Boolean);

        const idsNow = new Set(extrairIdsDoArray(entrada.cartas));
        const cartasDoUsuario = todas.filter((c) => idsNow.has(c.id));

        const filtered = cartasDoUsuario.filter((c) => {
          if (!c) return false;
          if (nome) {
            if (!(c.nome || "").toLowerCase().includes(nome)) return false;
          }
          if (custoVal) {
            const cmc = computeCMC(c.custoMana || c.custo || "");
            if (parseInt(custoVal, 10) !== cmc) return false;
          }
          if (selectedColors && selectedColors.length > 0) {
            const coresCarta = Array.isArray(c.cores) ? c.cores : [];

            if (!selectedColors.every((sc) => coresCarta.indexOf(sc) !== -1))
              return false;
          }
          return true;
        });

        container.innerHTML = "";
        if (filtered.length === 0) {
          container.innerHTML =
            '<div class="col-12"><small class="text-muted">Nenhuma carta encontrada para os critérios informados.</small></div>';
        } else {
          filtered.forEach((c) =>
            container.appendChild(
              makeCardRow(
                c,
                Array.isArray(entrada.destaques)
                  ? extrairIdsDoArray(entrada.destaques).indexOf(c.id) !== -1
                  : false
              )
            )
          );
        }
        try {
          attachHandlers();
        } catch (e) {
          console.warn(e);
        }
      });
    });

    document.getElementById("btn-clear")?.addEventListener("click", () => {
      document.getElementById("import-text").value = "";
      document.getElementById("import-result").innerHTML = "";
    });

    document
      .getElementById("btn-import")
      ?.addEventListener("click", async () => {
        const txt = document.getElementById("import-text").value || "";
        await importNames(txt, false, entrada, todas, renderAll);
      });

    document
      .getElementById("btn-import-silent")
      ?.addEventListener("click", async () => {
        const txt = document.getElementById("import-text").value || "";
        await importNames(txt, true, entrada, todas, renderAll);
      });

    document.getElementById("btn-share")?.addEventListener("click", () => {
      const usuarioId = usuario.id;
      const shareLink = `/html/colecao_publica.html?usuarioId=${encodeURIComponent(
        usuarioId
      )}`;
      const fullUrl = `${window.location.origin}${shareLink}`;

      navigator.clipboard
        .writeText(fullUrl)
        .then(() => {
          alert(
            "Link copiado para a área de transferência!\n\n" +
              fullUrl +
              "\n\nVocê pode compartilhar este link para que outros usuários vejam sua coleção."
          );
        })
        .catch(() => {
          const modal = document.createElement("div");
          modal.innerHTML = `
              <div class="modal fade" id="shareModal" tabindex="-1">
                <div class="modal-dialog">
                  <div class="modal-content">
                    <div class="modal-header">
                      <h5 class="modal-title">Compartilhar Coleção</h5>
                      <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
                    </div>
                    <div class="modal-body">
                      <p>Copie o link abaixo para compartilhar sua coleção:</p>
                      <input type="text" class="form-control" value="${fullUrl}" readonly>
                    </div>
                    <div class="modal-footer">
                      <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Fechar</button>
                    </div>
                  </div>
                </div>
              </div>
            `;
          document.body.appendChild(modal);
          const shareModal = new bootstrap.Modal(modal.querySelector(".modal"));
          shareModal.show();
          modal.addEventListener("hidden.bs.modal", () => {
            modal.remove();
          });
        });
    });
  } catch (err) {
    console.error(err);
    document.getElementById("status-msg").textContent = "Erro inesperado.";
  }
}

async function importNames(names, silent, entrada, todas, renderCb) {
  const resultDiv = document.getElementById("import-result");
  const summary = document.getElementById("summary-panel");
  const lines = names
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return;

  let allCards = todas;
  try {
    const respAll = await fetch("/cartas");
    if (respAll.ok) allCards = await respAll.json();
  } catch (e) {}

  const existingNames = new Map();
  allCards.forEach((c) => existingNames.set((c.nome || "").toLowerCase(), c));

  const notFound = [];
  const added = [];
  const addedIds = [];

  for (const name of lines) {
    try {
      const lower = name.toLowerCase();
      if (existingNames.has(lower)) {
        const existingCard = existingNames.get(lower);

        if (!Array.isArray(entrada.cartas)) entrada.cartas = [];
        const idsExist = extrairIdsDoArray(entrada.cartas);
        if (idsExist.indexOf(existingCard.id) === -1) {
          entrada.cartas.push(existingCard.id);
          added.push(name);
          addedIds.push(existingCard.id);
        }
        continue;
      }

      const sres = await fetch(
        "https://api.scryfall.com/cards/named?fuzzy=" + encodeURIComponent(name)
      );
      const card = await sres.json();
      if (card.object === "error") {
        notFound.push(name);
        continue;
      }

      const img =
        (card.image_uris && card.image_uris.normal) ||
        (card.card_faces &&
          card.card_faces[0] &&
          card.card_faces[0].image_uris &&
          card.card_faces[0].image_uris.normal) ||
        "";
      const oracle =
        card.oracle_text ||
        (card.card_faces &&
          card.card_faces
            .map((f) => f.oracle_text)
            .filter(Boolean)
            .join("\n")) ||
        "";
      const mana =
        card.mana_cost ||
        (card.card_faces &&
          card.card_faces[0] &&
          card.card_faces[0].mana_cost) ||
        "";
      const sanitizedMana = mana
        ? mana.replace(/\{|\}/g, "").replace(/\s+/g, "")
        : "";
      const cols =
        card.colors && card.colors.length > 0
          ? card.colors.map(
              (c) =>
                ({
                  W: "branco",
                  U: "azul",
                  B: "preto",
                  R: "vermelho",
                  G: "verde",
                }[c] || "incolor")
            )
          : ["incolor"];
      const rarity = card.rarity
        ? card.rarity.charAt(0).toUpperCase() + card.rarity.slice(1)
        : "";

      let price = "—";
      if (card.prices) {
        if (card.prices.usd) {
          price = "$" + card.prices.usd;
        } else if (card.prices.usd_foil) {
          price = "$" + card.prices.usd_foil;
        } else if (card.prices.usd_etched) {
          price = "$" + card.prices.usd_etched;
        }
      }

      const importedAt = new Date().toISOString();
      const formatos = [];
      if (card.legalities) {
        for (const k of Object.keys(card.legalities)) {
          const val = String(card.legalities[k] || "").toLowerCase();

          if (val === "legal" || (k === "vintage" && val === "restricted")) {
            formatos.push(k);
          }
        }
      }

      const _ALLOWED = [
        "commander",
        "standard",
        "modern",
        "pauper",
        "vintage",
        "legacy",
        "pioneer",
      ];
      const _MAP = { premodern: "vintage" };
      const formatosFiltrados = [];
      for (const f of formatos) {
        const key = String(f).toLowerCase();
        const mapped = _MAP[key] || key;
        if (_ALLOWED.includes(mapped) && !formatosFiltrados.includes(mapped)) {
          formatosFiltrados.push(mapped);
        }
      }
      const detalhe = {
        artista:
          card.artist ||
          (card.card_faces &&
            card.card_faces[0] &&
            card.card_faces[0].artist) ||
          "",
        set: card.set_name || "",
        numero: card.collector_number || "",
        texto: oracle,
        formato: formatosFiltrados
          .map((f) => f.charAt(0).toUpperCase() + f.slice(1))
          .join(", "),
      };
      function findStat(stat) {
        if (card[stat]) return card[stat];
        if (Array.isArray(card.card_faces)) {
          for (const f of card.card_faces) if (f && f[stat]) return f[stat];
        }
        return null;
      }
      const poder = findStat("power");
      const resistencia = findStat("toughness");
      const lealdade = findStat("loyalty");
      if (poder !== null && poder !== undefined && String(poder).trim() !== "")
        detalhe.poder = String(poder);
      if (
        resistencia !== null &&
        resistencia !== undefined &&
        String(resistencia).trim() !== ""
      )
        detalhe.resistencia = String(resistencia);
      if (
        lealdade !== null &&
        lealdade !== undefined &&
        String(lealdade).trim() !== ""
      )
        detalhe.lealdade = String(lealdade);

      const body = {
        nome: card.name,
        preco: price,
        descricao: card.type_line || "",
        custoMana: sanitizedMana,
        cores: cols,
        raridade: rarity,
        categoria: "Import",
        imagem: img,
        resumo: oracle,
        detalhes: detalhe,
        fotosVinculadas: [{ titulo: "Imagem", imagem: img }],
        importedAt,
        set_code: card.set,
      };

      const post = await fetch("/cartas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (post.ok) {
        const created = await post.json();
        if (!Array.isArray(entrada.cartas)) entrada.cartas = [];
        entrada.cartas.push(created.id);
        added.push(name);
        addedIds.push(created.id);
      } else {
        notFound.push(name);
      }
    } catch (e) {
      console.error("Import error for", name, e);
      notFound.push(name);
    }
  }

  try {
    const patch = await fetch(`/colecoesPrivadas/${entrada.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cartas: entrada.cartas }),
    });
    if (!patch.ok)
      throw new Error("Erro ao atualizar colecao depois da importacao");
  } catch (e) {
    console.error(e);

    summary.innerText = "Erro ao salvar coleção depois da importação.";
  }

  if (!silent) {
    resultDiv.innerHTML = `Adicionados: ${added.length} &nbsp; Não encontrados/erro: ${notFound.length}`;
    if (notFound.length > 0)
      resultDiv.innerHTML += `<div class="mt-2"><strong>Não encontrados:</strong><ul>${notFound
        .map((n) => "<li>" + n + "</li>")
        .join("")}</ul></div>`;
  }
  summary.innerHTML = `Adicionados: ${added.length} (${addedIds.join(", ")})`;

  try {
    const respNew = await fetch("/cartas");
    if (respNew.ok) {
      const refreshed = await respNew.json();

      if (Array.isArray(todas)) {
        todas.length = 0;
        refreshed.forEach((x) => todas.push(x));
      }
    }
  } catch (e) {}

  if (typeof renderCb === "function") renderCb();
}

document.addEventListener("DOMContentLoaded", initGerenciar);
