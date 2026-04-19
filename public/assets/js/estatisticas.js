const CARTAS_URL = "/cartas";

let chartCores,
  chartRaridade,
  chartCustoMana,
  chartTipos,
  chartCategorias,
  chartValorMedio;

function getCurrentUser() {
  try {
    let raw = sessionStorage.getItem("usuarioCorrente");
    if (!raw) raw = localStorage.getItem("usuarioCorrente");
    if (!raw) return null;
    return JSON.parse(raw);
  } catch (e) {
    return null;
  }
}

async function carregarDados() {
  try {
    const user = getCurrentUser();

    if (user && (user.id || user.login)) {
      const q = `/colecoesPrivadas?usuarioId=${encodeURIComponent(user.id)}`;
      const resp = await fetch(q);
      const arr = await resp.json();
      if (Array.isArray(arr) && arr.length > 0) {
        const colecao = arr[0];
        if (!colecao.cartas || colecao.cartas.length === 0) return [];
        const respCartas = await fetch(CARTAS_URL);
        const todas = await respCartas.json();

        const cartasInfo = Array.isArray(colecao.cartas) ? colecao.cartas : [];
        const ids = cartasInfo.map((item) =>
          typeof item === "object" ? item.id : item
        );

        const destaquesUsuario = Array.isArray(colecao.destaques)
          ? colecao.destaques.map(String)
          : [];

        const cartasComData = {};
        cartasInfo.forEach((item) => {
          if (typeof item === "object" && item.id) {
            cartasComData[item.id] = item.adicionadoEm;
          }
        });

        const cartas = todas.filter((c) => ids.indexOf(c.id) !== -1);

        cartas.forEach((c) => {
          c._adicionadoEmUsuario = cartasComData[c.id];
          if (destaquesUsuario.indexOf(String(c.id)) !== -1) {
            c._categoria = "Destaque";
          } else if (ids.length > 0 && ids.indexOf(c.id) >= ids.length - 20) {
            c._categoria = "Novas";
          } else {
            c._categoria = "Import";
          }
        });
        return cartas;
      }
      return [];
    }

    const respPublic = await fetch("/colecaoPublica");
    const idsPublic = await respPublic.json();
    if (!Array.isArray(idsPublic) || idsPublic.length === 0) return [];
    const respCartas = await fetch(CARTAS_URL);
    const todas = await respCartas.json();
    return todas.filter((c) => idsPublic.indexOf(c.id) !== -1);
  } catch (error) {
    console.error("Erro ao carregar dados:", error);
    return [];
  }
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
  document.getElementById("valorTotal").textContent = `$ ${valorTotal.toFixed(
    2
  )}`;
}

function criarGraficoCores(cartas) {
  const coresCount = {};

  cartas.forEach((carta) => {
    carta.cores.forEach((cor) => {
      coresCount[cor] = (coresCount[cor] || 0) + 1;
    });
  });

  const labels = Object.keys(coresCount);
  const data = Object.values(coresCount);

  const coresMap = {
    branco: "#F0E68C",
    azul: "#1E90FF",
    preto: "#2F4F4F",
    vermelho: "#DC143C",
    verde: "#228B22",
    incolor: "#D3D3D3",
  };

  const backgroundColors = labels.map((label) => coresMap[label] || "#808080");

  const ctx = document.getElementById("chartCores").getContext("2d");
  chartCores = new Chart(ctx, {
    type: "pie",
    data: {
      labels: labels.map((l) => l.charAt(0).toUpperCase() + l.slice(1)),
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
        title: {
          display: false,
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

  const ctx = document.getElementById("chartRaridade").getContext("2d");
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

function extrairCustoManaConvertido(custoMana) {
  if (!custoMana) return 0;

  let total = 0;
  const numeros = custoMana.match(/\d+/g);
  if (numeros) {
    total = numeros.reduce((acc, num) => acc + parseInt(num), 0);
  }

  const simbolos = custoMana.match(/[WUBRG]/g);
  if (simbolos) {
    total += simbolos.length;
  }

  return total;
}

function criarGraficoCustoMana(cartas) {
  const custoCount = {};

  cartas.forEach((carta) => {
    const custo = extrairCustoManaConvertido(carta.custoMana);
    custoCount[custo] = (custoCount[custo] || 0) + 1;
  });

  const custosOrdenados = Object.keys(custoCount)
    .sort((a, b) => parseInt(a) - parseInt(b))
    .map((k) => parseInt(k));
  const data = custosOrdenados.map((custo) => custoCount[custo]);

  const ctx = document.getElementById("chartCustoMana").getContext("2d");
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
        x: {
          title: {
            display: true,
            text: "Custo de Mana Convertido",
          },
        },
      },
      plugins: {
        legend: {
          display: true,
          position: "top",
        },
      },
    },
  });
}

function criarGraficoTipos(cartas) {
  const tiposCount = {};

  const tiposValidos = [
    "Artifact",
    "Creature",
    "Enchantment",
    "Instant",
    "Land",
    "Planeswalker",
    "Sorcery",
    "Tribal",
    "Legendary",
  ];

  cartas.forEach((carta) => {
    const parteTipos = carta.descricao.split("—")[0].trim();

    const tipos = parteTipos.split(" ");

    tipos.forEach((tipo) => {
      if (tiposValidos.includes(tipo)) {
        tiposCount[tipo] = (tiposCount[tipo] || 0) + 1;
      }
    });
  });

  const labels = Object.keys(tiposCount).sort();
  const data = labels.map((label) => tiposCount[label]);

  const ctx = document.getElementById("chartTipos").getContext("2d");
  chartTipos = new Chart(ctx, {
    type: "bar",
    data: {
      labels: labels,
      datasets: [
        {
          label: "Quantidade",
          data: data,
          backgroundColor: "rgba(153, 102, 255, 0.7)",
          borderColor: "rgba(153, 102, 255, 1)",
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

  const ctx = document.getElementById("chartCategorias").getContext("2d");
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
        title: {
          display: true,
          text: "Distribuição por Categoria",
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

  const ctx = document.getElementById("chartValorMedio").getContext("2d");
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
        title: {
          display: true,
          text: "Valor Médio por Categoria",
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

async function inicializarGraficos() {
  const cartas = await carregarDados();

  if (cartas.length === 0) {
    console.error("Nenhuma carta carregada!");
    return;
  }

  calcularEstatisticas(cartas);

  criarGraficoCores(cartas);
  criarGraficoRaridade(cartas);
  criarGraficoCustoMana(cartas);
  criarGraficoTipos(cartas);
  criarGraficoCategorias(cartas);
  criarGraficoValorMedio(cartas);
}

document.addEventListener("DOMContentLoaded", inicializarGraficos);
