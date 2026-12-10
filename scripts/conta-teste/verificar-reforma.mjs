/**
 * Confere a simulação preliminar da Reforma Tributária (CBS/IBS) contra o
 * exemplo da aba "Modelo Reforma" da planilha "EDP ES_Modelo_NFe_B1C.xlsm"
 * (versão de 09/12/2026), com CBS 11,2% e IBS 0,05% + 0,05%.
 *
 * Uso: npm run verificar-reforma
 */
import { calcular_fatura, normalizar_tarifas, resolver_tarifas } from '../../src/modulos/conta-teste/motor/calculo.js';
import { ITENS_TRIBUTAVEIS, REFORMA_ALIQUOTAS, calcular_reforma, reforma_vigente } from '../../src/modulos/conta-teste/motor/reforma.js';

let falhas = 0;
function conferir(nome, obtido, esperado, tolerancia = 0.005) {
    const ok = typeof esperado === 'number' ? Math.abs(obtido - esperado) <= tolerancia : obtido === esperado;
    if (!ok) falhas++;
    console.log(`${ok ? 'ok   ' : 'FALHA'} ${nome}: ${obtido}${ok ? '' : ` (esperado ${esperado})`}`);
}
const r2 = (v) => Math.round((v + Number.EPSILON) * 100) / 100;

function simular(extra) {
    const params = {
        distribuidora: 'ES', categoria: 'B1C', fase: 'monofasico',
        data_leitura_anterior: '2026-04-07', data_leitura_atual: '2026-05-06',
        consumo_kwh: 155, bandeira_mes1: 'VERDE', bandeira_mes2: 'AMARELA',
        valor_cip: 13.51, ajustes: [], ...extra
    };
    const rows = normalizar_tarifas(
        resolver_tarifas(params.distribuidora, params.categoria, new Date(params.data_leitura_anterior), new Date(params.data_leitura_atual)),
        params.categoria
    );
    const atual = calcular_fatura(params, rows);
    return { atual, reforma: calcular_reforma(params, rows, atual) };
}

/** Contas da planilha refeitas por fora, linha a linha, para cruzar com o motor. */
function modeloDaPlanilha(linhas, icms) {
    const { cbs, ibs_estadual, ibs_municipal } = REFORMA_ALIQUOTAS;
    let total = 0;
    for (const l of linhas) {
        const liquido = l.quantidade * l.tarifa_base;
        const base = (liquido + liquido * (cbs + ibs_estadual + ibs_municipal)) / (1 - icms);
        total += r2(liquido) + r2(liquido * (cbs + ibs_estadual + ibs_municipal)) + r2(base * icms);
    }
    return r2(total);
}

console.log('--- Modelo ES (155 kWh, amarela em 6 de 29 dias), CBS 11,2%');
{
    const { reforma } = simular({});
    const r = reforma.resumo;
    const valores = reforma.linhas.map((l) => l.valor_total);
    conferir('TUSD', valores[0], 97.41);
    conferir('TE', valores[1], 66.66);
    conferir('Bandeira amarela', valores[2], 0.81);
    conferir('CBS (planilha P18: 13,77)', r.valor_cbs, 13.77);
    conferir('IBS Municipal (planilha P19: 0,06)', r.valor_ibs_municipal, 0.06);
    conferir('IBS Estadual (planilha P20: 0,06)', r.valor_ibs_estadual, 0.06);
    const [tusd] = reforma.linhas;
    conferir('Linha TUSD: IBS Municipal / IBS Estadual / CBS', `${tusd.valor_ibs_municipal} / ${tusd.valor_ibs_estadual} / ${tusd.valor_cbs}`, '0.04 / 0.04 / 8.14');
    conferir('ICMS (planilha K36: 28,03)', r.total_icms, 28.03);
    conferir('Base do ICMS na linha TOTAL (planilha J36: 164,87)', r.total_base_icms, 164.87);
    conferir('Fio B (informativo)', r.valor_fio_b, 31.59);
    conferir('Total da energia (a planilha, sem o IBS no total das linhas, dá 164,76)', r.total_energia, 164.88);
    conferir('Total com CIP', r.total_fatura, 178.39);
    conferir('Total se CBS/IBS ficassem fora do ICMS', r.total_icms_sem_cbs_ibs, 175.54);
    conferir('Cruza com as fórmulas da planilha refeitas por fora', r.total_energia, modeloDaPlanilha(reforma.linhas, 0.17));
}

console.log('--- Itens tributáveis (os cinco em roxo da planilha: 33,20 / 12,80 / 13,90 / 52,80 / 3,98)');
{
    const valores = [33.2, 12.8, 13.9, 52.8, 3.98];
    const itens = ITENS_TRIBUTAVEIS.map((i, n) => ({ chave: i.chave, nome: i.nome, valor: valores[n] }));
    const { reforma } = simular({ itens_tributaveis: itens });
    const r = reforma.resumo;
    conferir('Quantidade de itens', reforma.itens.length, 5);
    conferir('Juros: IBS Municipal / IBS Estadual / CBS (planilha G24/H24/I24)', `${reforma.itens[0].valor_ibs_municipal} / ${reforma.itens[0].valor_ibs_estadual} / ${reforma.itens[0].valor_cbs}`, '0.02 / 0.02 / 3.72');
    conferir('Base de CBS/IBS: energia + itens', r.base_cbs_ibs, 239.63);
    conferir('CBS (soma da coluna I da planilha: 26,84)', r.valor_cbs, 26.84);
    conferir('IBS Municipal (soma da coluna G: 0,12)', r.valor_ibs_municipal, 0.12);
    conferir('IBS Estadual (soma da coluna H: 0,12)', r.valor_ibs_estadual, 0.12);
    conferir('Itens com CBS e IBS somados', r.total_itens, 129.87);
    conferir('Total da fatura', r.total_fatura, 308.26);
    conferir('ICMS não muda com os itens', r.total_icms, 28.03);
}

