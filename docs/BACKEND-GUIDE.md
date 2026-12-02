# NestMate backend: setup guide (Supabase)

Is guide ko upar se neeche follow karo. Schema file: `nestmate-supabase-schema.sql`.

## Step 1: Supabase project banao (10 minute)
1. supabase.com par free account banao, **New project** dabao.
2. Region: **Mumbai (ap-south-1)**. India ke users ke liye tez rahega.
3. Database password kisi safe jagah save karo.

## Step 2: Database tayyar karo (2 minute)
1. Left menu me **SQL Editor** kholo.
2. `nestmate-supabase-schema.sql` ka poora text paste karo aur **Run** dabao.
3. Ye banata hai: profiles, lifestyle, dealbreakers, health note, likes, matches, chat, ladder, house rules, listings, payments, stories, blocks, reports, aur photo buckets. Har table par security rules (RLS) lage hain.

## Step 3: Phone OTP login
1. **Authentication > Providers > Phone** me jao aur enable karo.
2. SMS provider chuno (Twilio, MessageBird ya Vonage).
3. **India me OTP SMS ke liye DLT registration chahiye.** Isme kuch din lag sakte hain. Tab tak **test phone numbers** (Authentication me "test phone numbers" option) se kaam chalao.

## Step 4: Jo cheezein sirf server kar sakta hai (users khud nahi)
Schema me users apne aap ye nahi badal sakte: verification badges, paid status, listing "verified", matches, payments.
- **Razorpay:** order banane aur payment confirm karne ke liye Supabase **Edge Functions** chahiye (webhook). Razorpay secret key kabhi page me mat daalo, sirf Edge Function secrets me.
- **ID verification (DigiLocker) aur face liveness:** ek verification partner chahiye (jaise IDfy, Signzy, HyperVerge). Result aane par server `id_verified` / `face_verified` true karega.
- **Listing "verified":** moderator (ya admin tool) `verified = true` aur `expires_at` set karega, payment aane ke baad.
- **Stories moderation:** moderator `status` ko `live` ya `rejected` karega.

## Step 5: App ko jodna
- Abhi ke pages claude.ai ke andar chalte hain aur wahan se Supabase tak request nahi ja sakti.
- App ki files ko **Vercel, Netlify ya GitHub Pages** par host karna hoga.
- Page me `supabase-js` lagega, aur sirf **Project URL** aur **anon key** use hoga (ye public ho sakti hai, security RLS se aati hai).
- **service_role key kabhi page me ya mujhe mat bhejna.** Wo poora database khol deti hai.

## Matching kaise chalegi
- `eligible_candidates()` function sirf **hard filters** lagata hai: dealbreakers (dono taraf), women-only, block, same city, jinko pehle like/pass kar chuke ho unhe hata deta hai.
- 0 se 100 ka score (sleep 20, cleanliness 20, ...) abhi wale JavaScript engine se app me nikalenge. Baad me ise Edge Function me daal sakte hain.

## Privacy (DPDP Act)
- Phone number sirf Supabase Auth me rehta hai, profile tables me nahi.
- `export_my_data()` aur `delete_my_account()` functions user ka data export aur delete karte hain.
- Health note alag table me hai aur sirf wahi dikhta hai jo user ne chuna (only me / matches / sab).
- Launch se pehle ek vakeel se privacy policy aur consent text zaroor check karwao.

## Ye kya test hua hai
SQL ka syntax ek PostgreSQL parser se check hua hai (95 statements sahi). **Isse asli Supabase par chalaya nahi gaya.** Pehli baar run karte waqt koi error aaye to error message mujhe bhej dena, main theek kar dunga.

## Agla kadam
Project URL aur anon key mil jaye (service_role nahi) to main pages ko Supabase se jod dunga: login, profile save, Discover, chat, listings.
