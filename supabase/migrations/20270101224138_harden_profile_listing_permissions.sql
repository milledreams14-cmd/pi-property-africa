-- Restrict profile creation and role assignment to trusted server-side code.
REVOKE INSERT, UPDATE, DELETE ON TABLE public.profiles FROM authenticated;
GRANT SELECT ON TABLE public.profiles TO authenticated;

-- Allow sellers to create and edit ordinary listing fields only.
REVOKE INSERT, UPDATE, DELETE ON TABLE public.listings FROM authenticated;
GRANT INSERT (
  owner_id, title, description, transaction_type, property_type, price, currency,
  country_code, city, neighborhood, address, bedrooms, bathrooms, area_m2,
  amenities, status, land_subtype, region, district, commune, locality, land_use,
  water_access, road_access, electricity_available, zoning_status, document_status,
  gps_latitude, gps_longitude
) ON TABLE public.listings TO authenticated;
GRANT UPDATE (
  owner_id, title, description, transaction_type, property_type, price, currency,
  country_code, city, neighborhood, address, bedrooms, bathrooms, area_m2,
  amenities, status, land_subtype, region, district, commune, locality, land_use,
  water_access, road_access, electricity_available, zoning_status, document_status,
  gps_latitude, gps_longitude
) ON TABLE public.listings TO authenticated;

-- Audit events are written by the trusted moderation Edge Function.
REVOKE INSERT ON TABLE public.moderation_actions FROM authenticated;
REVOKE DELETE ON TABLE public.enquiries FROM authenticated;

-- Prevent client-side inserts or edits from forging moderation and verification state.
CREATE OR REPLACE FUNCTION public.guard_listing_trust_fields()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL THEN
    IF TG_OP = 'INSERT' THEN
      IF NEW.verification_status IS DISTINCT FROM 'unverified'::verification_status
         OR NEW.verified_at IS NOT NULL
         OR NEW.published_at IS NOT NULL
         OR NEW.featured_until IS NOT NULL THEN
        RAISE EXCEPTION 'Verification and publication fields are managed by platform moderators';
      END IF;
    ELSE
      IF NEW.verification_status IS DISTINCT FROM OLD.verification_status
         OR NEW.verified_at IS DISTINCT FROM OLD.verified_at
         OR NEW.published_at IS DISTINCT FROM OLD.published_at
         OR NEW.featured_until IS DISTINCT FROM OLD.featured_until THEN
        RAISE EXCEPTION 'Verification and publication fields are managed by platform moderators';
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS guard_listing_trust_fields ON public.listings;
CREATE TRIGGER guard_listing_trust_fields
BEFORE INSERT OR UPDATE ON public.listings
FOR EACH ROW
EXECUTE FUNCTION public.guard_listing_trust_fields();
