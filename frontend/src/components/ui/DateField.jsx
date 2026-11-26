import { DatePicker } from 'antd';
import dayjs from 'dayjs';
import { DATE_DISPLAY_FORMAT, toIsoDate } from '../../utils/dates';

export function DateField({ value, onChange, className = 'w-full', ...rest }) {
  const iso = toIsoDate(value);

  return (
    <DatePicker
      className={className}
      format={DATE_DISPLAY_FORMAT}
      value={iso ? dayjs(iso) : null}
      onChange={(date) => onChange?.(date ? date.format('YYYY-MM-DD') : '')}
      {...rest}
    />
  );
}

export default DateField;
