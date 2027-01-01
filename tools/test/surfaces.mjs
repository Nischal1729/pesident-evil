/**
 * The same look at every kind of surface, near (1-3 m) and at middle distance: for judging materials side by side before and after a change.
 *   [ONLY=road,brick] [TOD=0.1] node tools/test/run.mjs tools/test/surfaces.mjs --size 1280x720 --out media/surf/before
 * A view: [name, x, floor y, z, yaw (0 = south, π/2 = east), pitch, fov, hour of its own].
 */
export const VIEWS = [
  ['01_gate_road', 128, 3.2, -126.5, -1.5, -0.3], ['02_gate_kerb', 88, 0, -123, 3.5, -0.35], ['03_gate_sandbags', 153.5, 3.2, -140.5, 2.06, -0.14], ['04_gate_ramp_wall', 104.5, 3.2, -138.5, 5.3, -0.1],
  ['05_ramp_pavers', 82, 5.4, -134.5, -1.4, -0.35], ['06_plaza_pillar', 58.5, 1.92, -103.5, 2.95, -0.1], ['07_walk_pavers', 92.5, 0, -40, 0.3, -0.32], ['08_gjb_steps', 92.5, 4.3, -22.5, 4.79, -0.14],
  ['09_gjb_stone', 94.5, 8.25, 10.5, 4.09, -0.05], ['10_quad_pillar', 54.5, 6, -81.5, 1.82, -0.1], ['11_quad_floor', 26, 6, -40, 2.4, -0.3], ['12_quad_wall', 56.5, 6, -42.5, 1.35, -0.1],
  ['13_plaza_yellow', 46.5, 6, -102.5, 2.23, -0.1], ['14_food_hall', 65.5, 1.66, -61.5, 0.8, -0.05], ['15_food_brick', 80.5, 1.66, -74.5, 4.18, -0.1], ['16_hall_tree', 35.5, -5.2, -89.5, 2.76, 0.05],
  ['17_sports', 28.5, -6, -62.5, 0.1, -0.2], ['18_gatehouse', 161.5, 3.25, -116.5, 3.54, -0.1], ['19_be_stone', -9.5, 0.2, -183.5, 3.3, 0.02], ['20_be_hall', -25.5, 0.45, -171.5, 1.72, -0.25],
  ['21_be_class', -30.5, 8.82, -195.5, 1.19, -0.15], ['22_be_wall', -21.5, 4.25, -152.5, 4.15, 0], ['23_be_corridor', -14.5, 8.82, -181.5, 4.94, -0.05], ['24_mrd_out', 62.5, 0, -176.5, 3.66, 0],
  ['25_mrd_floor', 51.5, 6.2, -162.5, 4.76, -0.1], ['26_mrd_wall', 42.5, 10.2, -171.5, 2.38, -0.05], ['27_mrd_entrance', 67.5, 1.8, -156.5, 5.79, -0.1], ['28_mrd_stair', 41.5, 1.8, -151.5, 5.34, 0],
  ['29_audi', 12.5, 2.8, -178.5, 3.6, -0.1], ['30_fblock', 110.5, 0, 43.5, 3.22, 0], ['31_hostel', 70.5, 0, 98.5, 0.1, -0.05], ['32_oat', 2.5, 0, -126.5, 0.54, -0.15],
  ['33_oat_wall', 18.5, 1.8, -135.5, 4.6, -0.1], ['34_parking', 140.5, 0, -16.5, 4, -0.1], ['35_parking_wall', 121.7, 4.3, -87.5, 6.07, -0.1], ['36_lawn', 94.5, 0, -63.5, 0.6, -0.25],
  ['37_planters', 103.5, 0, 25.5, 3.35, -0.1], ['38_back_road', -83.5, 0, -97.5, 1.3, -0.2], ['39_stone_wall', -61.5, 0, -194.5, 5.54, -0.05], ['40_sheet_fence', -37.5, 0, -31.5, 1.29, -0.05],
  ['41_bus', -9.5, 0.2, -183.5, 2.59, -0.05], ['42_auto', 181.5, 3.2, -141.5, 3.38, -0.12], ['43_car', 68.5, 0, -133.5, 2.16, -0.15], ['44_bark', 128.5, 3.2, -151.5, 3.76, -0.1],
  ['45_back_house', -73.5, 0, 29.5, 2.39, -0.1], ['46_slab_court', 9.5, 0, 89.5, 2.4, -0.3], ['47_lounge', 70.5, 10.3, -79.5, 0.04, -0.15], ['48_gravel', -40.5, 0, -10.5, 0.28, -0.25],
  ['49_evening_plaza', 92.5, 0, -40, 0.3, -0.1, 64, 0.35], ['50_night_mrd', 51.5, 6.2, -162.5, 4.76, -0.1, 64, 0.9], ['51_night_road', 120, 2.9, -126, -1.5, -0.15, 64, 0.9], ['52_roofs', 56, 42, -150, 0.2, -0.5, 64],
];
export default async (t, opt = {}) => {
  const { ONLY = '', TOD = '0.1', CH = '3' } = process.env, only = ONLY.split(',').filter(Boolean), list = opt.views ?? VIEWS;
  await t.start({ hud: false, freeze: true, game: { mode: 'campaign', chapter: +CH, difficulty: 'core' } });
  await t.evaluate(() => { const w = window.game.world; w.script.update = () => {}; w.shared.scene = null; w.zombies.length = 0; for (const s of w.survivors) s.pos.set(0, -40, 300); });
  let tod = null;
  for (const [name, x, y, z, yaw, pitch, fov = 64, hour = +TOD] of list) {
    if (only.length && !only.some((o) => name.includes(o))) continue;
    if (hour !== tod) { await t.tod((tod = hour)); await t.step(30); }
    const e = y + 1.62, c = Math.cos(pitch);
    await t.cam([x, e, z, x + Math.sin(yaw) * c * 5, e + Math.sin(pitch) * 5, z + Math.cos(yaw) * c * 5, fov]);
    await t.shot(name, 24);
  }
};
