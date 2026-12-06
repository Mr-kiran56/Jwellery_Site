import { AdminDashboard } from "@/components/admin/AdminDashboard";
import { isSupabaseAdminConfigured } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export default function AdminPage() {
  return <AdminDashboard supabaseEnabled={isSupabaseAdminConfigured()} />;
}
