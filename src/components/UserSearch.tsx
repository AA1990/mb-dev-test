import { FormEvent, useState } from 'react';
import { useQuery } from 'react-query';
import axios from 'axios';
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography
} from '@mui/material';
import { FoundUser } from '@/domain/userSearch';
import { useOrderOptions, useOrders } from '@/hooks/useOrders';
import { apiErrorDetails, apiErrorMessage } from '@/utils/apiErrorMessage';

const EMPTY_FILTERS = { model: '', description: '', tags: [] as string[], startDate: '', endDate: '', gears: '' };

type Filters = typeof EMPTY_FILTERS;

// Only filters with a value go into the query string.
export function toSearchParams(filters: Filters): URLSearchParams {
  const params = new URLSearchParams();
  for (const [name, value] of Object.entries(filters)) {
    const text = Array.isArray(value) ? value.join(',') : value.trim();
    if (text !== '') params.set(name, text);
  }
  return params;
}

export const UserSearch = () => {
  const { data: orders } = useOrders();
  const options = useOrderOptions(orders);
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  // The search runs on submit, not on every keystroke.
  const [submitted, setSubmitted] = useState<string | null>(null);
  const setField = <K extends keyof Filters>(field: K, value: Filters[K]) =>
    setFilters((current) => ({ ...current, [field]: value }));

  const search = useQuery<FoundUser[]>(
    ['userSearch', submitted],
    async () => (await axios.get<FoundUser[]>(`/api/users/search?${submitted}`)).data,
    { enabled: submitted !== null, retry: false }
  );

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(toSearchParams(filters).toString());
  };

  const handleClear = () => {
    setFilters(EMPTY_FILTERS);
    setSubmitted(null);
  };

  return (
    <Paper component="section" aria-label="Search users" sx={{ p: 3, mx: 3, mb: 3 }}>
      <Typography variant="h6" gutterBottom>
        Search users by their orders
      </Typography>
      <Typography variant="body2" color="text.secondary" gutterBottom>
        Users with at least one order matching every filter. Leave a filter empty to ignore it.
      </Typography>
      <Box component="form" onSubmit={handleSubmit} noValidate>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} sx={{ mt: 2 }}>
          <Autocomplete
            freeSolo
            fullWidth
            options={options.models}
            inputValue={filters.model}
            onInputChange={(_, value) => setField('model', value)}
            renderInput={(params) => <TextField {...params} label="Model (exact)" />}
          />
          <TextField
            fullWidth
            label="Description contains"
            value={filters.description}
            onChange={(e) => setField('description', e.target.value)}
          />
          <Autocomplete
            multiple
            autoHighlight
            fullWidth
            options={options.tags}
            value={filters.tags}
            onChange={(_, value) => setField('tags', value)}
            renderInput={(params) => <TextField {...params} label="Any of these tags" />}
          />
        </Stack>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} sx={{ mt: 2 }}>
          <TextField
            fullWidth
            type="date"
            label="Ordered from"
            value={filters.startDate}
            onChange={(e) => setField('startDate', e.target.value)}
            slotProps={{ inputLabel: { shrink: true } }}
          />
          <TextField
            fullWidth
            type="date"
            label="Ordered before"
            value={filters.endDate}
            onChange={(e) => setField('endDate', e.target.value)}
            slotProps={{ inputLabel: { shrink: true } }}
          />
          <TextField
            fullWidth
            label="Gears"
            value={filters.gears}
            onChange={(e) => setField('gears', e.target.value.replace(/\D/g, '').slice(0, 2))}
            slotProps={{ htmlInput: { inputMode: 'numeric' } }}
          />
          <Stack direction="row" spacing={1} sx={{ flexShrink: 0, alignItems: 'center' }}>
            <Button type="submit" variant="contained" disabled={search.isFetching}>
              Search
            </Button>
            <Button onClick={handleClear}>Clear</Button>
          </Stack>
        </Stack>
      </Box>

      {search.isError && (
        <Alert severity="error" sx={{ mt: 2 }}>
          {apiErrorMessage(search.error, 'Could not search users.')}
          {apiErrorDetails(search.error).map((detail) => (
            <div key={detail}>{detail}</div>
          ))}
        </Alert>
      )}
      {search.isSuccess && search.data.length === 0 && (
        <Alert severity="info" sx={{ mt: 2 }}>
          No users have orders matching these filters.
        </Alert>
      )}
      {search.isSuccess && search.data.length > 0 && (
        <Table size="small" sx={{ mt: 2 }} aria-label="Users found">
          <TableHead>
            <TableRow>
              <TableCell>User ID</TableCell>
              <TableCell>Name</TableCell>
              <TableCell>Email</TableCell>
              <TableCell>Matching orders</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {search.data.map((user) => (
              <TableRow key={user.userId}>
                <TableCell>{user.userId}</TableCell>
                <TableCell>{user.name}</TableCell>
                <TableCell>{user.email}</TableCell>
                <TableCell>{user.orderIds.map((id) => `#${id}`).join(', ')}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </Paper>
  );
};
