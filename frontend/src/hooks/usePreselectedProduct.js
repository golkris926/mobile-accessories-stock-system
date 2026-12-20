import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../api/axios';

// Lets "Stock In" buttons elsewhere link here with ?product=<id>
export default function usePreselectedProduct() {
  const [params] = useSearchParams();
  const [product, setProduct] = useState(null);
  const id = params.get('product');

  useEffect(() => {
    if (!id) return;
    api.get(`/products/${id}`).then((res) => setProduct(res.data.data)).catch(() => {});
  }, [id]);

  return [product, setProduct];
}
