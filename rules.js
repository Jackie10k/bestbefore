// The decisions that code makes, not the AI. Used by both the server and the page.
// All dates are "YYYY-MM-DD" text.

const DAY = 86_400_000;
const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];

// How many days something without a deadline stays fresh.
const SHELF_LIFE = { event: 14, skill: 14, tool: 45, other: 45 };

export function isDate(text) {
  if (!/^\d{4}-\d\d-\d\d$/.test(text)) return false;
  const date = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(text);
}

export const daysBetween = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / DAY);

const tidy = (text) => text.toLowerCase().replace(/\s+/g, " ").trim();

// Returns a warning when the words don't clearly say this date, or "" when they do.
function doubt(date, quote, today) {
  const words = tidy(quote);
  if (words.includes(date)) return "";
  const [year, month, day] = date.split("-").map(Number);
  const numbers = (words.match(/\d+/g) ?? []).map(Number);
  const years = numbers.filter((n) => n >= 2000 && n < 2100);
  const wrong = "The words I found don't match this date.";

  if (!numbers.includes(day)) return wrong;
  if (years.length ? !years.includes(year) : daysBetween(today, date) < 0 || daysBetween(today, date) > 365) return wrong;

  const name = MONTHS[month - 1];
  const named = new RegExp(`\\b(${name}|${name.slice(0, 3)}|${month === 9 ? "sept|" : ""}(tháng|thg) ?0?${month})\\b`);
  if (named.test(words)) return "";
  if (!numbers.includes(month)) return wrong;
  return day > 12 || day === month ? "" : "This could be day/month or month/day.";
}

// The AI has to quote the words it took a deadline from. Code checks that quote against the real text.
export function checkDeadline(deadline, source, today, fromImage) {
  if (!deadline || !isDate(deadline.date)) return null;
  const { date, quote } = deadline;
  let warning = doubt(date, quote, today);
  if (!quote.trim() || !tidy(source).includes(tidy(quote))) {
    warning = fromImage ? "I read this from a picture or video." : "I couldn't find this date in the text.";
  }
  return { date, quote, warning };
}

// A list counts down to its first deadline that hasn't passed.
export function firstDeadline(items, today) {
  const next = items.filter(({ deadline }) => deadline?.date >= today).sort((a, b) => a.deadline.date.localeCompare(b.deadline.date))[0];
  return next ? { ...next.deadline, kind: "signup", name: next.name } : null;
}

// The AI could make a link up, so it only counts when the text has it. One read from a picture can't be checked like that.
export function checkLink(link, source, fromImage) {
  const address = (link ?? "").trim().replace(/^https?:\/\//i, "");
  if (!address || !(fromImage || source.toLowerCase().includes(address.toLowerCase()))) return "";
  const url = `${/^http:/i.test(link.trim()) ? "http" : "https"}://${address}`;
  return URL.canParse(url) && new URL(url).hostname.includes(".") ? new URL(url).href : "";
}

// More fridges than this would be too small to read, mostly on phones.
export const MAX_FRIDGES = 6;

// Only fridges the student has can be used, whatever the AI or an old save says.
export const matchFridge = (name, fridges) => fridges.find((fridge) => fridge.toLowerCase() === tidy(name)) ?? fridges[0];

export function matchShelf(name, shelves) {
  const clean = name.replace(/\s+/g, " ").trim().slice(0, 30) || "Other";
  return shelves.find((shelf) => shelf.toLowerCase() === clean.toLowerCase()) ?? clean;
}

// shortcut: deadlines count whole days, so the exact hour and time zone are only shown as quoted; store a time if that matters
export function daysLeft(item, today) {
  if (item.deadline) return daysBetween(today, item.deadline.date);
  return Math.max(0, SHELF_LIFE[item.kind] - daysBetween(item.saved, today));
}

export function stage(item, today) {
  const days = daysLeft(item, today);
  if (days < 0) return "off";
  if (days <= 3) return "mouldy";
  return days <= 7 ? "turning" : "fresh";
}

// Real deadlines get a week's head start over things that are only getting old.
export function eatFirst(items, today) {
  const rank = (item) => daysLeft(item, today) - (item.deadline ? 7 : 0);
  return items.filter((item) => !item.done && daysLeft(item, today) >= 0).sort((a, b) => rank(a) - rank(b))[0];
}

// The freezer keeps something out of the way until the day it should come back.
export const addDays = (date, days) => new Date(Date.parse(date) + days * DAY).toISOString().slice(0, 10);

// The last day it can come back: the day before its deadline. There's no limit without a deadline, or once that has passed.
export const latestThaw = (item, today) => (item.deadline && daysLeft(item, today) >= 0 ? addDays(item.deadline.date, -1) : "9999-12-31");

// Takes in what another tab saved. Things that are still here stay the same objects, because an open card or a web search points at them.
export function refresh(items, saved) {
  const here = new Map(items.map((item) => [item.id, item]));
  return saved.map((item) => {
    const old = here.get(item.id);
    if (!old) return item;
    if (JSON.stringify(old) === JSON.stringify(item)) return old;
    for (const key in old) delete old[key];
    return Object.assign(old, item);
  });
}

// Takes out whatever is ready, or due by tomorrow. Frozen things don't get older, so they come back fresh. Says whether anything changed.
export function thaw(items, today) {
  const ready = items.filter((item) => item.frozen && (item.frozen <= today || latestThaw(item, today) <= today));
  for (const item of ready) Object.assign(item, { frozen: null, back: true, saved: today });
  return ready.length > 0;
}

// A closed website can't remind anyone, so the student's own calendar does it, at 9 in the morning.
// `thawing` makes a reminder for the day it leaves the freezer, not for its deadline.
const about = (item, thawing) => (thawing ? { date: item.frozen, quote: item.firstStep } : item.deadline);

// The day before, a week before, and on the day. Outlook only keeps the first one.
const ALARMS = ["-PT15H", "-P6DT15H", "PT9H"];

export function calendarFile(item, thawing = false) {
  const { date, quote } = about(item, thawing);
  const safe = (text) => text.replace(/[\\;,]/g, "\\$&").replace(/\r?\n/g, "\\n");
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//bestbefore//EN",
    "BEGIN:VEVENT",
    `UID:${item.id}${thawing ? "-freezer" : ""}@best-before`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, "")}`,
    `DTSTART;VALUE=DATE:${date.replaceAll("-", "")}`,
    `SUMMARY:${safe(`${thawing ? "Back from the freezer" : "Deadline"}: ${item.title}`)}`,
    `DESCRIPTION:${safe([quote, item.link].filter(Boolean).join("\n"))}`,
    ...(thawing ? ["PT9H"] : ALARMS).flatMap((at) => ["BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${safe(item.title)}`, `TRIGGER:${at}`, "END:VALARM"]),
    "END:VEVENT",
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}

