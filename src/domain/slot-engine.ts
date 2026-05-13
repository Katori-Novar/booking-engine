export type TimeRange = {
  start: Date;
  end: Date;
};

export type Slot = TimeRange;
export type Booking = TimeRange;
export type AvailabilityWindow = TimeRange;

export type ComputeSlotsInput = {
  availability: AvailabilityWindow[];
  bookings: Booking[];
  slotDurationMinutes: number;
};

const millisecondsPerMinute = 60_000;

export function computeAvailableSlots(input: ComputeSlotsInput): Slot[] {
  assertPositiveDuration(input.slotDurationMinutes);

  const slotDurationMs = input.slotDurationMinutes * millisecondsPerMinute;
  const windows = mergeRanges(input.availability.map(normalizeRange));
  const bookings = input.bookings.map(normalizeRange);
  const slots: Slot[] = [];

  for (const window of windows) {
    for (
      let startMs = window.start.getTime();
      startMs + slotDurationMs <= window.end.getTime();
      startMs += slotDurationMs
    ) {
      const candidate = {
        start: new Date(startMs),
        end: new Date(startMs + slotDurationMs)
      };

      if (!bookings.some((booking) => overlaps(candidate, booking))) {
        slots.push(candidate);
      }
    }
  }

  return slots;
}

export function overlaps(left: TimeRange, right: TimeRange): boolean {
  const normalizedLeft = normalizeRange(left);
  const normalizedRight = normalizeRange(right);

  return (
    normalizedLeft.start.getTime() < normalizedRight.end.getTime() &&
    normalizedRight.start.getTime() < normalizedLeft.end.getTime()
  );
}

export function canCreateBooking(
  candidate: Booking,
  existingBookings: Booking[],
  availability: AvailabilityWindow[]
): boolean {
  const normalizedCandidate = normalizeRange(candidate);

  const isInsideAvailability = availability
    .map(normalizeRange)
    .some((window) => contains(window, normalizedCandidate));

  if (!isInsideAvailability) {
    return false;
  }

  return !existingBookings
    .map(normalizeRange)
    .some((booking) => overlaps(normalizedCandidate, booking));
}

function contains(container: TimeRange, candidate: TimeRange): boolean {
  return (
    container.start.getTime() <= candidate.start.getTime() &&
    candidate.end.getTime() <= container.end.getTime()
  );
}

function assertPositiveDuration(slotDurationMinutes: number): void {
  if (!Number.isFinite(slotDurationMinutes) || slotDurationMinutes <= 0) {
    throw new Error("slotDurationMinutes must be greater than 0");
  }
}

function mergeRanges(ranges: TimeRange[]): TimeRange[] {
  const sortedRanges = [...ranges].sort(
    (left, right) => left.start.getTime() - right.start.getTime()
  );
  const mergedRanges: TimeRange[] = [];

  for (const range of sortedRanges) {
    const previous = mergedRanges.at(-1);

    if (!previous || previous.end.getTime() < range.start.getTime()) {
      mergedRanges.push({
        start: new Date(range.start.getTime()),
        end: new Date(range.end.getTime())
      });
      continue;
    }

    if (range.end.getTime() > previous.end.getTime()) {
      previous.end = new Date(range.end.getTime());
    }
  }

  return mergedRanges;
}

function normalizeRange(range: TimeRange): TimeRange {
  if (
    !Number.isFinite(range.start.getTime()) ||
    !Number.isFinite(range.end.getTime()) ||
    range.start.getTime() >= range.end.getTime()
  ) {
    throw new Error("time range start must be before end");
  }

  return {
    start: new Date(range.start.getTime()),
    end: new Date(range.end.getTime())
  };
}
