import { useFormStore } from '@custom-hooks/use-form-store';

export const MIN_URL_LENGTH_TOBE_SHORTENED = 34;

export type ShortenUrlFormValues = {
  longUrl: string;
};

export const useShortenUrlFormConfig = () => {
  return useFormStore<ShortenUrlFormValues>({
    initialValues: { longUrl: '' },
    inputs: {
      longUrl: {
        validation: {
          required: true,
          urlFormat: true,
          minLength: MIN_URL_LENGTH_TOBE_SHORTENED,
        },
      },
    },
  });
};
