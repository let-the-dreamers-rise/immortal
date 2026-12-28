# Privacy Policy — Immortal

**Last updated: 29 December 2026**

This policy explains what Immortal collects, why, who else can see it, and how to get it back or get rid of it. It describes what the app actually does, not what apps in general do.

In this policy, "we" and "us" mean **Ashwin Goyal**, an individual developer based in India, the data fiduciary responsible for Immortal. "You" means the person using the app.

Questions, requests, or complaints: **ashwingoyal2006@gmail.com**. Ashwin Goyal is also the Grievance Officer. The Complaints and contact page in Settings says how fast we answer.

---

## 1. The short version

- We collect what you type into the app, and very little else.
- We do not sell your data, and we do not run advertising.
- Your journal is **private by default**. Entries become visible to others only when you explicitly mark them public.
- Your journal entries may reveal information about your health. We treat them accordingly, and you should know that before you write.
- You can download everything, or delete everything, yourself, in the app, at any time.

---

## 2. What we collect, and why

### Information you give us

| What | When | Why |
|---|---|---|
| Email address | Registration, or from Google if you use Google sign-in | To identify your account, let you sign in, and send you reminder emails if you ask for them |
| Password | Registration | Stored only as a bcrypt hash. We cannot read it or recover it |
| Display name | Registration | Shown to other practitioners in the community |
| Profile photo | Only if you sign in with Google, which supplies its URL | Shown on your profile |
| Bio, intention, chosen path | Onboarding and profile editing | Your intention is private; your bio and path appear on your public profile |
| Journal entries — reflection text, mood, linked practice or stage | Each time you write one | The journal is the core of the app |
| Public/private setting on each entry | When you write or share it | Controls who can see that entry |
| Comments you write on public entries | When you post them | Visible to anyone who can see that entry |
| Practice circles you host or join, and the location you give for them | When you create or RSVP | So others can find and attend |
| That you confirmed you are 18 or older, agreed to the Terms, read this policy, and agreed to us storing your journal, with the date | When you create an account, or when these documents change | To have a record of what you agreed to |
| Your acceptance of the practice-circle waiver | On RSVP | To record that you accepted it |
| Daily reminder preference and time, and your time zone if you choose email reminders | After your first practice, or in Settings | To schedule the notification on your phone, or to email you at the hour you chose |
| Lineages you record or take up, the days you log on them, and your field notes | When you create, join, log or write | Lineages and field notes are visible to other members; the days you log show as a count beside your name on that lineage |
| Reports you send about content or people, and the people you block | When you report or block | To keep the community safe. Reports are seen only by our moderators; the person reported is not told who sent it. Blocks are never shown to the person blocked |

### Information generated automatically

| What | Why | Kept for |
|---|---|---|
| Session token | Keeps you signed in | 30 days, then it expires and is deleted |
| Days practised, and the growth stage derived from them | Computed from your entries and shown on your profile | While your account exists |
| Your device's time zone | Sent with each request so a day of practice is your day, not the server's. Used to date your entries and discarded; it is not stored | Not stored |
| Usage events: opening the app, starting and finishing a practice, counting a day, creating an account, taking up a lineage, sharing an invitation, and error reports from the app. Each carries a random ID for your device, your account ID if you are signed in, the practice or lineage involved, and your device type. They never include anything you write | To see whether the app helps people keep practising, and to find and fix crashes. They stay on our own server and are never sent to an analytics company. **You can turn them off in Settings** | 400 days, then automatically deleted. Events tied to your account are deleted at once with it. Events from before you signed in carry only the random device number, so we cannot match them to you; they stay until the 400 days are over |
| **IP address**, on sign-in and registration attempts, and the email address on a failed sign-in | To rate-limit brute-force and credential-stuffing attacks. This is a security measure and nothing else | **Automatically deleted after 5 minutes** |

### Device location

If you turn on nearby sorting for practice circles, the app asks for your location **while you are using it** and sends the coordinates to our server to sort circles by distance.

**We do not store your device location in your profile or in our database.** It is used for that request and discarded. It may appear transiently in routine server logs.

You can decline. The app works without it; circles simply are not distance-sorted. You can revoke the permission at any time in your device settings.

---

## 3. Information about your health

This one matters enough to have its own section.

Immortal is about physical and contemplative practice. What you write in your journal — how a practice felt, your mood, what your body did, why you stopped — **may reveal information about your physical or mental health.** Under India's Digital Personal Data Protection Act, 2023, and under Article 9 of the GDPR for users in the European Economic Area, that is sensitive information.

So:

- **We ask first.** Creating an account has a separate box for storing your journal. You can take that yes back at any time by deleting your entries or your account.
- **Your journal is private by default.** No entry is visible to anyone else unless you set it to public yourself.
- We do not analyse your journal content to profile you, target you, or make decisions about you.
- We do not share journal content with anyone except as described in section 5.
- **Once you make an entry public, other people can read it, screenshot it, and remember it.** Deleting it later removes it from the app; it cannot un-see it. Think before you publish.

The Health Data Notice, in Settings, says the same thing in one short page.

Immortal is not a medical service and we are not your healthcare provider. Nothing you write here is a medical record and nothing we show you is medical advice.

---

## 4. What we do not do

- We do not sell your personal data.
- We do not share it with advertisers, data brokers, or analytics companies.
- We do not use your journal to train AI models.
- We do not track you across other apps or websites.
- We do not build advertising profiles.
- We do not apply automated decision-making or profiling that produces legal or similarly significant effects.

---

## 5. Who else sees your data

### Other users

