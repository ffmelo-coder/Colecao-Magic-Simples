async function fetchJson(url, opts = {}) {
  const res = await fetch(url, opts);
  if (!res.ok) throw new Error("HTTP " + res.status);
  return res.json();
}

function createMiniCard(carta, options = {}) {
  const col = document.createElement("div");
  col.className = "col";
  const novaBadge = options.isNew
    ? '<span class="badge bg-danger ms-1">Nova</span>'
    : "";
  const featuredChecked = options.featured ? "checked" : "";
  const img = carta.imagem || "";
  col.innerHTML = `
    <div class="card h-100 shadow" style="min-height:320px;">
      <div style="height:180px; display:flex; align-items:center; justify-content:center; background:#f8f9fa;">
        <img src="${img}" alt="${
    carta.nome
  }" style="max-height:100%; max-width:100%; object-fit:contain;">
      </div>
      <div class="card-body d-flex flex-column">
        <h6 class="card-title mb-1">${carta.nome} ${novaBadge}</h6>
        <p class="small text-muted mb-2" style="flex:1">${
          carta.resumo || ""
        }</p>
        <div class="d-flex justify-content-between align-items-center">
          <div>
            <button class="btn btn-sm btn-outline-danger btn-delete" data-id="${
              carta.id
            }">Deletar</button>
          </div>
          <div class="form-check form-switch">
            <input class="form-check-input feature-toggle" type="checkbox" id="feat-${
              carta.id
            }" data-id="${carta.id}" ${featuredChecked}>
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

async function loadCards() {
  const all = await fetchJson("/cartas");
  all.forEach((c) => {
    if (!c.importedAt) c.importedAt = null;
  });
  const sorted = all.slice().sort((a, b) => {
    const da = a.importedAt ? new Date(a.importedAt).getTime() : 0;
    const db = b.importedAt ? new Date(b.importedAt).getTime() : 0;
    return db - da;
  });
  const newest = sorted.slice(0, 40);
  const sevenAgo = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const recent = sorted
    .filter((c) => c.importedAt && new Date(c.importedAt).getTime() >= sevenAgo)
    .slice(0, 100);
  const recentIds = new Set(recent.map((c) => c.id));
  const grid = document.getElementById("cards-grid");
  grid.innerHTML = "";
  newest.forEach((c) => {
    const node = createMiniCard(c, {
      isNew: recentIds.has(c.id),
      featured: c.categoria === "Destaque",
    });
    grid.appendChild(node);
  });
  const allContainer = document.getElementById("all-cards");
  allContainer.innerHTML = "";
  sorted.forEach((c) => {
    const node = createMiniCard(c, {
      isNew: recentIds.has(c.id),
      featured: c.categoria === "Destaque",
    });
    allContainer.appendChild(node);
  });
  attachCollectionHandlers();
  refreshFeaturedSidebar(sorted);
}

function attachCollectionHandlers() {
  document.querySelectorAll(".btn-delete").forEach((btn) => {
    if (btn.dataset.bound) return;
    btn.dataset.bound = "1";
    btn.addEventListener("click", async (e) => {
      const id = btn.getAttribute("data-id");
      if (!confirm("Deletar carta id=" + id + " ?")) return;
      try {
        await fetch("/cartas/" + id, { method: "DELETE" });
        loadCards();
      } catch (err) {
        alert("Erro ao deletar");
      }
    });
  });
  document.querySelectorAll(".feature-toggle").forEach((inp) => {
    if (inp.dataset.bound) return;
    inp.dataset.bound = "1";
    inp.addEventListener("change", async (e) => {
      const id = inp.getAttribute("data-id");
      const checked = inp.checked;
      try {
        const all = await fetchJson("/cartas");
        const count = all.filter((c) => c.categoria === "Destaque").length;
        if (checked && count >= 10) {
          alert("Limite de 10 cartas em destaque atingido.");
          inp.checked = false;
          return;
        }
        const body = { categoria: checked ? "Destaque" : "" };
        await fetch("/cartas/" + id, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        loadCards();
      } catch (err) {
        alert("Erro ao atualizar destaque");
      }
    });
  });
}

function refreshFeaturedSidebar(sorted) {
  const featured = sorted.filter((c) => c.categoria === "Destaque");
  const container = document.getElementById("featured-list");
  container.innerHTML = "";
  featured.forEach((c) => {
    const div = document.createElement("div");
    div.className = "d-flex align-items-center gap-2 mb-1";
    div.innerHTML = `<img src="${
      c.imagem || ""
    }" style="height:28px; object-fit:contain; margin-right:6px"> <small>${
      c.nome
    }</small>`;
    container.appendChild(div);
  });
  if (featured.length === 0)
    container.innerHTML =
      '<small class="text-muted">Nenhuma carta em destaque</small>';
}

async function importNames(names, silent) {
  const lines = names
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return;
  const existing = await fetchJson("/cartas");
  const existingNames = new Set(
    existing.map((c) => (c.nome || "").toLowerCase())
  );
  const notFound = [];
  const added = [];
  for (const name of lines) {
    if (existingNames.has(name.toLowerCase())) {
      try {
        const existingCard = existing.find(
          (c) => (c.nome || "").toLowerCase() === name.toLowerCase()
        );
        if (existingCard) {
          const det = existingCard.detalhes || {};
          const missingPT = !(det.poder && det.resistencia) && !det.lealdade;
          if (missingPT) {
            const sres2 = await fetch(
              "https://api.scryfall.com/cards/named?fuzzy=" +
                encodeURIComponent(name)
            );
            const card2 = await sres2.json();
            if (card2 && card2.object !== "error") {
              function findStat2(stat) {
                if (card2[stat]) return card2[stat];
                if (Array.isArray(card2.card_faces)) {
                  for (const f of card2.card_faces)
                    if (f && f[stat]) return f[stat];
                }
                return null;
              }
              const p = findStat2("power");
              const t = findStat2("toughness");
              const l = findStat2("loyalty");
              const newDetalhes = Object.assign({}, det);
              if (p !== null && p !== undefined && String(p).trim() !== "")
                newDetalhes.poder = String(p);
              if (t !== null && t !== undefined && String(t).trim() !== "")
                newDetalhes.resistencia = String(t);
              if (l !== null && l !== undefined && String(l).trim() !== "")
                newDetalhes.lealdade = String(l);

              if (
                (!det.poder && newDetalhes.poder) ||
                (!det.resistencia && newDetalhes.resistencia) ||
                (!det.lealdade && newDetalhes.lealdade)
              ) {
                await fetch("/cartas/" + existingCard.id, {
                  method: "PATCH",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ detalhes: newDetalhes }),
                });
              }
            }
          }
        }
      } catch (e) {}

      try {
        const raw = sessionStorage.getItem("usuarioCorrente");
        if (raw) {
          const usuario = JSON.parse(raw);
          if (usuario && usuario.id && existingCard) {
            let entrada = null;
            try {
              const resp = await fetch(
                `/colecoesPrivadas?usuarioId=${encodeURIComponent(usuario.id)}`
              );
              if (resp.ok) {
                const arr = await resp.json();
                if (Array.isArray(arr) && arr.length > 0) entrada = arr[0];
              }
            } catch (err) {
              console.warn(err);
            }
            if (!entrada) {
              try {
                const post = await fetch("/colecoesPrivadas", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    usuarioId: usuario.id,
                    cartas: [],
                    destaques: [],
                  }),
                });
                if (post.ok) entrada = await post.json();
              } catch (err) {
                console.warn(err);
              }
            }
            if (entrada) {
              const cur = Array.isArray(entrada.cartas)
                ? entrada.cartas.slice()
                : [];
              if (cur.indexOf(existingCard.id) === -1) {
                cur.push(existingCard.id);
                try {
                  await fetch(`/colecoesPrivadas/${entrada.id}`, {
                    method: "PATCH",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ cartas: cur }),
                  });
                } catch (err) {
                  console.warn("Erro ao atualizar colecao privada", err);
                }
              }
            }
          }
        }
      } catch (err) {
        console.warn("Erro ao tentar adicionar carta à coleção privada", err);
      }
      continue;
    }
    try {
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
      const price =
        card.prices && card.prices.usd ? "$" + card.prices.usd : "—";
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
          for (const f of card.card_faces) {
            if (f && f[stat]) return f[stat];
          }
        }
        return null;
      }
      const poder = findStat("power");
      const resistencia = findStat("toughness");
      const lealdade = findStat("loyalty");
      console.debug("Import: found stats for", card.name, {
        poder,
        resistencia,
        lealdade,
      });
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
      console.debug("Import: POST body for", name, body);
      if (post.ok) {
        added.push(name);
        existingNames.add(name.toLowerCase());
      } else {
        notFound.push(name);
      }
    } catch (e) {
      notFound.push(name);
    }
  }
  const resultDiv = document.getElementById("import-result");
  if (!silent) {
    resultDiv.innerHTML = `Adicionados: ${added.length} &nbsp; Não encontrados/erro: ${notFound.length}`;
    if (notFound.length > 0)
      resultDiv.innerHTML += `<div class="mt-2"><strong>Não encontrados:</strong><ul>${notFound
        .map((n) => "<li>" + n + "</li>")
        .join("")}</ul></div>`;
  }
  loadCards();
}

document.addEventListener("DOMContentLoaded", () => {
  loadCards();
  document.getElementById("btn-import").addEventListener("click", async () => {
    const txt = document.getElementById("import-text").value;
    await importNames(txt, false);
  });
  document
    .getElementById("btn-import-silent")
    .addEventListener("click", async () => {
      const txt = document.getElementById("import-text").value;
      await importNames(txt, true);
    });
  document.getElementById("btn-clear").addEventListener("click", () => {
    document.getElementById("import-text").value = "";
    document.getElementById("import-result").innerHTML = "";
  });
});
