import { z } from 'zod';
import { findViewer } from '@/lib/auth/authorization';
import { getAuth } from '@/lib/auth/server';
import { apiError, HttpError, readJson, requireSameOrigin } from '@/lib/http';

const credentials = z.object({
  email: z.string().trim().pipe(z.email().max(254)),
  password: z.string().min(1).max(128),
});

export async function POST(request: Request) {
  try {
    requireSameOrigin(request);
    const { email, password } = await readJson(request, credentials);
    const { data, error } = await getAuth().signIn.email({ email, password });
    if (error && (error.status === 429 || error.status >= 500)) {
      throw new HttpError(error.status === 429 ? 429 : 500, 'Sign-in temporarily unavailable');
    }
    if (!data?.user?.id) throw new HttpError(401, 'Invalid email or password');

    const viewer = await findViewer(data.user.id);
    if (!viewer) throw new HttpError(403, 'This account has no application profile');
    return Response.json({ success: true, role: viewer.role });
  } catch (error) {
    return apiError(error, 'Sign-in');
  }
}
