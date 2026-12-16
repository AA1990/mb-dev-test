import { fireEvent, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider, setLogger } from 'react-query';
import axios from 'axios';
import { formatMonth, OrdersReport } from '@/components/OrdersReport';

jest.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

setLogger({ log: () => {}, warn: () => {}, error: () => {} });

const report = {
  from: '2026-01-01',
  to: '2027-01-01',
  rows: [
    { productId: 12, model: 'GLA', year: 2026, month: 12, status: 'Delivered', orders: 2 },
    { productId: 12, model: 'GLA', year: 2026, month: 12, status: 'Pending', orders: 1 },
    { productId: 13, model: 'GLB', year: 2026, month: 11, status: 'Cancelled', orders: 1 },
  ],
};

function renderReport() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={queryClient}>
      <OrdersReport />
    </QueryClientProvider>
  );
}

const bodyRows = async () =>
  within(await screen.findByRole('table', { name: 'Orders per product and month' }))
    .getAllByRole('row')
    .slice(1)
    .map((row) => within(row).getAllByRole('cell').map((cell) => cell.textContent));

beforeEach(() => jest.resetAllMocks());

describe('formatMonth', () => {
  it('AC31: shows the month name and year', () => {
    expect(formatMonth(2026, 1)).toBe('Jan 2026');
  });
});

describe('OrdersReport', () => {
  it('AC31: shows every product per month with a column per status and a total', async () => {
    mockedAxios.get.mockResolvedValue({ data: report });
    renderReport();

    expect(await bodyRows()).toEqual([
      ['#12 GLA', 'Dec 2026', '1', '0', '2', '0', '3'],
      ['#13 GLB', 'Nov 2026', '0', '0', '0', '1', '1'],
    ]);
    expect(screen.getByText(/From 2026-01-01 to before 2027-01-01/)).toBeInTheDocument();
  });

  it('A17: the product filter narrows the view to one product', async () => {
    mockedAxios.get.mockResolvedValue({ data: report });
    renderReport();
    await bodyRows();

    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Product' }));
    fireEvent.click(await screen.findByRole('option', { name: '#13 GLB' }));

    expect(await bodyRows()).toEqual([['#13 GLB', 'Nov 2026', '0', '0', '0', '1', '1']]);
  });

  it('AC31: says so when there are no orders', async () => {
    mockedAxios.get.mockResolvedValue({ data: { ...report, rows: [] } });
    renderReport();

    expect(await screen.findByText('No orders in the last 12 months.')).toBeInTheDocument();
  });
});
