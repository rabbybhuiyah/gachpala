/**
 * যত্নের হিসাবের নমুনা পরীক্ষা: দেরি, আজ, আজ পানি পেয়েছে (৫ দিনের বিরতি), কখনো পানি পায়নি।
 * চালাতে: npm run verify:care
 */
const assert = require('assert');
const path = require('path');
const base = path.resolve(process.argv[2]);
const { buildCareState, upcomingLabel, withWateredNow, todayTaskLabel } = require(base + '/careState.js');
const { displayNames, isMalformedFragment } = require(base + '/plantNames.js');
const { todayLocal, addDays, dayDifference, toLocalDate } = require(base + '/localDate.js');

// "আজ" = রবিবার, ৬ ডিসেম্বর ২০২৬, দুপুর (Asia/Dhaka)
const NOW = new Date(2026, 11, 6, 13, 0, 0).getTime();
const at = (y, m, d, h = 9) => new Date(y, m - 1, d, h, 0, 0).getTime();
const today = todayLocal(NOW);
assert.strictEqual(today, '2026-12-06');

const plant = (o) => ({ nickname: '', scientificName: '', imageUri: 'x', reminderEnabled: true, isCutFlower: false, ...o });
let plants = [
  // দেরি: ১ ডিসেম্বর পানি, প্রতি ৩ দিন → ৪ ডিসেম্বর ছিল → ২ দিন দেরি
  plant({ id: 1, commonNameBn: 'জবা ফুল', nickname: 'বারান্দার জবা', scientificName: 'Hibiscus rosa-sinensis', wateringIntervalDays: 3, lastWateredAt: at(2026, 12, 1) }),
  // আজ: ৪ ডিসেম্বর পানি, প্রতি ২ দিন → আজ
  plant({ id: 2, commonNameBn: 'টিউলিপ গাছ', nickname: 'ITul', scientificName: 'Liriodendron tulipifera', wateringIntervalDays: 2, lastWateredAt: at(2026, 12, 4) }),
  // আজ পানি পেয়েছে, প্রতি ৫ দিন → ১১ ডিসেম্বর শুক্রবার
  plant({ id: 3, commonNameBn: 'টিউলিপ ফুল', nickname: 'টিউলিপ ফুল', wateringIntervalDays: 5, lastWateredAt: at(2026, 12, 6, 8) }),
  // কখনো পানি দেওয়া হয়নি → আজ
  plant({ id: 4, commonNameBn: 'মানিপ্ল্যান্ট', wateringIntervalDays: 7, lastWateredAt: null, reminderEnabled: false }),
];

let s = buildCareState(plants, today);
const byId = Object.fromEntries(s.entries.map((e) => [e.id, e]));
assert.strictEqual(byId[1].diffDays, -2);
assert.strictEqual(byId[2].diffDays, 0);
assert.strictEqual(byId[3].diffDays, 5);
assert.strictEqual(byId[3].nextWateringDate, '2026-12-11');
assert.strictEqual(byId[4].diffDays, 0);
assert.deepStrictEqual(s.summary, { totalPlants: 4, wateredToday: 1, upcomingReminders: 1 });

assert.deepStrictEqual(new Set(s.todayTasks.map((e) => e.id)), new Set([1, 2, 4]));
assert.strictEqual(s.todayTasks[0].id, 1, 'overdue first');
assert.deepStrictEqual(s.upcoming.map((e) => e.id), [3]);
assert.strictEqual(upcomingLabel(byId[3]), '৫ দিন পর পানি দিন • শুক্রবার');
console.log('before:', JSON.stringify(s.summary), 'today:', s.todayTasks.map((e) => `${e.titleBn}(${todayTaskLabel(e)})`).join(', '));
console.log('  upcoming:', s.upcoming.map((e) => `${e.titleBn}: ${upcomingLabel(e)}`).join(' | '));

// নাম: "ITul" বাদ, পুনরাবৃত্তি বাদ
assert.deepStrictEqual(displayNames(plants[1]), { titleBn: 'টিউলিপ গাছ', subtitleBn: 'Liriodendron tulipifera' });
assert.deepStrictEqual(displayNames(plants[2]), { titleBn: 'টিউলিপ ফুল', subtitleBn: null });
assert.deepStrictEqual(displayNames(plants[0]), { titleBn: 'জবা ফুল', subtitleBn: 'বারান্দার জবা' });
assert.ok(isMalformedFragment('ITul'));
assert.ok(!isMalformedFragment('Tulipa gesneriana'));

// "পানি দিয়েছি": দেরির গাছটি (প্রতি ৩ দিন) → আসন্ন, ৩ দিন পর বুধবার
plants = withWateredNow(plants, 1, NOW);
s = buildCareState(plants, today);
assert.deepStrictEqual(s.summary, { totalPlants: 4, wateredToday: 2, upcomingReminders: 2 });
assert.ok(!s.todayTasks.some((e) => e.id === 1));
const moved = s.upcoming.find((e) => e.id === 1);
assert.strictEqual(upcomingLabel(moved), '৩ দিন পর পানি দিন • বুধবার');
assert.deepStrictEqual(s.upcoming.map((e) => e.id), [1, 3]);
console.log('after marking জবা:', JSON.stringify(s.summary), 'upcoming:', s.upcoming.map((e) => `${e.titleBn}: ${upcomingLabel(e)}`).join(' | '));

// সব গাছে পানি দিলে আজকের কাজ খালি
for (const id of [2, 4]) plants = withWateredNow(plants, id, NOW);
s = buildCareState(plants, today);
assert.strictEqual(s.todayTasks.length, 0);
assert.strictEqual(s.summary.wateredToday, 4);
// রিমাইন্ডার বন্ধ গাছ (৪) আসন্ন রিমাইন্ডারে গোনা হয় না
assert.strictEqual(s.summary.upcomingReminders, 3);

// কাটা ফুল: ৫ দিনের বিরতি → ২ দিন
s = buildCareState([{ ...plants[2], isCutFlower: true }], today);
assert.strictEqual(s.entries[0].wateringIntervalDays, 2);
assert.strictEqual(upcomingLabel(s.entries[0]), '২ দিন পর পানি দিন • মঙ্গলবার');

// তারিখের প্রান্ত: মাস/বছর পার, রাত ১১:৫৯ এর পানি একই দিনে
assert.strictEqual(addDays('2026-12-30', 5), '2027-01-04');
assert.strictEqual(dayDifference('2027-03-01', '2027-02-27'), 2);
assert.strictEqual(toLocalDate(new Date(2026, 11, 6, 23, 59)), '2026-12-06');
console.log('ALL CARE-STATE CHECKS PASSED (TZ=' + Intl.DateTimeFormat().resolvedOptions().timeZone + ')');
