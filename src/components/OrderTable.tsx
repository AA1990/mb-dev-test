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


type StatusAction = 'next-status' | 'cancel';

export const OrderTable = () => {
  const { data: orders = [], isLoading, error } = useOrders();

  const queryClient = useQueryClient();
  // Next Step and Cancel share one mutation: both change the status of one order through the API.
  const statusChange = useMutation(
    async ({ orderId, action }: { orderId: number; action: StatusAction }) => {
      const response = await axios.post<Pick<Order, 'orderId' | 'status' | 'currentStatusDate'>>(
        `/api/orders/${orderId}/${action}`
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

  // Only the row whose request is in flight is locked.
  const isChanging = (orderId: number) => statusChange.isLoading && statusChange.variables?.orderId === orderId;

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
      {statusChange.isError && (
        <Alert severity="error" onClose={() => statusChange.reset()} sx={{ my: 2 }}>
          {apiErrorMessage(statusChange.error, 'Could not change the status of the order.')}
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
                    disabled={nextStatus(order.status) === null || isChanging(order.orderId)}
                    onClick={() => statusChange.mutate({ orderId: order.orderId, action: 'next-status' })}
                  >
                    Next Step
                  </Button>
                </TableCell>
                <TableCell>
                  <Button
                    variant="contained"
                    color="error"
                    disabled={!canCancel(order.status) || isChanging(order.orderId)}
                    onClick={() => {
                      // Cancelling cannot be undone, so it is confirmed first.
                      if (window.confirm(`Cancel order #${order.orderId}? This cannot be undone.`)) {
                        statusChange.mutate({ orderId: order.orderId, action: 'cancel' });
                      }
                    }}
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