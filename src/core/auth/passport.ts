import passport from "passport";
import { Strategy as LocalStrategy } from "passport-local";
import { compare } from "bcryptjs";
import { User as SelectUser } from "../db/schema";
import { IStorage } from "../storage";

interface UserWithTeamId extends SelectUser { teamId: string }
declare global {
  namespace Express {
    interface User extends UserWithTeamId { }
  }
}

export function initPassport(storage: IStorage) {
  passport.use(
    new LocalStrategy(
      {
        usernameField: "username",
        passwordField: "password",
      },
      async (username, password, done) => {
        try {
          const existingUser = await storage.getUserByUsername(username);
          if (!existingUser) {
            return done(null, false, { message: "Incorrect username or password." });
          }

          if (!existingUser.hashedPassword) {
            return done(null, false, { message: "Incorrect username or password." });
          }

          // Check if user has placeholder password (from invitation)
          if (existingUser.hashedPassword === 'placeholder_password') {
            return done(null, false, { message: "Please check your email for the invitation link to set your password." });
          }

          const passwordMatch = await compare(
            password,
            existingUser.hashedPassword
          );

          if (!passwordMatch) {
            return done(null, false, { message: "Incorrect username or password." });
          }

          const teamId = await storage.getTeamIdByUserId(existingUser.id);
          if (!teamId) {
            return done(null, false, { message: "User is not associated with a team." });
          }

          return done(null, { ...existingUser, teamId });
        } catch (err) {
          console.error("LocalStrategy error:", err);
          return done(err);
        }
      }
    )
  );

  passport.serializeUser((user, done) => {
    done(null, { id: user.id, teamId: user.teamId });
  });

  passport.deserializeUser(async (session: { id: string; teamId: string }, done) => {
    try {
      const user = await storage.getUser(session.id);
      if (!user) {
        return done(null, false);
      }
      done(null, { ...user, teamId: session.teamId });
    } catch (err) {
      console.error("DeserializeUser error:", err);
      done(err);
    }
  });
}

export { passport };