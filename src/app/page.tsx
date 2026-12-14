/**
 * The only route: renders the client-side dashboard. All simulation state
 * lives in the browser; there is no server-side data or persistence.
 */

import { Dashboard } from '@/components/dashboard/Dashboard';

export default function Home() {
  return <Dashboard />;
}
