/**
 * Firebase web app settings (Firebase console → Project settings → Your apps).
 * These values are public by design: access is protected by sign-in and firestore.rules, not by hiding them.
 * While they are empty the app works as before and shows no sign-in button.
 */
export const firebaseConfig = {
  apiKey: 'AIzaSyBdx3atGq0gShHG7QpsiCSdbyiKdxhMDtw',
  authDomain: 'moveintool.firebaseapp.com',
  projectId: 'moveintool',
  appId: '1:256913047931:web:b4391d5b2e1cee1880bdde',
};

export const cloudEnabled = Object.values(firebaseConfig).every(Boolean);

/** Usernames without an @ are turned into this kind of address; create the users with it in the console. */
export const USERNAME_DOMAIN = 'moveintool.example.com';
