import { useCallback } from 'react';
import { Modal, Spin } from 'antd';
import { ModalFooter } from '../../../components/ui/ModalFooter';

export function RegistrationModalShell({
  open,
  title,
  subtitle,
  width = '95vw',
  onCancel,
  loading = false,
  children,
  primaryAction,
  secondaryActions,
  cancelLabel = 'Close',
  showCancelAction = true,
  bodyClassName = '',
}) {
  const showFooter =
    primaryAction || secondaryActions?.length > 0 || (showCancelAction && onCancel);

  const handleAfterOpenChange = useCallback((visible) => {
    if (!visible) return;
    requestAnimationFrame(() => {
      document.querySelector('.registration-modal-wrap')?.scrollTo({ top: 0, left: 0 });
    });
  }, []);

  return (
    <Modal
      open={open}
      onCancel={onCancel}
      footer={null}
      width={width}
      destroyOnClose
      centered={false}
      wrapClassName="registration-modal-wrap"
      className={`registration-modal ${bodyClassName}`.trim()}
      afterOpenChange={handleAfterOpenChange}
      title={
        subtitle ? (
          <div>
            <div className="text-lg font-semibold text-ink">{title}</div>
            <div className="mt-0.5 text-sm font-normal text-ink-muted">{subtitle}</div>
          </div>
        ) : (
          title
        )
      }
      styles={{
        header: {
          margin: 0,
          padding: '10px 20px',
          borderBottom: '1px solid var(--color-line)',
          minHeight: 44,
        },
        content: { overflow: 'visible', maxHeight: 'none' },
        body: { overflow: 'visible', maxHeight: 'none', padding: '12px 20px' },
      }}
    >
      <Spin spinning={loading}>
        {children}
        {showFooter && (
          <ModalFooter
            sticky={false}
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

export default RegistrationModalShell;
