/*
 * auth.js: admin login.
 *
 * !!! DEMO ONLY: NOT SECURE !!!
 * The username and password below are visible to anyone who views this
 * file, and the check happens entirely in the browser. This only keeps
 * casual visitors from wandering into the admin view during a demo.
 *
 * FOR PURDUE IT: replace this module with Purdue SSO (e.g. CAS/SAML or
 * Microsoft Entra ID) handled by a real backend. The rest of the app only
 * uses login(), logout(), isLoggedIn() and currentUser().
 */
(function (PDC) {
  "use strict";

  var DEMO_USERNAME = "admin";   // DEMO ONLY
  var DEMO_PASSWORD = "demo123"; // DEMO ONLY
  var SESSION_KEY = "purdue-dc-intake:admin-user";

  PDC.auth = {
    /** Returns true and remembers the user (until the tab closes) when the credentials match. */
    login: function (username, password) {
      if (username === DEMO_USERNAME && password === DEMO_PASSWORD) {
        PDC.storage.session.set(SESSION_KEY, username);
        return true;
      }
      return false;
    },
    logout: function () { PDC.storage.session.remove(SESSION_KEY); },
    isLoggedIn: function () { return !!PDC.storage.session.get(SESSION_KEY); },
    currentUser: function () { return PDC.storage.session.get(SESSION_KEY) || ""; }
  };
})(window.PDC = window.PDC || {});
