import { apiUrl } from './base';

export async function getReadiness() {
  const response = await fetch(apiUrl('/health/ready'), {
    headers: { Accept: 'application/json' },
  });
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error?.message || 'The API is not ready.');
  }

  return data;
}
