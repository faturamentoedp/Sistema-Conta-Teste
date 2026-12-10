/**
 * ============================================================================
 *  REFORMA TRIBUTÁRIA (CBS/IBS) - SIMULAÇÃO PRELIMINAR, Grupo B
 * ============================================================================
 *
 *  Fonte: aba "Modelo Reforma" da planilha "EDP ES_Modelo_NFe_B1C.xlsm"
 *  (versão de 09/12/2026) e, para o SP, do modelo de 25/11/2026. As regras
 *  ainda NÃO foram validadas pela área - ver docs/conta-teste/reforma-tributaria.md.
 *
 *  Vale para faturas com LEITURA ATUAL A PARTIR DE 01/01/2027 (reforma_vigente).
 *  Antes disso a tela segue com o cálculo e o layout de sempre. As colunas
 *  (IBS Municipal, IBS Estadual e CBS) seguem as faturas de exemplo do layout
 *  de 2027, cujos valores de IBS/CBS são de preenchimento.
 *
 *  Este módulo NÃO altera o cálculo atual: ele pede as linhas ao motor
 *  (quantidade e tarifa sem impostos) e só troca a tributação.
 *
 *  Para cada linha de consumo ou bandeira, como na tabela da fatura do modelo:
 *      líquido   = quantidade x tarifa sem impostos
 *      CBS + IBS = líquido x (CBS + IBS)                    -> "por fora"
 *      base ICMS = (líquido + CBS + IBS) / (1 - ICMS)       -> ICMS "por dentro"
 *      ICMS      = base ICMS x ICMS
 *      total     = líquido + CBS/IBS + ICMS, cada parcela com 2 casas
 *  PIS e COFINS não entram. A CIP fica fora da base.
 *
 *  ITENS TRIBUTÁVEIS (linhas em roxo da planilha): Juros, Multas, Parcelamento
 *  Acordo, Valores Extras e Atualização Monetária IPCA passam a pagar CBS e IBS
 *  (valor x alíquota), sem ICMS. Cada um tem a sua caixa na tela.
 *
 *  Diferenças deliberadas em relação à planilha (todas a confirmar com a área):
 *   - o "Valor Total" das linhas de consumo inclui o IBS; na planilha a fórmula
 *     do preço unitário (coluna E) só soma CBS e ICMS, embora a base do ICMS
 *     (coluna J) inclua o IBS;
 *   - bandeiras vermelhas e Escassez seguem a mesma regra do consumo (na planilha
 *     ainda têm a fórmula antiga, com imposto por dentro);
 *   - o quadro de tributos soma a base dos itens tributáveis (na planilha ele só
 *     considera a energia, mas as colunas de CBS/IBS já incluem os itens).
 * ============================================================================
 */

import { calcular_fatura, resolver_fio_b_tusd } from './calculo.js';

/**
 * Alíquotas de 2027. CBS 11,20% (planilha da área de 09/12/2026). IBS de 2027
 * e 2028: 0,05% estadual e 0,05% municipal (LC 214/2025, art. 344).
 */
export const REFORMA_ALIQUOTAS = { cbs: 0.112, ibs_estadual: 0.0005, ibs_municipal: 0.0005 };

/** Itens que passam a pagar CBS e IBS (os marcados em roxo na planilha da área). */
export const ITENS_TRIBUTAVEIS = [
    { chave: 'juros', nome: 'Juros' },
    { chave: 'multas', nome: 'Multas' },
    { chave: 'parcelamento_acordo', nome: 'Parcelamento Acordo (Com correc. Taxa de acordo)' },
    { chave: 'valores_extras', nome: 'Valores Extras (Taxados)' },
    { chave: 'atualizacao_ipca', nome: 'Atualização Monet. IPCA' }
];

/**
 * true: CBS e IBS são SOMADOS ao valor informado do item (como nas linhas de
 * consumo, "por fora"). false: o valor informado já é o total da linha, como a
 * planilha deixa na coluna "Valor Total" - os tributos só aparecem nas colunas.
 * Ponto em aberto com a área.
 */
