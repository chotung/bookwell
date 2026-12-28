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
