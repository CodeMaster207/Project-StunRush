// All tunable rules live here. Values come from Drafts/Project StunRush.drawio
// unless marked "ASSUMED" (the blueprint leaves them open).
export const CONFIG = {
  COLS: 7,
  ROWS: 8,

  TURN_SECONDS: 10,          // "Time: 10s"
  FLAG_MOVE_EVERY: 6,        // "The flag will change the position after 6 moves"

  PLAYER_VISION_RADIUS: 1,   // ASSUMED: players see their own 3x3 neighbourhood
  TANK_RANGE: 2,             // "deployed 2 Taxicab boxes from the player's location"
  TANK_VISION_RADIUS: 1,     // ASSUMED: tank "automatically grants visibility"
  SCOUT_VISION_RADIUS: 1,    // "3x3 square box with the scout at the center"

  // ASSUMED: how many of the owner's turns a deployed helper lasts
  // (counting the turn it was placed on). The blueprint does not say.
  TANK_TURNS: 2,
  SCOUT_TURNS: 3,
};

// Wall shapes taken from the palette in the blueprint (yellow L, purple bar).
// Cells are [dx, dy] offsets from the shape's top-left corner.
export const WALL_SHAPES = {
  L: [[0, 0], [1, 0], [2, 0], [2, 1]],
  I: [[0, 0], [1, 0], [2, 0], [3, 0]],
};