export const ITENS_TRIBUTAVEIS_SOMAM_TRIBUTOS = true;

const INICIO_REFORMA = new Date('2027-01-01T00:00:00Z');

/** O layout e o cálculo com CBS/IBS valem pela data da leitura atual. */
export function reforma_vigente(data_leitura_atual) {
    return new Date(data_leitura_atual) >= INICIO_REFORMA;
}

/**
 * Tarifas com regra definida para a reforma. Só o B1 residencial tem modelo da
 * área; Rural, Irrigante, Tarifa Branca e as demais usam a mesma regra, sem
 * modelo de referência. Ficam de fora as que dependem de retenção na fonte ou
 * de cashback (Poder Público e Baixa Renda).
 */
const CATEGORIAS_SIMULAVEIS = [
    'B1C', 'B1C_TB', 'B1CDE',
    'B2RURAL', 'B2RURAL_TB', 'B2RUIRRG', 'B2RUIRRG_TB',
    'B3', 'B3_TB', 'B3_CP', 'B3_CP_TB',
    'B4A', 'B4B'
];

const r2 = (v) => Math.round((v + Number.EPSILON) * 100) / 100;

/**
 * IBS é 0,05%: em valores pequenos dá menos de meio centavo e sumiria como
 * R$ 0,00. Nesse caso fica com 4 casas, só para exibir; os totais não mudam.
 */
const rIBS = (v) => (v !== 0 && Math.abs(v) < 0.005 ? Math.round(v * 10000) / 10000 : r2(v));

/** Situações em que falta regra: melhor não dar número do que dar um errado. */
function motivos_sem_simulacao(categoria, atual) {
    const motivos = [];
    if (categoria.startsWith('B1BR')) {
        motivos.push('Baixa Renda: falta definir a devolução (cashback). A planilha da área anota "CBS zerado, cobra IBS e o ICMS compõe a base - confirmar".');
    } else if (!CATEGORIAS_SIMULAVEIS.includes(categoria)) {
        motivos.push('Poder Público: falta definir as retenções na fonte e as isenções na reforma.');
    }
    if (atual.resumo.total_retencoes) {
        motivos.push('Fatura com retenção na fonte: falta definir as retenções na reforma.');
    }
    if (atual.detalhes.some((l) => l.is_injetada)) {
        motivos.push('Geração Distribuída: falta definir como a energia injetada é tributada (a regra de MMGD da área ainda não tem o de/para de CBS e IBS).');
    }
    if (atual.detalhes.some((l) => l.is_sudene)) {
        motivos.push('Redutor SUDENE: falta definir se ele reduz a base de CBS/IBS. Desligue o redutor para simular sem ele.');
    }
    return motivos;
}

/**
 * @param {object} params    mesmos parâmetros de calcular_fatura, mais
 *                           itens_tributaveis: [{ chave, nome, valor }]
 * @param {Array}  dbRows    tarifas já normalizadas
 * @param {object} atual     resultado de calcular_fatura (calculado aqui se omitido)
 * @param {object} aliquotas { cbs, ibs_estadual, ibs_municipal }
 * @returns {object} { indisponivel: string[] } ou
 *          { linhas, itens, ajustes, resumo, aliquotas, observacoes }
 */
