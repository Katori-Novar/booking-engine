# Booking Engine

Slot computation engine written in TypeScript with Vitest tests.

## Run

```bash
npm install
npm test
```

## TDD Reasoning

1. Start with domain behavior tests for slot generation from availability windows.
2. Add booking overlap tests before implementing exclusion logic.
3. Define the overlap rule explicitly: ranges that only touch at the boundary are not overlapping.
4. Add double-booking tests through `canCreateBooking`, which checks both availability containment and existing booking conflicts.
5. Add edge cases for trailing time, overlapping availability windows, invalid ranges, and invalid slot duration.
6. Keep implementation minimal and framework-free in `src/domain/slot-engine.ts`.

## Domain Rules

- A slot is generated only when it fully fits inside an availability window.
- A slot is unavailable if it overlaps any existing booking.
- Existing bookings block partial and full overlaps.
- Adjacent bookings are allowed because `[09:00, 09:30]` and `[09:30, 10:00]` do not overlap.
- Overlapping availability windows are merged before slot generation to avoid duplicate slots.
