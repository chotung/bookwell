export interface Owner {
  userId: string;
  email: string;
  name: string;
  businessId: string;
  slug: string;
  businessName: string;
  timezone: string;
}

export type AppEnv = { Bindings: Env; Variables: { owner: Owner } };