export function calcular_reforma(params, dbRows, atual = calcular_fatura(params, dbRows), aliquotas = REFORMA_ALIQUOTAS) {
    if (atual.erro) return { indisponivel: [atual.erro] };

    const categoria = (params.categoria || 'B1C').toUpperCase();
    const motivos = motivos_sem_simulacao(categoria, atual);
    if (motivos.length > 0) return { indisponivel: motivos };

    const { cbs, ibs_estadual, ibs_municipal } = aliquotas;
    const ibs = ibs_estadual + ibs_municipal;
    const icms = atual.parametros_usados.aliquota_icms_aplicada;
    // Rural/Irrigante com 4% de carga efetiva: a fatura mostra 12% sobre 1/3 da base.
    const reduzido = icms === 0.04;
    const icms_exibida = reduzido ? 0.12 : icms;
    const fator_base = reduzido ? 1 / 3 : 1;

    let base_liquida = 0;
    let icms_sem_arredondar = 0;
    let base_icms_sem_arredondar = 0;

    const linhas = atual.detalhes
        .filter((l) => l.unidade === 'kWh' && !l.is_informativo && l.tarifa_base > 0)
        .map((l) => {
            const liquido = l.quantidade * l.tarifa_base;
            const cbs_ibs = liquido * (cbs + ibs);
            const base_icms = (liquido + cbs_ibs) / (1 - icms);
            const valor_icms = base_icms * icms;
            const valor_total = r2(r2(liquido) + r2(cbs_ibs) + r2(valor_icms));

            base_liquida += r2(liquido);
            icms_sem_arredondar += valor_icms;
            if (icms > 0) base_icms_sem_arredondar += base_icms * fator_base;

            return {
                nome: l.nome,
                quantidade: l.quantidade,
                tarifa_base: l.tarifa_base,
                preco_unit: l.quantidade > 0 ? valor_total / l.quantidade : 0,
                valor_total,
                // Colunas separadas na fatura; o total da linha usa a soma, como a planilha.
                valor_ibs_municipal: rIBS(liquido * ibs_municipal),
                valor_ibs_estadual: rIBS(liquido * ibs_estadual),
                valor_cbs: r2(liquido * cbs),
                base_icms: icms > 0 ? r2(base_icms * fator_base) : 0,
                aliquota_icms: r2(icms_exibida * 100),
                valor_icms: r2(valor_icms)
            };
        });

    base_liquida = r2(base_liquida);
    const total_energia = r2(linhas.reduce((acc, l) => acc + l.valor_total, 0));

    // Itens tributáveis (juros, multas...): CBS e IBS sobre o valor, sem ICMS.
    const itens = (Array.isArray(params.itens_tributaveis) ? params.itens_tributaveis : [])
        .map((i) => ({
            nome: i.nome || ITENS_TRIBUTAVEIS.find((t) => t.chave === i.chave)?.nome || 'Item tributável',
            valor: parseFloat(i.valor) || 0
        }))
        .filter((i) => i.valor !== 0)
        .map((i) => {
            const valor_base = r2(i.valor);
            const tributos = r2(i.valor * (cbs + ibs));
            return {
                nome: i.nome,
                valor_base,
                valor_total: ITENS_TRIBUTAVEIS_SOMAM_TRIBUTOS ? r2(valor_base + tributos) : valor_base,
                valor_ibs_municipal: rIBS(i.valor * ibs_municipal),
                valor_ibs_estadual: rIBS(i.valor * ibs_estadual),
                valor_cbs: r2(i.valor * cbs)
            };
        });
    const base_itens = r2(itens.reduce((acc, i) => acc + i.valor_base, 0));
    const total_itens = r2(itens.reduce((acc, i) => acc + i.valor_total, 0));

    // Quadro de tributos: base = energia + itens tributáveis (bate com as colunas).
    const base_cbs_ibs = r2(base_liquida + base_itens);
    const valor_cbs = r2(base_cbs_ibs * cbs);
    const valor_ibs = r2(base_cbs_ibs * ibs);
    const valor_ibs_estadual = rIBS(base_cbs_ibs * ibs_estadual);
    const valor_ibs_municipal = rIBS(base_cbs_ibs * ibs_municipal);

    const cip = atual.resumo.valor_cip;
    // Linhas sem kWh que NÃO são tributáveis (bônus, créditos, serviços etc.).
    const ajustes = (Array.isArray(params.ajustes) ? params.ajustes : [])
        .map((a) => ({ nome: a.nome || 'Ajuste', valor: parseFloat(a.valor) || 0 }))
        .filter((a) => a.valor !== 0);
    const valor_ajuste_avulso = parseFloat(params.valor_ajuste) || 0;
    if (valor_ajuste_avulso !== 0) ajustes.push({ nome: 'Ajustes / Outros Valores', valor: valor_ajuste_avulso });
    const outros = r2(ajustes.reduce((acc, a) => acc + a.valor, 0));
    const total_fatura = r2(total_energia + total_itens + cip + outros);

    // A outra leitura possível do ICMS (CBS/IBS fora da base), que é a do quadro
    // "Fatura B1" do modelo do ES. Serve para a área decidir vendo o valor.
    // Como no quadro da planilha, só o total é arredondado.
    const total_icms_sem_cbs_ibs = r2(
        base_liquida * (1 + cbs + ibs) + (base_liquida / (1 - icms)) * icms + total_itens + cip + outros
    );

    const data_anterior = new Date(params.data_leitura_anterior);
    const data_atual = new Date(params.data_leitura_atual);
    // Fio B (informativo) só quando há valor publicado, que não leva tributos.
    // A estimativa do motor atual embute PIS/COFINS e não serve para a reforma.
    const fio_b_publicado = resolver_fio_b_tusd(params.distribuidora?.toUpperCase() || 'ES', categoria, data_anterior, data_atual);
    const valor_fio_b = fio_b_publicado === null ? null : r2(atual.parametros_usados.consumo_faturado * fio_b_publicado);

    const observacoes = [
        'Simulação preliminar: alíquotas e regras ainda não validadas pela área. Não use como valor de fatura.',
        'A CIP é somada sem CBS, IBS ou ICMS.'
    ];
    if (categoria !== 'B1C') {
        observacoes.push('O modelo da área cobre apenas o B1 residencial. Para esta tarifa, a mesma regra foi aplicada sem modelo de referência.');
    }
    if (itens.length > 0) {
        observacoes.push(ITENS_TRIBUTAVEIS_SOMAM_TRIBUTOS
            ? 'Itens tributáveis (juros, multas etc.): CBS e IBS foram somados ao valor informado, sem ICMS. Na planilha o valor digitado fica como total da linha: a confirmar com a área.'
            : 'Itens tributáveis (juros, multas etc.): o valor informado é o total da linha; CBS e IBS aparecem só nas colunas.');
    }
    if (outros !== 0) {
        observacoes.push('Os ajustes (itens não tributáveis) foram somados sem CBS, IBS ou ICMS.');
    }
    if (data_atual < INICIO_REFORMA) {
        observacoes.push('A leitura atual é anterior a 2027: a simulação é hipotética.');
    } else if (data_anterior < INICIO_REFORMA) {
        observacoes.push('O período cruza 2026 e 2027 e a regra de transição não está definida: CBS/IBS foram aplicados sobre a fatura inteira.');
    }
    // Os avisos de tarifa valem aqui também; os de PIS/COFINS não, pois a reforma não usa esses tributos.
    observacoes.push(...(atual.avisos || []).filter((aviso) => !aviso.startsWith('PIS/COFINS')));

    return {
        linhas,
        itens,
        ajustes,
        resumo: {
            total_energia,
            total_itens,
            total_base_icms: r2(base_icms_sem_arredondar),
            valor_fio_b,
            valor_escassez: atual.resumo.valor_escassez || 0,
            base_cbs_ibs,
            valor_cbs,
            valor_ibs,
            valor_ibs_estadual,
            valor_ibs_municipal,
            total_icms: r2(icms_sem_arredondar),
            valor_cip: cip,
            outros_valores: outros,
            total_fatura,
            total_icms_sem_cbs_ibs
        },
        aliquotas: { cbs, ibs_estadual, ibs_municipal, icms, icms_exibida },
        observacoes
    };
}
