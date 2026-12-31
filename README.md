# Our House

A private family app for the phone Home Screen: store lists, meals and a week of dinners, shared live and usable with no signal. Plain HTML, CSS and JavaScript.

**Never put family names, addresses or other real details in this folder.** The code is public. Everything personal lives in the family's own Firestore database, and `firestore.rules` lets only family members read it.

- `app.js` screens, `core.js` plain logic, `store.js` everything that talks to Firebase, `art.js` drawings, `sw.js` offline.
- After any change: `npm install`, then `npm run build`. It stamps a new version, which is how installed phones learn there is an update.
- `npm test` checks the logic. `npm run test:rules` runs two phones and a stranger against local emulators (needs Java 21 and Playwright).
- `config.js` holds the Firebase project's public settings. After changing `firestore.rules`, publish them in the Firebase console too.
