// Extra 16×16 pixel icons for HUD, status labels, moods and achievements.
// Every icon is drawn from explicit pixels using the central icon palette.
type Px = (x: number, y: number, w: number, h: number, c: string) => void;

export const EXTRA_ICON_NAMES = [
  'ach_escape', 'ach_peace', 'ach_fast', 'ach_maps', 'ach_routes', 'ach_uniform', 'ach_laundry', 'ach_cool',
  'ach_clean', 'ach_rollcall', 'ach_meal', 'ach_train', 'ach_decor', 'ach_work', 'ach_shower', 'ach_calendar',
  'ach_search', 'ach_hammer', 'ach_flag', 'ach_sleep', 'ach_craft', 'ach_craft2', 'ach_craft3', 'ach_anvil',
  'ach_smuggler', 'ach_tools', 'ach_weapon', 'ach_chip', 'ach_cook', 'ach_paint', 'ach_people', 'ach_quest',
  'ach_gang', 'ach_guard', 'ach_spy', 'ach_trade', 'ach_bribe', 'ach_steal', 'ach_chat', 'ach_rumor',
  'ach_naked', 'ach_solitary', 'ach_refuse', 'ach_sock', 'ach_cap', 'ach_radio', 'ach_news', 'ach_note',
  'ach_party', 'ach_snitch', 'ach_compass', 'ach_map', 'ach_map2', 'ach_note2', 'ach_weather', 'ach_water',
  'ach_snow', 'ach_desert', 'ach_fist', 'ach_guard_ko', 'ach_fight10', 'ach_run', 'ach_heat', 'ach_jail',
  'ach_confiscate', 'ach_transfer', 'ach_money', 'ach_box', 'ach_illegal', 'ach_legal', 'ach_book', 'ach_lamp',
  'ach_arsenal', 'ach_bag',
  'ui_heart', 'ui_stamina', 'ui_heat', 'ui_clock', 'ui_coin', 'ui_quest', 'ui_map', 'ui_bag', 'ui_craft',
  'ui_sound', 'ui_mute', 'ui_pause', 'ui_settings', 'ui_sun', 'ui_moon', 'ui_sunrise', 'ui_sunset', 'ui_star',
  'ui_lock', 'ui_key', 'ui_eye', 'ui_ear', 'ui_radio', 'ui_alert', 'ui_badge', 'ui_shield', 'ui_door', 'ui_exit',
  'ui_hide', 'ui_stash', 'ui_gang', 'ui_guard', 'ui_prisoner', 'ui_staff', 'ui_trader', 'ui_trophy', 'ui_target',
  'ui_search', 'ui_filter', 'ui_book', 'ui_chat', 'ui_relation', 'ui_rumor', 'ui_choice', 'ui_time', 'ui_check',
  'ui_cross', 'ui_arrow', 'ui_legal', 'ui_tolerated', 'ui_illegal', 'ui_hidden', 'ui_risk', 'ui_weight',
  'ui_gavel', 'ui_warning', 'ui_info', 'ui_achievement', 'ui_skull', 'ui_bolt', 'ui_wave', 'ui_anchor',
  'ui_crown', 'ui_medal', 'mood_happy', 'mood_neutral', 'mood_angry', 'mood_sad', 'mood_afraid', 'mood_sly',
  'otto_key', 'visitor_package', 'director_file',
];

