-- Sushachaar PostgreSQL / Supabase Initial Schema Migration
-- Covers 19 core tables, foreign keys, destination & language indexes, and Row-Level Security.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. users
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  role TEXT NOT NULL CHECK (role IN ('traveler', 'guide', 'admin')),
  email TEXT UNIQUE,
  phone TEXT UNIQUE,
  full_name TEXT NOT NULL,
  email_verified BOOLEAN NOT NULL DEFAULT FALSE,
  phone_verified BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. traveler_profiles
CREATE TABLE IF NOT EXISTS traveler_profiles (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  nationality TEXT,
  ui_language TEXT NOT NULL DEFAULT 'en' CHECK (ui_language IN ('en', 'te', 'hi')),
  preferred_guide_language TEXT NOT NULL DEFAULT 'English',
  traveler_type TEXT NOT NULL DEFAULT 'domestic' CHECK (
    traveler_type IN ('international', 'domestic', 'nri', 'pilgrim', 'family', 'solo_woman', 'senior', 'layover')
  ),
  dietary TEXT NOT NULL DEFAULT 'none' CHECK (dietary IN ('veg', 'vegan', 'jain', 'halal', 'none')),
  accessibility_needs TEXT DEFAULT '',
  group_size INTEGER NOT NULL DEFAULT 2 CHECK (group_size >= 1 AND group_size <= 20),
  travel_purpose TEXT DEFAULT ''
);

-- 3. destinations
CREATE TABLE IF NOT EXISTS destinations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  state_region TEXT NOT NULL,
  intro TEXT NOT NULL,
  best_time_to_visit TEXT NOT NULL,
  etiquette_tips JSONB NOT NULL DEFAULT '[]'::jsonb,
  festival_notes TEXT NOT NULL,
  visitor_support JSONB NOT NULL DEFAULT '{}'::jsonb,
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  hero_image_url TEXT NOT NULL,
  is_sample BOOLEAN NOT NULL DEFAULT TRUE
);

