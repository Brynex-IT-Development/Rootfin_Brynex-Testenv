// Times from the rental API (rentalapi.rootments.live) come without a timezone,
// e.g. "2026-12-10T05:04:58". bookingDate, returnedDate and cancelDate are UTC;
// rentOutDate is already Indian time. `new Date()` reads a string with no
// timezone as the browser's local time, so the UTC ones showed 5h30m early
// (a 10:34 am return appeared as 05:04 am).
const HAS_ZONE = /(Z|[+-]\d{2}:?\d{2})$/i;

export const formatRentalTime = (value, { utc = false } = {}) => {
  if (typeof value !== "string" || !value.includes("T")) return "";
  const date = new Date(utc && !HAS_ZONE.test(value) ? `${value}Z` : value);
  if (Number.isNaN(date.getTime())) return "";
  return date
    .toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
      ...(utc ? { timeZone: "Asia/Kolkata" } : {}),
    })
    .toLowerCase();
};
