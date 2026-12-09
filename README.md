# snip — URL shortener

A small, self-hosted URL shortener built with Node.js and browser-native JavaScript. It uses no third-party packages.

## Run locally

1. Install [Node.js](https://nodejs.org/) if it is not already installed.
2. From this folder, run `node server.js`.
3. Open [http://localhost:3000](http://localhost:3000).

Set the `PORT` environment variable to use a different port. Short links and click counts are stored in `links.json`, created in this folder when the first link is saved.

## Notes

Short links use this server's current hostname, so links made on `localhost` are only reachable on your computer. To share links publicly, deploy the app to a public host with persistent storage and keep the same public hostname. The JSON file is intended for a small, single-server project; use a database and suitable backups for production or multiple server instances.