// Google Calendar can drop the alarms in a file, so there the entry itself is at 9 in the morning: a week before and the day before.
export function googleLink(item, today, thawing = false) {
  const { date, quote } = about(item, thawing);
  const week = addDays(date, -7), before = addDays(date, -1);
  const day = thawing ? date : [week, before].find((early) => early > today) ?? date;
  const at = day.replaceAll("-", "");
  const due = new Date(date).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
  return `https://calendar.google.com/calendar/render?${new URLSearchParams({
    action: "TEMPLATE",
    text: `${thawing ? "Back from the freezer" : `Deadline ${due}`}: ${item.title}`,
    dates: `${at}T090000/${at}T093000`,
    details: [quote, item.link].filter(Boolean).join("\n").slice(0, 600),
    ...(day === week && !thawing && { recur: "RRULE:FREQ=DAILY;INTERVAL=6;COUNT=2" }),
  })}`;
}

// Food is measured in units. The tallest is 17.4 units, and the widest, with its gap, takes up SLOT.
export const SLOT = 15.8;
const isBox = (item) => item.kind !== "event" && item.kind !== "skill";

// Boxes are low, so they stand two high. Everything else gets a place of its own.
function stack(items) {
  const places = [];
  for (const item of items) {
    const last = places.at(-1);
    if (isBox(item) && last?.length === 1 && isBox(last[0])) last.push(item);
    else places.push([item]);
  }
  return places;
}

// Shares the shelves out so the whole fridge fits on one screen, however much is in it.
// `topics` is [[name, items], …] with the most urgent first. Whatever doesn't fit is counted in `hidden` and is still in `all`.
export function arrange(topics, room, width) {
  const most = Math.max(2, Math.floor(room / 150)); // shorter shelves would make the labels unreadable
  for (let rows = Math.min(3, most); ; rows++) {
    const layout = lay(topics, rows, room / rows, width);
    if (rows === most || layout.shelves.flat().every((cell) => !cell.hidden)) return layout;
  }
}

function lay(topics, rows, bay, width) {
  const unit = Math.min(bay / 25.66, width / SLOT / (width < 420 ? 3 : 4));
  const fits = Math.floor(width / (SLOT * unit) + 1e-6);
  const cell = (name, all, places, from, slots) => ({ name: from ? "" : name, all, shown: places.slice(from, from + slots), slots, hidden: 0 });
  const count = (places) => places.reduce((sum, place) => sum + place.length, 0);
  const shelves = [];

  if (topics.length <= rows) {
    // Every topic gets a shelf, and spare shelves go to whichever topic has the most hidden.
    const share = topics.map(() => 1);
    const stacks = topics.map(([, items]) => stack(items));
    const hidden = (i) => count(stacks[i].slice(share[i] * fits));
    for (let spare = rows - topics.length; spare > 0 && topics.length; spare--) {
      const fullest = [...topics.keys()].reduce((a, b) => (hidden(b) > hidden(a) ? b : a));
      if (hidden(fullest)) share[fullest]++;
    }
    topics.forEach(([name, all], i) => {
      for (let part = 0; part < share[i]; part++) shelves.push([cell(name, all, stacks[i], part * fits, fits)]);
      shelves.at(-share[i])[0].hidden = hidden(i);
    });
  } else {
    // Topics share shelves. If there still isn't room, the last place holds all the other topics together.
    const places = rows * fits;
    const kept = topics.length <= places ? [...topics]
      : [...topics.slice(0, places - 1), ["The rest", topics.slice(places - 1).flatMap(([, items]) => items)]];
    const total = kept.length;
    for (let n = 0; n < rows; n++) {
      const here = kept.splice(0, Math.floor((total + n) / rows));
      shelves.push(here.map(([name, all], i) => {
        const slots = Math.floor((fits + here.length - 1 - i) / here.length);
        const stacked = stack(all);
        return { ...cell(name, all, stacked, 0, slots), hidden: count(stacked.slice(slots)) };
      }));
    }
  }
  while (shelves.length < rows) shelves.push([]);
  return { bay, unit, shelves };
}
