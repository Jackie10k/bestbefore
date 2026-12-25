import assert from "node:assert/strict";
import { once } from "node:events";
import { readFileSync } from "node:fs";
import https from "node:https";
import { PassThrough } from "node:stream";
import { after, before, test } from "node:test";
import { pageText, readLink, tiktokData } from "./read-link.js";
import { addDays, arrange, calendarFile, checkDeadline, checkLink, daysLeft, eatFirst, googleLink, isDate, latestThaw, matchFridge, matchShelf, refresh, SLOT, stage, thaw } from "./rules.js";
import { createApp } from "./server.js";

const today = "2026-12-24";
const warningFor = (date, quote, source = quote) => checkDeadline({ date, quote }, source, today, false).warning;

test("a deadline is trusted only when the quoted words really say it", () => {
  for (const [date, quote] of [
    ["2026-12-27", "Dec 27, 2026 @ 12:00pm EST"],
    ["2026-12-27", "closes 27th December"],
    ["2027-01-05", "January 5"],
    ["2026-12-31", "31/12/2026"],
    ["2027-03-04", "2027-03-04"],
    ["2027-01-05", "hạn chót: 5 tháng 1"],
  ]) assert.equal(warningFor(date, quote), "", quote);

  assert.match(warningFor("2026-12-28", "Dec 27, 2026"), /don't match/);
  assert.match(warningFor("2027-12-27", "Dec 27, 2026"), /don't match/);
  assert.match(warningFor("2026-11-27", "27 Dec 2026"), /don't match/);
  assert.match(warningFor("2026-12-20", "December 20"), /don't match/); // already past, with no year given
  assert.match(warningFor("2027-01-05", "5/1/2027"), /day\/month/);
  assert.match(warningFor("2026-12-27", "Dec 27, 2026", "Some page that never says it"), /couldn't find/);
});

test("the quote may differ in spacing and capitals, and pictures always get a warning", () => {
  assert.equal(warningFor("2026-12-27", "Dec 27, 2026", "Ends DEC  27,\n2026 sharp"), "");
  assert.match(checkDeadline({ date: "2026-12-27", quote: "Dec 27" }, "", today, true).warning, /picture/);
  assert.equal(checkDeadline({ date: "2026-02-30", quote: "Feb 30" }, "Feb 30", today, false), null);
  assert.equal(checkDeadline(null, "", today, false), null);
  assert.equal(isDate("2026-2-3"), false);
});

test("things rot by deadline, or by age when there is none", () => {
  const due = (date) => ({ kind: "event", saved: today, deadline: { date } });
  assert.deepEqual(["2027-02-01", "2026-12-31", "2026-12-27", "2026-12-24", "2026-12-23"].map((d) => stage(due(d), today)), [
    "fresh", "turning", "mouldy", "mouldy", "off",
  ]);
  const skill = { kind: "skill", saved: "2026-12-01", deadline: null };
  assert.equal(daysLeft(skill, today), 0); // old, but never expired
  assert.equal(stage(skill, today), "mouldy");
});

test("eat first: close deadlines beat old saves, which beat far deadlines", () => {
  const old = { id: "old", kind: "skill", saved: "2026-11-01" };
  const soon = { id: "soon", kind: "event", saved: today, deadline: { date: "2026-12-29" } };
  const far = { id: "far", kind: "event", saved: today, deadline: { date: "2027-03-01" } };
  const gone = { id: "gone", kind: "event", saved: today, deadline: { date: "2026-12-01" } };
  const pick = (...items) => eatFirst(items, today)?.id;
  assert.equal(pick(old, far, gone, soon), "soon");
  assert.equal(pick(far, gone, old), "old");
  assert.equal(pick(gone, { ...soon, done: true }), undefined);
});

test("shelves are reused whatever the capitals, and calendar text is escaped", () => {
  assert.equal(matchShelf(" math  SKILLS ", ["Math skills"]), "Math skills");
  assert.equal(matchShelf("Cooking", ["Math skills"]), "Cooking");
  const file = calendarFile({ id: "1", title: "A, B; C", link: "", deadline: { date: "2026-12-27", quote: "x\ny" } });
  assert.match(file, /DTSTART;VALUE=DATE:20261227\r\nSUMMARY:Deadline: A\\, B\\; C\r\nDESCRIPTION:x\\ny\r\n/);
});

test("reminders come at 9 in the morning, a week before and the day before", () => {
  const item = { id: "1", title: "Chess & Go", link: "https://a.com/x", deadline: { date: "2027-01-05", quote: "by Jan 5" } };
  assert.deepEqual(calendarFile(item).match(/TRIGGER:.*/g), ["TRIGGER:-PT15H", "TRIGGER:-P6DT15H", "TRIGGER:PT9H"]);
  const google = (today, thing = item, thawing) => Object.fromEntries(new URL(googleLink(thing, today, thawing)).searchParams);
  assert.deepEqual(google("2026-12-25"), {
    action: "TEMPLATE", text: "Deadline 5 Jan: Chess & Go", dates: "20261229T090000/20261229T093000", details: "by Jan 5\nhttps://a.com/x", recur: "RRULE:FREQ=DAILY;INTERVAL=6;COUNT=2",
  });
  const late = google("2026-12-29"); // too late for the first one
  assert.equal(late.dates, "20270104T090000/20270104T093000");
  assert.equal(late.recur, undefined);
  assert.equal(google("2027-01-04").dates, "20270105T090000/20270105T093000"); // due tomorrow
  assert.equal(google("2026-12-25", { ...item, frozen: "2027-02-01", firstStep: "Play" }, true).text, "Back from the freezer: Chess & Go");
});

test("what another tab saved is taken in, and nothing here is lost", () => {
  const [same, changed, gone] = [{ id: "1", list: {} }, { id: "2", title: "Old", back: true }, { id: "3" }];
  const { list } = same;
  const items = refresh([same, changed, gone], [{ id: "1", list: {} }, { id: "2", title: "New" }, { id: "4" }]);
  assert.deepEqual(items, [{ id: "1", list: {} }, { id: "2", title: "New" }, { id: "4" }]);
  assert.ok(items[0] === same && same.list === list && items[1] === changed); // an open card still points at them
});

test("the freezer gives things back on the day, and never keeps one past its deadline", () => {
  const today = "2026-12-25";
  const frozen = (until, due) => ({ kind: "tool", saved: "2026-10-01", frozen: until, deadline: due ? { date: due } : null });
  const comesBack = (item) => { thaw([item], today); return Boolean(item.back) && !item.frozen; };
  assert.equal(comesBack(frozen("2026-12-26")), false);
  assert.equal(comesBack(frozen("2026-12-25")), true);
  assert.equal(comesBack(frozen("2026-12-01")), true); // the page wasn't opened on the day
  assert.equal(comesBack(frozen("2027-02-01", "2026-12-26")), true); // the deadline was moved closer
  assert.equal(comesBack(frozen("2027-02-01", "2026-12-28")), false);
  assert.equal(comesBack(frozen("2027-09-01", "2026-12-01")), false); // too late now, so it can wait for next year

  const old = frozen(today);
  assert.equal(thaw([old, { kind: "tool", saved: today }], today), true);
  assert.equal(stage(old, today), "fresh");
  assert.equal(thaw([old], today), false);
  assert.equal(latestThaw(frozen(null, "2027-01-01"), today), "2026-12-31");
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.match(calendarFile({ id: "1", title: "Chess", link: "", firstStep: "Play", frozen: "2027-01-05" }, true), /UID:1-freezer@[\s\S]*20270105[\s\S]*Back from the freezer: Chess[\s\S]*TRIGGER:PT9H/);
});

test("page text keeps what people see and drops code", () => {
  const text = pageText(`<title>Big &amp; Bold</title><meta property="og:description" content="It's on">
    <style>p{}</style><script>if (a<b) steal()</script><p>Due <b>Dec 27</b>, 2026</p><li>Free</li>
    <script>var x={"shortDescription":"Line \\"one\\"\\nLine two"}</script>`);
  assert.equal(text, `Big & Bold\nIt's on\nDue Dec 27, 2026\nFree\nLine "one"\nLine two`);
});

test("when TikTok sends its bot check, the app says so and doesn't ask again", async (t) => {
  const get = t.mock.method(https, "get", (url, options, done) => {
    const res = Object.assign(new PassThrough(), { statusCode: 200, headers: {} });
    done(res);
    res.end('{"slardarClient": "SlardarWAF"}');
    return new PassThrough();
  });
  await assert.rejects(readLink("https://www.tiktok.com/@a/video/1"), /too many. Try again in a few minutes/);
  assert.equal(get.mock.callCount(), 1);
});

test("a TikTok gives its caption, the words on the screen and its English subtitles", () => {
  const html = String.raw`{"desc":"my \"top\" picks","stickersOnItem":[{"stickerText":["#2 HMMT\n(Harvard [MIT])","#1 AMC"]},{"stickerText":[]}],
    "subtitleInfos":[{"LanguageCodeName":"vie-VN","Url":"https://a.com/v"},{"LanguageCodeName":"eng-US","Url":"https:\u002F\u002Fa.com\u002Fe"}]}`;
  assert.deepEqual(tiktokData(html), { caption: 'my "top" picks', screen: "#2 HMMT\n(Harvard [MIT])\n#1 AMC", subtitles: "https://a.com/e" });
  assert.deepEqual(tiktokData("<html>"), { caption: "", screen: "", subtitles: undefined });
});

test("links can't reach this computer or a private network", async () => {
  for (const link of ["http://127.0.0.1/", "http://2130706433/", "http://[::1]/", "http://localhost/", "http://example.com:8080/", "file:///etc/passwd", "http://169.254.169.254/latest"]) {
    await assert.rejects(readLink(link), /public website/, link);
  }
  await assert.rejects(readLink("https://www.instagram.com/reel/abc/"), /Instagram/);
});

const answer = {
  useful: true, title: "Winter Hack", fridge: "tech", shelf: "hackathons", kind: "event", summary: "s", facts: [], list: null,
  signup: null, end: { quote: "due Dec 27, 2026", date: "2026-12-27" }, first_step: "Sign up", practice: { question: "q", answer: "a" },
};
const kitchen = [{ name: "School", shelves: [] }, { name: "Tech", shelves: [{ name: "Hackathons", has: ["Mango Hacks"] }] }];
let app, base, reply, asked;

before(async () => {
  app = createApp({ messages: { parse: async (params) => ((asked = params), reply(params)) } });
  app.listen(0, "127.0.0.1");
  await once(app, "listening");
  base = `http://127.0.0.1:${app.address().port}`;
});
after(() => app.close());

async function sort(body, headers = {}, path = "/api/sort") {
  const res = await fetch(base + path, {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify({ today, fridges: kitchen, ...body }),
  });
  return { status: res.status, ...(await res.json()) };
}

test("text goes in, a checked item comes out", async () => {
  reply = () => ({ stop_reason: "end_turn", parsed_output: answer });
  const item = await sort({ text: "Winter Hack is due Dec 27, 2026" });
  assert.equal(item.status, 200);
  assert.equal(item.shelf, "Hackathons");
  assert.equal(item.fridge, "Tech");
  assert.ok(asked.messages[0].content[0].text.includes(JSON.stringify(kitchen)));
  assert.deepEqual(item.deadline, { date: "2026-12-27", quote: "due Dec 27, 2026", warning: "", kind: "end" });
  assert.equal(item.other, null);
  assert.equal(item.practice, null); // only skills get one
  assert.match((await sort({ text: "Winter Hack, date to be announced" })).deadline.warning, /couldn't find/);
});

test("your own names are used, and a shelf only counts in its own fridge", async () => {
  const fridges = [{ name: "Uni stuff", shelves: [{ name: "Build weekends", has: ["Mango Hacks"] }] }, { name: "Tech", shelves: [] }];
  const place = async (fridge, shelf) => {
    reply = () => ({ stop_reason: "end_turn", parsed_output: { ...answer, fridge, shelf } });
    const item = await sort({ text: "hello there", fridges });
    return `${item.fridge} / ${item.shelf}`;
  };
  assert.equal(await place("uni stuff", "build WEEKENDS"), "Uni stuff / Build weekends");
  assert.equal(await place("Tech", "build WEEKENDS"), "Tech / build WEEKENDS");
});

test("sign-up comes first, with the end date to switch to", async () => {
  const signup = { quote: "Dec 27", date: "2026-12-27" }, end = { quote: "Jan 2", date: "2027-01-02" };
  const dates = async (found) => {
    reply = () => ({ stop_reason: "end_turn", parsed_output: { ...answer, ...found } });
    const { deadline, other } = await sort({ text: "Starts Dec 27, submissions close Jan 2" });
    return [deadline, other].map((day) => day && `${day.kind} ${day.date}`);
  };
  assert.deepEqual(await dates({ signup, end }), ["signup 2026-12-27", "end 2027-01-02"]);
  assert.deepEqual(await dates({ signup, end: null }), ["signup 2026-12-27", null]);
  assert.deepEqual(await dates({ signup, end: signup }), ["end 2026-12-27", null]);
  assert.deepEqual(await dates({ signup: null, end: null }), [null, null]);
});

test("a list keeps each checked link and deadline, and counts down to the first one still open", async () => {
  const day = (quote, date) => ({ quote, date });
  const items = [{ name: "AMC", link: "maa.org/amc", deadline: null }, { name: "HMMT", link: null, deadline: day("Jan 9", "2027-01-09") }, { name: "ARML", link: "https://made-up.org", deadline: day("Jan 2", "2027-01-02") },
    { name: "Old one", link: null, deadline: day("Dec 1, 2026", "2026-12-01") }, { name: "Guess", link: null, deadline: day("Feb 3", "2027-02-03") }, { name: " ", link: null, deadline: null }];
  const list = { title: "Math competitions", find: "deadline", items };
  reply = () => ({ stop_reason: "end_turn", parsed_output: { ...answer, list } });
  const item = await sort({ text: "AMC (maa.org/amc), HMMT by Jan 9, ARML by Jan 2, Old one Dec 1, 2026, Guess" });
  assert.deepEqual(item.list.items.map(({ name, link, deadline }) => [name, link, deadline?.date, Boolean(deadline?.warning)]), [
    ["AMC", "https://maa.org/amc", undefined, false], ["HMMT", "", "2027-01-09", false], ["ARML", "", "2027-01-02", false], ["Old one", "", "2026-12-01", false], ["Guess", "", "2027-02-03", true],
  ]);
  assert.deepEqual([item.deadline.kind, item.deadline.date, item.deadline.name, item.other], ["signup", "2027-01-02", "ARML", null]);
  reply = () => ({ stop_reason: "end_turn", parsed_output: { ...answer, list: { ...list, items: items.slice(0, 1) } } });
  assert.equal((await sort({ text: "AMC" })).list, null); // one thing isn't a list
  const first = "https://www.instagram.com/p/x"; // the first link in pasted text can be in the list too
  reply = () => ({ stop_reason: "end_turn", parsed_output: { ...answer, list: { ...list, items: [{ ...items[0], link: first }, items[1]] } } });
  assert.equal((await sort({ text: `${first} and HMMT by Jan 9, both are great` })).list.items[0].link, first);
  const undated = { ...list, items: items.map((one) => ({ ...one, deadline: null })) };
  reply = () => ({ stop_reason: "end_turn", parsed_output: { ...answer, list: undated } });
  assert.equal((await sort({ text: "Winter Hack is due Dec 27, 2026" })).list, null); // one event and its tracks
  reply = () => ({ stop_reason: "end_turn", parsed_output: { ...answer, end: null, list: undated } });
  assert.equal((await sort({ text: "My favourite contests" })).list.items.length, 5);
});

test("a link has to be written in the text, and be a real web address", () => {
  const link = (link, source = link, fromImage = false) => checkLink(link, source, fromImage);
  assert.equal(link("github.com/a/b", "Code: GitHub.com/a/b."), "https://github.com/a/b");
  assert.equal(link("http://a.org/x"), "http://a.org/x");
  for (const bad of [null, "", "javascript:alert(1)", "https://javascript:alert(1)", "a/b", "not a link"]) assert.equal(link(bad, String(bad)), "", bad);
  assert.equal(link("https://github.com/a/b", "a video about a/b"), "");
  assert.equal(link("https://github.com/a/b", "", true), "https://github.com/a/b");
});

test("looking things up only trusts pages the search returned, and one failure doesn't lose the rest", async (t) => {
  t.mock.method(console, "error", () => {});
  const find = (body, ip) => sort({ about: "Top contests", want: "deadline", ...body }, { "x-forwarded-for": ip }, "/api/find");
  const page = "https://www.instagram.com/p/a"; // never opened, so this test stays offline
  const results = [{ type: "web_search_tool_result", content: [{ url: page }] }];
  const due = { quote: "by Jan 5, 2027", date: "2027-01-05" };
  const replies = {
    good: { content: results, parsed_output: { name: "Good One", page, deadline: due } },
    unopened: { content: results, parsed_output: { page: "https://www.instagram.com/p/other", deadline: due } },
    invented: { content: results, parsed_output: { page: "https://made-up.org", deadline: due } },
    passed: { content: results, parsed_output: { page, deadline: { quote: "Dec 1, 2026", date: "2026-12-01" } } },
    broken: { content: [{ type: "web_search_tool_result", content: { error_code: "unavailable" } }], parsed_output: { page: null, deadline: null } },
  };
  reply = ({ messages }) => ({ stop_reason: "end_turn", ...replies[Object.keys(replies).find((name) => messages[0].content.includes(`"${name}"`))] });
  const { found } = await find({ names: Object.keys(replies) }, "7.7.7.1");
  assert.deepEqual(found.map((one) => one && [one.link, one.deadline?.date]), [[page, "2027-01-05"], ["", undefined], ["", undefined], [page, undefined], null]);
  assert.match(found[0].deadline.warning, /couldn't open/);
  assert.equal(asked.tools[0].max_uses, 1);
  assert.deepEqual((await find({ names: ["good"], want: "link" }, "7.7.7.1")).found, [{ link: page, deadline: null, guess: null }]);
  assert.doesNotMatch(asked.messages[0].content, /best match/);
  assert.equal((await find({ names: ["good"], want: "names" }, "7.7.7.1")).found[0].guess, "Good One"); // only described, so it's a guess
  assert.match(asked.messages[0].content, /best match for the description "good"/);
  assert.equal((await find({ names: ["broken"] }, "7.7.7.1")).status, 502);
  for (const bad of [{ names: [] }, { names: Array(11).fill("a") }, { names: ["x".repeat(81)] }, { names: ["a"], want: "nothing" }, { names: ["a"], about: "" }, { names: ["a"], today: "soon" }]) {
    assert.equal((await find(bad, "7.7.7.1")).status, 400);
  }
  // Everyone shares 50 searches a day, and 8 are used above. Saving still works when they run out.
  const statuses = [];
  for (const count of [10, 10, 10, 10, 3, 2, 1]) statuses.push((await find({ names: Array(count).fill("good") }, `7.7.8.${count}`)).status);
  assert.deepEqual(statuses, [200, 200, 200, 200, 429, 200, 429]);
  assert.match((await find({ names: ["good"] }, "7.7.9.9")).error, /web searches left/);
  reply = () => ({ stop_reason: "end_turn", parsed_output: answer });
  assert.equal((await sort({ text: "hello there" }, { "x-forwarded-for": "7.7.8.10" })).status, 200);
});

test("a caption still works when its link can't be read, but a bare link explains why", async () => {
  reply = () => ({ stop_reason: "end_turn", parsed_output: answer });
  const link = "https://www.instagram.com/reel/abc/";
  assert.equal((await sort({ text: `${link} Winter Hack is due Dec 27, 2026` })).link, link);
  const bare = await sort({ text: link });
  assert.equal(bare.status, 422);
  assert.match(bare.error, /screenshot/);
});

test("pictures and video moments are passed on, and bad input is refused", async () => {
  const picture = { type: "image/jpeg", data: "aGk=" };
  reply = () => ({ stop_reason: "end_turn", parsed_output: answer });
  assert.match((await sort({ images: [picture] })).deadline.warning, /picture/);
  assert.deepEqual(asked.messages[0].content.map((part) => part.type), ["image", "text"]);
  assert.doesNotMatch(asked.messages[0].content.at(-1).text, /one video/);
  assert.equal((await sort({ text: "https://www.instagram.com/reel/abc/", images: Array(8).fill(picture) })).status, 200); // a saved reel is enough without its page
  assert.equal(asked.messages[0].content.length, 9);
  assert.match(asked.messages[0].content.at(-1).text, /moments from one video/);
  for (const bad of [{ text: " " }, { text: "x".repeat(20_001) }, { text: "hi", today: "soon" }, { text: "hi", fridges: [] }, { text: "hi", fridges: ["AI"] }, { text: "hi", fridges: Array(7).fill(kitchen[0]) }, { text: "hi", fridges: [{ name: "AI", shelves: [{ name: "x" }] }] }, { text: "hi", fridges: [{ name: "AI", shelves: [{ name: "x", has: ["t".repeat(81)] }] }] }, { images: [{ type: "text/html", data: "aGk=" }] }, { images: [{ type: "image/png" }] }, { images: [null] }, { images: picture }, { images: Array(9).fill(picture) }]) {
    assert.equal((await sort(bad)).status, 400);
  }
  assert.equal((await fetch(`${base}/api/sort`, { method: "POST", body: "{}" })).status, 415);
  assert.equal((await fetch(`${base}/.env`)).status, 404);
  for (const path of ["/", "/rules.js", "/kitchen.js", "/kitchen.css", "/marble.webp"]) assert.equal((await fetch(base + path)).status, 200, path);
  assert.equal((await fetch(`${base}/server.js`)).status, 404);
});

test("refusals, junk pages and AI errors give a message, not a broken item", async (t) => {
  t.mock.method(console, "error", () => {});
  reply = () => ({ stop_reason: "refusal", parsed_output: null });
  assert.equal((await sort({ text: "hello there" })).status, 502);
  reply = () => { throw new Error("offline"); };
  assert.equal((await sort({ text: "hello there" })).status, 502);
  reply = () => { throw new Error("You have reached your specified API usage limits."); };
  assert.match((await sort({ text: "hello there" })).error, /budget/);
  reply = () => ({ stop_reason: "end_turn", parsed_output: { ...answer, useful: false } });
  assert.equal((await sort({ text: "hello there" })).status, 422);
});

test("one visitor can't use up the day, and the total caps the bill", async () => {
  reply = () => ({ stop_reason: "end_turn", parsed_output: answer });
  const from = (ip) => sort({ text: "hello there" }, { "x-forwarded-for": ip });
  const statuses = [];
  for (let i = 0; i < 31; i++) statuses.push((await from("9.9.9.9")).status);
  assert.deepEqual([statuses[29], statuses[30]], [200, 429]);
  const others = [];
  for (let i = 0; i < 300; i++) others.push(await from(`8.8.${i}.1`));
  assert.ok(others.some((r) => r.status === 200) && others.some((r) => r.status === 429));
});

test("the fridge always fits on one screen, and nothing in it gets lost", () => {
  const kinds = ["event", "tool", "skill"];
  const topicsOf = (...counts) => counts.map((count, t) => [`Topic ${t}`, Array.from({ length: count }, (_, i) => ({ id: `${t}-${i}`, kind: kinds[t % 3] }))]);
  for (const [room, width] of [[662, 495], [625, 351], [500, 346], [831, 740], [290, 300]]) {
    for (const counts of [[], [1], [2, 1, 1], [40], [7, 2, 2], [1, 9, 1, 1], Array(6).fill(3), Array(13).fill(2), Array(80).fill(4)]) {
      const topics = topicsOf(...counts);
      const { bay, unit, shelves } = arrange(topics, room, width);
      const cells = shelves.flat();
      const shownOf = (list) => list.flatMap((cell) => cell.shown.flat());
      assert.ok(bay * shelves.length <= room + 0.01 && bay >= 140 && unit * 17.4 < bay * 0.7, `${counts.length} topics in ${room}`);
      for (const shelf of shelves) {
        assert.ok(shelf.reduce((sum, cell) => sum + cell.slots, 0) * SLOT * unit <= width + 0.01);
        assert.ok(shelf.every((cell) => cell.shown.length <= cell.slots));
      }
      assert.deepEqual(new Set(cells.flatMap((cell) => cell.all)), new Set(topics.flatMap(([, items]) => items)));
      for (const { name, all, hidden } of cells) {
        if (name) assert.equal(shownOf(cells.filter((cell) => cell.all === all)).length + hidden, all.length);
      }
      assert.equal(new Set(shownOf(cells)).size, shownOf(cells).length);
      if (topics.length) assert.equal(cells[0].shown[0][0].id, "0-0");
    }
  }
});

test("only boxes stand two high, and shelves stay tall while everything fits", () => {
  const items = (kind, count) => Array.from({ length: count }, () => ({ kind }));
  const { shelves } = arrange([["Repos", items("tool", 5)], ["Contests", items("event", 2)], ["Skills", items("skill", 2)], ["Notes", items("other", 1)]], 700, 500);
  assert.equal(shelves.length, 3);
  assert.deepEqual(shelves[0][0].shown.map((place) => place.length), [2, 2, 1]);
  assert.deepEqual(shelves[1][0].shown.map((place) => place.length), [1, 1]);
});

test("things only go in a fridge the student has", () => {
  const fridges = ["School", "AI", "Tech"];
  assert.deepEqual(["tech", " AI ", "Cooking", ""].map((name) => matchFridge(name, fridges)), ["Tech", "AI", "School", "School"]);
});

test("the page's own script has no syntax errors", () => {
  const script = readFileSync(new URL("index.html", import.meta.url), "utf8").match(/<script type="module">([\s\S]*)<\/script>/)[1];
  new Function(`return async () => {${script.replace(/^import .*$/gm, "")}}`);
});
