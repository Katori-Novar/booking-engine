import {
  canCreateBooking,
  type ComputeSlotsInput,
  computeAvailableSlots,
  overlaps,
  type TimeRange
} from "./domain/slot-engine";

type DemoCase<TActual> = {
  name: string;
  actual: () => TActual;
  expected: TActual;
  format?: (value: TActual) => string;
};

type DemoResult = {
  group: string;
  case: string;
  status: "PASS" | "FAIL";
  expected: string;
  actual: string;
};

const at = (iso: string) => new Date(iso);

const range = (start: string, end: string): TimeRange => ({
  start: at(start),
  end: at(end)
});

const time = (date: Date) => date.toISOString().slice(11, 16);

const labelRange = (value: TimeRange) => `${time(value.start)}-${time(value.end)}`;

const slotLabels = (slots: TimeRange[]) => slots.map(labelRange);

const formatBoolean = (value: boolean) => (value ? "true" : "false");

const formatList = (value: string[]) =>
  value.length === 0 ? "(none)" : value.join(", ");

const sameJson = <T>(left: T, right: T) =>
  JSON.stringify(left) === JSON.stringify(right);

const runGroup = <TActual>(
  group: string,
  cases: Array<DemoCase<TActual>>
): DemoResult[] =>
  cases.map((demoCase) => {
    const actual = demoCase.actual();
    const format = demoCase.format ?? String;

    return {
      group,
      case: demoCase.name,
      status: sameJson(actual, demoCase.expected) ? "PASS" : "FAIL",
      expected: format(demoCase.expected),
      actual: format(actual)
    };
  });

const availability = [
  range("2026-05-08T09:00:00.000Z", "2026-05-08T12:00:00.000Z")
];

const existingBookings = [
  range("2026-05-08T10:00:00.000Z", "2026-05-08T10:30:00.000Z")
];

const slotInput: ComputeSlotsInput = {
  availability,
  bookings: existingBookings,
  slotDurationMinutes: 30
};

const overlapResults = runGroup<boolean>("Overlap detection", [
  {
    name: "Partial overlap blocks booking",
    actual: () =>
      overlaps(
        range("2026-05-08T09:15:00.000Z", "2026-05-08T09:45:00.000Z"),
        range("2026-05-08T09:30:00.000Z", "2026-05-08T10:00:00.000Z")
      ),
    expected: true,
    format: formatBoolean
  },
  {
    name: "Touching boundary is allowed",
    actual: () =>
      overlaps(
        range("2026-05-08T09:00:00.000Z", "2026-05-08T09:30:00.000Z"),
        range("2026-05-08T09:30:00.000Z", "2026-05-08T10:00:00.000Z")
      ),
    expected: false,
    format: formatBoolean
  },
  {
    name: "Same slot overlaps",
    actual: () =>
      overlaps(
        range("2026-05-08T10:00:00.000Z", "2026-05-08T10:30:00.000Z"),
        range("2026-05-08T10:00:00.000Z", "2026-05-08T10:30:00.000Z")
      ),
    expected: true,
    format: formatBoolean
  }
]);

const availableSlotResults = runGroup<string[]>("computeAvailableSlots", [
  {
    name: "Creates slots and removes booked time",
    actual: () => slotLabels(computeAvailableSlots(slotInput)),
    expected: [
      "09:00-09:30",
      "09:30-10:00",
      "10:30-11:00",
      "11:00-11:30",
      "11:30-12:00"
    ],
    format: formatList
  },
  {
    name: "Drops trailing time shorter than duration",
    actual: () =>
      slotLabels(
        computeAvailableSlots({
          availability: [
            range("2026-05-08T13:00:00.000Z", "2026-05-08T14:20:00.000Z")
          ],
          bookings: [],
          slotDurationMinutes: 30
        })
      ),
    expected: ["13:00-13:30", "13:30-14:00"],
    format: formatList
  }
]);

const bookingValidationResults = runGroup<boolean>("Booking validation", [
  {
    name: "Accepts available slot",
    actual: () =>
      canCreateBooking(
        range("2026-05-08T09:30:00.000Z", "2026-05-08T10:00:00.000Z"),
        existingBookings,
        availability
      ),
    expected: true,
    format: formatBoolean
  },
  {
    name: "Rejects overlapping booking",
    actual: () =>
      canCreateBooking(
        range("2026-05-08T10:15:00.000Z", "2026-05-08T10:45:00.000Z"),
        existingBookings,
        availability
      ),
    expected: false,
    format: formatBoolean
  },
  {
    name: "Rejects booking outside availability",
    actual: () =>
      canCreateBooking(
        range("2026-05-08T08:30:00.000Z", "2026-05-08T09:30:00.000Z"),
        existingBookings,
        availability
      ),
    expected: false,
    format: formatBoolean
  }
]);

const results = [
  ...overlapResults,
  ...availableSlotResults,
  ...bookingValidationResults
];

console.log("\nSlot Engine Console Demo");
console.log("========================\n");
console.log("Availability:");
console.table(availability.map((item) => ({ window: labelRange(item) })));
console.log("Existing bookings:");
console.table(existingBookings.map((item) => ({ booking: labelRange(item) })));
console.log("Demo results:");
console.table(results);

const failedResults = results.filter((result) => result.status === "FAIL");

if (failedResults.length > 0) {
  console.log(`\nFAILED: ${failedResults.length}/${results.length} case(s).`);
  process.exitCode = 1;
} else {
  console.log(`\nPASSED: ${results.length}/${results.length} case(s).`);
}
