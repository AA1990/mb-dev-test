import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from 'react-query';
import { OrderTable } from '@/components/OrderTable';
import axios from 'axios';

const mockOrders = [
  { order_id: 1, model: 'A-Class', tags: ['Luxury'] },
  { order_id: 2, model: 'C-Class', tags: ['Sport'] },
  { order_id: 3, model: 'E-Class', tags: ['Premium'] }
];

jest.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

describe('OrderTable', () => {
  const queryClient = new QueryClient();

  const renderComponent = () => {
    render(
      <QueryClientProvider client={queryClient}>
        <OrderTable />
      </QueryClientProvider>
    );
  };

  beforeEach(() => {
    mockedAxios.get.mockResolvedValue({ data: mockOrders });
  });

  it('renders the OrderTable component', async () => {
    renderComponent();
    await waitFor(() => screen.getByText('Order ID'));
    expect(screen.getByText('Order ID')).toBeInTheDocument();
  });

});