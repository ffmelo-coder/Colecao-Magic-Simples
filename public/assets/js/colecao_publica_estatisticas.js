let chartCores,
  chartRaridade,
  chartCustoMana,
  chartTipos,
  chartCategorias,
  chartValorMedio;

async function fetchJson(url, opts = {}) {
  const res = await fetch(url, opts);
  if (!res.ok) throw new Error("HTTP " + res.status);
  return res.json();
}

function extrairValor(precoString) {
  try {
    if (!precoString && precoString !== 0) return 0;
    const s = String(precoString).trim();
    const m = s.match(/-?\d+[\.,]?\d*/);
    if (!m) return 0;
    const numStr = m[0].replace(",", ".");
    const v = parseFloat(numStr);
    return isNaN(v) ? 0 : v;
  } catch (e) {
    return 0;
  }
}

async function initEstatisticasPublicas() {
  const status = document.getElementById("status-msg");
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

    if (!usuarioId) {
      status.textContent = "Erro: ID de usuário não fornecido.";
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

    const cartasColecao = todas.filter(
      (c) => idsStr.indexOf(String(c.id)) !== -1
    );

    cartasColecao.forEach((c) => {
      if (destaquesUsuario.indexOf(String(c.id)) !== -1) {
        c._categoria = "Destaque";
      } else if (ids.length > 0 && ids.indexOf(c.id) >= ids.length - 20) {
        c._categoria = "Novas";
      } else {
        c._categoria = "Import";
      }
    });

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

    calcularEstatisticas(cartasColecao);
  } catch (error) {
    console.error("Erro ao carregar estatísticas públicas:", error);
    status.textContent = "Erro ao carregar as estatísticas.";
  }
}

function calcularEstatisticas(cartas) {
  const totalCartas = cartas.length;
  const totalMythic = cartas.filter((c) => c.raridade === "Mythic Rare").length;
  const totalRare = cartas.filter((c) => c.raridade === "Rare").length;

  const valorTotal = cartas.reduce((acc, carta) => {
    return acc + extrairValor(carta.preco);
  }, 0);

  document.getElementById("totalCartas").textContent = totalCartas;
  document.getElementById("totalMythic").textContent = totalMythic;
  document.getElementById("totalRare").textContent = totalRare;
  document.getElementById("valorTotal").textContent = `$ ${valorTotal
    .toFixed(2)
    .replace(".", ",")}`;

  criarGraficoCores(cartas);
  criarGraficoRaridade(cartas);
  criarGraficoCustoMana(cartas);
  criarGraficoTipos(cartas);
  criarGraficoCategorias(cartas);
  criarGraficoValorMedio(cartas);
}

function criarGraficoCores(cartas) {
  const coresCount = {};

  cartas.forEach((carta) => {
    const cores = carta.cores || [];
    if (cores.length === 0) {
      coresCount["Incolor"] = (coresCount["Incolor"] || 0) + 1;
    } else {
      cores.forEach((cor) => {
        const corLabel = cor.charAt(0).toUpperCase() + cor.slice(1);
        coresCount[corLabel] = (coresCount[corLabel] || 0) + 1;
      });
    }
  });

  const labels = Object.keys(coresCount);
  const data = Object.values(coresCount);

  const coresMap = {
    Branco: "#F0E68C",
    Azul: "#1E90FF",
    Preto: "#2F4F4F",
    Vermelho: "#DC143C",
    Verde: "#228B22",
    Incolor: "#D3D3D3",
  };

  const backgroundColors = labels.map((label) => coresMap[label] || "#808080");

  const ctx = document.getElementById("chartCores").getContext("2d");
  if (chartCores) chartCores.destroy();
  chartCores = new Chart(ctx, {
    type: "pie",
    data: {
      labels: labels,
      datasets: [
        {
          data: data,
          backgroundColor: backgroundColors,
          borderWidth: 2,
          borderColor: "#fff",
        },
      ],
    },
    options: {
      responsive: true,
      plugins: {
        legend: {
          position: "bottom",
        },
      },
    },
  });
}

function criarGraficoRaridade(cartas) {
  const raridadeCount = {};

  cartas.forEach((carta) => {
    raridadeCount[carta.raridade] = (raridadeCount[carta.raridade] || 0) + 1;
  });

  const labels = Object.keys(raridadeCount);
  const data = Object.values(raridadeCount);

  const ctx = document.getElementById("chartRaridade");
  if (!ctx) return;

  if (chartRaridade) chartRaridade.destroy();

  chartRaridade = new Chart(ctx, {
    type: "bar",
    data: {
      labels: labels,
      datasets: [
        {
          label: "Quantidade",
          data: data,
          backgroundColor: [
            "rgba(255, 99, 132, 0.7)",
            "rgba(54, 162, 235, 0.7)",
            "rgba(255, 206, 86, 0.7)",
            "rgba(75, 192, 192, 0.7)",
          ],
          borderColor: [
            "rgba(255, 99, 132, 1)",
            "rgba(54, 162, 235, 1)",
            "rgba(255, 206, 86, 1)",
            "rgba(75, 192, 192, 1)",
          ],
          borderWidth: 2,
        },
      ],
    },
    options: {
      responsive: true,
      scales: {
        y: {
          beginAtZero: true,
          ticks: {
            stepSize: 1,
          },
        },
      },
      plugins: {
        legend: {
          display: false,
        },
      },
    },
  });
}

