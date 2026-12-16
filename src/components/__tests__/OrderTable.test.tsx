import { render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from 'react-query';
import { OrderTable } from '@/components/OrderTable';
import { Order } from '@/types/order';
import axios from 'axios';

jest.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

const order = (orderId: number, status: string | null): Order => ({
  orderId,
  user: 'John Doe',
  model: 'A-Class',
  tags: ['Hatchback', 'Mercedes'],
  orderDate: '2026-01-15T10:00:00.000Z',
  status,
  currentStatusDate: '2026-02-01T09:30:00.000Z',
});

const mockOrders = [
  order(1, 'Pending'),
  order(2, 'Shipped'),
  order(3, 'Delivered'),
  order(4, 'Cancelled'),
];

const COLUMNS = [
  'Order ID',
  'User',
  'Model',
  'Tags',
  'Order Date',
  'Current Status Date',
  'Status',
  'Action',
  'Cancel',
];

function renderComponent() {
  // A fresh client per test, without retries, so no cached data leaks between tests.
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={queryClient}>
      <OrderTable />
    </QueryClientProvider>
  );
}

// The data row for an order, found by its id in the first cell.
async function rowFor(orderId: number) {
  const idCell = await screen.findByRole('cell', { name: String(orderId) });
  return idCell.closest('tr') as HTMLElement;
}

describe('OrderTable', () => {
  beforeEach(() => {
    mockedAxios.get.mockResolvedValue({ data: mockOrders });
  });

  it('AC4: shows the 9 columns in order', async () => {
    renderComponent();

    const headers = await screen.findAllByRole('columnheader');
    expect(headers.map((header) => header.textContent)).toEqual(COLUMNS);
  });

  it('AC4: shows one cell per column with the order data', async () => {
    renderComponent();

    const cells = within(await rowFor(1)).getAllByRole('cell');
    expect(cells).toHaveLength(COLUMNS.length);
    expect(cells[1]).toHaveTextContent('John Doe');
    expect(cells[2]).toHaveTextContent('A-Class');
    expect(cells[3]).toHaveTextContent('HatchbackMercedes');
    expect(cells[4]).toHaveTextContent(/Jan 2026/);
    expect(cells[5]).toHaveTextContent(/Feb 2026/);
    expect(cells[6]).toHaveTextContent('Pending');
  });

  it.each([
    [1, 'Pending', true, true],
    [2, 'Shipped', true, false],
    [3, 'Delivered', false, false],
    [4, 'Cancelled', false, false],
  ])(
    'AC5: order %i (%s): Next Step enabled %s, Cancel enabled %s',
    async (orderId, _status, nextEnabled, cancelEnabled) => {
      renderComponent();

      const row = within(await rowFor(orderId));
      expect(row.getByRole('button', { name: 'Next Step' }).hasAttribute('disabled')).toBe(!nextEnabled);
      expect(row.getByRole('button', { name: 'Cancel' }).hasAttribute('disabled')).toBe(!cancelEnabled);
    }
  );
});
