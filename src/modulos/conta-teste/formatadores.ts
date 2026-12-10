export const formatBRL = (val: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val);

/** Como formatBRL, mas mostra 4 casas quando o valor é menor que meio centavo (IBS). */
export const formatTributo = (val: number) =>
  val !== 0 && Math.abs(val) < 0.005
    ? new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 4, maximumFractionDigits: 4 }).format(val)
    : formatBRL(val);

export const formatNum = (val: number, decimals: number) =>
  new Intl.NumberFormat('pt-BR', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(val);
