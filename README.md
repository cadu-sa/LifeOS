# Life OS — Sistema Operacional Pessoal

Um **Life OS** completo, 100% client-side (sem servidor próprio), pronto para hospedar gratuitamente no **GitHub Pages** e com todos os dados guardados de forma privada e legível no seu **Google Drive** (`Meu Drive/LifeOS/`).

## Módulos incluídos

1. **Visão Geral (Dashboard)** — resumo do dia com tarefas prioritárias, checklist rápido de hábitos, saldo financeiro do mês e progresso das metas.
2. **Tarefas & Projetos** — visualização em **Kanban** e **Lista**, projetos coloridos, prioridades e prazos.
3. **Hábitos & Rotinas** — matriz interativa dos últimos 7 dias, metas semanais e contagem automática de *streaks*.
4. **Notas / Segundo Cérebro** — organização no método **PARA** (Projetos, Áreas, Recursos, Arquivo), tags, fixação, busca e editor Markdown com visualização.
5. **Metas & Revisões** — objetivos com marcos (progresso automático) e registro estruturado de **Revisão Semanal**.
6. **Diário / Journal** — registro diário com humor, reflexões, gratidão e destaques.
7. **Finanças Pessoais** — controle de entradas, saídas, orçamento mensal e despesas por categoria.
8. **Carreira & Currículo (CV)** — perfil profissional, experiências, formação, habilidades, links e visualização pronta para **Imprimir / Salvar em PDF**.
9. **Fotos & Memórias (Google Fotos + Drive)** — importação via **Google Photos Picker API** (salvando cópia permanente em `LifeOS/photos/` no Drive) ou upload direto de imagens.
10. **Drive & Configurações** — conexão OAuth com Google Drive, backup/restauração JSON local e guia integrado.

---

## Como os dados são guardados no Google Drive

Quando você conecta sua conta Google (escopo seguro `drive.file`), o app cria automaticamente uma pasta visível **`LifeOS/`** no seu Google Drive com arquivos JSON legíveis:

```text
Meu Drive/
└── LifeOS/
    ├── tasks.json
    ├── habits.json
    ├── notes.json
    ├── goals.json
    ├── journal.json
    ├── finances.json
    ├── career.json
    ├── photos.json
    └── photos/          # Imagens enviadas ou importadas do Google Fotos
```

> Enquanto você não conecta o Google Drive, tudo funciona normalmente em modo local (`localStorage`) e pode ser exportado/importado em JSON a qualquer momento.

---

## Rodando localmente

```bash
npm install
npm run dev
```

Acesse `http://localhost:5173`.

---

## Passo a passo: Configurar o Google Cloud (Gratuito)

1. Acesse o [Google Cloud Console](https://console.cloud.google.com/) e crie um projeto (ex: `LifeOS`).
2. Vá em **APIs e serviços → Biblioteca** e ative:
   - **Google Drive API**
   - **Google Photos Picker API**
3. Vá em **Google Auth Platform / Tela de permissão OAuth**:
   - Tipo de usuário: **Externo**.
   - Preencha o nome do app e seu e-mail.
   - Em **Usuários de teste**, adicione o **seu e-mail Google** (deixando em modo de teste, apenas você acessa e não precisa passar por verificação pública do Google).
4. Vá em **Credenciais → Criar credenciais → ID do cliente OAuth**:
   - Tipo: **Aplicativo da Web**.
   - Em **Origens JavaScript autorizadas**, adicione:
     - `http://localhost:5173`
     - `https://SEU-USUARIO.github.io`
5. Copie o **Client ID** gerado (termina em `.apps.googleusercontent.com`).
6. No app, abra **Drive & Config.**, cole o Client ID, salve e clique em **Conectar Google Drive & Fotos**.

---

## Publicando no GitHub Pages

1. Crie um repositório no GitHub (ex: `LifeOS`) e envie este código:
   ```bash
   git add .
   git commit -m "Initial Life OS"
   git remote add origin https://github.com/SEU-USUARIO/LifeOS.git
   git push -u origin main
   ```
2. No GitHub, vá em **Settings → Pages → Build and deployment → Source** e selecione **GitHub Actions**.
3. *(Opcional)* Se quiser deixar o Client ID já pré-configurado no build, vá em **Settings → Secrets and variables → Actions → Variables** e adicione `VITE_GOOGLE_CLIENT_ID` com o seu Client ID.
4. A cada `push` na branch `main`, o workflow `.github/workflows/deploy.yml` fará o build e publicará automaticamente seu Life OS!
