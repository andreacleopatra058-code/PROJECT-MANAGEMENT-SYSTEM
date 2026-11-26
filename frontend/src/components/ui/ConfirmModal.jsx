import { Modal } from 'antd';
import { ModalFooter } from './ModalFooter';

export function ConfirmModal({
  open,
  title = 'Confirm',
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Close',
  confirmDanger = false,
  loading = false,
  onConfirm,
  onCancel,
}) {
  return (
    <Modal
      open={open}
      title={title}
      onCancel={onCancel}
      footer={null}
      centered
      destroyOnClose
    >
      <p className="text-ink-muted m-0">{message}</p>
      <ModalFooter
        primaryAction={{
          label: confirmLabel,
          onClick: onConfirm,
          loading,
          danger: confirmDanger,
        }}
        onCancel={onCancel}
        cancelLabel={cancelLabel}
      />
    </Modal>
  );
}

export default ConfirmModal;
