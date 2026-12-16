import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider, setLogger } from 'react-query';
import axios from 'axios';
import { toSearchParams, UserSearch } from '@/components/UserSearch';

jest.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

setLogger({ log: () => {}, warn: () => {}, error: () => {} });

const orders = [
  { orderId: 1, user: 'John Doe', model: 'GLA', tags: ['Mercedes', 'SUV'], orderDate: '', status: 'Pending', currentStatusDate: null },
];
const users = [{ userId: 1, name: 'John Doe', email: 'john.doe@example.com', orderIds: [1, 13] }];

function renderSearch(searchResult: () => Promise<unknown>) {
  mockedAxios.get.mockImplementation((url: string) => (url === '/api/orders' ? Promise.resolve({ data: orders }) : searchResult()));
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={queryClient}>
      <UserSearch />
    </QueryClientProvider>
  );
  return within(screen.getByRole('region', { name: 'Search users' }));
}

beforeEach(() => jest.resetAllMocks());

describe('toSearchParams', () => {
  it('AC22: sends only the filters with a value, tags comma-separated', () => {
    expect(
      toSearchParams({ model: ' GLA ', description: '', tags: ['SUV', 'Coupe'], startDate: '2026-01-01', endDate: '', gears: '6' }).toString()
    ).toBe('model=GLA&tags=SUV%2CCoupe&startDate=2026-01-01&gears=6');
  });
});

describe('UserSearch', () => {
  it('AC30: searches with the filters on submit and lists the users found', async () => {
    const panel = renderSearch(() => Promise.resolve({ data: users }));

    fireEvent.change(panel.getByLabelText('Gears'), { target: { value: '6x' } });
    fireEvent.change(panel.getByLabelText('Ordered from'), { target: { value: '2026-01-01' } });
    fireEvent.click(panel.getByRole('button', { name: 'Search' }));

    await waitFor(() =>
      expect(mockedAxios.get).toHaveBeenCalledWith('/api/users/search?startDate=2026-01-01&gears=6')
    );
    const results = within(await panel.findByRole('table', { name: 'Users found' }));
    expect(results.getByText('john.doe@example.com')).toBeInTheDocument();
    expect(results.getByText('#1, #13')).toBeInTheDocument();
  });

  it('AC30: says so when no user matches', async () => {
    const panel = renderSearch(() => Promise.resolve({ data: [] }));

    fireEvent.click(panel.getByRole('button', { name: 'Search' }));

    expect(await panel.findByText('No users have orders matching these filters.')).toBeInTheDocument();
  });

  it('AC28, AC30: shows the validation errors from the server', async () => {
    const panel = renderSearch(() =>
      Promise.reject({
        response: { status: 400, data: { error: 'Invalid search filters.', details: ['startDate must not be after endDate'] } },
      })
    );

    fireEvent.click(panel.getByRole('button', { name: 'Search' }));

    const alert = await panel.findByRole('alert');
    expect(alert).toHaveTextContent('Invalid search filters.');
    expect(alert).toHaveTextContent('startDate must not be after endDate');
  });

  it('AC30: Clear empties the filters and the results', async () => {
    const panel = renderSearch(() => Promise.resolve({ data: users }));
    fireEvent.change(panel.getByLabelText('Gears'), { target: { value: '6' } });
    fireEvent.click(panel.getByRole('button', { name: 'Search' }));
    await panel.findByRole('table', { name: 'Users found' });

    fireEvent.click(panel.getByRole('button', { name: 'Clear' }));

    expect(panel.getByLabelText('Gears')).toHaveValue('');
    expect(panel.queryByRole('table', { name: 'Users found' })).not.toBeInTheDocument();
  });
});
