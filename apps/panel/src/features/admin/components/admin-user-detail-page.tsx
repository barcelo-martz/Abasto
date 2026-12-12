"use client";

import { AdminUserFormPage } from "./admin-user-form-page";

export function AdminUserDetailPage({ id }: { id: string }) {
  return <AdminUserFormPage userId={id} />;
}
