export function extractPredicts(data: any | null): any[] {
  if (!data) return [];
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.data)) return data.data;
  if (Array.isArray(data?.data?.analysis)) return data.data.analysis;
  if (Array.isArray(data?.data?.price_analysis)) return data.data.price_analysis;
  if (Array.isArray(data?.data?.results)) return data.data.results;
  if (Array.isArray(data?.data?.predictions)) return data.data.predictions;
  if (Array.isArray(data?.data?.items)) return data.data.items;

  const prodArr = Array.isArray(data?.data?.product) ? data.data.product : (Array.isArray(data?.data?.products) ? data.data.products : []);
  const freightArr = Array.isArray(data?.data?.freight) ? data.data.freight : (Array.isArray(data?.data?.freights) ? data.data.freights : (Array.isArray(data?.data?.ports) ? data.data.ports : (Array.isArray(data?.data?.favourite_ports) ? data.data.favourite_ports : [])));
  if (prodArr.length > 0 || freightArr.length > 0) {
    return [...prodArr, ...freightArr];
  }

  if (data?.data && typeof data.data === 'object') {
    const arrays = Object.values(data.data).filter(v => Array.isArray(v)) as any[][];
    if (arrays.length > 0) return arrays.flat();
  }

  if (Array.isArray(data?.results)) return data.results;
  if (Array.isArray(data?.analysis)) return data.analysis;
  if (Array.isArray(data?.predictions)) return data.predictions;

  if (typeof data === 'object') {
    const arrays = Object.values(data).filter(v => Array.isArray(v)) as any[][];
    if (arrays.length > 0) return arrays.flat();
  }

  return [];
}
