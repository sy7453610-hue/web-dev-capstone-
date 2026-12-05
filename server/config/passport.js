// Purpose: Configure Passport's GitHub OAuth strategy.
// Purpose: GitHub OAuth strategy (find or create user after GitHub login)
const passport = require("passport");
const GitHubStrategy = require("passport-github2").Strategy;
const User = require("../models/User");

const isGithubConfigured = () =>
  Boolean(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET && process.env.GITHUB_CALLBACK_URL);

const configurePassport = () => {
  if (!isGithubConfigured()) {
    console.warn("GitHub OAuth is disabled; configure its client ID, secret, and callback URL to enable it.");
    return;
  }

  passport.use(
    new GitHubStrategy(
      {
        clientID: process.env.GITHUB_CLIENT_ID,
        clientSecret: process.env.GITHUB_CLIENT_SECRET,
        callbackURL: process.env.GITHUB_CALLBACK_URL,
        scope: ["user:email"],
      },
      async (accessToken, refreshToken, profile, done) => {
        try {
          let user = await User.findOne({ githubId: profile.id });

          if (!user) {
            const email =
              profile.emails?.[0]?.value ||
              `${profile.username}@users.noreply.github.com`;

            // If the same email already signed up normally, just link GitHub to it
            user = await User.findOne({ email });
            if (user) {
              user.githubId = profile.id;
              await user.save();
            } else {
              user = await User.create({
                name: profile.displayName || profile.username,
                email,
                githubId: profile.id,
                avatar: profile.photos?.[0]?.value || "",
              });
            }
          }
          done(null, user);
        } catch (err) {
          done(err, null);
        }
      }
    )
  );
};

configurePassport.isGithubConfigured = isGithubConfigured;

module.exports = configurePassport;