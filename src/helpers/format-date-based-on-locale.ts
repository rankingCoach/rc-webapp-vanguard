/** "time" is the clock time alone ("14:30" in German, "02:30 PM" in US English). */
export type DateFormatType = 'date' | 'date-time' | 'date-line-chart-xaxis' | 'time';

export type DateFormat = {
  locale?: string;
  type?: DateFormatType;
  /** IANA zone to render the moment in; omitted → browser-local. */
  timeZone?: string;
};

export const formatDateBasedOnLocale = (value: Date | undefined, config: DateFormat = {}): string => {
  const { locale = 'de-DE', type = 'date-time', timeZone } = config;

  const dateTimeOpts: Intl.DateTimeFormatOptions = {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  };

  const dateOpts: Intl.DateTimeFormatOptions = { day: '2-digit', month: '2-digit', year: 'numeric' };

  const dateLineChartXAxisOpts: Intl.DateTimeFormatOptions = {
    day: 'numeric',
    month: 'short',
  };

  const timeOpts: Intl.DateTimeFormatOptions = { hour: '2-digit', minute: '2-digit' };

  let options: Intl.DateTimeFormatOptions;
  switch (type) {
    case 'time':
      options = timeOpts;
      break;
    case 'date-line-chart-xaxis':
      options = dateLineChartXAxisOpts;
      break;
    case 'date':
      options = dateOpts;
      break;
    default:
      options = dateTimeOpts;
      break;
  }

  if (timeZone) {
    options = { ...options, timeZone };
  }

  try {
    const formatter = new Intl.DateTimeFormat(locale, options);
    return formatter.format(value ?? 0);
  } catch (error) {
    console.error('ERROR | formatDateBasedOnLocale wrong locale | Details: ', error);
    const fallbackFormatter = new Intl.DateTimeFormat('de-DE', options);
    return fallbackFormatter.format(value ?? 0);
  }
};
