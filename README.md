# התוועדות

An app for finding and hosting Chabad farbrengens and Torah classes: browse by day, register, follow hosts, and manage your own event. In Hebrew, free, no ads.

[![Preview](preview.png)](https://yonatancohennn-tech.github.io/hitvaadut/)

**[Open the app](https://yonatancohennn-tech.github.io/hitvaadut/)**

## What it does

- Guests: search and filter by day, city, audience and topic, register or join a waiting list, ask the host, like events and hosts
- Hosts: a four-step event form with pictures, guest list, attendance, updates and approvals
- Hebrew dates, upcoming Chabad days, and a rest screen on Shabbat and holidays
- Reporting, blocking, verified rabbis and in-app account deletion

## Code

- The site is at the root of this repository, built from `source/`
- `source/firestore.rules` holds the access rules. `npm test` and `npm run test:rules` check the calendar and the rules
- `android/` is the Android app, a Trusted Web Activity that opens the site

[Privacy](https://yonatancohennn-tech.github.io/hitvaadut/privacy.html) · [Delete your account](https://yonatancohennn-tech.github.io/hitvaadut/delete.html)

By Yonatan Cohen.
