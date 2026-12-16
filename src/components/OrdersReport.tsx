import { useMemo, useState } from 'react';
import { useQuery } from 'react-query';
import axios from 'axios';
import {
  Alert,
  CircularProgress,
  MenuItem,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography
} from '@mui/material';
import { ORDER_STATUSES } from '@/domain/orderStatus';
import { OrdersReport as Report, pivotReport } from '@/domain/report';

const ALL = 'all';

const MONTH = new Intl.DateTimeFormat('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' });

export function formatMonth(year: number, month: number): string {
  return MONTH.format(new Date(Date.UTC(year, month - 1, 1)));
}

// Every product with orders in the last 12 months, by month and status (SPEC A17).
// The product filter narrows the view in the browser; the endpoint always returns every product.
export const OrdersReport = () => {
  const report = useQuery<Report>('ordersReport', async () => (await axios.get<Report>('/api/reports/orders')).data);
  const [product, setProduct] = useState(ALL);

  const lines = useMemo(() => pivotReport(report.data?.rows ?? []), [report.data]);
  const products = useMemo(
    () => [...new Map(lines.map((line) => [String(line.productId), `#${line.productId} ${line.model}`])).entries()],
    [lines]
  );
  const visible = product === ALL ? lines : lines.filter((line) => String(line.productId) === product);

  return (
    <Paper component="section" aria-label="Orders report" sx={{ p: 3, mx: 3, mb: 3 }}>
      <Typography variant="h6" gutterBottom>
        Orders per product, last 12 months
      </Typography>
      {report.data && (
        <Typography variant="body2" color="text.secondary" gutterBottom>
          From {report.data.from} to before {report.data.to}, by each order&apos;s current status.
        </Typography>
      )}
      {report.isLoading && <CircularProgress />}
      {report.isError && <Alert severity="error">Could not load the report.</Alert>}
      {report.isSuccess && lines.length === 0 && <Alert severity="info">No orders in the last 12 months.</Alert>}
      {lines.length > 0 && (
        <>
          <TextField
            select
            label="Product"
            value={product}
            onChange={(e) => setProduct(e.target.value)}
            sx={{ minWidth: 240, mt: 1 }}
          >
            <MenuItem value={ALL}>All products</MenuItem>
            {products.map(([id, label]) => (
              <MenuItem key={id} value={id}>
                {label}
              </MenuItem>
            ))}
          </TextField>
          <Table size="small" sx={{ mt: 2 }} aria-label="Orders per product and month">
            <TableHead>
              <TableRow>
                <TableCell>Product</TableCell>
                <TableCell>Month</TableCell>
                {ORDER_STATUSES.map((status) => (
                  <TableCell key={status} align="right">
                    {status}
                  </TableCell>
                ))}
                <TableCell align="right">Total</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {visible.map((line) => (
                <TableRow key={`${line.productId}-${line.year}-${line.month}`}>
                  <TableCell>
                    #{line.productId} {line.model}
                  </TableCell>
                  <TableCell>{formatMonth(line.year, line.month)}</TableCell>
                  {ORDER_STATUSES.map((status) => (
                    <TableCell key={status} align="right">
                      {line.byStatus[status] ?? 0}
                    </TableCell>
                  ))}
                  <TableCell align="right">
                    <strong>{line.total}</strong>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </>
      )}
    </Paper>
  );
};
