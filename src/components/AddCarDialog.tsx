import { useState } from 'react';
import { useMutation, useQuery } from 'react-query';
import axios from 'axios';
import {
  Alert,
  Autocomplete,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField
} from '@mui/material';
import { ALBUMS_URL } from '@/domain/product';
import { apiErrorDetails, apiErrorMessage } from '@/utils/apiErrorMessage';

interface AddCarDialogProps {
  open: boolean;
  onClose: () => void;
  // Suggestions taken from the orders already loaded. The server stays the source of truth.
  modelOptions: string[];
  tagOptions: string[];
}

const EMPTY_FORM = { model: '', description: '', year: '', gears: '', tags: [] as string[] };

type Form = typeof EMPTY_FORM;

// Keeps only digits, so a number field never holds text the browser would hide from React.
const digits = (value: string, maxLength: number) => value.replace(/\D/g, '').slice(0, maxLength);

export const AddCarDialog = ({ open, onClose, modelOptions, tagOptions }: AddCarDialogProps) => {
  const [form, setForm] = useState<Form>(EMPTY_FORM);
  const setField = <K extends keyof Form>(field: K, value: Form[K]) =>
    setForm((current) => ({ ...current, [field]: value }));

  // The description must match an album title, so the titles are offered as suggestions.
  // Loaded once, when the dialog first opens. If it fails, the field still works as free text.
  const albums = useQuery<string[]>(
    'albumTitles',
    async () => {
      const response = await axios.get<{ title: string }[]>(ALBUMS_URL);
      return response.data.map((album) => album.title);
    },
    { enabled: open, staleTime: Infinity }
  );

  const createProduct = useMutation(
    // Empty number fields are sent as null so the server reports them as missing, not as 0.
    () =>
      axios.post('/api/products', {
        model: form.model,
        description: form.description,
        year: form.year === '' ? null : Number(form.year),
        gears: form.gears === '' ? null : Number(form.gears),
        tags: form.tags
      }),
    {
      onSuccess: () => {
        setForm(EMPTY_FORM);
        onClose();
      }
    }
  );

  const handleClose = () => {
    createProduct.reset();
    onClose();
  };

  return (
    <Dialog open={open} onClose={handleClose} fullWidth maxWidth="sm">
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
        <Autocomplete
          freeSolo
          options={modelOptions}
          inputValue={form.model}
          onInputChange={(_, value) => setField('model', value)}
          renderInput={(params) => <TextField {...params} autoFocus margin="dense" label="Model" />}
        />
        <Autocomplete
          freeSolo
          options={albums.data ?? []}
          loading={albums.isLoading}
          inputValue={form.description}
          onInputChange={(_, value) => setField('description', value)}
          renderInput={(params) => (
            <TextField {...params} margin="dense" label="Description" helperText="Must match an album title" />
          )}
        />
        <TextField
          margin="dense"
          label="Year"
          fullWidth
          value={form.year}
          onChange={(e) => setField('year', digits(e.target.value, 4))}
          slotProps={{ htmlInput: { inputMode: 'numeric' } }}
        />
        <TextField
          margin="dense"
          label="Gears"
          fullWidth
          value={form.gears}
          onChange={(e) => setField('gears', digits(e.target.value, 2))}
          slotProps={{ htmlInput: { inputMode: 'numeric' } }}
        />
        {/* Only existing tags can be chosen (SPEC A15), so no free text here. */}
        <Autocomplete
          multiple
          autoHighlight
          options={tagOptions}
          value={form.tags}
          onChange={(_, value) => setField('tags', value)}
          renderInput={(params) => <TextField {...params} margin="dense" label="Tags" />}
        />
      </DialogContent>
      <DialogActions>
        <Button onClick={handleClose}>Cancel</Button>
        <Button onClick={() => createProduct.mutate()} variant="contained" disabled={createProduct.isLoading}>
          Add Car
        </Button>
      </DialogActions>
    </Dialog>
  );
};
