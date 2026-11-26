import { Form, Modal, Spin } from 'antd';
import { ModalFooter } from './ModalFooter';

export function FormModal({
  open,
  title,
  width = 720,
  onCancel,
  children,
  primaryAction,
  secondaryActions,
  cancelLabel = 'Close',
  showCancelAction = true,
  loading = false,
  hideFooter = false,
}) {
  const showFooter =
    !hideFooter && (primaryAction || secondaryActions?.length > 0 || onCancel);

  return (
    <Modal
      open={open}
      title={title}
      width={width}
      onCancel={onCancel}
      footer={null}
      destroyOnClose
      centered
      styles={{
        body: { maxHeight: '85vh', overflowY: 'auto', overflowX: 'hidden', paddingTop: 16 },
      }}
    >
      <Spin spinning={loading}>
        <Form layout="vertical" component="div" className="space-y-4">
          {children}
        </Form>
        {showFooter && (
          <ModalFooter
            primaryAction={primaryAction}
            secondaryActions={secondaryActions}
            onCancel={showCancelAction ? onCancel : undefined}
            cancelLabel={cancelLabel}
          />
        )}
      </Spin>
    </Modal>
  );
}

export default FormModal;