export function drawExtraIcon(p: Px, name: string): boolean {
  switch (name) {
    // ---- achievements: escape
    case 'ach_escape': p(3, 2, 2, 12, 'metalD'); p(11, 2, 2, 12, 'metalD'); p(5, 2, 6, 2, 'metalD'); p(7, 5, 2, 6, 'gold'); p(9, 7, 4, 2, 'gold'); p(5, 11, 6, 2, 'gray'); break;
    case 'ach_peace': p(7, 2, 2, 12, 'white'); p(4, 4, 8, 2, 'white'); p(3, 7, 10, 2, 'cyan'); p(5, 10, 6, 2, 'white'); break;
    case 'ach_fast': p(2, 8, 9, 2, 'yellow'); p(5, 5, 6, 2, 'yellow'); p(8, 2, 4, 2, 'orange'); p(11, 9, 3, 2, 'orange'); p(3, 11, 5, 1, 'gray'); break;
    case 'ach_maps': p(2, 3, 4, 10, 'green'); p(6, 2, 4, 11, 'cyan'); p(10, 3, 4, 10, 'orange'); p(3, 5, 2, 1, 'white'); p(7, 4, 2, 1, 'white'); p(11, 5, 2, 1, 'white'); break;
    case 'ach_routes': p(3, 12, 3, 2, 'green'); p(5, 9, 3, 3, 'green'); p(7, 6, 3, 3, 'green'); p(9, 3, 3, 3, 'green'); p(11, 2, 3, 3, 'gold'); break;
    case 'ach_uniform': p(5, 2, 6, 3, 'blueD'); p(4, 5, 8, 8, 'blue'); p(7, 5, 2, 6, 'white'); p(5, 7, 1, 2, 'gold'); p(10, 7, 1, 2, 'gold'); p(5, 13, 2, 2, 'dark'); p(9, 13, 2, 2, 'dark'); break;
    case 'ach_laundry': p(2, 5, 12, 8, 'metal'); p(3, 4, 10, 3, 'white'); p(5, 7, 6, 3, 'cyan'); p(4, 13, 2, 2, 'dark'); p(10, 13, 2, 2, 'dark'); p(7, 2, 2, 2, 'gray'); break;
    case 'ach_cool': p(7, 2, 2, 12, 'cyan'); p(4, 4, 8, 2, 'cyan'); p(4, 10, 8, 2, 'cyan'); p(5, 7, 6, 2, 'white'); break;
    // ---- prison life
    case 'ach_clean': p(3, 4, 10, 9, 'white'); p(5, 6, 6, 2, 'cyan'); p(5, 9, 6, 2, 'green'); p(4, 2, 8, 2, 'metal'); break;
    case 'ach_rollcall': p(7, 2, 2, 12, 'metalD'); p(3, 3, 10, 5, 'white'); p(4, 4, 8, 2, 'red'); p(5, 7, 6, 1, 'gray'); break;
    case 'ach_meal': p(3, 5, 10, 7, 'metal'); p(4, 6, 8, 4, 'orange'); p(6, 7, 2, 2, 'yellow'); p(5, 3, 2, 2, 'gray'); p(9, 3, 2, 2, 'gray'); break;
    case 'ach_train': p(2, 7, 3, 4, 'metal'); p(11, 7, 3, 4, 'metal'); p(5, 8, 6, 2, 'metalD'); p(4, 5, 1, 8, 'metalL'); p(11, 5, 1, 8, 'metalL'); break;
    case 'ach_decor': p(3, 2, 10, 11, 'white'); p(4, 3, 8, 6, 'orange'); p(5, 4, 6, 2, 'yellow'); p(4, 10, 8, 1, 'blue'); p(5, 12, 5, 1, 'gray'); break;
    case 'ach_work': p(3, 6, 10, 4, 'wood'); p(4, 5, 8, 2, 'woodL'); p(7, 2, 2, 5, 'metal'); p(5, 2, 6, 2, 'metalD'); p(4, 10, 2, 4, 'woodD'); p(10, 10, 2, 4, 'woodD'); break;
    case 'ach_shower': p(7, 1, 2, 5, 'metal'); p(4, 3, 8, 2, 'metal'); p(5, 6, 1, 2, 'cyan'); p(8, 7, 1, 2, 'cyan'); p(10, 6, 1, 2, 'cyan'); p(6, 10, 1, 2, 'cyan'); p(9, 11, 1, 2, 'cyan'); break;
    case 'ach_calendar': p(2, 3, 12, 11, 'white'); p(2, 3, 12, 3, 'red'); p(4, 2, 2, 3, 'metalD'); p(10, 2, 2, 3, 'metalD'); p(4, 8, 2, 2, 'gray'); p(7, 8, 2, 2, 'gray'); p(10, 8, 2, 2, 'gray'); p(4, 11, 2, 2, 'gray'); break;
    case 'ach_search': p(3, 3, 8, 8, 'cyan'); p(4, 4, 6, 6, 'white'); p(5, 5, 2, 2, 'blue'); p(10, 10, 2, 2, 'metalD'); p(12, 12, 2, 2, 'metalD'); break;
    case 'ach_hammer': p(7, 3, 2, 11, 'wood'); p(4, 2, 8, 4, 'metal'); p(4, 5, 3, 2, 'metalD'); break;
    case 'ach_flag': p(7, 2, 2, 12, 'metalD'); p(9, 2, 5, 4, 'yellow'); p(9, 6, 5, 2, 'red'); break;
    case 'ach_sleep': p(3, 4, 9, 7, 'blue'); p(4, 3, 7, 2, 'white'); p(11, 3, 2, 2, 'yellow'); p(5, 6, 1, 1, 'white'); p(8, 8, 1, 1, 'white'); p(3, 12, 10, 2, 'gray'); break;
    // ---- crafting
    case 'ach_craft': p(4, 5, 8, 8, 'metalD'); p(5, 6, 6, 6, 'metal'); p(7, 3, 2, 3, 'metalL'); p(6, 8, 4, 2, 'cyan'); break;
    case 'ach_craft2': p(3, 4, 10, 9, 'metalD'); p(4, 5, 8, 7, 'metal'); p(6, 2, 4, 3, 'gold'); p(5, 8, 2, 2, 'cyan'); p(9, 8, 2, 2, 'yellow'); break;
    case 'ach_craft3': p(2, 3, 12, 11, 'gold'); p(3, 4, 10, 9, 'metalD'); p(5, 6, 6, 2, 'yellow'); p(5, 9, 4, 2, 'cyan'); p(7, 1, 2, 3, 'gold'); break;
    case 'ach_anvil': p(2, 6, 12, 4, 'metalD'); p(3, 5, 9, 2, 'metal'); p(5, 10, 6, 2, 'metalD'); p(4, 12, 8, 2, 'dark'); p(10, 4, 3, 2, 'metal'); break;
    case 'ach_smuggler': p(3, 6, 10, 7, 'brown'); p(4, 5, 8, 2, 'woodL'); p(7, 6, 2, 7, 'gold'); p(5, 8, 2, 2, 'yellow'); p(10, 10, 2, 2, 'cyan'); break;
    case 'ach_tools': p(2, 5, 12, 8, 'red'); p(6, 3, 4, 2, 'metalD'); p(2, 8, 12, 1, 'redD'); p(7, 8, 2, 2, 'yellow'); break;
    case 'ach_weapon': p(6, 2, 2, 8, 'metalL'); p(7, 10, 2, 4, 'wood'); p(5, 5, 1, 2, 'metal'); p(9, 3, 2, 2, 'red'); break;
    case 'ach_chip': p(4, 4, 8, 8, 'greenD'); p(6, 6, 4, 4, 'cyan'); p(5, 2, 1, 2, 'gold'); p(8, 2, 1, 2, 'gold'); p(11, 2, 1, 2, 'gold'); p(5, 12, 1, 2, 'gold'); p(8, 12, 1, 2, 'gold'); p(11, 12, 1, 2, 'gold'); break;
    case 'ach_cook': p(4, 4, 8, 9, 'metal'); p(4, 6, 8, 4, 'orange'); p(6, 7, 2, 2, 'yellow'); p(5, 3, 6, 1, 'metalD'); p(7, 1, 2, 2, 'gray'); break;
    case 'ach_paint': p(3, 3, 10, 10, 'white'); p(4, 4, 8, 4, 'orange'); p(5, 5, 2, 2, 'yellow'); p(9, 5, 2, 2, 'blue'); p(5, 10, 6, 2, 'green'); break;
    // ---- social
    case 'ach_people': p(4, 3, 3, 3, 'skin'); p(9, 3, 3, 3, 'skin'); p(3, 7, 5, 5, 'blue'); p(8, 7, 5, 5, 'green'); p(6, 12, 4, 2, 'gray'); break;
    case 'ach_quest': p(3, 2, 10, 12, 'white'); p(5, 4, 6, 1, 'gray'); p(5, 7, 6, 1, 'gray'); p(5, 10, 4, 1, 'gray'); p(11, 2, 2, 4, 'red'); break;
    case 'ach_gang': p(4, 4, 8, 8, 'purple'); p(6, 6, 4, 4, 'pink'); p(7, 2, 2, 2, 'purple'); p(2, 7, 2, 2, 'purple'); p(12, 7, 2, 2, 'purple'); p(7, 12, 2, 2, 'purple'); break;
    case 'ach_guard': p(5, 2, 6, 3, 'blueD'); p(4, 5, 8, 8, 'blue'); p(7, 5, 2, 6, 'white'); p(5, 7, 1, 2, 'gold'); p(10, 7, 1, 2, 'gold'); break;
    case 'ach_spy': p(2, 6, 12, 4, 'white'); p(5, 6, 6, 4, 'cyan'); p(7, 7, 2, 2, 'dark'); p(3, 4, 10, 1, 'gray'); break;
    case 'ach_trade': p(2, 5, 5, 2, 'green'); p(7, 5, 2, 2, 'green'); p(9, 5, 5, 2, 'green'); p(11, 3, 2, 2, 'green'); p(4, 10, 8, 2, 'gold'); p(3, 9, 2, 2, 'gold'); break;
    case 'ach_bribe': p(3, 5, 10, 7, 'green'); p(4, 6, 8, 5, 'greenD'); p(7, 7, 2, 3, 'gold'); p(5, 8, 1, 1, 'white'); p(10, 8, 1, 1, 'white'); break;
    case 'ach_steal': p(4, 8, 8, 5, 'skin'); p(5, 7, 2, 2, 'skin'); p(9, 7, 2, 2, 'skin'); p(6, 10, 4, 2, 'brown'); p(11, 3, 3, 3, 'gold'); break;
    case 'ach_chat': p(2, 3, 12, 8, 'white'); p(4, 5, 8, 1, 'gray'); p(4, 7, 6, 1, 'gray'); p(4, 11, 3, 3, 'white'); p(5, 11, 1, 2, 'gray'); break;
    case 'ach_rumor': p(4, 3, 8, 7, 'cyan'); p(5, 4, 6, 5, 'white'); p(6, 5, 1, 1, 'dark'); p(9, 5, 1, 1, 'dark'); p(7, 7, 2, 1, 'dark'); p(6, 10, 4, 2, 'gray'); p(7, 12, 2, 2, 'gray'); break;
    // ---- humor / secret
    case 'ach_naked': p(5, 3, 6, 5, 'skin'); p(6, 4, 1, 1, 'dark'); p(9, 4, 1, 1, 'dark'); p(5, 8, 6, 5, 'skin'); p(4, 10, 1, 3, 'skin'); p(11, 10, 1, 3, 'skin'); p(6, 13, 2, 2, 'skin'); p(9, 13, 2, 2, 'skin'); break;
    case 'ach_solitary': p(3, 2, 2, 12, 'metalD'); p(11, 2, 2, 12, 'metalD'); p(5, 2, 6, 2, 'metalD'); p(5, 12, 6, 2, 'metalD'); p(7, 5, 2, 6, 'gray'); p(5, 7, 6, 2, 'gray'); break;
    case 'ach_refuse': p(3, 5, 10, 7, 'white'); p(4, 6, 8, 4, 'gray'); p(3, 3, 2, 2, 'red'); p(11, 3, 2, 2, 'red'); p(7, 2, 2, 10, 'red'); break;
    case 'ach_sock': p(4, 3, 5, 9, 'white'); p(4, 3, 5, 2, 'gray'); p(8, 8, 4, 5, 'pink'); p(9, 9, 2, 3, 'white'); p(3, 12, 6, 2, 'white'); break;
    case 'ach_cap': p(3, 6, 10, 4, 'blueD'); p(4, 4, 8, 3, 'blue'); p(3, 10, 10, 2, 'dark'); p(7, 5, 2, 2, 'gold'); break;
    case 'ach_radio': p(3, 6, 10, 7, 'brown'); p(4, 7, 5, 3, 'dark'); p(10, 7, 2, 2, 'yellow'); p(11, 3, 1, 3, 'metal'); p(4, 8, 1, 2, 'metal'); break;
    case 'ach_news': p(2, 4, 12, 10, 'white'); p(2, 4, 12, 2, 'gray'); p(4, 7, 8, 2, 'dark'); p(4, 10, 3, 2, 'gray'); p(8, 10, 4, 1, 'gray'); break;
    case 'ach_note': p(4, 3, 9, 10, 'white'); p(5, 5, 7, 1, 'gray'); p(5, 7, 5, 1, 'gray'); p(5, 9, 6, 1, 'gray'); p(10, 3, 2, 2, 'red'); break;
    case 'ach_party': p(7, 2, 2, 4, 'gold'); p(4, 5, 8, 3, 'pink'); p(3, 8, 10, 3, 'cyan'); p(5, 11, 6, 2, 'yellow'); p(2, 4, 2, 2, 'green'); p(12, 4, 2, 2, 'orange'); break;
    case 'ach_snitch': p(4, 4, 8, 7, 'skin'); p(5, 5, 2, 2, 'white'); p(9, 5, 2, 2, 'white'); p(6, 9, 4, 1, 'dark'); p(7, 11, 2, 3, 'skin'); p(3, 6, 1, 3, 'skin'); p(12, 6, 1, 3, 'skin'); break;
    // ---- exploration
    case 'ach_compass': p(7, 2, 2, 12, 'gold'); p(4, 4, 8, 8, 'metal'); p(5, 5, 6, 6, 'white'); p(7, 5, 2, 6, 'red'); p(5, 7, 6, 2, 'red'); break;
    case 'ach_map': p(2, 4, 12, 9, 'white'); p(3, 5, 3, 7, 'green'); p(6, 5, 4, 7, 'cyan'); p(10, 5, 3, 7, 'orange'); p(7, 7, 2, 2, 'red'); break;
    case 'ach_map2': p(2, 3, 12, 10, 'white'); p(3, 4, 10, 8, 'cyan'); p(4, 6, 3, 3, 'green'); p(9, 5, 3, 3, 'orange'); p(7, 8, 2, 2, 'red'); p(5, 10, 6, 1, 'gray'); break;
    case 'ach_note2': p(3, 3, 10, 11, 'white'); p(5, 5, 6, 1, 'gray'); p(5, 8, 6, 1, 'gray'); p(5, 11, 4, 1, 'gray'); p(11, 2, 2, 3, 'blue'); break;
    case 'ach_weather': p(3, 4, 5, 4, 'yellow'); p(8, 5, 5, 4, 'white'); p(6, 7, 6, 3, 'gray'); p(4, 10, 1, 2, 'cyan'); p(7, 11, 1, 2, 'cyan'); p(10, 10, 1, 2, 'cyan'); break;
    case 'ach_water': p(2, 8, 12, 4, 'cyan'); p(3, 6, 10, 2, 'blue'); p(4, 10, 8, 2, 'white'); p(5, 4, 2, 2, 'cyan'); p(9, 3, 2, 2, 'cyan'); break;
    case 'ach_snow': p(7, 2, 2, 12, 'white'); p(4, 4, 8, 2, 'white'); p(4, 10, 8, 2, 'white'); p(5, 7, 6, 2, 'cyan'); p(3, 3, 2, 2, 'white'); p(11, 11, 2, 2, 'white'); break;
    case 'ach_desert': p(2, 10, 12, 3, 'sand'); p(4, 8, 8, 2, 'yellow'); p(10, 4, 3, 3, 'yellow'); p(11, 7, 1, 4, 'orange'); p(5, 5, 2, 2, 'orange'); break;
    // ---- combat
    case 'ach_fist': p(4, 6, 8, 6, 'skin'); p(5, 5, 2, 2, 'skin'); p(8, 5, 2, 2, 'skin'); p(10, 7, 2, 2, 'skin'); p(5, 9, 6, 1, 'brown'); break;
    case 'ach_guard_ko': p(5, 2, 6, 3, 'blueD'); p(4, 5, 8, 6, 'blue'); p(6, 6, 1, 1, 'dark'); p(9, 6, 1, 1, 'dark'); p(7, 8, 2, 1, 'dark'); p(3, 12, 10, 2, 'gray'); break;
    case 'ach_fight10': p(3, 4, 4, 4, 'red'); p(9, 4, 4, 4, 'red'); p(5, 8, 6, 4, 'orange'); p(7, 2, 2, 3, 'yellow'); p(4, 12, 8, 2, 'gray'); break;
    case 'ach_run': p(4, 3, 3, 3, 'skin'); p(3, 6, 4, 5, 'orange'); p(7, 7, 4, 2, 'orange'); p(2, 11, 4, 2, 'blue'); p(8, 10, 4, 2, 'blue'); p(11, 4, 2, 2, 'white'); break;
    case 'ach_heat': p(7, 2, 2, 4, 'orange'); p(5, 5, 6, 3, 'orange'); p(4, 8, 8, 4, 'red'); p(6, 12, 4, 2, 'redD'); p(6, 8, 2, 2, 'yellow'); break;
    case 'ach_jail': p(3, 2, 2, 12, 'metalD'); p(11, 2, 2, 12, 'metalD'); p(5, 2, 6, 2, 'metalD'); p(5, 12, 6, 2, 'metalD'); p(7, 5, 2, 6, 'gray'); p(5, 7, 6, 2, 'gray'); break;
    case 'ach_confiscate': p(3, 5, 10, 8, 'brown'); p(4, 4, 8, 2, 'woodL'); p(7, 5, 2, 8, 'gold'); p(11, 2, 3, 3, 'red'); break;
    case 'ach_transfer': p(2, 7, 12, 2, 'metal'); p(4, 5, 2, 6, 'metalD'); p(10, 5, 2, 6, 'metalD'); p(6, 4, 4, 2, 'red'); p(7, 10, 2, 3, 'red'); break;
    // ---- collection
    case 'ach_money': p(3, 5, 10, 7, 'green'); p(4, 6, 8, 5, 'greenD'); p(7, 7, 2, 3, 'gold'); p(5, 8, 1, 1, 'white'); p(10, 8, 1, 1, 'white'); break;
    case 'ach_box': p(3, 4, 10, 9, 'wood'); p(4, 5, 8, 7, 'woodL'); p(7, 4, 2, 9, 'woodD'); p(5, 7, 2, 2, 'gold'); break;
    case 'ach_illegal': p(4, 4, 8, 9, 'red'); p(5, 5, 6, 7, 'redD'); p(7, 6, 2, 4, 'white'); p(6, 11, 4, 1, 'white'); break;
    case 'ach_legal': p(4, 4, 8, 9, 'green'); p(5, 5, 6, 7, 'greenD'); p(6, 8, 2, 2, 'white'); p(8, 7, 2, 4, 'white'); break;
    case 'ach_book': p(3, 3, 10, 11, 'blue'); p(4, 4, 8, 9, 'white'); p(5, 6, 6, 1, 'gray'); p(5, 8, 6, 1, 'gray'); p(5, 10, 4, 1, 'gray'); p(3, 3, 2, 11, 'blueD'); break;
    case 'ach_lamp': p(6, 2, 4, 3, 'yellow'); p(5, 5, 6, 2, 'metal'); p(7, 7, 2, 5, 'metalD'); p(4, 12, 8, 2, 'metal'); p(6, 9, 4, 2, 'orange'); break;
    case 'ach_arsenal': p(3, 4, 3, 10, 'metal'); p(7, 4, 3, 10, 'metalD'); p(11, 4, 3, 10, 'metal'); p(4, 3, 1, 3, 'metalL'); p(8, 3, 1, 3, 'metalL'); p(12, 3, 1, 3, 'metalL'); p(3, 10, 11, 2, 'brown'); break;
    case 'ach_bag': p(4, 4, 8, 10, 'brown'); p(5, 3, 6, 2, 'woodD'); p(7, 2, 2, 2, 'woodD'); p(6, 7, 4, 3, 'gold'); p(5, 11, 6, 1, 'woodD'); break;
    // ---- HUD & UI
    case 'ui_heart': p(3, 3, 3, 3, 'red'); p(10, 3, 3, 3, 'red'); p(2, 5, 12, 4, 'red'); p(4, 9, 8, 3, 'red'); p(6, 12, 4, 2, 'red'); p(4, 4, 2, 1, 'pink'); break;
    case 'ui_stamina': p(8, 2, 3, 5, 'yellow'); p(5, 6, 5, 3, 'yellow'); p(6, 9, 4, 5, 'orange'); p(4, 8, 2, 2, 'orange'); break;
    case 'ui_heat': p(7, 2, 2, 4, 'orange'); p(5, 5, 6, 3, 'orange'); p(4, 8, 8, 4, 'red'); p(6, 12, 4, 2, 'redD'); p(6, 8, 2, 2, 'yellow'); break;
    case 'ui_clock': p(4, 3, 8, 10, 'metal'); p(5, 4, 6, 8, 'white'); p(7, 5, 2, 4, 'dark'); p(8, 8, 3, 2, 'dark'); p(7, 1, 2, 2, 'metalD'); break;
    case 'ui_coin': p(4, 4, 8, 8, 'gold'); p(5, 5, 6, 6, 'yellow'); p(7, 6, 2, 4, 'gold'); p(6, 7, 4, 2, 'gold'); break;
    case 'ui_quest': p(3, 2, 10, 12, 'white'); p(5, 4, 6, 1, 'gray'); p(5, 7, 6, 1, 'gray'); p(5, 10, 4, 1, 'gray'); p(11, 2, 2, 4, 'red'); break;
    case 'ui_map': p(2, 4, 12, 9, 'white'); p(3, 5, 3, 7, 'green'); p(6, 5, 4, 7, 'cyan'); p(10, 5, 3, 7, 'orange'); p(7, 7, 2, 2, 'red'); break;
    case 'ui_bag': p(4, 4, 8, 10, 'brown'); p(5, 3, 6, 2, 'woodD'); p(7, 2, 2, 2, 'woodD'); p(6, 7, 4, 3, 'gold'); break;
    case 'ui_craft': p(4, 5, 8, 8, 'metalD'); p(5, 6, 6, 6, 'metal'); p(7, 3, 2, 3, 'metalL'); p(6, 8, 4, 2, 'cyan'); break;
    case 'ui_sound': p(3, 6, 3, 4, 'white'); p(6, 4, 2, 8, 'white'); p(9, 5, 1, 6, 'cyan'); p(11, 3, 1, 10, 'cyan'); break;
    case 'ui_mute': p(3, 6, 3, 4, 'white'); p(6, 4, 2, 8, 'white'); p(10, 5, 2, 2, 'red'); p(12, 7, 2, 2, 'red'); p(10, 9, 2, 2, 'red'); p(12, 5, 2, 2, 'red'); break;
    case 'ui_pause': p(4, 3, 3, 10, 'white'); p(9, 3, 3, 10, 'white'); break;
    case 'ui_settings': p(6, 2, 4, 12, 'metal'); p(2, 6, 12, 4, 'metal'); p(5, 5, 6, 6, 'metalD'); p(7, 7, 2, 2, 'white'); break;
    case 'ui_sun': p(7, 4, 2, 8, 'yellow'); p(4, 7, 8, 2, 'yellow'); p(5, 5, 2, 2, 'yellow'); p(9, 5, 2, 2, 'yellow'); p(5, 9, 2, 2, 'yellow'); p(9, 9, 2, 2, 'yellow'); break;
    case 'ui_moon': p(5, 3, 6, 2, 'white'); p(4, 5, 4, 6, 'white'); p(5, 11, 6, 2, 'white'); p(8, 5, 4, 6, 'blueD'); break;
    case 'ui_sunrise': p(7, 3, 2, 4, 'yellow'); p(4, 6, 8, 2, 'yellow'); p(2, 11, 12, 2, 'orange'); p(4, 9, 2, 2, 'orange'); p(10, 9, 2, 2, 'orange'); break;
    case 'ui_sunset': p(7, 4, 2, 4, 'orange'); p(4, 7, 8, 2, 'orange'); p(2, 11, 12, 2, 'red'); p(4, 9, 2, 2, 'red'); p(10, 9, 2, 2, 'red'); break;
    case 'ui_star': p(7, 2, 2, 4, 'gold'); p(5, 5, 6, 2, 'gold'); p(3, 7, 10, 2, 'gold'); p(5, 9, 2, 3, 'gold'); p(9, 9, 2, 3, 'gold'); p(4, 12, 2, 2, 'gold'); p(10, 12, 2, 2, 'gold'); break;
    case 'ui_lock': p(5, 2, 6, 2, 'metal'); p(4, 4, 2, 4, 'metal'); p(10, 4, 2, 4, 'metal'); p(3, 7, 10, 7, 'gold'); p(7, 9, 2, 3, 'dark'); break;
    case 'ui_key': p(2, 7, 7, 2, 'gold'); p(2, 6, 2, 4, 'gold'); p(4, 9, 1, 2, 'gold'); p(8, 5, 3, 6, 'gold'); p(10, 7, 1, 2, 'dark'); p(11, 7, 3, 2, 'gold'); p(13, 9, 1, 2, 'gold'); break;
    case 'ui_eye': p(2, 6, 12, 4, 'white'); p(5, 5, 6, 6, 'white'); p(6, 6, 4, 4, 'cyan'); p(7, 7, 2, 2, 'dark'); break;
    case 'ui_ear': p(5, 3, 5, 2, 'skin'); p(4, 5, 3, 5, 'skin'); p(7, 8, 3, 3, 'skin'); p(9, 5, 2, 2, 'skin'); p(6, 6, 1, 3, 'brown'); break;
    case 'ui_radio': p(3, 6, 10, 7, 'brown'); p(4, 7, 5, 3, 'dark'); p(10, 7, 2, 2, 'yellow'); p(11, 3, 1, 3, 'metal'); break;
    case 'ui_alert': p(7, 2, 2, 8, 'red'); p(7, 11, 2, 2, 'red'); p(6, 4, 4, 2, 'red'); break;
    case 'ui_badge': p(4, 3, 8, 10, 'gold'); p(5, 4, 6, 8, 'yellow'); p(7, 5, 2, 4, 'gold'); p(6, 7, 4, 2, 'gold'); p(7, 1, 2, 2, 'metal'); break;
    case 'ui_shield': p(4, 2, 8, 2, 'metal'); p(3, 4, 10, 6, 'metal'); p(5, 10, 6, 3, 'metal'); p(7, 13, 2, 2, 'metal'); p(7, 5, 2, 5, 'cyan'); break;
    case 'ui_door': p(4, 2, 8, 12, 'wood'); p(5, 3, 6, 10, 'woodL'); p(10, 8, 1, 2, 'gold'); p(3, 13, 10, 2, 'woodD'); break;
    case 'ui_exit': p(3, 2, 2, 12, 'metalD'); p(5, 2, 6, 2, 'metalD'); p(5, 12, 6, 2, 'metalD'); p(7, 6, 6, 2, 'green'); p(11, 4, 2, 2, 'green'); p(11, 8, 2, 2, 'green'); break;
    case 'ui_hide': p(3, 3, 10, 10, 'brown'); p(4, 4, 8, 8, 'woodD'); p(6, 6, 4, 4, 'dark'); p(7, 7, 2, 2, 'yellow'); break;
    case 'ui_stash': p(3, 4, 10, 9, 'wood'); p(4, 5, 8, 7, 'woodL'); p(7, 4, 2, 9, 'woodD'); p(5, 7, 2, 2, 'gold'); break;
    case 'ui_gang': p(4, 4, 8, 8, 'purple'); p(6, 6, 4, 4, 'pink'); p(7, 2, 2, 2, 'purple'); p(2, 7, 2, 2, 'purple'); p(12, 7, 2, 2, 'purple'); break;
    case 'ui_guard': p(5, 2, 6, 3, 'blueD'); p(4, 5, 8, 8, 'blue'); p(7, 5, 2, 6, 'white'); p(5, 7, 1, 2, 'gold'); p(10, 7, 1, 2, 'gold'); break;
    case 'ui_prisoner': p(5, 3, 6, 5, 'skin'); p(4, 8, 8, 6, 'orange'); p(6, 2, 4, 2, 'brown'); p(5, 9, 6, 1, 'orange'); break;
    case 'ui_staff': p(5, 3, 6, 5, 'skin'); p(4, 8, 8, 6, 'white'); p(7, 9, 2, 4, 'gray'); p(6, 2, 4, 2, 'gray'); break;
    case 'ui_trader': p(3, 6, 10, 7, 'brown'); p(4, 5, 8, 2, 'woodL'); p(7, 6, 2, 7, 'gold'); p(5, 8, 2, 2, 'yellow'); p(10, 10, 2, 2, 'cyan'); break;
    case 'ui_trophy': p(4, 2, 8, 3, 'gold'); p(3, 4, 2, 3, 'gold'); p(11, 4, 2, 3, 'gold'); p(5, 5, 6, 4, 'yellow'); p(7, 9, 2, 3, 'gold'); p(5, 12, 6, 2, 'brown'); break;
    case 'ui_target': p(3, 3, 10, 10, 'red'); p(5, 5, 6, 6, 'white'); p(7, 7, 2, 2, 'red'); p(7, 1, 2, 3, 'red'); p(7, 12, 2, 3, 'red'); p(1, 7, 3, 2, 'red'); p(12, 7, 3, 2, 'red'); break;
    case 'ui_search': p(3, 3, 8, 8, 'cyan'); p(4, 4, 6, 6, 'white'); p(5, 5, 2, 2, 'blue'); p(10, 10, 2, 2, 'metalD'); p(12, 12, 2, 2, 'metalD'); break;
    case 'ui_filter': p(3, 3, 10, 2, 'white'); p(5, 6, 6, 2, 'gray'); p(7, 9, 2, 4, 'gray'); break;
    case 'ui_book': p(3, 3, 10, 11, 'blue'); p(4, 4, 8, 9, 'white'); p(5, 6, 6, 1, 'gray'); p(5, 8, 6, 1, 'gray'); p(3, 3, 2, 11, 'blueD'); break;
    case 'ui_chat': p(2, 3, 12, 8, 'white'); p(4, 5, 8, 1, 'gray'); p(4, 7, 6, 1, 'gray'); p(4, 11, 3, 3, 'white'); break;
    case 'ui_relation': p(4, 4, 3, 3, 'pink'); p(9, 4, 3, 3, 'pink'); p(5, 7, 6, 2, 'pink'); p(7, 9, 2, 3, 'pink'); break;
    case 'ui_rumor': p(4, 3, 8, 7, 'cyan'); p(5, 4, 6, 5, 'white'); p(6, 5, 1, 1, 'dark'); p(9, 5, 1, 1, 'dark'); p(7, 7, 2, 1, 'dark'); p(6, 10, 4, 2, 'gray'); break;
    case 'ui_choice': p(3, 3, 4, 4, 'green'); p(9, 3, 4, 4, 'red'); p(4, 4, 2, 2, 'white'); p(10, 4, 2, 2, 'white'); p(7, 8, 2, 5, 'gold'); p(5, 11, 6, 2, 'gold'); break;
    case 'ui_time': p(4, 3, 8, 10, 'metal'); p(5, 4, 6, 8, 'white'); p(7, 5, 2, 4, 'dark'); p(8, 8, 3, 2, 'dark'); break;
    case 'ui_check': p(3, 8, 2, 2, 'green'); p(5, 10, 2, 2, 'green'); p(7, 8, 2, 2, 'green'); p(9, 6, 2, 2, 'green'); p(11, 4, 2, 2, 'green'); break;
    case 'ui_cross': p(4, 4, 2, 2, 'red'); p(6, 6, 2, 2, 'red'); p(8, 8, 2, 2, 'red'); p(10, 10, 2, 2, 'red'); p(10, 4, 2, 2, 'red'); p(8, 6, 2, 2, 'red'); p(6, 8, 2, 2, 'red'); p(4, 10, 2, 2, 'red'); break;
    case 'ui_arrow': p(3, 7, 8, 2, 'white'); p(9, 5, 2, 2, 'white'); p(11, 7, 2, 2, 'white'); p(9, 9, 2, 2, 'white'); break;
    case 'ui_legal': p(4, 4, 8, 9, 'green'); p(5, 5, 6, 7, 'greenD'); p(6, 8, 2, 2, 'white'); p(8, 7, 2, 4, 'white'); break;
    case 'ui_tolerated': p(4, 4, 8, 9, 'yellow'); p(5, 5, 6, 7, 'orange'); p(7, 6, 2, 4, 'white'); p(6, 10, 4, 1, 'white'); break;
    case 'ui_illegal': p(4, 4, 8, 9, 'red'); p(5, 5, 6, 7, 'redD'); p(7, 6, 2, 4, 'white'); p(6, 11, 4, 1, 'white'); break;
    case 'ui_hidden': p(3, 3, 10, 10, 'brown'); p(4, 4, 8, 8, 'woodD'); p(6, 6, 4, 4, 'dark'); p(7, 7, 2, 2, 'yellow'); break;
    case 'ui_risk': p(7, 2, 2, 8, 'orange'); p(7, 11, 2, 2, 'orange'); p(6, 4, 4, 2, 'orange'); break;
    case 'ui_weight': p(4, 4, 8, 8, 'metal'); p(5, 5, 6, 6, 'metalD'); p(7, 3, 2, 2, 'metal'); p(6, 7, 4, 2, 'white'); break;
    case 'ui_gavel': p(3, 3, 6, 4, 'wood'); p(8, 7, 2, 2, 'woodD'); p(9, 9, 2, 5, 'woodD'); p(4, 12, 8, 2, 'woodD'); break;
    case 'ui_warning': p(7, 2, 2, 2, 'yellow'); p(6, 4, 4, 2, 'yellow'); p(5, 6, 6, 2, 'yellow'); p(4, 8, 8, 2, 'yellow'); p(3, 10, 10, 3, 'yellow'); p(7, 6, 2, 3, 'dark'); p(7, 10, 2, 1, 'dark'); break;
    case 'ui_info': p(4, 3, 8, 10, 'cyan'); p(5, 4, 6, 8, 'blueD'); p(7, 5, 2, 2, 'white'); p(7, 8, 2, 3, 'white'); break;
    case 'ui_achievement': p(4, 2, 8, 3, 'gold'); p(3, 4, 2, 3, 'gold'); p(11, 4, 2, 3, 'gold'); p(5, 5, 6, 4, 'yellow'); p(7, 9, 2, 3, 'gold'); p(5, 12, 6, 2, 'brown'); break;
    case 'ui_skull': p(5, 3, 6, 2, 'white'); p(4, 5, 8, 5, 'white'); p(5, 10, 6, 3, 'white'); p(6, 6, 2, 2, 'dark'); p(9, 6, 2, 2, 'dark'); p(7, 9, 2, 1, 'dark'); break;
    case 'ui_bolt': p(8, 2, 3, 5, 'yellow'); p(5, 6, 5, 3, 'yellow'); p(6, 9, 4, 5, 'orange'); break;
    case 'ui_wave': p(2, 8, 12, 2, 'cyan'); p(3, 6, 4, 2, 'cyan'); p(8, 10, 5, 2, 'blue'); p(5, 4, 3, 2, 'white'); break;
    case 'ui_anchor': p(7, 2, 2, 11, 'metal'); p(4, 4, 8, 2, 'metal'); p(2, 9, 2, 4, 'metal'); p(12, 9, 2, 4, 'metal'); p(4, 12, 8, 2, 'metal'); p(7, 0, 2, 2, 'woodL'); break;
    case 'ui_crown': p(3, 9, 10, 4, 'gold'); p(3, 5, 2, 4, 'gold'); p(7, 3, 2, 6, 'gold'); p(11, 5, 2, 4, 'gold'); p(5, 7, 2, 2, 'yellow'); p(9, 7, 2, 2, 'yellow'); p(4, 12, 8, 2, 'orange'); break;
    case 'ui_medal': p(6, 2, 4, 4, 'blue'); p(4, 6, 8, 6, 'gold'); p(5, 7, 6, 4, 'yellow'); p(7, 8, 2, 2, 'orange'); p(5, 12, 2, 2, 'blueD'); p(9, 12, 2, 2, 'blueD'); break;
    // ---- moods
    case 'mood_happy': p(4, 4, 8, 8, 'yellow'); p(5, 6, 2, 2, 'dark'); p(9, 6, 2, 2, 'dark'); p(6, 9, 4, 2, 'dark'); p(5, 8, 1, 1, 'orange'); p(10, 8, 1, 1, 'orange'); break;
    case 'mood_neutral': p(4, 4, 8, 8, 'yellow'); p(5, 6, 2, 2, 'dark'); p(9, 6, 2, 2, 'dark'); p(6, 10, 4, 1, 'dark'); break;
    case 'mood_angry': p(4, 4, 8, 8, 'orange'); p(5, 6, 2, 2, 'dark'); p(9, 6, 2, 2, 'dark'); p(5, 5, 2, 1, 'dark'); p(9, 5, 2, 1, 'dark'); p(6, 10, 4, 1, 'dark'); p(7, 9, 2, 1, 'dark'); break;
    case 'mood_sad': p(4, 4, 8, 8, 'blue'); p(5, 6, 2, 2, 'dark'); p(9, 6, 2, 2, 'dark'); p(6, 10, 4, 1, 'dark'); p(5, 9, 1, 2, 'cyan'); p(10, 9, 1, 2, 'cyan'); break;
    case 'mood_afraid': p(4, 4, 8, 8, 'cyan'); p(5, 5, 2, 3, 'white'); p(9, 5, 2, 3, 'white'); p(6, 6, 1, 1, 'dark'); p(10, 6, 1, 1, 'dark'); p(7, 10, 2, 2, 'dark'); break;
    case 'mood_sly': p(4, 4, 8, 8, 'purple'); p(5, 6, 2, 2, 'dark'); p(9, 6, 2, 2, 'dark'); p(6, 9, 4, 1, 'dark'); p(9, 9, 2, 1, 'dark'); p(10, 5, 1, 1, 'white'); break;
    // ---- new quest items
    case 'otto_key': p(2, 7, 7, 2, 'gold'); p(2, 6, 2, 4, 'gold'); p(4, 9, 1, 2, 'gold'); p(8, 5, 3, 6, 'gold'); p(10, 7, 1, 2, 'dark'); p(11, 7, 3, 2, 'gold'); p(13, 9, 1, 2, 'gold'); p(3, 3, 2, 2, 'woodL'); break;
    case 'visitor_package': p(3, 5, 10, 8, 'brown'); p(4, 4, 8, 2, 'woodL'); p(7, 5, 2, 8, 'gold'); p(4, 8, 8, 1, 'white'); p(5, 10, 2, 2, 'red'); break;
    case 'director_file': p(3, 2, 10, 12, 'white'); p(4, 3, 8, 10, 'gray'); p(5, 5, 6, 1, 'dark'); p(5, 7, 6, 1, 'dark'); p(5, 9, 4, 1, 'dark'); p(10, 2, 2, 4, 'red'); p(6, 11, 4, 2, 'red'); break;
    default: return false;
  }
  return true;
}
