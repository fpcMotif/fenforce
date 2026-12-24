const MOMENT_REGEX =
  /^(\d{4}-\d{2}-\d{2})T\d{2}:\d{2}(?::\d{2})?(?:Z|[+-]\d{2}:\d{2})$/;

export const parseMoment = (text: string): number | null => {
  const match = MOMENT_REGEX.exec(text);
  const moment = Date.parse(text);

  if (match === null || Number.isNaN(moment)) {
    return null;
  }

  // Date.parse rolls 30 February into March instead of rejecting it.
  const calendarDay = new Date(`${match[1]}T00:00:00Z`);

  return calendarDay.toISOString().startsWith(match[1]) ? moment : null;
};
