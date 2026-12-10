# Launcher Big UI

Launcher de jogos estilo console (inspirado no Big Picture da Steam) que junta **todos os jogos instalados no PC** numa tela só, feita pra TV e controle.

- Fundo animado com a arte do jogo selecionado, logo oficial e carrossel de capas
- Acha sozinho os jogos da **Steam** (todas as bibliotecas), **Epic**, **Battle.net** e **Riot**
- Usa a arte que a Steam já tem no PC e busca na internet o que faltar
- Navega por teclado ou controle (Xbox/PlayStation)
- **Detalhes** de cada jogo: descrição, gênero, fotos e tempo jogado, mais favoritar, abrir pasta, trocar arte, verificar e desinstalar (Steam)
- **Busca** digitando, **Favoritos** e **Continuar jogando**
- **Menu de opções**: pastas de jogos, adicionar .exe, esconder jogos, iniciar com o Windows, sons, modo leve
- **Modo console**: some enquanto tu joga e volta quando o jogo fecha
- Avisa quando tem **jogo novo** no PC e quando sai **versão nova** do launcher
- Instalador ou `.exe` portátil, tu escolhe

## Usar

Em **[Releases](../../releases)** tem duas opções:

- **`LauncherBigUI-Setup.exe`**: instalador. Cria atalho no Menu Iniciar e na área de trabalho e aparece em "Adicionar ou remover programas".
- **`LauncherBigUI-Portable.exe`**: não instala nada, é só abrir (bom pra pendrive).

| Controle | Teclado | Ação |
|---|---|---|
| Direcional / analógico | ← → | navegar |
| A | Enter | jogar |
| Y / ↑ | ↑ | detalhes |
| LB / RB | Tab | trocar filtro |
| Start | F1 | menu de opções |
| B | Esc | voltar / limpar busca |
| | digitar | buscar |
| | F11 | tela cheia |

Configurações ficam em `Documentos\Launcher Big UI`:

- `games.custom.json`: jogos soltos (.exe). Ex.: `[ { "name": "Meu Jogo", "exe": "D:\\Jogos\\MeuJogo\\jogo.exe" } ]`
- `arte-manual\<id>-fundo.jpg | -capa.jpg | -logo.png`: troca a arte de qualquer jogo (os IDs estão no `LEIA-ME.txt` da pasta)
- `steamgriddb.key`: chave grátis do [SteamGridDB](https://www.steamgriddb.com/) pra arte de jogos fora da Steam
- `cache\`: artes baixadas

## Rodar do código

Requer Node.js 20+ no Windows.

```
npm install
npm start          # abre o launcher
npm run build      # gera dist/LauncherBigUI-Setup.exe e dist/LauncherBigUI-Portable.exe
```

Estrutura: `main.js` (Electron) · `src/scanner.js` (Steam/Epic) · `src/others.js` (Battle.net/Riot/manual) · `src/artfetch.js` (arte da internet) · `src/manual.js` (arte manual) · `ui/` (interface).

## Assinatura de código

Veja [CODE_SIGNING_POLICY.md](CODE_SIGNING_POLICY.md).

## Licença

[MIT](LICENSE)
