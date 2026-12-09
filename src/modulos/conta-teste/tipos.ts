/** Formato da resposta de POST /api/conta-teste/calcular (ver motor/calculo.js). */

export interface LinhaDetalhe {
  nome: string;
  unidade: string;
  quantidade: number;
  tarifa_base?: number;
  preco_unit: number;
  valor_total: number;
  base_pis_cofins?: number;
  valor_pis_cofins: number;
  base_icms?: number;
  aliquota_icms?: number;
  valor_icms: number;
  is_informativo?: boolean;
  is_injetada?: boolean;
  is_sudene?: boolean;
}

export interface ResumoFatura {
  total_energia: number;
  total_retencoes?: number;
  total_pis_cofins: number;
  total_base_pis_cofins: number;
  total_pis: number;
  total_cofins: number;
  total_icms: number;
  total_fatura: number;
  valor_cip: number;
  valor_fio_b?: number;
  tarifa_fio_b_unit?: number;
  valor_escassez?: number;
  tarifa_escassez_unit?: number;
  valor_beneficio_tarifa_social?: number;
}

/** Resposta da simulação preliminar da Reforma Tributária (ver motor/reforma.js). */
export type ResultadoReforma =
  | { indisponivel: string[] }
  | {
    linhas: {
      nome: string;
      quantidade: number;
      tarifa_base: number;
      preco_unit: number;
      valor_total: number;
      valor_ibs_municipal: number;
      valor_ibs_estadual: number;
      valor_cbs: number;
      base_icms: number;
      aliquota_icms: number;
      valor_icms: number;
    }[];
    /** Juros, multas e demais itens que passam a pagar CBS e IBS. */
    itens: {
      nome: string;
      valor_base: number;
      valor_total: number;
      valor_ibs_municipal: number;
      valor_ibs_estadual: number;
      valor_cbs: number;
    }[];
    ajustes: { nome: string; valor: number }[];
    resumo: {
      total_energia: number;
      total_itens: number;
      total_base_icms: number;
      valor_fio_b: number | null;
      valor_escassez: number;
      base_cbs_ibs: number;
      valor_cbs: number;
      valor_ibs: number;
      valor_ibs_estadual: number;
      valor_ibs_municipal: number;
      total_icms: number;
      valor_cip: number;
      outros_valores: number;
      total_fatura: number;
      total_icms_sem_cbs_ibs: number;
    };
    aliquotas: { cbs: number; ibs_estadual: number; ibs_municipal: number; icms: number; icms_exibida: number };
    observacoes: string[];
  };

/** A simulação quando há regra para a fatura. */
export type ReformaCalculada = Extract<ResultadoReforma, { linhas: unknown }>;

export interface ResultadoCalculo {
  detalhes: LinhaDetalhe[];
  resumo: ResumoFatura;
  avisos?: string[];
  /** Só vem quando a leitura atual é a partir de 2027. */
  reforma?: ResultadoReforma;
  parametros_usados: {
    consumo_faturado: number;
    aliquota_pis_aplicada: number;
    aliquota_cofins_aplicada: number;
    aliquota_icms_aplicada: number;
  };
}

/** Campos do formulário (todos texto, como digitados). */
export interface FormularioContaTeste {
  instalacao: string;
  documento_impressao: string;
  distribuidora: string;
  categoria: string;
  fase: string;
  data_leitura_anterior: string;
  data_leitura_atual: string;
  constante_medidor: string;
  consumo_kwh: string;
  consumo_reservado: string;
  consumo_ponta: string;
  consumo_fora_ponta: string;
  consumo_intermediario: string;
  inj_ponta: string;
  inj_fora_ponta: string;
  inj_intermediario: string;
  bandeira_mes1: string;
  bandeira_mes2: string;
  bandeira_mes3: string;
  /** Dias de cada bandeira como a fatura imprime (vazio = segue a ordem das datas). */
  dias_bandeira1: string;
  dias_bandeira2: string;
  dias_bandeira3: string;
  valor_cip: string;
  icms_opcao: string;
}
