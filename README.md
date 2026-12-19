# Clubs OAuth

Wrapper around hack club clubs api (would've been better if I could have just used airtable), this project's purpose is to make it significantly easier to add club member sign in to projects because let's be real just about everything supports oauth2 and oidc

## Features required

- [x] Improve the chaos known as auth, particularly with hca
- [x] Add the club_name and club_role claims to the oauth server
- [x] Finish user page with revoke authorizations and hca linking
- [x] stats (pain)

## Development

I may have been a bit too lazy to make a mock api, this project can only really be worked on if you have a clubs api key, I may make one so that ysws reviewers can check it

If you have what's required you just need to set up .env (copied from .env.example), sveltekit will tell you if something's missing, then running it is just

```sh
bun i
bun run dev
```

## Production

### Requirements

- PostgreSQL
- Clubapi key (duh)
- SMTP Server (hook it up to mailpit reviewers)
- HCA Client for hca auth, also good for people who aren't in a club but need an oauth app

Steal the .env.example file from here and fill it out with what's required, also download a build from the releases tab
