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

  describe('Add New Car', () => {
    const ALBUMS = [{ id: 1, title: 'quidem molestiae enim' }, { id: 2, title: 'sunt qui excepturi placeat culpa' }];

    beforeEach(() => {
      mockedAxios.get.mockImplementation(async (url: string) =>
        url === '/api/orders' ? { data: mockOrders } : { data: ALBUMS }
      );
    });

    async function openDialog() {
      renderComponent();
      fireEvent.click(await screen.findByRole('button', { name: 'Add new Car' }));
      return within(await screen.findByRole('dialog'));
    }

    // Types in an autocomplete and picks the suggestion with that exact name.
    async function pick(dialog: ReturnType<typeof within>, label: string, typed: string, option: string) {
      fireEvent.change(dialog.getByLabelText(label), { target: { value: typed } });
      fireEvent.click(await screen.findByRole('option', { name: option }));
    }

    async function fillForm() {
      const dialog = await openDialog();
      await pick(dialog, 'Model', 'A-', 'A-Class');
      await pick(dialog, 'Description', 'quidem', 'quidem molestiae enim');
      fireEvent.change(dialog.getByLabelText('Year'), { target: { value: '2026' } });
      fireEvent.change(dialog.getByLabelText('Gears'), { target: { value: '6' } });
      await pick(dialog, 'Tags', 'Merc', 'Mercedes');
      return dialog;
    }

    it('AC13: suggests models and tags from the orders, and descriptions from the album titles', async () => {
      const dialog = await openDialog();

      fireEvent.change(dialog.getByLabelText('Tags'), { target: { value: '' } });
      fireEvent.mouseDown(dialog.getByLabelText('Tags'));
      expect((await screen.findAllByRole('option')).map((option) => option.textContent)).toEqual(['Hatchback', 'Mercedes']);
      await waitFor(() => expect(mockedAxios.get).toHaveBeenCalledWith('https://jsonplaceholder.typicode.com/albums'));
    });

    it('AC13: submits the form with numbers and tags, then closes and resets it', async () => {
      mockedAxios.post.mockResolvedValue({ data: { productId: 28 } });
      const dialog = await fillForm();

      fireEvent.click(dialog.getByRole('button', { name: 'Add Car' }));

      await waitFor(() =>
        expect(mockedAxios.post).toHaveBeenCalledWith('/api/products', {
          model: 'A-Class',
          description: 'quidem molestiae enim',
          year: 2026,
          gears: 6,
          tags: ['Mercedes'],
        })
      );
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
      fireEvent.click(screen.getByRole('button', { name: 'Add new Car' }));
      expect(within(await screen.findByRole('dialog')).getByLabelText('Model')).toHaveValue('');
    });

    it('AC13: shows the server error and its details, and keeps the form open', async () => {
      mockedAxios.post.mockRejectedValue({
        response: { status: 400, data: { error: 'Invalid product.', details: ['year must be an integer from 1886 to 2027'] } },
      });
      const dialog = await fillForm();

      fireEvent.click(dialog.getByRole('button', { name: 'Add Car' }));

      const alert = await dialog.findByRole('alert');
      expect(alert).toHaveTextContent('Invalid product.');
      expect(alert).toHaveTextContent('year must be an integer from 1886 to 2027');
      expect(dialog.getByLabelText('Model')).toHaveValue('A-Class');
    });

    it('AC13: number fields keep only digits, and empty ones are sent as null', async () => {
      mockedAxios.post.mockReturnValue(new Promise(() => {}));
      const dialog = await openDialog();

      fireEvent.change(dialog.getByLabelText('Year'), { target: { value: '20a2-6' } });
      fireEvent.change(dialog.getByLabelText('Gears'), { target: { value: 'asda' } });
      fireEvent.click(dialog.getByRole('button', { name: 'Add Car' }));

      expect(dialog.getByLabelText('Year')).toHaveValue('2026');
      await waitFor(() =>
        expect(mockedAxios.post).toHaveBeenCalledWith('/api/products', expect.objectContaining({ year: 2026, gears: null }))
      );
    });
  });

  describe('Cancel', () => {
    const cancelButton = async (orderId: number) =>
      within(await rowFor(orderId)).getByRole('button', { name: 'Cancel' });

    it('A12: asks for confirmation, then cancels the order and shows the new status', async () => {
      jest.spyOn(window, 'confirm').mockReturnValue(true);
      mockedAxios.post.mockResolvedValue({
        data: { orderId: 1, status: 'Cancelled', currentStatusDate: '2026-12-16T10:30:00.000Z' },
      });
      mockedAxios.get.mockResolvedValueOnce({ data: mockOrders }).mockReturnValue(new Promise(() => {}));
      renderComponent();

      fireEvent.click(await cancelButton(1));

      expect(window.confirm).toHaveBeenCalledWith('Cancel order #1? This cannot be undone.');
      await waitFor(() => expect(mockedAxios.post).toHaveBeenCalledWith('/api/orders/1/cancel'));
      await waitFor(async () =>
        expect(within(await rowFor(1)).getAllByRole('cell')[6]).toHaveTextContent('Cancelled')
      );
    });

    it('A12: does nothing when the confirmation is declined', async () => {
      jest.spyOn(window, 'confirm').mockReturnValue(false);
      renderComponent();

      fireEvent.click(await cancelButton(1));

      expect(mockedAxios.post).not.toHaveBeenCalled();
    });
  });
});
