import { useState } from 'react';
import { useMutation, useQueryClient } from 'react-query';
import { useOrderOptions, useOrders } from '@/hooks/useOrders';
import axios from 'axios';
import {
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Button,
  Box,
  CircularProgress,
  Alert,
  Chip
} from '@mui/material';
import { AddCarDialog } from '@/components/AddCarDialog';
import { Order } from '@/types/order';
import { canCancel, nextStatus } from '@/domain/orderStatus';
import { formatDateTime } from '@/utils/formatDateTime';
import { apiErrorMessage } from '@/utils/apiErrorMessage';


export const OrderTable = () => {
  const { data: orders = [], isLoading, error } = useOrders();

  const queryClient = useQueryClient();
  const nextStep = useMutation(
    async (orderId: number) => {
      const response = await axios.post<Pick<Order, 'orderId' | 'status' | 'currentStatusDate'>>(
        `/api/orders/${orderId}/next-status`
      );
      return response.data;
    },
    {
      onSuccess: (change) => {
        // Show the new status at once, so a second click cannot act on the old one, then reload from the server.
        queryClient.setQueryData<Order[]>('orders', (current = []) =>
          current.map((order) => (order.orderId === change.orderId ? { ...order, ...change } : order))
        );
        queryClient.invalidateQueries('orders');
      },
    }
  );

  const [open, setOpen] = useState(false);

  const options = useOrderOptions(orders);

  if (isLoading) return <CircularProgress />;
  if (error) return <Alert severity="error">Error loading cars</Alert>;

  return (
    <Box p={3}>
      <Button variant="contained" onClick={() => setOpen(true)}>
        Add new Car
      </Button>
      <AddCarDialog
        open={open}
        onClose={() => setOpen(false)}
        modelOptions={options.models}
        tagOptions={options.tags}
      />
      {nextStep.isError && (
        <Alert severity="error" onClose={() => nextStep.reset()} sx={{ my: 2 }}>
          {apiErrorMessage(nextStep.error, 'Could not move the order to its next status.')}
        </Alert>
      )}
      <TableContainer component={Paper}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell>Order ID</TableCell>
              <TableCell>User</TableCell>
              <TableCell>Model</TableCell>
              <TableCell>Tags</TableCell>
              <TableCell>Order Date</TableCell>
              <TableCell>Current Status Date</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Action</TableCell>
              <TableCell>Cancel</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {orders.map((order) => (
              <TableRow key={order.orderId}>
                <TableCell>{order.orderId}</TableCell>
                <TableCell>{order.user ?? '-'}</TableCell>
                <TableCell>{order.model ?? '-'}</TableCell>
                <TableCell>
                  {order.tags.map((tag) => (
                    <Chip key={tag} label={tag} size="small" style={{ margin: '2px' }} />
                  ))}
                </TableCell>
                <TableCell>{formatDateTime(order.orderDate)}</TableCell>
                <TableCell>{formatDateTime(order.currentStatusDate)}</TableCell>
                <TableCell>{order.status ?? '-'}</TableCell>
                <TableCell>
                  {/* Disabled rather than hidden when there is no next status (SPEC A13). */}
                  <Button
                    variant="contained"
                    disabled={
                      nextStatus(order.status) === null ||
                      (nextStep.isLoading && nextStep.variables === order.orderId)
                    }
                    onClick={() => nextStep.mutate(order.orderId)}
                  >
                    Next Step
                  </Button>
                </TableCell>
                <TableCell>
                  <Button
                    variant="contained"
                    disabled={!canCancel(order.status)}
                    onClick={() => console.log('Cancel')}
                  >
                    Cancel
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  );
};