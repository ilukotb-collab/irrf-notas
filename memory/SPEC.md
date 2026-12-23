# SPEC — Calculadora de Notas Fiscais (IRRF)

App pessoal (sem login) em pt-BR para cadastrar notas fiscais em lotes, calcular
IRRF por nota e totais, e exportar Excel/PDF / imprimir todos os lotes na mesma página.

## Data model (Mongo, DB `app`)
- `lotes`: `{ id (uuid str), titulo (nome da empresa), aliquota (% IRRF padrão), criado_em }`
- `notas`: `{ id, lote_id, numero (str), data (ISO "YYYY-MM-DD"), valor_bruto, irrf_manual (float|null), criado_em }`
- IRRF da nota = `irrf_manual` se definido, senão `round(valor_bruto * aliquota/100, 2)`;
  `valor_liquido = valor_bruto - irrf`.

## API (todos sob /api)
- `GET /lotes` → lista de lotes com notas embutidas (cada nota com `aliquota`, `irrf`, `valor_liquido`)
- `POST /lotes {titulo, aliquota}` · `PATCH /lotes/{id}` · `DELETE /lotes/{id}` (exclui notas do lote)
- `POST /lotes/{id}/notas {numero, data, valor_bruto, irrf_manual?}` · `PATCH /notas/{id}` · `DELETE /notas/{id}`
- `POST /lotes/exemplo` → cria lote "Exemplo — Prestação de Serviços" (alíquota 0,24%, 20 notas, idempotente por título)
- `GET /api/export/excel` → .xlsx (openpyxl), todos os lotes empilhados + totais gerais
- `GET /api/export/pdf` → .pdf (reportlab), todos os lotes na mesma página + totais gerais

## Frontend (portas: frontend 3000, backend 8001)
- `/` — workspace: barra de comandos (Novo lote, Carregar exemplo, Exportar Excel/PDF, Imprimir),
  resumo geral (lotes, notas, bruto, IRRF, líquido), cards de lote com tabela estilo planilha
  (Nota e Data | VALOR BRUTO | IRRF | VALOR LÍQUIDO + totais do lote), entrada rápida de nota
  (nº, data, valor bruto, IRRF manual opcional), exclusão de nota/lote, edição de lote (título/alíquota).
- `/impressao` — visão de impressão limpa com todos os lotes + totais gerais, botão window.print().
- Sem credenciais — app sem autenticação.
- Dados de exemplo: lote "Exemplo — Prestação de Serviços" (0,24%) pode ser carregado pelo botão.
