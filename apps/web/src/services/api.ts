/**
 * API Service Layer
 * Designed for drop-in migration to a Node.js + Express.js REST API + PostgreSQL backend.
 * Replace simulateLatency calls with real fetch(`${API_BASE_URL}/...`) requests when connected.
 */

export const API_CONFIG = {
  baseUrl: import.meta.env.VITE_API_BASE_URL || '/api/v1',
  mode: 'mock' as const,
};

export async function simulateLatency<T>(result: T, ms = 180): Promise<T> {
  await new Promise((resolve) => setTimeout(resolve, ms));
  return result;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
    this.name = 'ApiError';
  }
}