-- 4. places
CREATE TABLE IF NOT EXISTS places (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  destination_id UUID NOT NULL REFERENCES destinations(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('heritage', 'temple', 'nature', 'food', 'museum', 'beach')),
  description TEXT NOT NULL,
  est_entry_inr INTEGER NOT NULL DEFAULT 0,
  est_duration_mins INTEGER NOT NULL DEFAULT 90,
  hours_note TEXT NOT NULL DEFAULT 'Sample data — verify hours and fees before visiting',
  is_bookable BOOLEAN NOT NULL DEFAULT TRUE,
  suggestion_only BOOLEAN NOT NULL DEFAULT FALSE,
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_places_destination ON places(destination_id);

-- 5. circuits
CREATE TABLE IF NOT EXISTS circuits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  destination_id UUID NOT NULL REFERENCES destinations(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  summary TEXT NOT NULL,
  duration_label TEXT NOT NULL,
  theme TEXT NOT NULL,
  recommended_start_time TEXT NOT NULL DEFAULT '08:00'
);
CREATE INDEX IF NOT EXISTS idx_circuits_destination ON circuits(destination_id);

-- 6. circuit_stops
CREATE TABLE IF NOT EXISTS circuit_stops (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  circuit_id UUID NOT NULL REFERENCES circuits(id) ON DELETE CASCADE,
  place_id UUID NOT NULL REFERENCES places(id) ON DELETE CASCADE,
  stop_order INTEGER NOT NULL,
  notes TEXT DEFAULT '',
  UNIQUE (circuit_id, stop_order)
);

-- 7. experience_packs
CREATE TABLE IF NOT EXISTS experience_packs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  destination_id UUID NOT NULL REFERENCES destinations(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  duration_hours NUMERIC(4,1) NOT NULL,
  base_price_inr INTEGER NOT NULL,
  platform_fee_inr INTEGER NOT NULL,
  meeting_point_name TEXT NOT NULL,
  meeting_lat DOUBLE PRECISION NOT NULL,
  meeting_lng DOUBLE PRECISION NOT NULL,
  is_layover_friendly BOOLEAN NOT NULL DEFAULT FALSE,
  is_sample BOOLEAN NOT NULL DEFAULT TRUE
);
CREATE INDEX IF NOT EXISTS idx_packs_destination ON experience_packs(destination_id);

-- 8. guide_profiles
CREATE TABLE IF NOT EXISTS guide_profiles (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  destination_id UUID NOT NULL REFERENCES destinations(id) ON DELETE RESTRICT,
  home_city TEXT NOT NULL,
  college_name TEXT NOT NULL,
  college_email TEXT NOT NULL,
  age_confirmed_18_plus BOOLEAN NOT NULL DEFAULT TRUE CHECK (age_confirmed_18_plus = TRUE),
  avatar_color TEXT NOT NULL DEFAULT '#1E2952',
  verification_level INTEGER NOT NULL DEFAULT 1 CHECK (verification_level IN (1, 2, 3)),
  verification_badge TEXT NOT NULL DEFAULT 'basic' CHECK (verification_badge IN ('basic', 'verified', 'trusted')),
  expertise TEXT[] NOT NULL DEFAULT ARRAY['culture'],
  price_per_day_inr INTEGER NOT NULL CHECK (price_per_day_inr > 0),
  women_only_option BOOLEAN NOT NULL DEFAULT FALSE,
  senior_friendly BOOLEAN NOT NULL DEFAULT FALSE,
  wheelchair_support BOOLEAN NOT NULL DEFAULT FALSE,
  veg_food_knowledge BOOLEAN NOT NULL DEFAULT FALSE,
  pilgrimage_experience BOOLEAN NOT NULL DEFAULT FALSE,
  code_of_conduct_accepted_at TIMESTAMPTZ,
  avg_rating NUMERIC(3,2) NOT NULL DEFAULT 0,
  completed_trips_count INTEGER NOT NULL DEFAULT 0,
  base_city_disclosure TEXT DEFAULT '',
  is_sample BOOLEAN NOT NULL DEFAULT TRUE
);
CREATE INDEX IF NOT EXISTS idx_guides_destination ON guide_profiles(destination_id);
CREATE INDEX IF NOT EXISTS idx_guides_verification ON guide_profiles(verification_level);

-- 9. guide_languages
CREATE TABLE IF NOT EXISTS guide_languages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  guide_id UUID NOT NULL REFERENCES guide_profiles(user_id) ON DELETE CASCADE,
  language_code TEXT NOT NULL,
  language_name TEXT NOT NULL,
  proficiency TEXT NOT NULL CHECK (proficiency IN ('basic', 'conversational', 'fluent')),
  UNIQUE (guide_id, language_code)
);
CREATE INDEX IF NOT EXISTS idx_guide_languages_code ON guide_languages(language_code);
CREATE INDEX IF NOT EXISTS idx_guide_languages_guide_code ON guide_languages(guide_id, language_code);

