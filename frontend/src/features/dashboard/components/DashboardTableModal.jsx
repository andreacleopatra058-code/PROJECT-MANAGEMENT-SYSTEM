import { FormModal } from '../../../components/ui/FormModal';

export function DashboardTableModal({ open, title, onClose, children, loading = false }) {
  return (
    <FormModal
      open={open}
      title={title}
      width={900}
      onCancel={onClose}
      loading={loading}
      hideFooter
    >
      {children}
    </FormModal>
  );
}

export default DashboardTableModal;
