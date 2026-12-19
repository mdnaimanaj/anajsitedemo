import { AdminSocialView } from './admin/AdminSocialView.tsx';

interface AdminSocialTabProps {
  apiFetch: (url: string, init?: RequestInit) => Promise<Response>;
  notify: (msg: string) => void;
  notifyErr: (msg: string) => void;
}

export function AdminSocialTab({ apiFetch, notify, notifyErr }: AdminSocialTabProps) {
  return (
    <AdminSocialView
      mode="accounts"
      apiFetch={apiFetch}
      notify={notify}
      notifyErr={notifyErr}
    />
  );
}
