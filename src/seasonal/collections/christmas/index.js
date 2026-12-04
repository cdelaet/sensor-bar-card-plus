import { isDateWithin } from '../../calendar.js';
import { CHRISTMAS_SVG } from './assets-data.js';

/**
 * The first seasonal collection: Christmas.
 *
 * Derived from the approved private artwork collection v1.0 (20 SVGs, 89,106
 * bytes), including its viewBox, size and suspension-anchor metadata.
 * Calendar dates are annual and evaluated in the frontend's local time zone.
 */
export const CHRISTMAS_CALENDAR = Object.freeze({ month: 11, days: Object.freeze([24, 25, 26]) });

export function isChristmasActive(date = new Date()) {
  return isDateWithin(date, CHRISTMAS_CALENDAR);
}

const ASSET_DEFINITIONS = [
  { id: 'santa-hat', label: 'Santa hat', family: 'peek', role: 'corner', aspect: 1, minWidth: 20, maxWidth: 56, minCardWidth: 84, minCardHeight: 64 },
  { id: 'santa-face', label: 'Santa Claus', family: 'peek', role: 'corner', aspect: 1, minWidth: 22, maxWidth: 58, minCardWidth: 92, minCardHeight: 68 },
  { id: 'snowflake', label: 'Detailed snowflake', family: 'fall', role: 'snow', aspect: 1, minWidth: 14, maxWidth: 38, minCardWidth: 64, minCardHeight: 52 },
  { id: 'snowflake-micro', label: 'Micro snowflake', family: 'fall', role: 'snow', aspect: 1, minWidth: 10, maxWidth: 22, minCardWidth: 44, minCardHeight: 36 },
  { id: 'reindeer', label: 'Reindeer', family: 'travel', role: 'reindeer', aspect: 1.5, minWidth: 36, maxWidth: 92, minCardWidth: 120, minCardHeight: 64 },
  { id: 'sleigh', label: 'Sleigh with presents', family: 'travel', role: 'sleigh', aspect: 1.5, minWidth: 48, maxWidth: 112, minCardWidth: 150, minCardHeight: 64 },
  { id: 'sleigh-santa', label: 'Sleigh with Santa', family: 'travel', role: 'sleigh', aspect: 1.5, minWidth: 48, maxWidth: 112, minCardWidth: 150, minCardHeight: 64 },
  { id: 'bauble-ruby', label: 'Ruby bauble', family: 'swing', role: 'top', aspect: 1, minWidth: 16, maxWidth: 48, minCardWidth: 64, minCardHeight: 52, anchorY: 3 / 64 },
  { id: 'bauble-emerald', label: 'Emerald bauble', family: 'swing', role: 'top', aspect: 1, minWidth: 16, maxWidth: 48, minCardWidth: 64, minCardHeight: 52, anchorY: 3 / 64 },
  { id: 'bauble-violet', label: 'Violet bauble', family: 'swing', role: 'top', aspect: 1, minWidth: 16, maxWidth: 48, minCardWidth: 64, minCardHeight: 52, anchorY: 3 / 64 },
  { id: 'bell', label: 'Christmas bell', family: 'swing', role: 'top', aspect: 1, minWidth: 16, maxWidth: 48, minCardWidth: 64, minCardHeight: 52, anchorY: 3 / 64 },
  { id: 'candy-cane', label: 'Candy cane', family: 'swing', role: 'top', aspect: 1, minWidth: 16, maxWidth: 48, minCardWidth: 64, minCardHeight: 52, anchorY: 28 / 64, anchorX: 36 / 64, topOffset: 0 },
  { id: 'tree', label: 'Detailed Christmas tree', family: 'pop', role: 'bottom', aspect: 1, minWidth: 32, maxWidth: 104, minCardWidth: 72, minCardHeight: 64, baseY: 58 / 64 },
  { id: 'tree-micro', label: 'Micro Christmas tree', family: 'pop', role: 'bottom', aspect: 1, minWidth: 26, maxWidth: 58, minCardWidth: 48, minCardHeight: 40, baseY: 57 / 64 },
  { id: 'present-red', label: 'Red/gold present', family: 'pop', role: 'bottom', aspect: 1, minWidth: 18, maxWidth: 56, minCardWidth: 60, minCardHeight: 48, baseY: 55 / 64 },
  { id: 'present-green', label: 'Green/champagne present', family: 'pop', role: 'bottom', aspect: 1, minWidth: 18, maxWidth: 56, minCardWidth: 60, minCardHeight: 48, baseY: 55 / 64 },
  { id: 'snowman', label: 'Snowman', family: 'pop', role: 'bottom', aspect: 1, minWidth: 20, maxWidth: 58, minCardWidth: 64, minCardHeight: 54, baseY: 60 / 64 },
  { id: 'ho-ho-ho', label: 'Ho ho ho! lettering', family: 'pop', role: 'pop', aspect: 2.5, minWidth: 88, maxWidth: 160, minCardWidth: 190, minCardHeight: 64 },
  { id: 'sparkle-cluster', label: 'Sparkle cluster', family: 'twinkle', role: 'sparkle', aspect: 1, minWidth: 14, maxWidth: 52, minCardWidth: 40, minCardHeight: 32 },
  { id: 'sparkle-gold', label: 'Single golden sparkle', family: 'twinkle', role: 'sparkle', aspect: 1, minWidth: 12, maxWidth: 34, minCardWidth: 36, minCardHeight: 28 },
  { id: 'sparkle-ice', label: 'Single icy sparkle', family: 'twinkle', role: 'sparkle', aspect: 1, minWidth: 12, maxWidth: 34, minCardWidth: 36, minCardHeight: 28 },
];

export const CHRISTMAS_ASSETS = Object.freeze(ASSET_DEFINITIONS.map(definition => Object.freeze({
  ...definition,
  svg: CHRISTMAS_SVG[definition.id],
})));

export const CHRISTMAS_COLLECTION = Object.freeze({
  id: 'christmas',
  name: 'Christmas',
  occasion: 'christmas',
  calendar: CHRISTMAS_CALENDAR,
  isActive: isChristmasActive,
  assets: CHRISTMAS_ASSETS,
  /** Extra illustrations for families that place a small group of pieces. */
  familyCounts: Object.freeze({
    fall: Object.freeze({ min: 1, max: 3 }),
    twinkle: Object.freeze({ min: 2, max: 4 }),
  }),
});
