import { describe, expect, it } from "vitest";
import {
  canCreateBooking,
  type ComputeSlotsInput,
  computeAvailableSlots,
  overlaps,
  type TimeRange
} from "../src/domain/slot-engine";

const at = (iso: string) => new Date(iso);

const range = (start: string, end: string): TimeRange => ({
  start: at(start),
  end: at(end)
});

const slotLabels = (slots: TimeRange[]) =>
  slots.map((slot) => [
    slot.start.toISOString().slice(11, 16),
    slot.end.toISOString().slice(11, 16)
  ]);

describe("slot computation engine", () => {
  describe("available slots", () => {
    // Nhom nay kiem tra engine sinh ra danh sach slot kha dung tu availability.
    const cases: Array<{
      name: string;
      input: ComputeSlotsInput;
      expectedSlots: string[][];
    }> = [
      {
        // Happy path: chia availability thanh cac slot co duration bang nhau.
        name: "computes fixed-duration slots inside availability windows",
        input: {
          availability: [
            range("2026-05-08T09:00:00.000Z", "2026-05-08T11:00:00.000Z")
          ],
          bookings: [],
          slotDurationMinutes: 30
        },
        expectedSlots: [
          ["09:00", "09:30"],
          ["09:30", "10:00"],
          ["10:00", "10:30"],
          ["10:30", "11:00"]
        ]
      },
      {
        // Slot nao cham vao booking da ton tai thi phai bi loai ra.
        name: "excludes slots that overlap existing bookings",
        input: {
          availability: [
            range("2026-05-08T09:00:00.000Z", "2026-05-08T12:00:00.000Z")
          ],
          bookings: [
            range("2026-05-08T10:00:00.000Z", "2026-05-08T10:30:00.000Z")
          ],
          slotDurationMinutes: 30
        },
        expectedSlots: [
          ["09:00", "09:30"],
          ["09:30", "10:00"],
          ["10:30", "11:00"],
          ["11:00", "11:30"],
          ["11:30", "12:00"]
        ]
      },
      {
        // Phan du cuoi window khong du slotDuration thi khong tao slot le.
        name: "drops trailing time that is shorter than the slot duration",
        input: {
          availability: [
            range("2026-05-08T09:00:00.000Z", "2026-05-08T10:20:00.000Z")
          ],
          bookings: [],
          slotDurationMinutes: 30
        },
        expectedSlots: [
          ["09:00", "09:30"],
          ["09:30", "10:00"]
        ]
      },
      {
        // Availability bi overlap trong config chi nen tao slot mot lan.
        name: "merges overlapping availability windows to avoid duplicate slots",
        input: {
          availability: [
            range("2026-05-08T09:30:00.000Z", "2026-05-08T10:30:00.000Z"),
            range("2026-05-08T09:00:00.000Z", "2026-05-08T10:00:00.000Z")
          ],
          bookings: [],
          slotDurationMinutes: 30
        },
        expectedSlots: [
          ["09:00", "09:30"],
          ["09:30", "10:00"],
          ["10:00", "10:30"]
        ]
      }
    ];

    it.each(cases)("$name", ({ input, expectedSlots }) => {
      expect(slotLabels(computeAvailableSlots(input))).toEqual(expectedSlots);
    });
  });

  describe("overlap detection", () => {
    // Nhom nay co lap rule overlap de tranh nhap nhang o bien thoi gian.
    const cases: Array<{
      name: string;
      left: TimeRange;
      right: TimeRange;
      expected: boolean;
    }> = [
      {
        // Hai range chi cham nhau o bien thi co the book lien tiep.
        name: "touching ranges are not overlapping",
        left: range("2026-05-08T09:00:00.000Z", "2026-05-08T09:30:00.000Z"),
        right: range("2026-05-08T09:30:00.000Z", "2026-05-08T10:00:00.000Z"),
        expected: false
      },
      {
        // Candidate bat dau truoc nhung ket thuc cat vao booking khac.
        name: "detects partial overlap from left to right",
        left: range("2026-05-08T09:00:00.000Z", "2026-05-08T09:45:00.000Z"),
        right: range("2026-05-08T09:30:00.000Z", "2026-05-08T10:00:00.000Z"),
        expected: true
      },
      {
        // Kiem tra chieu nguoc lai de overlap khong phu thuoc thu tu input.
        name: "detects partial overlap from right to left",
        left: range("2026-05-08T09:30:00.000Z", "2026-05-08T10:00:00.000Z"),
        right: range("2026-05-08T09:00:00.000Z", "2026-05-08T09:45:00.000Z"),
        expected: true
      }
    ];

    it.each(cases)("$name", ({ left, right, expected }) => {
      expect(overlaps(left, right)).toBe(expected);
    });
  });

  describe("booking validation", () => {
    // Tat ca case ben duoi dung chung mot khung gio mo cua cua provider.
    const availability = [
      range("2026-05-08T09:00:00.000Z", "2026-05-08T11:00:00.000Z")
    ];

    // Nhom nay kiem tra dieu kien chap nhan booking moi.
    const cases: Array<{
      name: string;
      candidate: TimeRange;
      existingBookings: TimeRange[];
      expected: boolean;
    }> = [
      {
        // Chong double-book khi booking moi cat mot phan booking da co.
        name: "prevents double booking when a candidate partially overlaps",
        candidate: range(
          "2026-05-08T09:15:00.000Z",
          "2026-05-08T09:45:00.000Z"
        ),
        existingBookings: [
          range("2026-05-08T09:30:00.000Z", "2026-05-08T10:00:00.000Z")
        ],
        expected: false
      },
      {
        // Hai user cung dat dung mot slot thi user sau phai bi tu choi.
        name: "prevents two users from booking the exact same slot",
        candidate: range(
          "2026-05-08T10:00:00.000Z",
          "2026-05-08T10:30:00.000Z"
        ),
        existingBookings: [
          range("2026-05-08T10:00:00.000Z", "2026-05-08T10:30:00.000Z")
        ],
        expected: false
      },
      {
        // Booking hop le khi nam trong availability va khong dung booking cu.
        name: "allows a booking that is inside availability and does not overlap",
        candidate: range(
          "2026-05-08T10:00:00.000Z",
          "2026-05-08T10:30:00.000Z"
        ),
        existingBookings: [
          range("2026-05-08T09:00:00.000Z", "2026-05-08T09:30:00.000Z")
        ],
        expected: true
      },
      {
        // Ngoai gio mo cua thi khong duoc tao booking, ke ca khi chua co booking nao.
        name: "rejects bookings outside availability",
        candidate: range(
          "2026-05-08T08:30:00.000Z",
          "2026-05-08T09:30:00.000Z"
        ),
        existingBookings: [],
        expected: false
      }
    ];

    it.each(cases)("$name", ({ candidate, existingBookings, expected }) => {
      expect(canCreateBooking(candidate, existingBookings, availability)).toBe(
        expected
      );
    });
  });

  describe("input validation", () => {
    it("throws for invalid time ranges", () => {
      // Range rong hoac nguoc chieu se lam logic slot sai nen fail som.
      expect(() =>
        computeAvailableSlots({
          availability: [
            range("2026-05-08T10:00:00.000Z", "2026-05-08T10:00:00.000Z")
          ],
          bookings: [],
          slotDurationMinutes: 30
        })
      ).toThrow("time range start must be before end");
    });

    it("throws for invalid slot durations", () => {
      // Duration <= 0 co the gay vong lap vo han khi sinh slot.
      expect(() =>
        computeAvailableSlots({
          availability: [
            range("2026-05-08T09:00:00.000Z", "2026-05-08T10:00:00.000Z")
          ],
          bookings: [],
          slotDurationMinutes: 0
        })
      ).toThrow("slotDurationMinutes must be greater than 0");
    });
  });
});
