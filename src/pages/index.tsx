import { useState } from 'react';
import { Box, Tab, Tabs, Typography } from '@mui/material';
import { OrderTable } from '@/components/OrderTable';
import { OrdersReport } from '@/components/OrdersReport';
import { UserSearch } from '@/components/UserSearch';

// One view at a time, so the orders table is not pushed below the search and the report.
const VIEWS = [
  { label: 'Orders', view: <OrderTable /> },
  { label: 'Search users', view: <UserSearch /> },
  { label: 'Report', view: <OrdersReport /> },
];

export default function HomePage() {
  const [tab, setTab] = useState(0);

  return (
    <Box p={3}>
      <Typography variant="h4" gutterBottom>
        Mercedes-Benz Orders
      </Typography>
      <Tabs value={tab} onChange={(_, value: number) => setTab(value)} sx={{ mb: 2 }}>
        {VIEWS.map(({ label }) => (
          <Tab key={label} label={label} />
        ))}
      </Tabs>
      {VIEWS[tab].view}
    </Box>
  );
}