function criarGraficoCustoMana(cartas) {
  const custoCount = {};

  cartas.forEach((carta) => {
    const custo = computeCMC(carta.custoMana);
    custoCount[custo] = (custoCount[custo] || 0) + 1;
  });

  const custosOrdenados = Object.keys(custoCount)
    .sort((a, b) => parseInt(a) - parseInt(b))
    .map((k) => parseInt(k));
  const data = custosOrdenados.map((custo) => custoCount[custo]);

  const ctx = document.getElementById("chartCustoMana");
  if (!ctx) return;

  if (chartCustoMana) chartCustoMana.destroy();

  chartCustoMana = new Chart(ctx, {
    type: "line",
    data: {
      labels: custosOrdenados,
      datasets: [
        {
          label: "Quantidade de Cartas",
          data: data,
          backgroundColor: "rgba(255, 159, 64, 0.2)",
          borderColor: "rgba(255, 159, 64, 1)",
          borderWidth: 3,
          fill: true,
          tension: 0.4,
          pointRadius: 5,
          pointBackgroundColor: "rgba(255, 159, 64, 1)",
        },
      ],
    },
    options: {
      responsive: true,
      scales: {
        y: {
          beginAtZero: true,
          ticks: {
            stepSize: 1,
          },
        },
      },
      plugins: {
        legend: {
          display: true,
        },
      },
    },
  });
}

function criarGraficoTipos(cartas) {
  const tiposDefinidos = [
    "Instant",
    "Sorcery",
    "Artifact",
    "Creature",
    "Land",
    "Enchantment",
    "Planeswalker",
    "Legendary",
    "Battle",
  ];

  const tiposCount = {};
  tiposDefinidos.forEach((tipo) => {
    tiposCount[tipo] = 0;
  });

  cartas.forEach((carta) => {
    const descricao = carta.descricao || "";
    tiposDefinidos.forEach((tipo) => {
      if (descricao.includes(tipo)) {
        tiposCount[tipo]++;
      }
    });
  });

  const labels = tiposDefinidos;
  const data = tiposDefinidos.map((tipo) => tiposCount[tipo]);

  const ctx = document.getElementById("chartTipos");
  if (!ctx) return;

  if (chartTipos) chartTipos.destroy();

  chartTipos = new Chart(ctx, {
    type: "bar",
    data: {
      labels: labels,
      datasets: [
        {
          label: "Quantidade",
          data: data,
          backgroundColor: "rgba(147, 112, 219, 0.7)",
          borderColor: "rgba(147, 112, 219, 1)",
          borderWidth: 2,
        },
      ],
    },
    options: {
      indexAxis: "y",
      responsive: true,
      scales: {
        x: {
          beginAtZero: true,
          ticks: {
            stepSize: 1,
          },
        },
      },
      plugins: {
        legend: {
          display: false,
        },
      },
    },
  });
}

function criarGraficoCategorias(cartas) {
  const categoriasCount = {};

  cartas.forEach((carta) => {
    const cat = carta._categoria || carta.categoria || "Import";
    categoriasCount[cat] = (categoriasCount[cat] || 0) + 1;
  });

  const labels = Object.keys(categoriasCount);
  const data = Object.values(categoriasCount);

  const ctx = document.getElementById("chartCategorias");
  if (!ctx) return;

  if (chartCategorias) chartCategorias.destroy();

  chartCategorias = new Chart(ctx, {
    type: "doughnut",
    data: {
      labels: labels,
      datasets: [
        {
          data: data,
          backgroundColor: [
            "rgba(255, 99, 132, 0.7)",
            "rgba(54, 162, 235, 0.7)",
            "rgba(255, 206, 86, 0.7)",
          ],
          borderColor: [
            "rgba(255, 99, 132, 1)",
            "rgba(54, 162, 235, 1)",
            "rgba(255, 206, 86, 1)",
          ],
          borderWidth: 2,
        },
      ],
    },
    options: {
      responsive: true,
      plugins: {
        legend: {
          position: "bottom",
        },
      },
    },
  });
}

function criarGraficoValorMedio(cartas) {
  const categorias = {};

  cartas.forEach((carta) => {
    const cat = carta._categoria || carta.categoria || "Import";
    if (!categorias[cat]) {
      categorias[cat] = { total: 0, count: 0 };
    }
    categorias[cat].total += extrairValor(carta.preco);
    categorias[cat].count += 1;
  });

  const labels = Object.keys(categorias);
  const data = labels.map(
    (cat) => categorias[cat].total / categorias[cat].count
  );

  const ctx = document.getElementById("chartValorMedio");
  if (!ctx) return;

  if (chartValorMedio) chartValorMedio.destroy();

  chartValorMedio = new Chart(ctx, {
    type: "polarArea",
    data: {
      labels: labels,
      datasets: [
        {
          label: "Valor Médio ($)",
          data: data,
          backgroundColor: [
            "rgba(255, 99, 132, 0.5)",
            "rgba(54, 162, 235, 0.5)",
            "rgba(255, 206, 86, 0.5)",
          ],
          borderColor: [
            "rgba(255, 99, 132, 1)",
            "rgba(54, 162, 235, 1)",
            "rgba(255, 206, 86, 1)",
          ],
          borderWidth: 2,
        },
      ],
    },
    options: {
      responsive: true,
      plugins: {
        legend: {
          position: "bottom",
        },
        tooltip: {
          callbacks: {
            label: function (context) {
              return context.label + ": $ " + context.parsed.r.toFixed(2);
            },
          },
        },
      },
      scales: {
        r: {
          beginAtZero: true,
        },
      },
    },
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

document.addEventListener("DOMContentLoaded", initEstatisticasPublicas);