-- 10. guide_intros
CREATE TABLE IF NOT EXISTS guide_intros (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  guide_id UUID NOT NULL REFERENCES guide_profiles(user_id) ON DELETE CASCADE,
  language_code TEXT NOT NULL,
  language_name TEXT NOT NULL,
  intro_text TEXT NOT NULL,
  video_url TEXT,
  origin TEXT NOT NULL CHECK (origin IN ('guide_written', 'ai_translated_unverified')),
  source_language TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_guide_intros_guide_lang ON guide_intros(guide_id, language_code);

-- 11. guide_availability
CREATE TABLE IF NOT EXISTS guide_availability (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  guide_id UUID NOT NULL REFERENCES guide_profiles(user_id) ON DELETE CASCADE,
  available_date DATE NOT NULL,
  is_available BOOLEAN NOT NULL DEFAULT TRUE,
  note TEXT DEFAULT '',
  UNIQUE (guide_id, available_date)
);

-- 12. trips
CREATE TABLE IF NOT EXISTS trips (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  traveler_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  destination_ids UUID[] NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  budget_amount INTEGER NOT NULL,
  budget_currency TEXT NOT NULL CHECK (budget_currency IN ('INR', 'USD')),
  group_size INTEGER NOT NULL DEFAULT 2,
  interests TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  dietary TEXT NOT NULL DEFAULT 'none',
  accessibility_needs TEXT DEFAULT '',
  traveler_type TEXT NOT NULL DEFAULT 'domestic',
  output_language TEXT NOT NULL DEFAULT 'English',
  computed_total_inr INTEGER NOT NULL DEFAULT 0,
  over_budget BOOLEAN NOT NULL DEFAULT FALSE,
  attached_guide_id UUID REFERENCES guide_profiles(user_id) ON DELETE SET NULL,
  attached_pack_id UUID REFERENCES experience_packs(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 13. itinerary_days
CREATE TABLE IF NOT EXISTS itinerary_days (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  trip_id UUID NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
  day_number INTEGER NOT NULL,
  destination_id UUID NOT NULL REFERENCES destinations(id) ON DELETE RESTRICT,
  theme TEXT NOT NULL,
  stops JSONB NOT NULL DEFAULT '[]'::jsonb,
  day_total_inr INTEGER NOT NULL DEFAULT 0,
  UNIQUE (trip_id, day_number)
);

-- 14. bookings
CREATE TABLE IF NOT EXISTS bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  traveler_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  guide_id UUID NOT NULL REFERENCES guide_profiles(user_id) ON DELETE CASCADE,
  destination_id UUID NOT NULL REFERENCES destinations(id) ON DELETE RESTRICT,
  experience_pack_id UUID REFERENCES experience_packs(id) ON DELETE SET NULL,
  trip_id UUID REFERENCES trips(id) ON DELETE SET NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  group_size INTEGER NOT NULL DEFAULT 1,
  preferred_language TEXT NOT NULL,
  traveler_type TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined', 'cancelled', 'completed')),
  meeting_point_name TEXT NOT NULL,
  meeting_time TEXT NOT NULL,
  meeting_lat DOUBLE PRECISION NOT NULL,
  meeting_lng DOUBLE PRECISION NOT NULL,
  guide_fee_inr INTEGER NOT NULL,
  platform_fee_inr INTEGER NOT NULL,
  total_inr INTEGER NOT NULL,
  payment_method TEXT NOT NULL CHECK (payment_method IN ('demo_upi', 'demo_card')),
  payment_status TEXT NOT NULL DEFAULT 'demo_paid' CHECK (payment_status IN ('demo_paid', 'refunded')),
  trusted_share_token TEXT NOT NULL UNIQUE,
  checkin_reminder_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  cancellation_policy_accepted BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_bookings_traveler ON bookings(traveler_id);
CREATE INDEX IF NOT EXISTS idx_bookings_guide ON bookings(guide_id);
CREATE INDEX IF NOT EXISTS idx_bookings_dest_status ON bookings(destination_id, status);

-- 15. reviews
CREATE TABLE IF NOT EXISTS reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
  reviewer_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reviewee_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reviewer_role TEXT NOT NULL CHECK (reviewer_role IN ('traveler', 'guide')),
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (booking_id, reviewer_id)
);

-- 16. verification_requests (PRIVATE — never publicly readable)
CREATE TABLE IF NOT EXISTS verification_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  guide_id UUID NOT NULL REFERENCES guide_profiles(user_id) ON DELETE CASCADE,
  student_id_storage_path TEXT NOT NULL,
  selfie_storage_path TEXT NOT NULL,
  simulated_match_score NUMERIC(5,2) NOT NULL DEFAULT 0,
  simulated_match_label TEXT NOT NULL DEFAULT 'Simulated name/face check — requires human admin approval',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'resubmit_requested')),
  admin_reviewer_id UUID REFERENCES users(id) ON DELETE SET NULL,
  rejection_reason TEXT,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reviewed_at TIMESTAMPTZ
);

-- 17. orientation_progress
CREATE TABLE IF NOT EXISTS orientation_progress (
  guide_id UUID PRIMARY KEY REFERENCES guide_profiles(user_id) ON DELETE CASCADE,
  modules_completed TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  quiz_score INTEGER NOT NULL DEFAULT 0,
  quiz_passed BOOLEAN NOT NULL DEFAULT FALSE,
  completed_at TIMESTAMPTZ
);

