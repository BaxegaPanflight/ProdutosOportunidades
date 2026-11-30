# Histórico de versões

As versões são criadas automaticamente a cada alteração na branch `main`
(veja a aba **Releases** no GitHub). Este arquivo resume os marcos principais.

## Pesquisa na internet pelo OEM
- Ao enviar um cadastro de produtos do vendedor, o sistema pesquisa o OEM na web (Claude) e grava até 10 páginas com URL e dados encontrados (descrição, marca, aplicação, equivalentes, preço, foto)
- Aprovação de produtos mostra "O que encontramos na internet" e permite pesquisar novamente
- Requer a variável ANTHROPIC_API_KEY no Vercel

## Perfil Operação e ajustes no cadastro
- Perfil **Operação** vê só os menus Cadastro de produtos Vendedor e Aprovação de produtos (mais Minha conta); demais telas redirecionam
- Operação também aprova/reprova cadastros e vê todos na tela de Aprovação
- Os dois menus novos ficam no topo do menu lateral
- Cadastro: Data e Vendedor na primeira linha; campos obrigatórios (OEM, quantidade, cliente, contato) juntos

## Cadastro de produtos Vendedor
- Menu **Cadastro de produtos Vendedor**: o vendedor cadastra OEM, quantidade, cliente, contato, preços (concorrente/original) e observações; entra como *Pendente*
- Menu **Aprovação de produtos** (Diretoria/Supervisão): aprovar, reprovar ou voltar para pendente, com comentário
- Regras no banco: vendedor vê só os seus e não altera depois de analisado; só Diretoria/Supervisão mudam o status

## v0.1.0 — Fase 1
- Cadastro centralizado de produtos, códigos equivalentes, demandas, amostras e clientes
- Importação da planilha “Filtro de Demandas” com deduplicação e fotos
- Busca global e filtros combinados
- Perfis Diretoria / Supervisão / Operação com bloqueio no banco (RLS)
- Auditoria de todas as alterações
