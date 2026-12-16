import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider, setLogger } from 'react-query';
import { OrderTable } from '@/components/OrderTable';
import { Order } from '@/types/order';
import axios from 'axios';

jest.mock('axios');

// react-query logs every failed request; the tests assert on errors explicitly.
setLogger({ log: () => {}, warn: () => {}, error: () => {} });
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
    jest.resetAllMocks();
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

  describe('Next Step', () => {
    const nextStepButton = async (orderId: number) =>
      within(await rowFor(orderId)).getByRole('button', { name: 'Next Step' });

    const shipped = { orderId: 1, status: 'Shipped', currentStatusDate: '2026-12-16T10:30:00.000Z' };

    it('AC18: calls the endpoint and shows the new status before the reload finishes', async () => {
      mockedAxios.post.mockResolvedValue({ data: shipped });
      mockedAxios.get.mockResolvedValueOnce({ data: mockOrders }).mockReturnValue(new Promise(() => {}));
      renderComponent();

      fireEvent.click(await nextStepButton(1));

      await waitFor(() => expect(mockedAxios.post).toHaveBeenCalledWith('/api/orders/1/next-status'));
      await waitFor(async () =>
        expect(within(await rowFor(1)).getAllByRole('cell')[6]).toHaveTextContent('Shipped')
      );
    });

    it('AC18: reloads the orders from the server after the change', async () => {
      mockedAxios.post.mockResolvedValue({ data: shipped });
      mockedAxios.get
        .mockResolvedValueOnce({ data: mockOrders })
        .mockResolvedValueOnce({ data: [order(1, 'Shipped'), ...mockOrders.slice(1)] });
      renderComponent();

      fireEvent.click(await nextStepButton(1));

      await waitFor(() => expect(mockedAxios.get).toHaveBeenCalledTimes(2));
      expect(within(await rowFor(1)).getAllByRole('cell')[6]).toHaveTextContent('Shipped');
      expect(await nextStepButton(1)).toBeEnabled();
    });

    it('AC18: disables the button while the request is in flight', async () => {
      mockedAxios.post.mockReturnValue(new Promise(() => {}));
      renderComponent();

      const button = await nextStepButton(1);
      fireEvent.click(button);

      await waitFor(() => expect(button).toBeDisabled());
      expect(await nextStepButton(2)).toBeEnabled();
    });

    it('AC18: shows the error from the server', async () => {
      mockedAxios.post.mockRejectedValue({
        response: { status: 409, data: { error: 'Order 1 is Delivered and cannot change to the requested status.' } },
      });
      renderComponent();

      fireEvent.click(await nextStepButton(1));

      expect(await screen.findByRole('alert')).toHaveTextContent('Order 1 is Delivered');
    });
  });
});
