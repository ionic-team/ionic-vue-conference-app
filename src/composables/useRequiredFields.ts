import type { ComputedRef } from 'vue';
import { computed, reactive } from 'vue';

import { requiredMessage } from '@/util/requiredMessage';

export interface RequiredFields<K extends string> {
  values: Record<K, string>;
  touched: Record<K, boolean>;
  fieldClasses: (key: K) => Record<string, boolean>;
  missing: ComputedRef<string | null>;
  validate: () => boolean;
  reset: () => void;
}

// The values of a form whose fields are all required, keyed by field, with the label each one has in messages.
// A field shows it is missing once it has been left empty or the form is submitted, and stops as soon as it is filled in.
export const useRequiredFields = <K extends string>(labels: Record<K, string>): RequiredFields<K> => {
  const keys = Object.keys(labels) as K[];
  const values = reactive(Object.fromEntries(keys.map((key) => [key, '']))) as Record<K, string>;
  const touched = reactive(Object.fromEntries(keys.map((key) => [key, false]))) as Record<K, boolean>;

  const invalid = (key: K) => !values[key];

  // Ionic shows a field's error styling while it has both ion-touched and ion-invalid
  const fieldClasses = (key: K) => ({
    'ion-touched': touched[key],
    'ion-invalid': invalid(key),
    'ion-valid': !invalid(key),
  });

  // On iOS, the one line under the form names every required field left empty
  const missing = computed(() =>
    requiredMessage(keys.map((key) => ({ label: labels[key], invalid: invalid(key), touched: touched[key] }))),
  );

  // Gives whether every field is filled in, and otherwise shows the required messages of the fields left empty
  const validate = (): boolean => {
    keys.forEach((key) => (touched[key] = true));
    return keys.every((key) => !invalid(key));
  };

  // Empties the form and forgets which fields were touched, so the empty fields do not show their required messages
  const reset = () => {
    keys.forEach((key) => {
      values[key] = '';
      touched[key] = false;
    });
  };

  return { values, touched, fieldClasses, missing, validate, reset };
};
