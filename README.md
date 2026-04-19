# Coleção Magic — Instruções rápidas

Passos mínimos para rodar o projeto localmente e testar a importação de cartas.

1. Iniciar o servidor (API JSON Server)

No PowerShell, a partir da raiz do projeto execute:

```powershell
npx json-server --watch db/db.json --port 3000
```

2. Abrir a interface

Abra no navegador:

http://localhost:3000/index.html

3. Credenciais de teste

Você pode usar os usuários já presentes no frontend de exemplo:

- login: `admin` / senha: `123`
- login: `user` / senha: `123`

4. Testar adicionar cartas (import)

- Vá em **Gerenciar Coleção** (`/html/gerenciar_colecao.html`).
- No campo de importação cole nomes de cartas, um por linha. Exemplos válidos para testar:

```
Lightning Bolt
Rancor
Counterspell
Brainstorm
```

- Clique em **Importar para minha coleção** (ou **Importar silencioso**). O sistema buscará no Scryfall e adicionará as cartas ao banco (`/cartas`).

5. Favoritos e Perfil

- Após logar, clique no botão do header (nome do usuário) para acessar o `Perfil`.
- Em qualquer cartão, use o botão de estrela para marcar como favorito. Favoritos são persistidos na coleção privada do usuário.

6. Reset / banco de dados

- O arquivo persistente é `db/db.json`. Se quiser resetar dados, edite esse arquivo manualmente e reinicie o `json-server`.

Problemas comuns

- Se um link abrir `/html/index.html` por engano, atualize os links no menu para `/index.html` (já ajustado na versão atual).
- Se a importação falhar por causa da API externa, verifique a conexão com a internet (Scryfall).

Se quiser, eu posso também adicionar um script npm para iniciar o json-server (ex.: `npm run start-api`).

---

Arquivo de referência: `db/db.json` (conteúdo usado pelo JSON Server)
