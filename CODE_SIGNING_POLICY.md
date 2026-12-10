# Code signing policy

Free code signing provided by [SignPath.io](https://about.signpath.io), certificate by [SignPath Foundation](https://signpath.org).

*(Status: pedido ao programa open source da SignPath Foundation em andamento. Até a aprovação, os executáveis das Releases não são assinados.)*

## Papéis

| Papel | Quem |
|---|---|
| Autor / committer | [@OVerdyy](https://github.com/OVerdyy) |
| Revisor | [@OVerdyy](https://github.com/OVerdyy) |
| Aprovador de release | [@OVerdyy](https://github.com/OVerdyy) |

## Como os binários são gerados

- Todo `.exe` publicado é compilado pelo GitHub Actions (`.github/workflows/build.yml`) a partir do código deste repositório, numa tag `v*`.
- Nenhum binário é compilado ou enviado manualmente.
- O executável é enviado à SignPath pelo workflow e só é assinado depois da aprovação manual do aprovador.
- Todos os membros usam autenticação em dois fatores no GitHub e na SignPath.

## Privacidade

O Launcher Big UI lê, só no próprio PC, os arquivos que as lojas (Steam, Epic, Battle.net, Riot) usam pra registrar os jogos instalados.
Pra buscar arte de jogos ele faz requisições à loja da Steam (`store.steampowered.com`, `cdn.cloudflare.steamstatic.com`) e, se o usuário configurar uma chave, ao [SteamGridDB](https://www.steamgriddb.com/). Nada mais sai do computador: não há telemetria nem coleta de dados.
