const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const PORT = Number(process.env.PORT) || 3000;
const DATA_FILE = path.join(__dirname, "links.json");
const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
};

function readLinks() {
  try {
    const data = JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
    return data && typeof data === "object" && !Array.isArray(data) ? data : {};
  } catch (error) {
    if (error.code === "ENOENT") return {};
    throw error;
  }
}

function saveLinks(links) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(links, null, 2));
}

function sendJson(response, status, data) {
  response.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  response.end(JSON.stringify(data));
}

function readRequestBody(request) {
  return new Promise((resolve, reject) => {
    let body = "";
    request.setEncoding("utf8");
    request.on("data", (chunk) => {
      body += chunk;
      if (body.length > 16_384) {
        reject(new Error("Request body is too large."));
        request.destroy();
      }
    });
    request.on("end", () => {
      try {
        resolve(JSON.parse(body));
      } catch {
        reject(new Error("Please send valid JSON."));
      }
    });
    request.on("error", reject);
  });
}

function createSlug(links) {
  let slug;
  do {
    slug = crypto.randomBytes(5).toString("base64url").slice(0, 7);
  } while (links[slug]);
  return slug;
}

const server = http.createServer(async (request, response) => {
  const requestUrl = new URL(request.url, `http://${request.headers.host || "localhost"}`);
  const pathname = requestUrl.pathname;

  if (pathname === "/api/links" && request.method === "GET") {
    try {
      const links = readLinks();
      sendJson(
        response,
        200,
        Object.entries(links)
          .map(([slug, link]) => ({ slug, ...link }))
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      );
    } catch (error) {
      console.error("Could not read saved links:", error);
      sendJson(response, 500, { error: "Could not load saved links." });
    }
    return;
  }

  if (pathname === "/api/links" && request.method === "POST") {
    try {
      const body = await readRequestBody(request);
      let destination;
      try {
        destination = new URL(body.url);
      } catch {
        sendJson(response, 400, { error: "Enter a valid URL, including https://." });
        return;
      }
      if (!["http:", "https:"].includes(destination.protocol) || !destination.hostname) {
        sendJson(response, 400, { error: "Only http and https links are supported." });
        return;
      }

      const links = readLinks();
      const slug = createSlug(links);
      links[slug] = {
        url: destination.href,
        clicks: 0,
        createdAt: new Date().toISOString(),
      };
      saveLinks(links);
      sendJson(response, 201, { slug, ...links[slug] });
    } catch (error) {
      console.error("Could not create short link:", error);
      sendJson(response, 400, { error: error.message || "Could not create the short link." });
    }
    return;
  }

  const deleteMatch = pathname.match(/^\/api\/links\/([a-zA-Z0-9_-]+)$/);
  if (deleteMatch && request.method === "DELETE") {
    try {
      const links = readLinks();
      if (!links[deleteMatch[1]]) {
        sendJson(response, 404, { error: "Short link not found." });
        return;
      }
      delete links[deleteMatch[1]];
      saveLinks(links);
      response.writeHead(204);
      response.end();
    } catch (error) {
      console.error("Could not delete short link:", error);
      sendJson(response, 500, { error: "Could not delete the short link." });
    }
    return;
  }

  if (request.method === "GET" && pathname === "/") {
    response.writeHead(200, { "Content-Type": MIME_TYPES[".html"] });
    fs.createReadStream(path.join(__dirname, "index.html")).pipe(response);
    return;
  }

  if (request.method === "GET" && ["/styles.css", "/app.js"].includes(pathname)) {
    const filePath = path.join(__dirname, pathname.slice(1));
    response.writeHead(200, { "Content-Type": MIME_TYPES[path.extname(filePath)] });
    fs.createReadStream(filePath).pipe(response);
    return;
  }

  const slug = pathname.slice(1);
  if (request.method === "GET" && /^[a-zA-Z0-9_-]{7}$/.test(slug)) {
    try {
      const links = readLinks();
      if (links[slug]) {
        links[slug].clicks += 1;
        saveLinks(links);
        response.writeHead(302, { Location: links[slug].url });
        response.end();
        return;
      }
    } catch (error) {
      console.error("Could not redirect short link:", error);
      sendJson(response, 500, { error: "Could not redirect this link." });
      return;
    }
    response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("This short link was not found.");
    return;
  }

  response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
  response.end("Not found.");
});

server.listen(PORT, () => {
  console.log(`URL shortener running at http://localhost:${PORT}`);
});
