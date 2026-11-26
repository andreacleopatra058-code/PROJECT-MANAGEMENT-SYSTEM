import { notification } from 'antd';

const DURATION = 3; // seconds

export function notifySuccess(message) {
  notification.success({
    message: String(message ?? 'Done').trim() || 'Done',
    placement: 'topRight',
    duration: DURATION,
  });
}

export function notifyError(message) {
  notification.error({
    message: String(message ?? 'An error occurred').trim() || 'An error occurred',
    placement: 'topRight',
    duration: DURATION,
  });
}

export function notifyInfo(message) {
  notification.info({
    message: String(message ?? 'Info').trim() || 'Info',
    placement: 'topRight',
    duration: DURATION,
  });
}

export function notifyWarning(message) {
  notification.warning({
    message: String(message ?? 'Warning').trim() || 'Warning',
    placement: 'topRight',
    duration: DURATION,
  });
}