console.log('--- Item pequeno: o IBS fica abaixo de meio centavo e precisa aparecer');
{
    const { reforma } = simular({ itens_tributaveis: [{ chave: 'juros', valor: 3.5 }] });
    const [juros] = reforma.itens;
    conferir('Juros de 3,50: IBS Municipal / Estadual com 4 casas', `${juros.valor_ibs_municipal} / ${juros.valor_ibs_estadual}`, '0.0018 / 0.0018');
    conferir('Juros de 3,50: CBS', juros.valor_cbs, 0.39);
    conferir('Juros de 3,50: total do item não muda', juros.valor_total, 3.9);
}

console.log('--- Rural (4%) e Irrigante: ICMS reduzido aparece como 12% sobre 1/3 da base');
for (const categoria of ['B2RURAL', 'B2RUIRRG']) {
    const { atual, reforma } = simular({ categoria, consumo_kwh: 400, ...(categoria === 'B2RUIRRG' ? { consumo_reservado: 100 } : {}) });
    const r = reforma.resumo;
    conferir(`${categoria}: tem simulação`, Array.isArray(reforma.linhas), true);
    if (!reforma.linhas) continue;
    const icms = atual.parametros_usados.aliquota_icms_aplicada;
    conferir(`${categoria}: ICMS efetivo do motor atual`, icms, categoria === 'B2RURAL' ? 0.04 : 0.17);
    if (icms === 0.04) {
        conferir(`${categoria}: alíquota mostrada`, reforma.aliquotas.icms_exibida, 0.12);
        conferir(`${categoria}: ICMS = 12% x base mostrada`, r.total_icms, r2(r.total_base_icms * 0.12), 0.02);
    }
    conferir(`${categoria}: cruza com as fórmulas da planilha`, r.total_energia, modeloDaPlanilha(reforma.linhas, icms), 0.01);
}

console.log('--- Tarifa Branca');
{
    const { reforma } = simular({ categoria: 'B1C_TB', consumo_kwh: 0, consumo_ponta: 20, consumo_fora_ponta: 100, consumo_intermediario: 30 });
    conferir('B1C_TB: tem simulação', Array.isArray(reforma.linhas), true);
    if (reforma.linhas) conferir('B1C_TB: cruza com as fórmulas da planilha', reforma.resumo.total_energia, modeloDaPlanilha(reforma.linhas, 0.17), 0.01);
}

console.log('--- SP (a planilha de SP ainda está com a CBS antiga: confere pelas fórmulas)');
{
    const { reforma } = simular({
        distribuidora: 'SP', data_leitura_anterior: '2026-07-02', data_leitura_atual: '2026-08-03',
        consumo_kwh: 232, bandeira_mes1: 'AMARELA', bandeira_mes2: 'AMARELA', valor_cip: 0,
        tarifas: { 'Não se aplica': { tusd: 0.45667, te: 0.33003 } },
        ajustes: [{ nome: 'Taxas', valor: -10.77 }]
    });
    conferir('SP: total das linhas cruza com as fórmulas', reforma.resumo.total_energia, modeloDaPlanilha(reforma.linhas, 0.18), 0.01);
    conferir('SP: ajuste fica como está', reforma.ajustes.map((a) => `${a.nome} ${a.valor}`).join(), 'Taxas -10.77');
}

console.log('--- Bandeira vermelha segue a regra nova (a planilha ainda usa a antiga)');
{
    // 155 kWh x 0,04463 = 6,92 líquido; x 1,113 / 0,83 = 9,28. A fórmula antiga daria 9,41.
    const { reforma } = simular({ bandeira_mes1: 'VERMELHA_P1', bandeira_mes2: 'VERMELHA_P1' });
    const linha = reforma.linhas.find((l) => l.nome.startsWith('Adic.Band. Vermelha'));
    conferir('Vermelha P1, 155 kWh', linha.valor_total, 9.28, 0.011);
}

console.log('--- O layout de 2027 vale pela data da leitura atual');
for (const [data, esperado] of [['2026-12-15', false], ['2026-12-31', false], ['2027-01-01', true], ['2027-04-06', true], ['', false]]) {
    conferir(`leitura atual ${data || '(em branco)'}`, reforma_vigente(data), esperado);
}

console.log('--- Situações sem regra definida não geram número');
for (const [nome, extra] of [
    ['Baixa Renda', { categoria: 'B1BRN/B1BPC/B1BRQ/B1BRI' }],
    ['Poder Público Federal', { categoria: 'B3_PPF' }],
    ['Poder Público Estadual', { categoria: 'B3_PPE' }],
    ['SUDENE', { sudene: true, data_leitura_anterior: '2026-09-09', data_leitura_atual: '2026-10-08' }],
    ['Geração Distribuída', { gd_ativo: true, gd_papel: 'receptor', geradoras: [{ consumo: 50, percentual: 100, modalidade: 'GD1' }] }]
]) {
    const { reforma } = simular(extra);
    conferir(nome, Array.isArray(reforma.indisponivel) && reforma.indisponivel.length > 0, true);
}

console.log('');
if (falhas === 0) {
    console.log('Tudo certo: a simulação reproduz o exemplo da planilha de 09/12/2026.');
} else {
    console.log(`${falhas} verificação(ões) com divergência.`);
    process.exit(1);
}
