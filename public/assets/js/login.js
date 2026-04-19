const LOGIN_URL = "/html/login.html";
const apiUrl = "/usuarios";

var db_usuarios = {};

var usuarioCorrente = {};

function generateUUID() {
  var d = new Date().getTime();
  var d2 = (performance && performance.now && performance.now() * 1000) || 0;
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) {
    var r = Math.random() * 16;
    if (d > 0) {
      r = (d + r) % 16 | 0;
      d = Math.floor(d / 16);
    } else {
      r = (d2 + r) % 16 | 0;
      d2 = Math.floor(d2 / 16);
    }
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
  });
}

const dadosIniciais = {
  usuarios: [
    {
      id: generateUUID(),
      login: "admin",
      senha: "123",
      nome: "Administrador do Sistema",
      email: "admin@abc.com",
    },
    {
      id: generateUUID(),
      login: "user",
      senha: "123",
      nome: "Usuario Comum",
      email: "user@abc.com",
    },
  ],
};

function initLoginApp() {
  let usuarioCorrenteJSON = localStorage.getItem("usuarioCorrente");
  if (!usuarioCorrenteJSON)
    usuarioCorrenteJSON = sessionStorage.getItem("usuarioCorrente");
  if (usuarioCorrenteJSON) {
    try {
      usuarioCorrente = JSON.parse(usuarioCorrenteJSON);

      sessionStorage.setItem(
        "usuarioCorrente",
        JSON.stringify(usuarioCorrente)
      );
    } catch (e) {
      console.error("Erro ao restaurar usuário:", e);
      usuarioCorrente = {};
    }
  }

  fetch(apiUrl)
    .then((response) => response.json())
    .then((data) => {
      db_usuarios = data;
    })
    .catch((error) => {
      console.error("Erro ao ler usuários via API JSONServer:", error);
      alert("Erro ao ler usuários");
    });
}

function loginUser(login, senha) {
  for (var i = 0; i < db_usuarios.length; i++) {
    var usuario = db_usuarios[i];

    if (login == usuario.login && senha == usuario.senha) {
      usuarioCorrente.id = usuario.id;
      usuarioCorrente.login = usuario.login;
      usuarioCorrente.email = usuario.email;
      usuarioCorrente.nome = usuario.nome;

      try {
        const usuarioJSON = JSON.stringify(usuarioCorrente);
        localStorage.setItem("usuarioCorrente", usuarioJSON);
        sessionStorage.setItem("usuarioCorrente", usuarioJSON);
      } catch (e) {
        console.error("Erro ao salvar usuário:", e);
      }

      return true;
    }
  }

  return false;
}

function logoutUser() {
  try {
    let raw = localStorage.getItem("usuarioCorrente");
    if (!raw) raw = sessionStorage.getItem("usuarioCorrente");
    if (raw) {
      try {
        const u = JSON.parse(raw);
        const ident = u && (u.id || u.login);
        if (ident) localStorage.setItem("ultimo_usuario_favoritos", ident);
      } catch (e) {}
    }
  } catch (e) {}
  usuarioCorrente = {};
  try {
    sessionStorage.removeItem("usuarioCorrente");
  } catch (e) {}
  try {
    localStorage.removeItem("usuarioCorrente");
  } catch (e) {}
  window.location = LOGIN_URL;
}

function addUser(nome, login, senha, email) {
  let newId = generateUUID();
  let usuario = {
    id: newId,
    login: login,
    senha: senha,
    nome: nome,
    email: email,
  };

  fetch(apiUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(usuario),
  })
    .then((response) => response.json())
    .then((data) => {
      if (!Array.isArray(db_usuarios)) db_usuarios = [];
      db_usuarios.push(usuario);
      alert("Usuário inserido com sucesso");
    })
    .catch((error) => {
      console.error("Erro ao inserir usuário via API JSONServer:", error);
      alert("Erro ao inserir usuário");
    });
}

initLoginApp();
