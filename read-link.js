// Turns a link into plain text the AI can read.
import dns from "node:dns";
import http from "node:http";
import https from "node:https";
import net from "node:net";

export class LinkError extends Error {}

const MAX_BYTES = 3_000_000;
const PASTE_INSTEAD = "Paste the caption, or add a screenshot or the saved video instead.";

// Visitors choose the link, so it must never reach this computer or a private network.
const privateNets = new net.BlockList();
for (const [ip, bits] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12],
  ["192.0.0.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["224.0.0.0", 3],
]) privateNets.addSubnet(ip, bits);

// Checked while connecting, so a site can't show a safe address first and a private one after.
function publicLookup(host, options, done) {
  dns.lookup(host, { ...options, family: 4 }, (error, address, family) => {
    const found = Array.isArray(address) ? address.map((a) => a.address) : [address];
    if (!error && found.some((ip) => privateNets.check(ip))) error = new LinkError("That link isn't a public website.");
    done(error, address, family);
  });
}

function request(url) {
  return new Promise((resolve, reject) => {
    const options = {
      lookup: publicLookup,
      signal: AbortSignal.timeout(10_000),
      headers: { "user-agent": "BestBefore/1.0", accept: "text/html,application/json,text/plain" },
    };
    const req = (url.protocol === "https:" ? https : http).get(url, options, (res) => {
      const chunks = [];
      let size = 0;
      const finish = () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks).toString("utf8") });
      res.on("data", (chunk) => {
        chunks.push(chunk);
        size += chunk.length;
        if (size > MAX_BYTES) {
          finish();
          res.destroy();
        }
      });
      res.on("end", finish);
      res.on("error", reject);
    });
    req.on("error", reject);
  });
}

async function open(link) {
  let url = new URL(link);
  for (let hop = 0; hop < 6; hop++) {
    const plainAddress = net.isIP(url.hostname.replace(/[[\]]/g, ""));
    if (!/^https?:$/.test(url.protocol) || url.port || plainAddress) throw new LinkError("That link isn't a public website.");
    let page;
    try {
      page = await request(url);
    } catch (error) {
      if (error instanceof LinkError) throw error;
      throw new LinkError(`I couldn't open that link. ${PASTE_INSTEAD}`);
    }
    if (page.status < 300 || page.status > 399 || !page.headers.location) return { ...page, url };
    url = new URL(page.headers.location, url);
  }
  throw new LinkError(`That link keeps redirecting. ${PASTE_INSTEAD}`);
}

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—", rsquo: "’", lsquo: "‘" };
const decode = (text) =>
  text.replace(/&(?:#(\d{1,6})|#x([\da-f]{1,5})|(\w{2,8}));/gi, (all, dec, hex, name) => {
    if (name) return ENTITIES[name] ?? all;
    const code = dec ? Number(dec) : parseInt(hex, 16);
    return code <= 0x10ffff ? String.fromCodePoint(code) : all;
  });

const HIDDEN = new Set(["title", "script", "style", "noscript", "svg", "template"]);
const INLINE = new Set(["a", "b", "strong", "i", "em", "span", "u", "small", "sup", "sub", "time", "code", "mark"]);

export function pageText(html) {
  const title = /<title[^<>]*>([^<]*)/i.exec(html)?.[1] ?? "";
  const about = (html.match(/<meta\b[^<>]*>/gi) ?? [])
    .filter((tag) => /(name|property)=["']?(og:)?(title|description)\b/i.test(tag))
    .map((tag) => /content=(["'])(.*?)\1/is.exec(tag)?.[2] ?? "");
  // YouTube keeps the full description here instead of in the page itself.
  const video = /"shortDescription":("(?:\\.|[^"\\])*")/.exec(html)?.[1];

  let body = "";
  let skip = "";
  for (const piece of html.split("<")) {
    const tag = /^\/?([a-z][a-z0-9]*)/i.exec(piece)?.[1].toLowerCase();
    if (skip) {
      if (tag !== skip || piece[0] !== "/") continue;
      skip = "";
    } else if (HIDDEN.has(tag) && piece[0] !== "/") {
      skip = tag;
      continue;
    }
    body += (INLINE.has(tag) ? "" : "\n") + piece.slice(piece.indexOf(">") + 1);
  }
  const text = decode([...new Set([title, ...about]), body].join("\n")) + (video ? `\n${JSON.parse(video)}` : "");
  return text.replace(/[^\S\n]+/g, " ").replace(/\s*\n\s*/g, "\n").trim();
}

// TikTok pages have no visible text, but their data holds the caption, the words on the screen and a link to the subtitles.
export function tiktokData(html) {
  const subtitles = JSON.parse(/"subtitleInfos":(\[[^\]]*\])/.exec(html)?.[1] ?? "[]");
  return {
    caption: JSON.parse(/"desc":("(?:\\.|[^"\\])+")/.exec(html)?.[1] ?? '""'),
    screen: [...html.matchAll(/"stickerText":(\[(?:"(?:\\.|[^"\\])*",?)*\])/g)].flatMap(([, list]) => JSON.parse(list)).join("\n"),
    subtitles: (subtitles.find(({ LanguageCodeName }) => LanguageCodeName?.startsWith("eng")) ?? subtitles[0])?.Url,
  };
}
const spokenWords = (vtt) => vtt.replace(/^(WEBVTT.*|\d+|.*-->.*)$/gm, "").replace(/\s+/g, " ").trim();

const isSite = (url, name) => url.hostname === name || url.hostname.endsWith(`.${name}`);

export async function readLink(link) {
  let url;
  try {
    url = new URL(link);
  } catch {
    throw new LinkError("That doesn't look like a working link.");
  }
  if (isSite(url, "instagram.com") || isSite(url, "facebook.com")) {
    throw new LinkError(`Instagram and Facebook don't let apps read posts. ${PASTE_INSTEAD}`);
  }
  const page = await open(url);
  if (isSite(page.url, "tiktok.com")) {
    const { caption, screen, subtitles } = tiktokData(page.body);
    // The subtitles are extra, so the rest still counts when they can't be read.
    const spoken = subtitles && await open(subtitles).then((file) => (file.status === 200 ? spokenWords(file.body) : ""), () => "");
    const text = [caption && `TikTok video caption: ${caption}`, screen && `Words on the screen:\n${screen}`, spoken && `What is said, from automatic subtitles: ${spoken}`].filter(Boolean).join("\n\n");
    // Its bot check comes instead of the video when one address asks for many in a few minutes. Asking again only makes that last longer.
    if (!text && page.body.includes("SlardarWAF")) throw new LinkError(`TikTok isn't showing videos to this app right now, because it asked for too many. Try again in a few minutes. ${PASTE_INSTEAD}`);
    if (!text) throw new LinkError(`TikTok didn't share that caption. ${PASTE_INSTEAD}`);
    return text;
  }
  if (page.status !== 200) throw new LinkError(`${page.url.hostname} doesn't let apps read that page. ${PASTE_INSTEAD}`);
  if (!/^(text\/|application\/(json|xhtml))/.test(page.headers["content-type"] ?? "")) {
    throw new LinkError(`That link is a file, not a page. ${PASTE_INSTEAD}`);
  }
  const text = pageText(page.body);
  if (text.length < 80) throw new LinkError(`That page has almost no text I can read. ${PASTE_INSTEAD}`);
  return text;
}