-- 18. reports
CREATE TABLE IF NOT EXISTS reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reported_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  booking_id UUID REFERENCES bookings(id) ON DELETE SET NULL,
  reporter_role TEXT NOT NULL CHECK (reporter_role IN ('traveler', 'guide')),
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'investigating', 'resolved')),
  admin_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 19. earnings (computed ONLY from COMPLETED bookings)
CREATE TABLE IF NOT EXISTS earnings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id UUID NOT NULL UNIQUE REFERENCES bookings(id) ON DELETE CASCADE,
  guide_id UUID NOT NULL REFERENCES guide_profiles(user_id) ON DELETE CASCADE,
  gross_inr INTEGER NOT NULL,
  platform_fee_inr INTEGER NOT NULL,
  net_guide_inr INTEGER NOT NULL,
  computed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Row-Level Security (RLS)
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE traveler_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE destinations ENABLE ROW LEVEL SECURITY;
ALTER TABLE places ENABLE ROW LEVEL SECURITY;
ALTER TABLE circuits ENABLE ROW LEVEL SECURITY;
ALTER TABLE circuit_stops ENABLE ROW LEVEL SECURITY;
ALTER TABLE experience_packs ENABLE ROW LEVEL SECURITY;
ALTER TABLE guide_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE guide_languages ENABLE ROW LEVEL SECURITY;
ALTER TABLE guide_intros ENABLE ROW LEVEL SECURITY;
ALTER TABLE guide_availability ENABLE ROW LEVEL SECURITY;
ALTER TABLE trips ENABLE ROW LEVEL SECURITY;
ALTER TABLE itinerary_days ENABLE ROW LEVEL SECURITY;
ALTER TABLE bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE verification_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE orientation_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE earnings ENABLE ROW LEVEL SECURITY;

-- Public read catalogs
CREATE POLICY "Public read destinations" ON destinations FOR SELECT USING (TRUE);
CREATE POLICY "Public read places" ON places FOR SELECT USING (TRUE);
CREATE POLICY "Public read circuits" ON circuits FOR SELECT USING (TRUE);
CREATE POLICY "Public read circuit_stops" ON circuit_stops FOR SELECT USING (TRUE);
CREATE POLICY "Public read packs" ON experience_packs FOR SELECT USING (TRUE);
CREATE POLICY "Public read guide profiles" ON guide_profiles FOR SELECT USING (TRUE);
CREATE POLICY "Public read guide languages" ON guide_languages FOR SELECT USING (TRUE);
CREATE POLICY "Public read guide intros" ON guide_intros FOR SELECT USING (TRUE);
CREATE POLICY "Public read guide availability" ON guide_availability FOR SELECT USING (TRUE);
CREATE POLICY "Public read reviews" ON reviews FOR SELECT USING (TRUE);

-- Strict Private Verification Docs (owner + admin only)
CREATE POLICY "Owner or admin read verification requests" ON verification_requests
  FOR SELECT USING (
    auth.uid() = guide_id OR EXISTS (SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.role = 'admin')
  );
CREATE POLICY "Guide insert own verification" ON verification_requests
  FOR INSERT WITH CHECK (auth.uid() = guide_id);
CREATE POLICY "Admin update verification" ON verification_requests
  FOR UPDATE USING (EXISTS (SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.role = 'admin'));

-- Bookings, Trips, Reports & Earnings scoped to participants or admin
CREATE POLICY "Participants or admin read bookings" ON bookings
  FOR SELECT USING (
    auth.uid() = traveler_id OR auth.uid() = guide_id OR EXISTS (SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.role = 'admin')
  );
CREATE POLICY "Traveler insert booking" ON bookings
  FOR INSERT WITH CHECK (auth.uid() = traveler_id);
CREATE POLICY "Guide or admin read earnings" ON earnings
  FOR SELECT USING (
    auth.uid() = guide_id OR EXISTS (SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.role = 'admin')
  );
CREATE POLICY "Reporter or admin read reports" ON reports
  FOR SELECT USING (
    auth.uid() = reporter_id OR EXISTS (SELECT 1 FROM users u WHERE u.id = auth.uid() AND u.role = 'admin')
  );
