export interface Me {
  email: string;
  name: string;
  business: { slug: string; name: string; timezone: string };
}

export interface ServiceInput {
  name: string;
  durationMin: number;
  priceCents: number;
}

export interface Service extends ServiceInput {
  id: string;
}

/** An open day. Minutes count from midnight in the business's time zone. */
export interface OpeningHours {
  weekday: number;
  openMin: number;
  closeMin: number;
}

export interface BusinessInput {
  name: string;
  slug: string;
  timezone: string;
  hours: OpeningHours[];
}

export interface PublicBusiness {
  name: string;
  timezone: string;
  /** Today's date for the business, as YYYY-MM-DD. */
  today: string;
  maxDaysAhead: number;
  openWeekdays: number[];
  services: Service[];
}

export interface BookingInput {
  serviceId: string;
  /** Unix milliseconds. */
  startsAt: number;
  name: string;
  email: string;
}

export type BookingStatus = "confirmed" | "cancelled";

/** What a customer sees through their private link. */
export interface CustomerBooking {
  businessName: string;
  businessSlug: string;
  timezone: string;
  serviceName: string;
  priceCents: number;
  startsAt: number;
  endsAt: number;
  status: BookingStatus;
}

export const BOOKING_VIEWS = ["upcoming", "past", "cancelled"] as const;
export type BookingView = (typeof BOOKING_VIEWS)[number];

export interface OwnerBooking {
  id: string;
  serviceName: string;
  priceCents: number;
  customerName: string;
  customerEmail: string;
  startsAt: number;
  endsAt: number;
}

export interface OwnerBookings {
  bookings: OwnerBooking[];
  hasMore: boolean;
}

export interface BookingSummary {
  today: number;
  nextSevenDays: number;
  upcomingValueCents: number;
}
