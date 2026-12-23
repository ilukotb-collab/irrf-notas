# SPEC — Calculadora de Notas Fiscais (IRRF)

App pessoal (sem login) em pt-BR para cadastrar notas fiscais em lotes, calcular
IRRF por nota e totais, e exportar Excel/PDF / imprimir todos os lotes na mesma página.

## Data model (Mongo, DB `app`)
- `lotes`: `{ id (uuid str), titulo (nome da empresa), aliquota (% IRRF padrão), data (ISO "YYYY-MM-DD" — herdada por todas as notas do lote), criado_em }`
- `notas`: `{ id, lote_id, numero (str), valor_bruto, irrf_manual (float|null), criado_em }` — sem data própria; a data exibida é sempre a do lote
- IRRF da nota = `irrf_manual` se definido, senão `round(valor_bruto * aliquota/100, 2)`;
  `valor_liquido = valor_bruto - irrf`.
- Não existe total geral entre lotes — totais apenas por lote (tela, impressão, Excel e PDF).

## API (todos sob /api)
- `GET /lotes` → lista de lotes com notas embutidas (cada nota com `aliquota`, `irrf`, `valor_liquido`)
- `POST /lotes {titulo, aliquota, data?}` (data default = hoje, servidor) · `PATCH /lotes/{id} {titulo?, aliquota?, data?}` · `DELETE /lotes/{id}` (exclui notas do lote)
- `POST /lotes/{id}/notas {numero, valor_bruto, irrf_manual?}` · `PATCH /notas/{id} {numero?, valor_bruto?, irrf_manual?}` (null limpa o IRRF manual) · `DELETE /notas/{id}`
- `POST /lotes/exemplo` → cria lote "Exemplo — Prestação de Serviços" (0,24%, 20 notas, data 22/12/2024, idempotente por título)
- `GET /api/export/excel` → .xlsx (openpyxl), todos os lotes empilhados + totais por lote
- `GET /api/export/pdf` → .pdf (reportlab), todos os lotes na mesma página + totais por lote

## Frontend (portas: frontend 3000, backend 8001)
- `/` — workspace: barra de comandos (Novo lote, Carregar exemplo, Exportar Excel/PDF, Imprimir),
  cards de lote com **campo "Data do lote" no cabeçalho** (todas as notas herdam; mudar atualiza a coluna
  de todas), tabela estilo planilha (Nº Nota | Data | VALOR BRUTO | IRRF | VALOR LÍQUIDO + totais do lote — número e data em colunas separadas também na impressão, Excel e PDF),
  entrada rápida de nota (nº, valor bruto, IRRF manual opcional — sem campo de data),
  **edição inline de nota** (lápis: nº, valor, IRRF manual; Enter salva), exclusão de nota/lote,
  edição de lote (título/alíquota).
- `/impressao` — visão de impressão limpa com todos os lotes (data do lote no cabeçalho de cada tabela)
  e totais por lote, botão window.print().
- Sem credenciais — app sem autenticação.
- Dados de exemplo: lote "Exemplo — Prestação de Serviços" (0,24%) pode ser carregado pelo botão.

## Leitura, prévia e totais (iteração 4)
- Botão "Leitura" (header): fonte Padrão (Plus Jakarta/Outfit/JetBrains Mono) | Alta legibilidade (IBM Plex Sans) |
  Clássica (Inter) | Serifada (Lora) + tamanho Normal/Grande (112,5%)/Extra (125%). Salvo em localStorage
  `notas-reading-prefs`, aplicado como `data-font`/`data-size` no <html> (main.tsx aplica antes do render) — vale p/ /impressao.
- Cada lote tem "Prévia dos totais" logo abaixo do cabeçalho (bruto/IRRF/líquido) + prévia da nota em digitação
  (IRRF/líquido da nota e totais "com a nota em digitação").
- Totais do lote ficam num bloco separado "Valores Totais das Notas" (Valor Bruto Total | Valor do IRRF Total |
  Valor Líquido Total + qtd de notas) abaixo da tabela — na tela, impressão, Excel e PDF.

## Data por nota, caixinhas e alto contraste (iteração 5) — SUPERSEDES "data herdada do lote"
- `notas.data` (ISO) voltou: cada nota tem sua data; NotaOut.data sempre resolvida (fallback = lote.data se nula).
  POST nota aceita `data` opcional (default = lote.data). PATCH /notas/{id} aceita `data`.
- `lotes.data` agora = "Aplicar data a todas as notas": PATCH /lotes/{id} {data} sobrescreve a data de TODAS as notas do lote
  e serve de data inicial do campo "Data da nota" no cadastro.
- Cadastro rápido: Nº, Data da nota, Valor bruto, IRRF manual + 2 checkboxes (desmarcadas por padrão, estado local por lote):
  "Herdar a data da última nota" (após adicionar, data = da nota recém-adicionada; ao marcar, puxa a data da última nota do lote)
  e "Sequência de nota" (após adicionar, nº = próximo; "3125"→"3126", preserva zeros/prefixo; ao marcar com campo vazio, puxa próximo da última).
- Edição inline da nota inclui a data.
- Menu Leitura ganhou "Contraste: Normal | Alto contraste" (`data-contrast="alto"` no <html>, CSS em index.css).
