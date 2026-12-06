import { useEffect, useState } from 'react';

import { auth } from '@/services/auth';
import type { AppUser } from '@/services/authTypes';

/** বর্তমান ব্যবহারকারী। `undefined` = এখনো জানা যায়নি, `null` = সাইন ইন করা নেই। */
export function useAuth(): { user: AppUser | null | undefined; available: boolean } {
  const [user, setUser] = useState<AppUser | null | undefined>(auth.available ? undefined : null);
  useEffect(() => auth.subscribe(setUser), []);
  return { user, available: auth.available };
}
