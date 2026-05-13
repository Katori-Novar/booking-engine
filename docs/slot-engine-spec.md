# Slot Engine Spec

## Scope

Slot engine tinh toan slot kha dung cho booking system.

Engine hien tai tap trung vao 3 nhom rule:

- Availability logic: sinh slot tu khung gio provider mo cua.
- Overlap detection: xac dinh 2 khoang thoi gian co trung nhau hay khong.
- Double-booking prevention: khong cho tao booking moi neu trung booking da co.

## Domain Model

```ts
type TimeRange = {
  start: Date;
  end: Date;
};

type Slot = TimeRange;
type Booking = TimeRange;
type AvailabilityWindow = TimeRange;
```

## Public API

### `computeAvailableSlots(input)`

Sinh danh sach slot kha dung.

Input:

- `availability`: danh sach khung gio provider mo cua.
- `bookings`: danh sach booking da ton tai.
- `slotDurationMinutes`: do dai moi slot, tinh bang phut.

Output:

- Danh sach `Slot[]` da loai bo cac slot bi booking hien tai overlap.

### `overlaps(left, right)`

Tra ve `true` neu 2 `TimeRange` co phan thoi gian giao nhau.

Rule bien:

- `[09:00, 09:30]` va `[09:30, 10:00]` khong overlap.
- 2 range chi cham nhau o bien duoc xem la hop le de book lien tiep.

### `canCreateBooking(candidate, existingBookings, availability)`

Tra ve `true` neu booking moi thoa ca 2 dieu kien:

- Nam tron trong it nhat 1 availability window.
- Khong overlap bat ky booking da ton tai nao.

## Business Rules

1. Slot chi duoc tao khi nam tron trong availability window.
2. Slot co do dai co dinh bang `slotDurationMinutes`.
3. Neu phan du cuoi availability ngan hon `slotDurationMinutes`, khong tao slot le.
4. Slot overlap booking da ton tai thi bi loai khoi danh sach kha dung.
5. Booking moi overlap booking cu thi bi tu choi.
6. 2 user book dung cung mot slot thi user sau bi tu choi.
7. Booking ngoai availability bi tu choi, ke ca khi chua co booking nao.
8. Availability windows overlap nhau se duoc merge de tranh tao duplicate slots.
9. Time range khong hop le se throw error.
10. Slot duration <= 0 se throw error.

## Test Cases

### Available Slots

| Case | Availability | Bookings | Duration | Expected slots |
| --- | --- | --- | --- | --- |
| Computes fixed-duration slots inside availability windows | `09:00-11:00` | none | 30m | `09:00-09:30`, `09:30-10:00`, `10:00-10:30`, `10:30-11:00` |
| Excludes slots that overlap existing bookings | `09:00-12:00` | `10:00-10:30` | 30m | `09:00-09:30`, `09:30-10:00`, `10:30-11:00`, `11:00-11:30`, `11:30-12:00` |
| Drops trailing time shorter than slot duration | `09:00-10:20` | none | 30m | `09:00-09:30`, `09:30-10:00` |
| Merges overlapping availability windows | `09:30-10:30`, `09:00-10:00` | none | 30m | `09:00-09:30`, `09:30-10:00`, `10:00-10:30` |

### Overlap Detection

| Case | Left | Right | Expected |
| --- | --- | --- | --- |
| Touching ranges are not overlapping | `09:00-09:30` | `09:30-10:00` | `false` |
| Detects partial overlap from left to right | `09:00-09:45` | `09:30-10:00` | `true` |
| Detects partial overlap from right to left | `09:30-10:00` | `09:00-09:45` | `true` |

### Booking Validation

Common availability for these cases: `09:00-11:00`.

| Case | Candidate booking | Existing bookings | Expected |
| --- | --- | --- | --- |
| Prevents double booking when candidate partially overlaps | `09:15-09:45` | `09:30-10:00` | `false` |
| Prevents two users from booking the exact same slot | `10:00-10:30` | `10:00-10:30` | `false` |
| Allows booking inside availability and not overlapping | `10:00-10:30` | `09:00-09:30` | `true` |
| Rejects bookings outside availability | `08:30-09:30` | none | `false` |

### Input Validation

| Case | Input | Expected |
| --- | --- | --- |
| Invalid time range | `10:00-10:00` | throw `time range start must be before end` |
| Invalid slot duration | `slotDurationMinutes = 0` | throw `slotDurationMinutes must be greater than 0` |

## TDD Notes

Flow da dung:

1. Viet test cho slot generation tu availability.
2. Viet test cho booking overlap de loai slot khong kha dung.
3. Dinh nghia ro rule boundary: touching ranges khong overlap.
4. Viet test double-booking prevention.
5. Them edge cases: trailing time, overlapping availability windows, invalid range, invalid duration.
6. Implement code toi thieu trong `src/domain/slot-engine.ts` de pass cac behavior tren.

## Files

- Source: `src/domain/slot-engine.ts`
- Unit tests: `tests/slot-engine.test.ts`

## Run Tests

```bash
npm install
npm test
```
