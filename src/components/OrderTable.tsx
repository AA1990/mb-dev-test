import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from 'react-query';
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
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
  Chip
} from '@mui/material';
import { Order } from '@/types/order';
import { canCancel, nextStatus } from '@/domain/orderStatus';
import { formatDateTime } from '@/utils/formatDateTime';
import { apiErrorDetails, apiErrorMessage } from '@/utils/apiErrorMessage';
import AddIcon from '@mui/icons-material/Add';
import CloseIcon from '@mui/icons-material/Close';

const EMPTY_FORM = {
  model: '',
  description: '',
  year: '',
  gears: '',
  tags: [] as string[],
  tagInput: ''
};

export const OrderTable = () => {
  const { data: orders = [], isLoading, error } = useQuery<Order[]>(
    'orders',
    async () => {
      const response = await axios.get('/api/orders');
      return response.data;
    }
  );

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
  const [formData, setFormData] = useState(EMPTY_FORM);

  const createProduct = useMutation(
    // Empty number fields are sent as null so the server reports them as missing, not as 0.
    () =>
      axios.post('/api/products', {
        model: formData.model,
        description: formData.description,
        year: formData.year === '' ? null : Number(formData.year),
        gears: formData.gears === '' ? null : Number(formData.gears),
        tags: formData.tags
      }),
    {
      onSuccess: () => {
        setOpen(false);
        setFormData(EMPTY_FORM);
      }
    }
  );

  const handleClickOpen = () => {
    setOpen(true);
  };

  const handleClose = () => {
    setOpen(false);
    createProduct.reset();
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData({ ...formData, [name]: value });
  };

  const handleTagInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({ ...formData, tagInput: e.target.value });
  };

  const handleAddTag = () => {
    if (formData.tagInput.trim() !== '') {
      setFormData({
        ...formData,
        tags: [...formData.tags, formData.tagInput.trim()],
        tagInput: ''
      });
    }
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setFormData({
      ...formData,
      tags: formData.tags.filter((tag) => tag !== tagToRemove)
    });
  };

  const handleSubmit = () => {
    createProduct.mutate();
  };

  if (isLoading) return <CircularProgress />;
  if (error) return <Alert severity="error">Error loading cars</Alert>;

  return (
    <Box p={3}>
      <Button variant="contained" onClick={handleClickOpen}>
        Add new Car
      </Button>
      <Dialog open={open} onClose={handleClose}>
        <DialogTitle>Add New Car</DialogTitle>
        <DialogContent>
          {createProduct.isError && (
            <Alert severity="error" sx={{ mb: 1 }}>
              {apiErrorMessage(createProduct.error, 'Could not add the car.')}
              {apiErrorDetails(createProduct.error).map((detail) => (
                <div key={detail}>{detail}</div>
              ))}
            </Alert>
          )}
          <TextField
            autoFocus
            margin="dense"
            name="model"
            label="Model"
            type="text"
            fullWidth
            value={formData.model}
            onChange={handleInputChange}
          />
          <TextField
            margin="dense"
            name="description"
            label="Description"
            type="text"
            fullWidth
            value={formData.description}
            onChange={handleInputChange}
          />
          <TextField
            margin="dense"
            name="year"
            label="Year"
            type="number"
            fullWidth
            value={formData.year}
            onChange={handleInputChange}
          />
          <TextField
            margin="dense"
            name="gears"
            label="Gears"
            type="number"
            fullWidth
            value={formData.gears}
            onChange={handleInputChange}
          />
          <Box mt={2}>
            <TextField
              margin="dense"
              name="tagInput"
              label="Tags"
              type="text"
              fullWidth
              value={formData.tagInput}
              onChange={handleTagInputChange}
              onKeyPress={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddTag();
                }
              }}
            />
            <Button
              variant="contained"
              color="primary"
              onClick={handleAddTag}
              startIcon={<AddIcon />}
            >
              Add Tag
            </Button>
            <Box mt={2}>
              {formData.tags.map((tag, index) => (
                <Chip
                  key={index}
                  label={tag}
                  onDelete={() => handleRemoveTag(tag)}
                  deleteIcon={<CloseIcon />}
                  style={{ margin: '4px' }}
                />
              ))}
            </Box>
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleClose} color="primary">
            Cancel
          </Button>
          <Button onClick={handleSubmit} color="primary" disabled={createProduct.isLoading}>
            Add Car
          </Button>
        </DialogActions>
      </Dialog>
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