- Your display name, profile photo, bio, chosen path, growth stage and the date you last practised appear on your public profile and in the practitioners list.
- Journal entries you mark public appear in the community feed with your name attached.
- Comments you post are visible to anyone who can see the entry they are on.
- If you host or join a practice circle, other attendees see your display name, and the location you gave for the circle is visible to anyone who can see it.
- Our moderators can read content that has been reported, in order to decide whether it breaks the rules in our Terms.

### Service providers

We use a small number of providers to run the app. They process data on our instructions and for no other purpose.

| Provider | What they handle |
|---|---|
| **Amazon Web Services** | Hosts the app's server and website, in the United States. The server handles everything in section 2 |
| **MongoDB Atlas** | Hosts the database holding your account, entries, and everything else in section 2, on Amazon's servers in the United States |
| **RevenueCat** | Only if you buy or restore the Inner Chamber membership. Receives your account ID and your app store purchase records, to confirm whether your membership is active. It never receives your journal or notes |
| **Google Play / Apple App Store** | Process membership payments. We never see your card or payment details |
| **Google** | Only if you choose Google sign-in. Google supplies your email, name, and photo URL. Google's own privacy policy governs what Google does |
| **Our email provider** | Only if you ask for something by email, such as a daily reminder or a password reset code. Receives your email address and the message. Every reminder email has a link to stop them |
| **Expo** | Schedules the daily reminder notification on your device. Reminders are local to your device |

### Everyone else

We disclose personal data outside the above only where we are legally required to — a valid court order, warrant, or other binding legal process — or where it is genuinely necessary to protect someone's safety. If we are legally permitted to tell you first, we will.

---

## 6. Where your data is stored

The server and the database are in the **United States**, run by Amazon Web Services and MongoDB Atlas. We work from India and can reach the data from there. So if you live anywhere else, your data leaves your country when you use Immortal, and the law that protects it there may be different from yours.

---

## 7. How long we keep things

| Data | Retention |
|---|---|
| Account details, journal entries, comments, circles | Until you delete your account, which you can do yourself at any time |
| Entries, comments, notes, lineages and circles you delete | Hidden immediately, and erased within 30 days. If someone had reported it, or a moderator had hidden it, we keep it for 180 days, because Indian law asks us to preserve it for possible investigation |
| Session tokens | 30 days, then automatically deleted |
| Sign-in attempt records with IP | 5 minutes, then automatically deleted |
| Usage events and error reports | 400 days, then automatically deleted; those tied to your account at once if you delete it |
| Reports you sent, and blocks | Until you delete your account. Reports about content are kept with the moderation record after they are resolved |
| Backups, where our database provider makes them | Overwritten within 30 days |

---

## 8. Your rights

Whatever country you are in, you can ask us to:

- **See** what we hold about you
- **Correct** anything that is wrong
- **Delete** your account and everything in it
- **Export** your data in a portable, machine-readable format
- **Withdraw consent** you previously gave, such as for location or reminders
- **Complain** to us, and escalate if we handle it badly

**You can delete your account yourself, in the app**, under Settings → Delete account. It takes effect immediately.

**You can download your data yourself**, under Settings → Download my data. It is one JSON file.

**For anything else — correction, withdrawing consent, or if you can no longer sign in — email ashwingoyal2006@gmail.com.** We will respond within 30 days.

Deleting your account erases your profile, every journal entry, your comments, your RSVPs, who you follow and who follows you, any practice circles you were hosting, and the lineages you recorded, the days you logged on lineages and the field notes you left. Deleting your account does not cancel a store subscription; cancel it in your Google Play or App Store settings. Nothing is anonymised and kept; it is removed. Reports other members sent about you stay with our moderators, without your posts. Note that anything you published publicly may already have been seen or copied by others, and deletion here cannot reach that.

**If you are in India**, the Digital Personal Data Protection Act, 2023 gives you these rights, plus the right to nominate someone to exercise them on your behalf if you die or become incapacitated. You may complain to us first at the address above; if unsatisfied, you may approach the Data Protection Board of India.

**If you are in the European Economic Area or the United Kingdom**, the GDPR gives you these rights plus the right to object to and restrict processing. Our legal bases are: **contract** (running your account), **explicit consent** (your journal, mood and practice record, because they can reveal your health), **consent** (location, reminders, publishing entries publicly), and **legitimate interests** (keeping the service secure, which is why we rate-limit sign-in attempts, and understanding whether the app works, which is why we count usage unless you turn it off). You may complain to your national supervisory authority.

**If you are in California**, you have the rights described above. We do not sell or share personal information as those terms are defined under the CCPA, and we will not discriminate against you for exercising any right.

---

## 9. Security

- Passwords are hashed with bcrypt. We never store or transmit them in readable form and cannot recover yours.
- Traffic between the app and our servers uses HTTPS.
- Session tokens are random, expire after 30 days, and are invalidated when you sign out.
- Sign-in and registration are rate-limited to blunt brute-force and credential-stuffing attacks.
- Access to production data is limited to people who need it to operate the service.

No system is perfectly secure. If we discover a breach affecting your personal data, we will notify you and the relevant authority as the law requires — for users in India, that means reporting to the Data Protection Board.

---

## 10. Children

Immortal is for adults. **You must be 18 or older to create an account.**

Some practices in the app involve physical exertion and breath retention, and the community includes real-world meetings — neither is appropriate for children. We do not knowingly collect data from anyone under 18. If we learn that we have, we will delete the account and its data. If you believe a child has created an account, write to **ashwingoyal2006@gmail.com**.

---

## 11. Changes

If we change this policy in a way that materially affects your rights, we will ask you in the app to look at it again before you go on, and update the date at the top.

---

## 12. Contact

**Ashwin Goyal**, Grievance Officer
**ashwingoyal2006@gmail.com**

If you are unhappy with how we have handled a privacy request, say so at that address and we will escalate it internally before you need to go to a regulator.
