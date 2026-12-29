// backend/src/validators/dashboardValidator.js
import { z } from 'zod';

/**
 * Validasi query string untuk GET /api/dashboard/saved-projects.
 * - include_all_versions: 'true' (default, tampilkan riwayat versi v1, v2, ...) atau 'false' (hanya versi aktif)
 * - limit: jumlah maksimal baris audit log & riwayat aksi eksternal (default 50, maks 100)
 */
export const savedProjectsQuerySchema = z.object({
  include_all_versions: z
    .enum(['true', 'false'])
    .default('true')
    .transform((val) => val === 'true'),
  limit: z.coerce
    .number()
    .int('Parameter limit harus berupa bilangan bulat')
    .min(1, 'Parameter limit minimal 1')
    .max(100, 'Parameter limit maksimal 100')
    .default(50),
});
