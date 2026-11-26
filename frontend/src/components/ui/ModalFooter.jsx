import { Button, Tooltip } from 'antd';

function ActionButton({ action, type = 'default' }) {
  const button = (
    <Button
      type={action.danger ? undefined : type}
      danger={action.danger}
      disabled={action.disabled}
      loading={action.loading}
      className={action.className}
      onClick={action.onClick}
    >
      {action.label}
    </Button>
  );

  if (!action.tooltip) {
    return button;
  }

  return (
    <Tooltip title={action.tooltip}>
      <span className="inline-block">{button}</span>
    </Tooltip>
  );
}

export function ModalFooter({
  primaryAction,
  secondaryActions = [],
  onCancel,
  cancelLabel = 'Close',
  sticky = true,
}) {
  const hasActions = primaryAction || secondaryActions.length > 0 || onCancel;

  if (!hasActions) {
    return null;
  }

  return (
    <div
      className={`view-modal-footer mt-3 flex justify-end gap-2 border-t border-line pt-2.5 ${
        sticky ? 'sticky bottom-0 bg-surface' : ''
      }`}
    >
      {primaryAction && <ActionButton action={primaryAction} type="primary" />}
      {secondaryActions.map((action) => (
        <ActionButton key={action.label} action={action} />
      ))}
      {onCancel && <Button onClick={onCancel}>{cancelLabel}</Button>}
    </div>
  );
}

export default ModalFooter;
