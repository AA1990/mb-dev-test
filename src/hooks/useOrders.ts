import { useMemo } from 'react';
import { useQuery } from 'react-query';
import axios from 'axios';
import { Order } from '@/types/order';

// One cached request for the orders, shared by the table and the search panel.
export function useOrders() {
  return useQuery<Order[]>('orders', async () => {
    const response = await axios.get<Order[]>('/api/orders');
    return response.data;
  });
}

// Suggestions for forms, from the orders already loaded: no extra request (SPEC A16).
export function useOrderOptions(orders: Order[] = []) {
  const models = useMemo(() => uniqueSorted(orders.map((order) => order.model)), [orders]);
  const tags = useMemo(() => uniqueSorted(orders.flatMap((order) => order.tags)), [orders]);
  return { models, tags };
}

function uniqueSorted(values: (string | null)[]): string[] {
  return [...new Set(values.filter((value): value is string => value !== null))].sort();
}
