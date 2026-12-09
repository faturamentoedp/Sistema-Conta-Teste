# Reforma Tributária no Conta Teste (protótipo)

**Situação em 09/12/2026: simulação preliminar, não validada.** Disponível também no link oficial, com aviso na tela (liberada em 26/11/2026). Como usar, onde mexer e as perguntas em aberto estão na parte 10 do [manual](manual-do-desenvolvedor.md).

## Fontes

- `EDP ES_Modelo_NFe_B1C.xlsm`, aba **Modelo Reforma**, versão de **09/12/2026**: CBS 11,2%, IBS 0,05% + 0,05%, colunas IBS Municipal/Estadual/CBS e os cinco itens em roxo (juros, multas, parcelamento acordo, valores extras e IPCA). O SP continua na versão de 25/11/2026 (CBS antiga).
- "Regra de tributação MMGD Reforma.xlsx" (09/12/2026): ICMS por classe (ES e SP), retenções e a regra de MMGD, com a coluna "De/para CBS/IBS" vazia. Ainda não foi usada no cálculo.
- Faturas de exemplo do layout de 2027, recebidas em 26/11/2026 (colunas IBS Municipal, IBS Estadual e CBS). Os valores dessas colunas eram de preenchimento. Os arquivos têm dados de cliente e **não** estão no repositório.
- Os quatro modelos de Grupo A (cativo e livre, ES e SP) servem de base para uma etapa futura; não foram encontrados CBS ou IBS nos textos das abas.

## Como foi construído

- **A data decide:** com leitura atual a partir de 01/01/2027 (`reforma_vigente`), a tela mostra a fatura no layout novo. Antes disso, nada muda.
- Na linha TOTAL, a Base do ICMS soma os valores sem arredondar, como a planilha (ES: 165,02). IBS e CBS repetem o quadro de tributos (base x alíquota).
- `motor/reforma.js` chama o motor atual e usa, de cada linha de consumo e bandeira, a quantidade e a tarifa sem impostos. `calculo.js` não foi alterado.
- A rota calcula a reforma quando a leitura atual é a partir de 2027 e `reformaDisponivel.ts` está ligado. O resultado vai no campo `reforma`.
- `npm run verificar-reforma` reproduz o exemplo do ES da planilha de 09/12/2026 (CBS 13,77, ICMS 28,03, base do ICMS 164,87; com os itens, CBS 26,84 e IBS 0,12 + 0,12) e cruza Rural, Irrigante, Tarifa Branca e SP com as fórmulas da planilha.

## Escolhas provisórias

| Tema | Escolha | Alternativa |
|---|---|---|
| CBS | 11,20% (planilha de 09/12/2026) | Antes estava 11,30%, da planilha de 25/11/2026 |
| IBS | 0,05% municipal e 0,05% estadual | LC 214/2025, art. 344 (2027 e 2028) |
| ICMS | CBS e IBS **dentro** da base (tabela dos modelos ES e SP) | Fora da base (quadro "Fatura B1" do ES). A tela mostra o total dos dois jeitos |
| Bandeiras vermelhas e Escassez | Mesma regra do consumo | A planilha ainda usa a fórmula antiga |
| Itens tributáveis (juros, multas, parcelamento acordo, valores extras, IPCA) | CBS e IBS somados ao valor, sem ICMS, uma caixa para cada | A planilha deixa o valor digitado como total da linha (`ITENS_TRIBUTAVEIS_SOMAM_TRIBUTOS`) |
| CIP e demais ajustes | Fora da base de CBS, IBS e ICMS | Falta confirmar |
| Rural, Irrigante, Tarifa Branca e demais tarifas | Mesma regra do B1, sem modelo de referência | Baixa Renda (cashback) e Poder Público seguem fora |
| Período entre 2026 e 2027 | CBS/IBS na fatura inteira, com aviso | Regra de transição indefinida |

## Diferenças encontradas nas planilhas

1. No ES, a tabela da fatura soma R$ 165,02 e o quadro "Fatura B1" soma R$ 162,15 (sem a CIP): R$ 2,87 de diferença, pelo ICMS sobre CBS e IBS.
2. As linhas de bandeira vermelha e Escassez ainda embutem o imposto por dentro, com as alíquotas novas.
3. Em SP, a base do ICMS das bandeiras vermelhas 1 e 2 está fixada em zero.
4. No exemplo de SP, a leitura é anterior à vigência informada, o que gera dias negativos e distorce a composição da conta.
5. Na versão de 09/12/2026, a fórmula do preço unitário (coluna E) soma CBS e ICMS, mas não o IBS; a base do ICMS (coluna J) soma o IBS. O simulador inclui o IBS no total (R$ 0,12 a mais no exemplo do ES).
6. O quadro de tributos (CBS e IBS) da planilha só considera a energia, enquanto as colunas já incluem os itens em roxo. O simulador soma a base dos itens ao quadro.
7. A linha 41 anota o cashback da Baixa Renda: "CBS zerado, cobra IBS, ICMS deve compor a base - confirmar".
