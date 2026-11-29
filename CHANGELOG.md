# Histórico de versões

As versões são criadas automaticamente a cada alteração na branch `main`
(veja a aba **Releases** no GitHub). Este arquivo resume os marcos principais.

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
