// Alternate portraits and windups share a single identity. Combat still
// targets the original enemy so its ward, statistics and rewards never reset.
const FORMS = Object.freeze({
  king: "solarFalcon",
  tideKeeper: "abyssEye",
  eclipsePriest: "inkJaguar",
  dealer: "redCourt",
  wingBull: "riverLion",
  tigerMarshal: "tigerCart",
  breaker: "moonWhale",
  regent: "orrery",
});

export function awakenedForm(id, phase = 1) {
  return phase >= 3 && Object.hasOwn(FORMS, id) ? FORMS[id] : null;
}
