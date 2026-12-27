# My Journey to Allah 🌙

## 1. Database (Supabase, free)
1. Create a project at supabase.com.
2. SQL Editor: paste `schema.sql`, run it once.
3. Authentication > Users > Add user: create one account per person (tick Auto Confirm).
4. Authentication > Sign In / Providers: turn OFF "Allow new users to sign up".
5. Copy the project URL and publishable key into `config.js`.

## 2. Publish (GitHub Pages)
    git init && git add . && git commit -m "Prayer tracker"
    git branch -M main
    git remote add origin https://github.com/YOUR-NAME/journey.git
    git push -u origin main
Then in the repo: Settings > Pages > Deploy from a branch > main / root.

## 3. Phone
Open the site, then Share (or menu) > Add to Home Screen.

## Rules the app follows
- A night counts for the date you wake up on (before that day's Fajr).
- An unticked Tahajjud costs ₹10 once that date has passed (or when you tap "I missed it").
  Counting starts on your first sign-in. The balance is calculated, never stored, so edits cannot double charge.
- "Excused day" neither breaks nor adds to the streak, and has no Sadqah charge.
- Free Supabase projects pause after 7 days without activity; restore from the dashboard.
