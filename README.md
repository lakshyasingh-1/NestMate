# NestMate website

Responsive website for flatmate matching in India, focused on lifestyle compatibility, verified identity and safety rather than looks. The public website is the primary product experience; `public/prototype/` contains a separate sample app concept, not a mobile-app replacement for the website.

## Abhi kya hai
- `public/prototype/` : 9 working prototype pages (demo data). Start: `index.html` (connected app).
- `supabase/schema.sql` : database, security rules aur helper functions (pehle ye chalao).
- `supabase/migrations/002_harden_security.sql` : security fixes (schema ke baad chalao). Aapke Supabase project par ye already lag chuka hai.
- `supabase/migrations/003_email_otp.sql` : Firebase account email OTP challenges (server-only).
- `docs/BACKEND-GUIDE.md` : Supabase, OTP, Razorpay setup guide.
- `lib/supabase.ts` : Supabase client (keys milne tak `null`).

## Chalane ka tarika
```
npm install
npm run dev
```
Phir browser me http://localhost:3000 kholo.

## Keys
`.env.example` ko `.env.local` naam se copy karo aur apni keys bharo. `.env.local` kabhi GitHub par mat daalo.

## Online karna
GitHub repo ko Vercel se jodo (Import Project). Environment variables Vercel settings me daalo.

## Production limitations
- Use Node.js **24.x** for Vercel deployments; Firebase Admin's auth dependencies require a Node runtime that supports loading their ESM dependency from CommonJS.
- Real-user matching, chat, block/unblock enforcement, listings, and viewing requests require Firestore to be enabled and the current `firestore.rules` to be published.
- Embedded Zoom calls require Zoom Server-to-Server OAuth and Meeting SDK credentials in server-only environment variables. Configure `ZOOM_S2S_ACCOUNT_ID`, `ZOOM_S2S_CLIENT_ID`, `ZOOM_S2S_CLIENT_SECRET`, `ZOOM_HOST_USER_ID`, `ZOOM_MEETING_SDK_CLIENT_ID`, and `ZOOM_MEETING_SDK_CLIENT_SECRET` in `.env.local` and Vercel. Never expose or paste the secrets into chat.
- Viewing requests are private to the room owner and seeker; rent/deposit payment happens outside NestMate.
- Listing verification and payment processing are not integrated. Do not treat listing badges or demo checkout as independent verification or a real payment.
- `public/prototype/` is sample-only and is separate from the Next.js website.

### Zoom credentials
In Zoom App Marketplace, create a **Server-to-Server OAuth** app with meeting create/read permissions and a **Meeting SDK** app. Activate each app and copy its credentials into the matching server-only variables listed above. `ZOOM_HOST_USER_ID` should identify the Zoom user who hosts meetings (the default `me` uses the authenticated Server-to-Server OAuth user). Add the same variables to Vercel's server environment and redeploy. Calls cannot start until Zoom credentials and the required app permissions are configured.

## Website aur login (Firebase, email + password)
Website light theme me hai. Login Firebase se hota hai (sirf email, phone nahi).
1. console.firebase.google.com par project banao ("Add project").
2. Project settings > "Your apps" > Web (`</>`) app jodo. Jo config dikhe usse `.env.local` me daalo (`NEXT_PUBLIC_FIREBASE_*`, `.env.example` dekho).
3. Authentication > Get started > Sign-in method > **Email/Password** ko Enable karo.
4. Authentication > Settings > Authorized domains me `localhost` pehle se hota hai. Vercel par daalne ke baad uska domain bhi jodo.
5. Account state cloud par sync, real-user matching/chat, block/unblock enforcement, shared room listings aur viewing requests chalu karne ke liye Firebase Console > **Firestore Database** me default database create karo aur latest `firestore.rules` ko Firestore Rules tab me publish karo. Blocking is enforced by Firebase for both chat messages and listing-request conversations. Firebase web config present hone par Firestore automatically enable hota hai; local demo ke liye `.env.local` mein `NEXT_PUBLIC_FIRESTORE_ENABLED=false` set karke disable kar sakte ho. Viewing request messages sirf requester aur room owner ko dikhte hain.
6. Firebase email verification link setup ke liye neeche ke steps follow karo.
7. `npm install`, phir `npm run dev`, phir http://localhost:3000 kholo.

### Account email verification link (Firebase)
Signup aur account page Firebase Authentication ka built-in email verification link use karte hain. Is flow ke liye Resend, Supabase OTP table, ya Firebase Admin private key ki zaroorat nahi hai.
1. Firebase Console > Authentication > Sign-in method me **Email/Password** enable karo.
2. Authentication > Templates me **Email address verification** template enabled rakho.
3. Authentication > Settings > Authorized domains me `localhost`, `127.0.0.1`, aur deployed website ka domain add karo.
4. Link na aaye to Inbox ke saath Spam/Promotions bhi check karo. Account page par resend karne par Firebase error code aur uske mutabik setup hint dikhega. `auth/too-many-requests` aaye to kuch minute wait karo.

### Firebase emulator checks

The multi-account isolation and live-chat integration check uses only local Auth and Firestore emulators (project `demo-nestmate`, not your configured Firebase project). Install Java and the Firebase CLI, then run `npm run test:firebase-emulator`.

`.env.example` ke Resend/Firebase Admin values optional OTP API ke liye hain; current signup/account link flow unka use nahi karta.

Pages: `/` (website), `/signup`, `/login`, `/forgot-password`, `/account`. App demo `/prototype/index.html` par hai (abhi sample data).
Supabase database abhi Firebase login se jura nahi hai. Wo agla kaam hai.
